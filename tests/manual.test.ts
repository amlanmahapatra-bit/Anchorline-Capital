import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { useMemoryDb } from './helpers';

const h = vi.hoisted(() => ({
  account: { equity: '100000', cash: '100000', last_equity: '100000', status: 'ACTIVE', trading_blocked: false, account_blocked: false },
  placed: [] as any[],
}));
vi.mock('../src/lib/alpaca', () => ({
  assertPaperAccount: async () => h.account,
  getPositions: async () => [],
  getAsset: async () => ({ tradable: true, fractionable: true, status: 'active' }),
  buyNotional: async (symbol: string, notional: number, cid: string) => { const o = { id: 'm' + (h.placed.length + 1), symbol, notional, cid }; h.placed.push(o); return o; },
}));

import { placeManualTrade } from '../src/lib/manual';
import { q } from '../src/lib/db';

const good = { symbol: 'SPY', notional: 2000, thesis: 'Oil fell sharply and broad funds should bounce within three days as energy drag fades.', newsTitle: 'Stocks slide on oil plunge', newsUrl: 'https://news.test/oil', pin: '1234' };

beforeAll(async () => { await useMemoryDb(); });
beforeEach(async () => { h.placed.length = 0; process.env.TRADE_PIN = '1234'; await q(`DELETE FROM trades`); });

describe('manual fund trade (Karthik view)', () => {
  it('is locked when no PIN is configured, and with a wrong PIN', async () => {
    delete process.env.TRADE_PIN;
    expect((await placeManualTrade(good)) as any).toMatchObject({ ok: false });
    process.env.TRADE_PIN = '1234';
    expect(await placeManualTrade({ ...good, pin: 'nope' })).toMatchObject({ ok: false, error: 'Wrong PIN.' });
    expect(h.placed).toHaveLength(0);
  });
  it('demands a written reason, a news link and a listed fund', async () => {
    expect((await placeManualTrade({ ...good, thesis: 'because' })).ok).toBe(false);
    expect((await placeManualTrade({ ...good, newsUrl: 'not a link' })).ok).toBe(false);
    expect((await placeManualTrade({ ...good, symbol: 'GME' })).ok).toBe(false);
    expect(h.placed).toHaveLength(0);
  });
  it('places a paper order, records reason + news, and cuts the size to the 10% cap', async () => {
    const r = await placeManualTrade({ ...good, notional: 50000 });
    expect(r.ok).toBe(true);
    expect(h.placed).toHaveLength(1);
    expect(h.placed[0].notional).toBeLessThanOrEqual(10000);
    const t = (await q(`SELECT * FROM trades`))[0] as any;
    expect(t.status).toBe('pending_entry');
    expect(t.event_type).toBe('manual');
    expect(t.thesis).toContain('Oil fell');
    expect(t.news[0].url).toBe('https://news.test/oil');
  });
  it('refuses a second position in the same fund', async () => {
    await placeManualTrade(good);
    const r = await placeManualTrade(good);
    expect(r.ok).toBe(false);
    expect(h.placed).toHaveLength(1);
  });
});
