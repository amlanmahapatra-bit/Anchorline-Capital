import { q, withLock, type Row } from './db';
import * as alp from './alpaca';
import { getSettings, kvGet, kvSet, type Settings } from './settings';
import { sizeEntry, decideExit, trimAmount, deadlineFromDays, type PortfolioState } from './risk';
import { ingest, sourceWeights } from './sources';
import { extractSignals, type NewsRow } from './signals';
import { learnFromClosedTrade } from './learning';
import { etDate } from './time';
import { pollInbox } from './mail';
import { maybeSendReport } from './report';

const NEWS_MAX_AGE_H = Number(process.env.NEWS_MAX_AGE_HOURS ?? 20);
const INGEST_EVERY_MIN = Number(process.env.INGEST_EVERY_MIN ?? 25);
const OPEN_DELAY_MIN = 10;   // let the opening auction settle before the first entry
const LAST_ENTRY_BEFORE_CLOSE_MIN = 45;

export interface TickResult { skipped?: boolean; steps: string[] }

/** One autonomous heartbeat. Idempotent: safe to call every few minutes, from any scheduler. */
export async function tick(): Promise<TickResult> {
  const out = await withLock('tick', 240, async () => {
    const steps: string[] = [];
    const log = (m: string) => steps.push(m);

    const clock = await alp.getClock();
    const account = await alp.assertPaperAccount();
    const now = new Date(clock.timestamp);
    const today = etDate(now);

    // 1. Mail first: an instruction from Karthik must apply to everything that follows.
    try { const m = await pollInbox(); log(`mail: ${m.new} new, ${m.applied} instruction(s) applied`); }
    catch (e) { log(`mail error: ${msg(e)}`); }

    const settings = await getSettings();
    await recordSnapshot(account);
    await reconcileOrders(log);

    // 2. Trading happens only in regular hours.
    if (clock.is_open) {
      const minutesToClose = Math.round((+new Date(clock.next_close) - +now) / 60000);
      const sinceOpen = 390 - minutesToClose;
      await manageExits(settings, today, minutesToClose, log);
      if (!settings.paused && sinceOpen >= OPEN_DELAY_MIN && minutesToClose > LAST_ENTRY_BEFORE_CLOSE_MIN) {
        await scanAndEnter(settings, account, today, now, log);
      } else log(settings.paused ? 'paused by instruction' : 'outside the entry window');
    } else log('market closed');

    // 3. The evening report (sends once per trading day, before the open).
    try { const r = await maybeSendReport(now, clock); if (r) log(`report: ${r}`); }
    catch (e) { log(`report error: ${msg(e)}`); }
    return steps;
  });
  return Array.isArray(out) ? { steps: out } : { skipped: true, steps: ['another tick is running'] };
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function recordSnapshot(a: alp.Account) {
  const equity = Number(a.equity), cash = Number(a.cash);
  const positions = await alp.getPositions();
  await q(`INSERT INTO snapshots(equity, cash, positions_value, n_positions) VALUES ($1,$2,$3,$4)`,
    [equity, cash, equity - cash, positions.length]);
}

/** Bring our trade records in line with what Alpaca actually filled. */
async function reconcileOrders(log: (m: string) => void) {
  const trades = await q(`SELECT * FROM trades WHERE status IN ('pending_entry','pending_exit')`);
  const days = await tradingDays(etDate(), 14);
  const settings = await getSettings();
  for (const t of trades) {
    const isEntry = t.status === 'pending_entry';
    const order = await alp.getOrder(isEntry ? t.entry_order_id : t.exit_order_id);
    if (order.status === 'filled') {
      const price = Number(order.filled_avg_price), qty = Number(order.filled_qty), at = order.filled_at ?? new Date().toISOString();
      if (isEntry) {
        const entryDay = etDate(new Date(at));
        await q(`UPDATE trades SET status='open', entry_price=$2, entry_qty=$3, entry_at=$4, deadline_date=$5 WHERE id=$1`,
          [t.id, price, qty, at, deadlineFromDays(days, entryDay, settings.maxHoldTradingDays)]);
        log(`filled buy ${t.symbol} @ ${price}`);
      } else {
        const ret = (price - t.entry_price) / t.entry_price;
        await q(`UPDATE trades SET status='closed', exit_price=$2, exit_qty=$3, exit_at=$4, return_pct=$5, pnl=$6 WHERE id=$1`,
          [t.id, price, qty, at, ret, (price - t.entry_price) * qty]);
        const sources = (t.news as any[]).map((n) => n.source_id);
        await learnFromClosedTrade(sources, ret);
        log(`closed ${t.symbol} ${(ret * 100).toFixed(2)}% (${t.exit_reason})`);
      }
    } else if (['canceled', 'expired', 'rejected'].includes(order.status)) {
      if (isEntry) await q(`UPDATE trades SET status='cancelled' WHERE id=$1`, [t.id]);
      else await q(`UPDATE trades SET status='open', exit_order_id=NULL WHERE id=$1`, [t.id]); // retry the exit next tick
      log(`${isEntry ? 'entry' : 'exit'} order for ${t.symbol} ${order.status}`);
    }
  }
}

async function tradingDays(fromDate: string, span: number): Promise<string[]> {
  const end = new Date(+new Date(fromDate) + span * 86400000).toISOString().slice(0, 10);
  const start = new Date(+new Date(fromDate) - 7 * 86400000).toISOString().slice(0, 10);
  return (await alp.getCalendar(start, end)).map((d) => d.date);
}

async function manageExits(s: Settings, today: string, minutesToClose: number, log: (m: string) => void) {
  const open = await q(`SELECT * FROM trades WHERE status='open'`);
  if (!open.length) return;
  const positions = await alp.getPositions();
  const bySym = new Map(positions.map((p) => [p.symbol, p]));
  const equity = Number((await alp.getAccount()).equity);

  for (const t of open) {
    const pos = bySym.get(t.symbol);
    if (!pos) continue;
    const price = Number(pos.current_price);
    const d = decideExit({ symbol: t.symbol, entryPrice: t.entry_price, deadlineDate: t.deadline_date }, price, s, { etDate: today, minutesToClose });
    if (d.sell) {
      const order = await alp.sellQty(t.symbol, Number(pos.qty), `exit-${t.id}-${Date.now()}`);
      await q(`UPDATE trades SET status='pending_exit', exit_order_id=$2, exit_reason=$3 WHERE id=$1`, [t.id, order.id, d.reason]);
      log(`sell ${t.symbol}: ${d.reason}`);
      continue;
    }
    // Position grew past the cap through price gains: trim back under the limit.
    const trim = trimAmount(Number(pos.market_value), equity, s);
    if (trim > 0) {
      const qty = Math.floor((trim / price) * 1e4) / 1e4;
      if (qty > 0) { await alp.sellQty(t.symbol, qty, `trim-${t.id}-${Date.now()}`); log(`trim ${t.symbol} by $${trim}`); }
    }
  }
}

async function scanAndEnter(s: Settings, account: alp.Account, today: string, now: Date, log: (m: string) => void) {
  const last = await kvGet<{ at: string }>('last_ingest');
  if (last && (+now - +new Date(last.at)) / 60000 < INGEST_EVERY_MIN) { log('news scan not due yet'); return; }
  await kvSet('last_ingest', { at: now.toISOString() });

  const since = new Date(+now - NEWS_MAX_AGE_H * 3600000);
  const ing = await ingest(since);
  log(`ingested ${ing.added} new item(s)${ing.errors.length ? `; feed problems: ${ing.errors.length}` : ''}`);

  const weights = await sourceWeights();
  const pending = (await q<NewsRow & Row>(
    `SELECT id, source_id, title, summary, url, published_at, symbols FROM news_items
     WHERE processed = false AND published_at >= $1 ORDER BY published_at DESC LIMIT 200`, [since.toISOString()],
  )).filter((i) => !weights[i.source_id]?.muted);
  // Trusted sources first, newest first, capped to keep the model call (and its cost) bounded.
  pending.sort((a, b) => (weights[b.source_id]?.weight ?? 1) - (weights[a.source_id]?.weight ?? 1) || +new Date(b.published_at) - +new Date(a.published_at));
  const batch = pending.slice(0, Number(process.env.MAX_ITEMS_PER_SCAN ?? 60));
  if (!batch.length) { await decision(today, null, 'no_news', 'No new unprocessed news since the last scan.'); return; }

  const signals = await extractSignals(batch, s);
  await q(`UPDATE news_items SET processed = true WHERE id = ANY($1::text[])`, [batch.map((b) => b.id)]);
  if (!signals.length) {
    await decision(today, null, 'no_signal', `Reviewed ${batch.length} items; none was a specific, unpriced company event.`);
    log('no actionable signal');
    return;
  }

  const open = await q(`SELECT symbol FROM trades WHERE status IN ('open','pending_entry','pending_exit')`);
  const positions = await alp.getPositions();
  const pendingBuys = await q(`SELECT COALESCE(SUM(entry_notional),0) AS n FROM trades WHERE status='pending_entry'`);
  const startEq = (await q(`SELECT equity FROM snapshots WHERE ts >= (now() - interval '20 hours') ORDER BY ts ASC LIMIT 1`))[0]?.equity;
  const state: PortfolioState = {
    equity: Number(account.equity), cash: Number(account.cash),
    holdings: Object.fromEntries(positions.map((p) => [p.symbol, Number(p.market_value)])),
    pendingBuys: Number(pendingBuys[0].n), openTradeSymbols: new Set(open.map((o) => o.symbol)),
    newTradesToday: Number((await q(`SELECT COUNT(*)::int AS n FROM trades WHERE session_date=$1 AND status<>'cancelled'`, [today]))[0].n),
    dayStartEquity: Number(account.last_equity) || Number(startEq) || Number(account.equity),
  };
  const snaps = await alp.getSnapshots(signals.map((x) => x.symbol));
  const byId = new Map(batch.map((b) => [b.id, b]));

  const scored = signals.map((sig) => {
    const srcs = sig.itemIds.map((id) => byId.get(id)!.source_id);
    const best = Math.max(...srcs.map((x) => weights[x]?.weight ?? 1));
    const corroboration = Math.min(0.1, (new Set(srcs).size - 1) * 0.05);
    return { sig, srcs, score: Math.min(1, sig.confidence * best + corroboration) };
  }).sort((a, b) => b.score - a.score);

  for (const { sig, srcs, score } of scored) {
    const news = sig.itemIds.map((id) => {
      const n = byId.get(id)!;
      return { id: n.id, source_id: n.source_id, title: n.title, url: n.url, published_at: n.published_at };
    });
    const snap = snaps[sig.symbol];
    const dayChange = snap?.prevClose ? snap.price / snap.prevClose - 1 : null;
    let verdict = snap ? sizeEntry({ symbol: sig.symbol, score, dayChangePct: dayChange }, s, state) : { ok: false as const, reason: 'No live price available.' };
    if (verdict.ok) {
      try {
        const asset = await alp.getAsset(sig.symbol);
        if (!asset.tradable || !asset.fractionable) verdict = { ok: false, reason: `${sig.symbol} is not tradable in fractional amounts.` };
      } catch { verdict = { ok: false, reason: 'Could not verify the asset is tradable.' }; }
    }
    if (!verdict.ok) { await decision(today, sig.symbol, 'skip', verdict.reason, score, news); log(`skip ${sig.symbol}: ${verdict.reason}`); continue; }

    const row = (await q(
      `INSERT INTO trades(symbol, status, session_date, entry_notional, thesis, event_type, confidence, score, news)
       VALUES ($1,'pending_entry',$2,$3,$4,$5,$6,$7,$8::jsonb) RETURNING id`,
      [sig.symbol, today, verdict.notional, sig.thesis, sig.event_type, sig.confidence, score, JSON.stringify(news)],
    ))[0];
    try {
      const order = await alp.buyNotional(sig.symbol, verdict.notional, `entry-${row.id}`);
      await q(`UPDATE trades SET entry_order_id=$2 WHERE id=$1`, [row.id, order.id]);
      await decision(today, sig.symbol, 'buy', `Bought $${verdict.notional.toFixed(2)}: ${sig.thesis}`, score, news);
      state.cash -= verdict.notional; state.pendingBuys += verdict.notional; state.newTradesToday++;
      state.openTradeSymbols.add(sig.symbol);
      log(`buy ${sig.symbol} $${verdict.notional} (score ${score.toFixed(2)})`);
    } catch (e) {
      await q(`UPDATE trades SET status='cancelled' WHERE id=$1`, [row.id]);
      await decision(today, sig.symbol, 'skip', `Order failed: ${msg(e)}`, score, news);
      log(`order failed ${sig.symbol}: ${msg(e)}`);
    }
  }
}

async function decision(session: string, symbol: string | null, action: string, reason: string, score: number | null = null, news: unknown[] = []) {
  await q(`INSERT INTO decisions(session_date, symbol, action, reason, score, news) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [session, symbol, action, reason, score, JSON.stringify(news)]);
}

