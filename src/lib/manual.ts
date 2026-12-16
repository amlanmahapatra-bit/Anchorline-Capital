import { timingSafeEqual } from 'node:crypto';
import { q } from './db';
import * as alp from './alpaca';
import { getSettings } from './settings';
import { sizeEntry, type PortfolioState } from './risk';
import { etDate } from './time';

/**
 * Karthik's manual paper trade on a fund. It goes through exactly the same gate as the automatic desk
 * (position cap, cash reserve, daily limits, one position per symbol, exclusions) and through the same
 * paper-only Alpaca client. The trade row is picked up by the normal engine: it is reconciled on fill,
 * given the 3-trading-day deadline and sold automatically, so every guardrail of the brief still holds.
 */
export const MANUAL_FUNDS = ['SPY', 'QQQ', 'DIA', 'IWM', 'VTI', 'VOO', 'XLK', 'XLF', 'XLV', 'GLD', 'TLT', 'INDA'];

export interface ManualInput { symbol: string; notional: number; thesis: string; newsTitle: string; newsUrl: string; pin: string }
export type ManualResult = { ok: true; message: string } | { ok: false; error: string };

export function pinOk(given: string): boolean | 'unset' {
  const want = process.env.TRADE_PIN;
  if (!want) return 'unset';
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function placeManualTrade(i: ManualInput): Promise<ManualResult> {
  const ok = pinOk(i.pin);
  if (ok === 'unset') return { ok: false, error: 'Trading is locked: the TRADE_PIN setting has not been added to the deployment.' };
  if (!ok) return { ok: false, error: 'Wrong PIN.' };

  const symbol = i.symbol.trim().toUpperCase();
  if (!MANUAL_FUNDS.includes(symbol)) return { ok: false, error: `${symbol} is not on the fund list.` };
  if (!Number.isFinite(i.notional) || i.notional < 50) return { ok: false, error: 'The amount must be at least $50.' };
  const thesis = i.thesis.trim();
  if (thesis.length < 40) return { ok: false, error: 'Write the reason in at least a couple of full sentences (40+ characters): every trade needs a checkable reason.' };
  const newsTitle = i.newsTitle.trim();
  let url: URL;
  try { url = new URL(i.newsUrl.trim()); if (!/^https?:$/.test(url.protocol)) throw 0; } catch { return { ok: false, error: 'Pick or paste the news item (a link) that this trade is based on.' }; }
  if (!newsTitle) return { ok: false, error: 'Pick or paste the news headline this trade is based on.' };

  const s = await getSettings();
  const account = await alp.assertPaperAccount();
  const today = etDate();
  const open = await q(`SELECT symbol FROM trades WHERE status IN ('open','pending_entry','pending_exit')`);
  const positions = await alp.getPositions();
  const pend = await q(`SELECT COALESCE(SUM(entry_notional),0) AS n FROM trades WHERE status='pending_entry'`);
  const startEq = (await q(`SELECT equity FROM snapshots WHERE ts >= (now() - interval '20 hours') ORDER BY ts ASC LIMIT 1`))[0]?.equity;
  const state: PortfolioState = {
    equity: Number(account.equity), cash: Number(account.cash),
    holdings: Object.fromEntries(positions.map((p) => [p.symbol, Number(p.market_value)])),
    pendingBuys: Number(pend[0].n), openTradeSymbols: new Set(open.map((o) => o.symbol as string)),
    newTradesToday: Number((await q(`SELECT COUNT(*)::int AS n FROM trades WHERE session_date=$1 AND status<>'cancelled'`, [today]))[0].n),
    dayStartEquity: Number(account.last_equity) || Number(startEq) || Number(account.equity),
  };
  const verdict = sizeEntry({ symbol, score: Math.max(0.9, s.minScore), dayChangePct: null }, s, state);
  if (!verdict.ok) {
    await q(`INSERT INTO decisions(session_date, symbol, action, reason, news) VALUES ($1,$2,'skip',$3,'[]')`, [today, symbol, `Manual order refused: ${verdict.reason}`]);
    return { ok: false, error: verdict.reason };
  }
  try {
    const asset = await alp.getAsset(symbol);
    if (!asset.tradable || !asset.fractionable) return { ok: false, error: `${symbol} is not tradable in fractional amounts.` };
  } catch { return { ok: false, error: 'Could not verify the fund is tradable.' }; }

  const notional = Math.floor(Math.min(i.notional, verdict.notional) * 100) / 100;
  const news = [{ id: 'manual', source_id: 'karthik-manual', title: newsTitle, url: url.toString(), published_at: new Date().toISOString() }];
  const text = `Manual order by Karthik: ${thesis}`;
  const row = (await q(
    `INSERT INTO trades(symbol, status, session_date, entry_notional, thesis, event_type, confidence, score, news)
     VALUES ($1,'pending_entry',$2,$3,$4,'manual',1,1,$5::jsonb) RETURNING id`, [symbol, today, notional, text, JSON.stringify(news)],
  ))[0];
  try {
    const order = await alp.buyNotional(symbol, notional, `entry-${row.id}`);
    await q(`UPDATE trades SET entry_order_id=$2 WHERE id=$1`, [row.id, order.id]);
    await q(`INSERT INTO decisions(session_date, symbol, action, reason, score, news) VALUES ($1,$2,'buy',$3,1,$4::jsonb)`,
      [today, symbol, `Bought $${notional.toFixed(2)} (manual): ${thesis}`, JSON.stringify(news)]);
  } catch (e) {
    await q(`UPDATE trades SET status='cancelled' WHERE id=$1`, [row.id]);
    return { ok: false, error: `The paper broker refused the order: ${e instanceof Error ? e.message : String(e)}` };
  }
  const cut = notional < i.notional ? ` (reduced from $${i.notional.toFixed(2)} to stay within the limits)` : '';
  return { ok: true, message: `Paper order placed: $${notional.toFixed(2)} of ${symbol}${cut}. It will be sold automatically by its 3-trading-day deadline, or earlier at the stop or target.` };
}
