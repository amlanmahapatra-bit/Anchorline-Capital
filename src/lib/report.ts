import { q } from './db';
import * as alp from './alpaca';
import { getSettings, type Settings } from './settings';
import { sendMail, REPORT_TO } from './mail';
import { etDate, etMinutes, fmtIST } from './time';
import { trustOf } from './learning';
import { pageImage } from './market';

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
const line = (label: string, text: string): Line => ({ text: `${label} ${text}`, html: `<b style="color:#f1f4f2">${esc(label)}</b> ${esc(text)}` });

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
    const html = items.slice(0, 3).map((i) => `${esc(i.sym)}: <a href="${esc(i.n.url)}" style="color:#7ae8b8">${esc(trunc(i.n.title, 90))}</a> (${esc(String(i.n.source_id))})`).join(' | ');
    out.push({ text: `News: ${text}`, html: `<b style="color:#f1f4f2">News:</b> ${html}` });
  } else out.push(line('News:', 'No qualifying news item behind any trade today.'));

  // 4. Where we stand
  const next = d.open.map((t) => t.deadline_date).filter(Boolean).sort()[0];
  const rule = d.settingsChanges.length ? ` Rule change applied: ${trunc(d.settingsChanges[d.settingsChanges.length - 1].note, 80)}.` : '';
  out.push(line('Portfolio:', `${usd(d.equity)} (${pct(d.equity / START_CAPITAL - 1)} since start), ${d.open.length} open position(s)${next ? `, next sell-by ${next}` : ''}.${rule}`));
  return out;
}

export const renderText = (d: ReportData) => reportLines(d).map((l) => l.text).join('\n');
export const SITE = () => (process.env.PUBLIC_URL ?? 'https://anchorline-capital-one.vercel.app').replace(/\/$/, '');
/** Picture for a news link (og:image), looked up when the report is built. */
export type NewsImages = Record<string, string | undefined>;

export function reportKind(d: ReportData): 'changes' | 'quiet' { return d.bought.length || d.sold.length ? 'changes' : 'quiet'; }

