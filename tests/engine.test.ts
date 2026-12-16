import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { useMemoryDb } from './helpers';

const h = vi.hoisted(() => ({
  clock: { is_open: true, timestamp: '2026-12-14T15:30:00Z', next_open: '', next_close: '2026-12-14T21:00:00Z' },
  account: { equity: '100000', cash: '100000', last_equity: '100000', status: 'ACTIVE', trading_blocked: false, account_blocked: false },
  positions: [] as any[],
  orders: {} as Record<string, any>,
  placed: [] as any[],
  news: [] as any[],
  llm: (() => ({ signals: [] })) as (purpose: string, user: string) => any,
  sent: [] as any[],
  prevClose: 198,
}));

vi.mock('../src/lib/alpaca', () => ({
  getClock: async () => h.clock,
  getAccount: async () => h.account,
  assertPaperAccount: async () => h.account,
  getPositions: async () => h.positions,
  getOrder: async (id: string) => h.orders[id],
  getCalendar: async (s: string, e: string) => ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21'].filter((d) => d >= s && d <= e).map((date) => ({ date, open: '09:30', close: '16:00' })),
  getAsset: async () => ({ tradable: true, fractionable: true, status: 'active' }),
  getSnapshots: async (syms: string[]) => Object.fromEntries(syms.map((s) => [s, { price: 200, prevClose: h.prevClose }])),
  getNews: async () => h.news,
  buyNotional: async (symbol: string, notional: number, cid: string) => { const o = { id: 'o' + (h.placed.length + 1), symbol, side: 'buy', notional, cid, status: 'new' }; h.placed.push(o); h.orders[o.id] = o; return o; },
  sellQty: async (symbol: string, qty: number, cid: string) => { const o = { id: 'o' + (h.placed.length + 1), symbol, side: 'sell', qty, cid, status: 'new' }; h.placed.push(o); h.orders[o.id] = o; return o; },
}));
vi.mock('../src/lib/llm', () => ({ askJSON: async (p: string, _s: string, u: string) => h.llm(p, u), MODEL: () => 'test' }));
vi.mock('../src/lib/mail', () => ({
  pollInbox: async () => ({ new: 0, applied: 0 }),
  sendMail: async (to: string, subject: string, text: string) => { h.sent.push({ to, subject, text }); },
  REPORT_TO: () => 'squad_1@pg27.mesaschool.co',
  KARTHIK: () => 'squad_1@pg27.mesaschool.co',
}));

import { tick } from '../src/lib/engine';
import { q } from '../src/lib/db';
import { itemId } from '../src/lib/sources';

const URL1 = 'https://news.test/aapl-beats';
const fill = (id: string, price: number, qty: number, at: string) => { Object.assign(h.orders[id], { status: 'filled', filled_avg_price: String(price), filled_qty: String(qty), filled_at: at }); };

beforeAll(async () => {
  await useMemoryDb();
  process.env.REPORT_AT_ET_MIN = '510';
  vi.stubGlobal('fetch', async () => { throw new Error('offline'); }); // RSS feeds fail soft
});

