import { q, type Row } from './db';
import { trustOf } from './learning';
import { getSettings } from './settings';

export async function overview() {
  const snaps = (await q(`SELECT ts, equity, cash FROM snapshots ORDER BY ts ASC`)) as { ts: string; equity: number; cash: number }[];
  const latest = snaps[snaps.length - 1];
  const trades = await q(`SELECT * FROM trades WHERE status <> 'cancelled' ORDER BY created_at DESC`);
  const closed = trades.filter((t) => t.status === 'closed');
  const wins = closed.filter((t) => (t.return_pct ?? 0) > 0).length;
  return {
    snaps, latest, trades, closed, open: trades.filter((t) => ['open', 'pending_entry', 'pending_exit'].includes(t.status)),
    wins, settings: await getSettings(),
    realised: closed.reduce((a, t) => a + (t.pnl ?? 0), 0),
  };
}

export async function costsByDay() {
  const rows = await q(`SELECT day, SUM(cost_usd) AS cost, COUNT(*)::int AS calls, SUM(COALESCE(prompt_tokens,0)+COALESCE(completion_tokens,0))::int AS tokens FROM llm_calls GROUP BY day ORDER BY day DESC`);
  const infra = Number(process.env.INFRA_COST_PER_DAY_USD ?? 0);
  return rows.map((r) => ({ day: r.day as string, llm: Number(r.cost), calls: r.calls as number, tokens: r.tokens as number, infra, total: Number(r.cost) + infra }));
}

export const recentDecisions = () => q(`SELECT * FROM decisions ORDER BY ts DESC LIMIT 60`);
export const recentEmails = () => q(`SELECT id, received_at, from_addr, subject, authorised, outcome, detail FROM emails_in ORDER BY received_at DESC LIMIT 30`);
export const settingsLog = () => q(`SELECT ts, changes, note FROM settings_log ORDER BY ts DESC LIMIT 20`);
export const reportsSent = () => q(`SELECT session_date, sent_at, subject, delivered, error FROM reports ORDER BY session_date DESC LIMIT 10`);
export async function sourceTable() {
  const rows = await q(`SELECT * FROM sources ORDER BY name`);
  return rows.map((s) => ({ ...(s as Row), trust: trustOf(s as any) })) as (Row & { trust: number })[];
}