/** Different subject line for a day with trades and a day without. */
export function reportSubject(d: ReportData): string {
  const day = new Date(d.sessionDate + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  if (reportKind(d) === 'quiet') return `Anchorline Capital · ${day} · QUIET DAY: no trades, and here is why`;
  const b = d.bought.map((t) => t.symbol), s = d.sold.map((t) => t.symbol);
  return `Anchorline Capital · ${day} · TRADES MADE: ${[b.length ? `bought ${b.join(', ')}` : '', s.length ? `sold ${s.join(', ')}` : ''].filter(Boolean).join(' · ')}`;
}

const chip = (label: string, bg: string, fg = '#06150f') => `<span style="display:inline-block;background:${bg};color:${fg};font-weight:700;font-size:11px;letter-spacing:.06em;padding:3px 9px;border-radius:999px">${label}</span>`;
const tile = (k: string, v: string, c = '#f1f4f2') => `<td width="33%" style="padding:6px"><div style="background:#161b1a;border:1px solid #232b29;border-radius:14px;padding:12px 14px"><div style="font-size:11px;color:#8a9390;text-transform:uppercase;letter-spacing:.06em">${k}</div><div style="font-size:20px;font-weight:700;color:${c};margin-top:4px">${v}</div></div></td>`;

/** Graphical HTML email: banner, stat tiles, trade cards with bars, news with pictures, live chart. All in the mail body. */
export function renderHtml(d: ReportData, imgs: NewsImages = {}): string {
  const kind = reportKind(d), site = SITE();
  const lines = reportLines(d);
  const up = d.equity >= START_CAPITAL;
  const banner = kind === 'changes'
    ? `<div style="background:linear-gradient(135deg,#2f9a73,#1d6b52);padding:18px 22px;color:#fff"><div style="font-size:12px;letter-spacing:.12em;opacity:.85">TRADES MADE</div><div style="font-size:24px;font-weight:700;margin-top:2px">📈 ${d.bought.length} bought · ${d.sold.length} sold</div></div>`
    : `<div style="background:linear-gradient(135deg,#8a6a2b,#5b4519);padding:18px 22px;color:#fff"><div style="font-size:12px;letter-spacing:.12em;opacity:.85">QUIET DAY</div><div style="font-size:24px;font-weight:700;margin-top:2px">😴 No trades today</div></div>`;
  const tiles = `<table width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0"><tr>${tile('Portfolio', usd(d.equity))}${tile('Since start', pct(d.equity / START_CAPITAL - 1), up ? '#3ddc97' : '#ef5a5f')}${tile('Open positions', String(d.open.length))}</tr></table>`;

  const maxAbs = Math.max(1, ...d.sold.map((t) => Math.abs(t.return_pct ?? 0)));
  const cards = [
    ...d.bought.map((t) => `<tr><td style="padding:12px 0;border-top:1px solid #232b29"><div>${chip('BUY', '#3ddc97')} <b style="font-size:16px;color:#f1f4f2">&nbsp;${esc(t.symbol)}</b> <span style="color:#8a9390">&nbsp;${usd(t.entry_notional)}</span></div><div style="color:#c9d1ce;margin-top:6px;font-size:13px">${esc(trunc(String(t.thesis).replace(/^Manual order by Karthik: /, ''), 160))}</div></td></tr>`),
    ...d.sold.map((t) => { const r = t.return_pct ?? 0, w = Math.max(6, Math.round((Math.abs(r) / maxAbs) * 100)); return `<tr><td style="padding:12px 0;border-top:1px solid #232b29"><div>${chip('SELL', r >= 0 ? '#e0b45a' : '#ef5a5f')} <b style="font-size:16px;color:#f1f4f2">&nbsp;${esc(t.symbol)}</b> <span style="color:${r >= 0 ? '#3ddc97' : '#ef5a5f'};font-weight:700">&nbsp;${pct(r)} (${usd(t.pnl ?? 0)})</span></div><table cellpadding="0" cellspacing="0" width="100%" style="margin-top:8px"><tr><td style="background:#232b29;border-radius:6px;height:8px"><div style="width:${w}%;background:${r >= 0 ? '#3ddc97' : '#ef5a5f'};height:8px;border-radius:6px"></div></td></tr></table><div style="color:#c9d1ce;margin-top:6px;font-size:13px">${esc(trunc(t.exit_reason ?? 'exit rule triggered', 90))}</div></td></tr>`; }),
  ].join('');
  const cardsBlock = cards ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">${cards}</table>` : `<div style="margin:10px 0;color:#c9d1ce;font-size:14px">Nothing bought or sold. ${esc(lines[1].text.replace(/^Why: /, ''))}</div>`;

  const news: { sym: string; n: any }[] = [];
  for (const t of d.bought) { const n = (t.news as any[] | undefined)?.[0]; if (n) news.push({ sym: t.symbol, n }); }
  if (!news.length) for (const x of d.skips) { const n = (x.news as any[] | undefined)?.[0]; if (n && news.length < 2) news.push({ sym: x.symbol, n }); }
  const newsBlock = news.slice(0, 3).map(({ sym, n }) => {
    const img = imgs[n.url];
    return `<tr><td style="padding:10px 0;border-top:1px solid #232b29"><table cellpadding="0" cellspacing="0" width="100%"><tr>${img ? `<td width="120" valign="top" style="padding-right:12px"><a href="${esc(n.url)}"><img src="${esc(img)}" width="120" height="80" alt="" style="display:block;width:120px;height:80px;object-fit:cover;border-radius:10px;background:#232b29"></a></td>` : ''}<td valign="top"><div style="font-size:11px;color:#8a9390">${esc(sym)} · ${esc(String(n.source_id))}</div><a href="${esc(n.url)}" style="color:#7ae8b8;font-size:14px;font-weight:600;text-decoration:none">${esc(trunc(n.title, 110))}</a></td></tr></table></td></tr>`;
  }).join('');

  return `<div style="background:#0b0f0e;padding:16px"><table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#0f1413;border-radius:18px;overflow:hidden;font-family:system-ui,Segoe UI,Arial,sans-serif;color:#f1f4f2">
<tr><td style="padding:16px 22px"><table width="100%" cellpadding="0" cellspacing="0"><tr><td width="44"><img src="${site}/email/logo.png" width="40" height="40" alt="" style="display:block;border-radius:10px"></td><td style="font-size:17px;font-weight:700;color:#f1f4f2">Anchorline Capital</td><td align="right" style="color:#8a9390;font-size:12px">Pre-market report<br>${esc(d.sessionDate)}</td></tr></table></td></tr>
<tr><td>${banner}</td></tr>
<tr><td style="padding:8px 16px">${tiles}</td></tr>
<tr><td style="padding:0 22px">${cardsBlock}</td></tr>
${newsBlock ? `<tr><td style="padding:14px 22px 0"><div style="font-size:12px;letter-spacing:.08em;color:#8a9390;text-transform:uppercase">The news behind it</div><table width="100%" cellpadding="0" cellspacing="0">${newsBlock}</table></td></tr>` : ''}
<tr><td style="padding:14px 22px 0"><img src="${site}/api/email/chart?d=${esc(d.sessionDate)}" width="556" alt="Portfolio value chart" style="display:block;width:100%;max-width:556px;border-radius:14px"></td></tr>
<tr><td style="padding:16px 22px"><div style="background:#161b1a;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.6;color:#c9d1ce">${lines.map((l) => `<div>${l.html}</div>`).join('')}</div></td></tr>
<tr><td align="center" style="padding:6px 22px 20px"><a href="${site}/karthik" style="display:inline-block;background:linear-gradient(155deg,#58c79d,#2f9a73 55%,#237a5b);color:#04160f;font-weight:700;text-decoration:none;padding:11px 26px;border-radius:999px">Open the live dashboard</a><div style="color:#6d7773;font-size:11px;margin-top:12px">Simulated funds · learning exercise, not investment advice.</div></td></tr>
</table></div>`;
}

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
  const text = renderText(data);
  const urls = [...data.bought, ...data.skips].map((t: any) => (t.news as any[] | undefined)?.[0]?.url).filter(Boolean).slice(0, 3) as string[];
  const imgs: NewsImages = {};
  await Promise.all(urls.map(async (u) => { imgs[u] = await pageImage(u); }));
  const html = renderHtml(data, imgs);
  const subject = reportSubject(data);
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
