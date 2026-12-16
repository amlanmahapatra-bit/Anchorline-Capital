import { q } from './db';
import * as alp from './alpaca';
import { getSettings, type Settings } from './settings';
import { sendMail, REPORT_TO } from './mail';
import { etDate, etMinutes, fmtIST } from './time';
import { trustOf } from './learning';

/** 7:00 pm IST == 08:30 US Eastern in winter: an hour before the open at 9:30 ET (8:00 pm IST). */
const REPORT_AT_ET_MIN = Number(process.env.REPORT_AT_ET_MIN ?? 8 * 60 + 30);
const START_CAPITAL = Number(process.env.START_CAPITAL ?? 100000);

export interface ReportData {
  sessionDate: string;
  equity: number; cash: number; prevEquity: number;
  bought: any[]; sold: any[]; closedEarlier: any[]; open: any[];
  skips: any[]; noTradeReasons: string[];
  emails: any[]; settingsChanges: any[];
  llmCostSince: number; settings: Settings;
  sources: { name: string; n_trades: number; wins: number; trust: number }[];
}

const usd = (n: number) => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number) => (n >= 0 ? '+' : '') + (n * 100).toFixed(2) + '%';
const links = (t: any) => (t.news as any[]).map((n) => `   - ${n.title} (${n.source_id}) ${n.url}`).join('\n');