describe('autonomous trade lifecycle', () => {
  it('buys on a news signal, respects the 10% cap, then sells by the deadline and learns', async () => {
    h.news = [{ id: 1, headline: 'Apple raises guidance after record iPhone quarter', summary: 'Apple lifted its outlook.', url: URL1, source: 'x', created_at: '2026-12-14T14:50:00Z', symbols: ['AAPL'] }];
    h.llm = (purpose) => purpose === 'extract_signals'
      ? { signals: [{ itemIds: [itemId(URL1), 'hallucinated'], symbol: 'AAPL', event_type: 'guidance_raise', thesis: 'Apple raised its outlook, a clear catalyst not yet reflected in the price.', confidence: 0.8 }] }
      : {};

    const r1 = await tick();
    expect(r1.steps.join('|')).toMatch(/buy AAPL/);
    expect(h.placed).toHaveLength(1);
    expect(h.placed[0].notional).toBeLessThanOrEqual(10000);       // 10% cap
    expect(h.placed[0].notional).toBeGreaterThan(0);
    let [t] = await q(`SELECT * FROM trades`);
    expect(t.status).toBe('pending_entry');
    expect(t.news[0].url).toBe(URL1);                              // every trade carries its news
    expect(t.news).toHaveLength(1);                                // hallucinated citation dropped

    // Order fills; next tick records it with the deadline (entry day = day 1, sell by day 3 at the latest)
    fill('o1', 200, 25, '2026-12-14T15:35:00Z');
    h.positions = [{ symbol: 'AAPL', qty: '25', avg_entry_price: '200', market_value: '5000', current_price: '201' }];
    await tick();
    [t] = await q(`SELECT * FROM trades`);
    expect(t.status).toBe('open');
    expect(t.deadline_date).toBe('2026-12-16');

    // Dec 15 mid-session: nothing forces an exit
    h.clock = { ...h.clock, timestamp: '2026-12-15T16:00:00Z', next_close: '2026-12-15T21:00:00Z' };
    await tick();
    expect((await q(`SELECT status FROM trades`))[0].status).toBe('open');

    // Dec 16, last allowed day, inside the final window: system sells on its own
    h.clock = { ...h.clock, timestamp: '2026-12-16T19:30:00Z', next_close: '2026-12-16T21:00:00Z' };
    h.positions = [{ symbol: 'AAPL', qty: '25', avg_entry_price: '200', market_value: '5100', current_price: '204' }];
    await tick();
    expect((await q(`SELECT status, exit_reason FROM trades`))[0].status).toBe('pending_exit');
    const sell = h.placed.find((o) => o.side === 'sell');
    expect(sell.qty).toBe(25);

    fill(sell.id, 204, 25, '2026-12-16T19:31:00Z');
    h.positions = [];
    await tick();
    [t] = await q(`SELECT * FROM trades`);
    expect(t.status).toBe('closed');
    expect(t.return_pct).toBeCloseTo(0.02, 5);
    const [src] = await q(`SELECT n_trades, wins FROM sources WHERE id = 'alpaca_news'`);
    expect(src).toEqual({ n_trades: 1, wins: 1 });                  // the source that led us right gained trust
  });

  it('skips a stock that has already run up, and records why', async () => {
    h.clock = { ...h.clock, timestamp: '2026-12-17T15:30:00Z', next_close: '2026-12-17T21:00:00Z' };
    h.news = [{ id: 2, headline: 'NVIDIA wins giant contract', summary: '', url: 'https://news.test/nvda', source: 'x', created_at: '2026-12-17T14:50:00Z', symbols: ['NVDA'] }];
    h.llm = () => ({ signals: [{ itemIds: [itemId('https://news.test/nvda')], symbol: 'NVDA', event_type: 'contract', thesis: 'NVIDIA won a very large contract that should lift expectations.', confidence: 0.9 }] });
    await q(`DELETE FROM kv WHERE key='last_ingest'`);
    h.prevClose = 170; // +17.6% today: the news is already priced in
    const before = h.placed.length;
    await tick();
    h.prevClose = 198;
    expect(h.placed.length).toBe(before);
    const [d] = await q(`SELECT action, reason FROM decisions WHERE symbol='NVDA'`);
    expect(d.action).toBe('skip');
    expect(d.reason).toMatch(/priced in/);
  });
});

describe('quiet days and the daily report', () => {
  it('still emails Karthik when nothing was traded, and says why', async () => {
    await q(`DELETE FROM trades`); await q(`DELETE FROM reports`); await q(`DELETE FROM decisions`); await q(`DELETE FROM kv WHERE key='last_ingest'`);
    h.sent.length = 0; h.news = []; h.positions = [];
    h.clock = { ...h.clock, is_open: true, timestamp: '2026-12-18T15:30:00Z', next_close: '2026-12-18T21:00:00Z' };
    await tick();                                        // open, no news -> no_news decision
    h.sent.length = 0; await q(`DELETE FROM reports`);   // (a late catch-up report fired mid-session; start clean)
    h.clock = { ...h.clock, is_open: false, timestamp: '2026-12-21T13:45:00Z' }; // Mon 08:45 ET, before the open
    await tick();
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].to).toBe('squad_1@pg27.mesaschool.co');
    expect(h.sent[0].text).toMatch(/Nothing\. No trades were placed/);
    expect(h.sent[0].text).toMatch(/No new unprocessed news/);
    await tick();                                        // idempotent: no second report that day
    expect(h.sent).toHaveLength(1);
  });
});
