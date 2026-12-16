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

export function renderText(d: ReportData): string {
  const L: string[] = [];
  L.push(`Anchorline Capital – pre-market report for ${d.sessionDate}`);
  L.push('');
  L.push(`PORTFOLIO: ${usd(d.equity)} (${pct(d.equity / START_CAPITAL - 1)} since start, ${pct(d.equity / d.prevEquity - 1)} vs last close). Cash ${usd(d.cash)}.`);
  L.push('');
  if (!d.bought.length && !d.sold.length) {
    L.push('WHAT WAS DONE: Nothing. No trades were placed.');
    L.push(...(d.noTradeReasons.length ? d.noTradeReasons.map((r) => `  - ${r}`) : ['  - No news met the bar since the last report.']));
  } else {
    if (d.bought.length) {
      L.push('BOUGHT:');
      for (const t of d.bought) L.push(` * ${t.symbol} ${usd(t.entry_notional)} – ${t.thesis}\n   Confidence ${(t.confidence * 100).toFixed(0)}%, score ${Number(t.score).toFixed(2)}. News:\n${links(t)}`);
    }
    if (d.sold.length) {
      L.push('SOLD:');
      for (const t of d.sold) L.push(` * ${t.symbol} ${pct(t.return_pct ?? 0)} (${usd(t.pnl ?? 0)}) – ${t.exit_reason}. Bought because: ${t.thesis}`);
    }
  }
  if (d.skips.length) {
    L.push('', 'CONSIDERED BUT NOT TRADED:');
    for (const s of d.skips) L.push(` * ${s.symbol}: ${s.reason}`);
  }
  L.push('', 'OPEN POSITIONS:');
  if (!d.open.length) L.push(' None.');
  for (const t of d.open) L.push(` * ${t.symbol} entered ${t.session_date} at ${usd(t.entry_price ?? 0)}; must be sold by ${t.deadline_date ?? 'TBD'}. Reason: ${t.thesis}`);
  if (d.closedEarlier.length) {
    L.push('', 'EARLIER TRADES NOW CLOSED:');
    for (const t of d.closedEarlier) L.push(` * ${t.symbol} ${pct(t.return_pct ?? 0)} (${usd(t.pnl ?? 0)}) – ${t.exit_reason}`);
  }
  L.push('', 'INSTRUCTIONS & EMAIL:');
  if (!d.settingsChanges.length && !d.emails.length) L.push(' No new emails.');
  for (const c of d.settingsChanges) L.push(` * Applied from your email: ${c.note}`);
  for (const e of d.emails.filter((x) => x.outcome !== 'applied')) {
    L.push(` * ${e.authorised ? 'From you' : 'From ' + e.from + ' (not authorised, ignored)'}: "${e.subject}" – ${e.outcome}${e.detail ? ': ' + e.detail : ''}`);
  }
  L.push('', `COST: AI usage since the last report ${usd(d.llmCostSince)}.`);
  L.push('', 'SOURCE TRUST (learned from closed trades):');
  for (const s of d.sources) L.push(` * ${s.name}: ${(s.trust * 100).toFixed(0)}% (${s.wins}/${s.n_trades} winning trades)`);
  L.push('', 'Paper-trading pilot. Nothing here is investment advice.');
  return L.join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function renderHtml(text: string): string {
  const body = esc(text).replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1">$1</a>');
  return `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1a1a1a"><pre style="font-family:inherit;white-space:pre-wrap">${body}</pre></div>`;
}

export async function buildReport(sessionDate: string, account: alp.Account): Promise<ReportData> {
  const last = (await q(`SELECT sent_at FROM reports ORDER BY sent_at DESC LIMIT 1`))[0]?.sent_at;
  const since = new Date(last ?? Date.now() - 4 * 86400000).toISOString();
  const bought = await q(`SELECT * FROM trades WHERE entry_at >= $1 OR (created_at >= $1 AND status IN ('pending_entry'))`, [since]);
  const sold = await q(`SELECT * FROM trades WHERE status='closed' AND exit_at >= $1`, [since]);
  const decisions = await q(`SELECT symbol, action, reason FROM decisions WHERE ts >= $1 ORDER BY ts`, [since]);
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
  const text = renderText(data);
  const subject = `Anchorline pilot – pre-market report ${today} (${data.bought.length} bought, ${data.sold.length} sold)`;
  let delivered = true, error: string | null = null;
  try { await sendMail(REPORT_TO(), subject, text, renderHtml(text)); }
  catch (e) { delivered = false; error = e instanceof Error ? e.message : String(e); }
  await q(
    `INSERT INTO reports(session_date, subject, body_text, delivered, error) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (session_date) DO UPDATE SET sent_at = now(), subject = EXCLUDED.subject, body_text = EXCLUDED.body_text, delivered = EXCLUDED.delivered, error = EXCLUDED.error`,
    [today, subject, text, delivered, error],
  );
  if (!delivered) throw new Error(`report not delivered: ${error}`);
  return `sent for ${today} at ${fmtIST(now)}`;
}