const trunc = (s: string, n: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
interface Line { text: string; html: string }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const line = (label: string, text: string): Line => ({ text: `${label} ${text}`, html: `<b>${esc(label)}</b> ${esc(text)}` });

/** The report is four short lines, written in the mail itself: what changed, why, which news, where we stand. */
export function reportLines(d: ReportData): Line[] {
  const out: Line[] = [];
  const first = (t: any) => (t.news as any[] | undefined)?.[0];

  // 1. What changed
  const parts: string[] = [];
  if (d.bought.length) parts.push(`Bought ${d.bought.map((t) => `${t.symbol} ${usd(t.entry_notional)}`).join(', ')}.`);
  if (d.sold.length) parts.push(`Sold ${d.sold.map((t) => `${t.symbol} ${pct(t.return_pct ?? 0)} (${usd(t.pnl ?? 0)}, ${trunc(t.exit_reason ?? 'closed', 40)})`).join(', ')}.`);
  out.push(parts.length ? line('Changes:', parts.join(' ')) : line('Changes:', 'None. Nothing was bought or sold.'));

  // 2. Why
  if (d.bought.length || d.sold.length) {
    const why = [
      ...d.bought.map((t) => `${t.symbol}: ${trunc(String(t.thesis).replace(/^Manual order by Karthik: /, ''), 120)}`),
      ...d.sold.map((t) => `${t.symbol} sold because ${trunc(t.exit_reason ?? 'its exit rule triggered', 60)}`),
    ];
    out.push(line('Why:', why.join(' | ')));
  } else {
    const why = d.noTradeReasons.length ? d.noTradeReasons.map((r) => trunc(r, 140))
      : d.skips.length ? d.skips.slice(0, 2).map((x) => `${x.symbol} skipped: ${trunc(x.reason, 100)}`)
      : ['No news met the bar since the last report.'];
    out.push(line('Why:', why.join(' | ')));
  }

  // 3. News, with links
  const items: { sym: string; n: any }[] = [];
  for (const t of d.bought) { const n = first(t); if (n) items.push({ sym: t.symbol, n }); }
  if (!items.length) for (const x of d.skips) { const n = (x.news as any[] | undefined)?.[0]; if (n && items.length < 2) items.push({ sym: x.symbol, n }); }
  if (items.length) {
    const text = items.slice(0, 3).map((i) => `${i.sym}: “${trunc(i.n.title, 90)}” (${i.n.source_id}) ${i.n.url}`).join(' | ');
    const html = items.slice(0, 3).map((i) => `${esc(i.sym)}: <a href="${esc(i.n.url)}">${esc(trunc(i.n.title, 90))}</a> (${esc(String(i.n.source_id))})`).join(' | ');
    out.push({ text: `News: ${text}`, html: `<b>News:</b> ${html}` });
  } else out.push(line('News:', 'No qualifying news item behind any trade today.'));

  // 4. Where we stand
  const next = d.open.map((t) => t.deadline_date).filter(Boolean).sort()[0];
  const rule = d.settingsChanges.length ? ` Rule change applied: ${trunc(d.settingsChanges[d.settingsChanges.length - 1].note, 80)}.` : '';
  out.push(line('Portfolio:', `${usd(d.equity)} (${pct(d.equity / START_CAPITAL - 1)} since start), ${d.open.length} open position(s)${next ? `, next sell-by ${next}` : ''}.${rule}`));
  return out;
}

export const renderText = (d: ReportData) => reportLines(d).map((l) => l.text).join('\n');
export const renderHtml = (d: ReportData) =>
  `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1a1a1a">${reportLines(d).map((l) => `<div style="margin:0 0 8px">${l.html}</div>`).join('')}</div>`;

export async function buildReport(sessionDate: string, account: alp.Account): Promise<ReportData> {
  const last = (await q(`SELECT sent_at FROM reports ORDER BY sent_at DESC LIMIT 1`))[0]?.sent_at;
  const since = new Date(last ?? Date.now() - 4 * 86400000).toISOString();
  const bought = await q(`SELECT * FROM trades WHERE entry_at >= $1 OR (created_at >= $1 AND status IN ('pending_entry'))`, [since]);
  const sold = await q(`SELECT * FROM trades WHERE status='closed' AND exit_at >= $1`, [since]);
  const decisions = await q(`SELECT symbol, action, reason, news FROM decisions WHERE ts >= $1 ORDER BY ts`, [since]);
  const srcs = await q(`SELECT name, n_trades, wins, sum_return FROM sources ORDER BY name`);
  const costs = await q(`SELECT COALESCE(SUM(cost_usd),0) AS c FROM llm_calls WHERE ts >= $1`, [since]);
  return {
    sessionDate, equity: Number(account.equity), cash: Number(account.cash), prevEquity: Number(account.last_equity) || Number(account.equity),
    bought, sold,
    closedEarlier: [], // everything closed in the window is already in `sold`
    open: await q(`SELECT * FROM trades WHERE status IN ('open','pending_exit','pending_entry') ORDER BY created_at`),
    skips: decisions.filter((x) => x.action === 'skip' && x.symbol),
    noTradeReasons: Array.from(new Set(decisions.filter((x) => ['no_news', 'no_signal'].includes(x.action)).map((x) => x.reason))),
    emails: await q(`SELECT from_addr AS "from", subject, authorised, outcome, detail FROM emails_in WHERE received_at >= $1 ORDER BY received_at`, [since]),
    settingsChanges: await q(`SELECT note FROM settings_log WHERE ts >= $1 ORDER BY ts`, [since]),
    llmCostSince: Number(costs[0].c), settings: await getSettings(),
    sources: srcs.map((s) => ({ name: s.name, n_trades: s.n_trades, wins: s.wins, trust: trustOf(s as any) })),
  };
}

/** Sends at most one report per trading day, in the hour before the US open. Returns a status string if it acted. */
export async function maybeSendReport(now: Date, _clock: alp.Clock): Promise<string | null> {
  const today = etDate(now);
  if (etMinutes(now) < REPORT_AT_ET_MIN) return null;
  const cal = await alp.getCalendar(today, today);
  if (!cal.length) return null; // not a trading day
  const sent = await q(`SELECT delivered FROM reports WHERE session_date = $1`, [today]);
  if (sent.length && sent[0].delivered) return null;

  const account = await alp.getAccount();
  const data = await buildReport(today, account);
  const text = renderText(data), html = renderHtml(data);
  const subject = `Anchorline Capital – pre-market report ${today}: ${data.bought.length || data.sold.length ? `bought ${data.bought.length}, sold ${data.sold.length}` : 'no changes'}`;
  let delivered = true, error: string | null = null;
  try { await sendMail(REPORT_TO(), subject, text, html); }
  catch (e) { delivered = false; error = e instanceof Error ? e.message : String(e); }
  await q(
    `INSERT INTO reports(session_date, subject, body_text, delivered, error) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (session_date) DO UPDATE SET sent_at = now(), subject = EXCLUDED.subject, body_text = EXCLUDED.body_text, delivered = EXCLUDED.delivered, error = EXCLUDED.error`,
    [today, subject, text, delivered, error],
  );
  if (!delivered) throw new Error(`report not delivered: ${error}`);
  return `sent for ${today} at ${fmtIST(now)}`;
}
