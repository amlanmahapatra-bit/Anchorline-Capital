import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { q } from './db';
import { parseInstruction } from './instructions';
import { applySettingsPatch } from './settings';

/** The only address whose emails may change the pilot's rules (per the brief). */
export const KARTHIK = () => (process.env.KARTHIK_EMAIL ?? 'squad_1@pg27.mesaschool.co').trim().toLowerCase();
export const REPORT_TO = () => process.env.REPORT_TO ?? KARTHIK();

function transport() {
  const host = process.env.SMTP_HOST, user = process.env.MAIL_USER, pass = process.env.MAIL_PASS;
  if (!host || !user || !pass) throw new Error('SMTP_HOST / MAIL_USER / MAIL_PASS are not set');
  const port = Number(process.env.SMTP_PORT ?? 465);
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
}

export async function sendMail(to: string, subject: string, text: string, html?: string, inReplyTo?: string) {
  await transport().sendMail({
    from: process.env.MAIL_FROM ?? process.env.MAIL_USER, to, subject, text, html,
    ...(inReplyTo ? { inReplyTo, references: inReplyTo } : {}),
  });
}

/** Pull unread mail, record all of it, and act only on authorised instructions. */
export async function pollInbox(): Promise<{ new: number; applied: number }> {
  const host = process.env.IMAP_HOST;
  if (!host || !process.env.MAIL_USER || !process.env.MAIL_PASS) throw new Error('IMAP_HOST / MAIL_USER / MAIL_PASS are not set');
  const client = new ImapFlow({
    host, port: Number(process.env.IMAP_PORT ?? 993), secure: true, logger: false,
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  let n = 0, applied = 0;
  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ seen: false }, { uid: true });
      for (const uid of uids || []) {
        const m = await client.fetchOne(String(uid), { source: true }, { uid: true });
        if (!m || !m.source) continue;
        const parsed = await simpleParser(m.source);
        const from = (parsed.from?.value?.[0]?.address ?? '').toLowerCase();
        const res = await handleEmail({
          messageId: parsed.messageId ?? `uid-${uid}`, from, subject: parsed.subject ?? '(no subject)',
          body: (parsed.text ?? '').slice(0, 6000), date: parsed.date ?? new Date(),
          authResults: String(parsed.headers.get('authentication-results') ?? ''),
        });
        n++; if (res.applied) applied++;
        await client.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
      }
    } finally { lock.release(); }
  } finally { await client.logout().catch(() => {}); }
  return { new: n, applied };
}

export interface InboundEmail { messageId: string; from: string; subject: string; body: string; date: Date; authResults?: string }

/** Exposed separately from IMAP so it can be tested without a mailbox. */
export async function handleEmail(e: InboundEmail): Promise<{ applied: boolean; outcome: string }> {
  const dup = await q(`SELECT 1 FROM emails_in WHERE message_id = $1`, [e.messageId]);
  if (dup.length) return { applied: false, outcome: 'duplicate' };

  e = { ...e, from: e.from.trim().toLowerCase() };
  const fromKarthik = e.from === KARTHIK();
  // If the receiving mail server reports a failed SPF/DKIM check, treat a look-alike as untrusted.
  const spoofed = fromKarthik && /(spf|dkim|dmarc)=(fail|softfail)/i.test(e.authResults ?? '');
  const authorised = fromKarthik && !spoofed;

  let outcome = 'ignored';
  let detail = authorised ? '' : spoofed ? 'Sender matches Karthik but failed SPF/DKIM; not trusted.' : 'Not from the authorised sender; never acted on.';
  let applied = false;
  let note: { subject: string; text: string } | null = null;

  const ins = async () => (await q(
    `INSERT INTO emails_in(message_id, received_at, from_addr, subject, body, authorised, outcome, detail)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [e.messageId, e.date.toISOString(), e.from, e.subject, e.body, authorised, outcome, detail],
  ))[0].id as number;

  if (authorised) {
    try {
      const p = await parseInstruction(e.subject, e.body);
      if (p.kind === 'change') {
        const id = await ins();
        await applySettingsPatch(p.patch, id, p.summary);
        outcome = 'applied'; detail = p.summary; applied = true;
        note = { subject: `Re: ${e.subject}`, text: `Instruction received and applied from now on:\n\n${p.summary}\n\nIt takes effect on the next decision cycle. This is logged on the dashboard.` };
        await q(`UPDATE emails_in SET outcome=$2, detail=$3 WHERE id=$1`, [id, outcome, detail]);
      } else if (p.kind === 'unclear') {
        outcome = 'needs_clarification'; detail = p.question;
        await ins();
        note = { subject: `Re: ${e.subject}`, text: `I could not safely apply this instruction, so nothing has changed.\n\nQuestion: ${p.question}` };
      } else {
        outcome = 'no_instruction'; detail = 'Authorised sender, but no change to the pilot rules was requested.';
        await ins();
      }
    } catch (err) {
      outcome = 'error'; detail = err instanceof Error ? err.message : String(err);
      await ins();
    }
    if (note) await sendMail(REPORT_TO(), note.subject, note.text, undefined, e.messageId).catch(() => {});
    return { applied, outcome };
  }
  await ins();
  return { applied: false, outcome };
}
