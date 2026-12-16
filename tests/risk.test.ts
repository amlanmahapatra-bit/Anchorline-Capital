import { describe, it, expect } from 'vitest';
import { sizeEntry, decideExit, trimAmount, deadlineFromDays, type PortfolioState } from '../src/lib/risk';
import { DEFAULT_SETTINGS as S } from '../src/lib/settings';

const base = (o: Partial<PortfolioState> = {}): PortfolioState => ({
  equity: 100000, cash: 100000, holdings: {}, pendingBuys: 0, openTradeSymbols: new Set(), newTradesToday: 0, dayStartEquity: 100000, ...o,
});
const cand = { symbol: 'AAPL', score: 0.8, dayChangePct: 0.01 };

describe('entry sizing', () => {
  it('buys with a sensible size', () => {
    const d = sizeEntry(cand, S, base());
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.notional).toBeLessThanOrEqual(10000);
  });
  it('never exceeds 10% of the portfolio in one stock, counting what is already held', () => {
    const d = sizeEntry({ ...cand, score: 1 }, { ...S, baseTradePct: 0.3 }, base({ holdings: { AAPL: 6000 } }));
    expect(d.ok && d.notional).toBeLessThanOrEqual(4000);
  });
  it('refuses when already at the cap', () => {
    expect(sizeEntry(cand, S, base({ holdings: { AAPL: 10000 } })).ok).toBe(false);
  });
  it('never spends the cash reserve, nor cash already committed to pending buys', () => {
    const d = sizeEntry(cand, S, base({ cash: 6000, pendingBuys: 900 }));
    // reserve 5% of 100k = 5000; spendable = 6000 - 900 - 5000 = 100
    expect(d.ok && d.notional).toBeLessThanOrEqual(100);
    expect(sizeEntry(cand, S, base({ cash: 5040 })).ok).toBe(false);
  });
  it('declines weak scores, chasing, duplicates, and the daily limit', () => {
    expect(sizeEntry({ ...cand, score: 0.3 }, S, base()).ok).toBe(false);
    expect(sizeEntry({ ...cand, dayChangePct: 0.12 }, S, base()).ok).toBe(false);
    expect(sizeEntry(cand, S, base({ openTradeSymbols: new Set(['AAPL']) })).ok).toBe(false);
    expect(sizeEntry(cand, S, base({ newTradesToday: 10 })).ok).toBe(false);
  });
  it('halts new trades after a large daily loss', () => {
    expect(sizeEntry(cand, S, base({ equity: 96000, dayStartEquity: 100000 })).ok).toBe(false);
  });
  it('honours instructed pauses, exclusions and sector bans', () => {
    expect(sizeEntry(cand, { ...S, paused: true }, base()).ok).toBe(false);
    expect(sizeEntry(cand, { ...S, excludedSymbols: ['AAPL'] }, base()).ok).toBe(false);
    expect(sizeEntry(cand, { ...S, excludedSectors: ['technology'] }, base()).ok).toBe(false);
    expect(sizeEntry(cand, { ...S, onlySymbols: ['MSFT'] }, base()).ok).toBe(false);
  });
});

describe('exits', () => {
  const t = { symbol: 'AAPL', entryPrice: 100, deadlineDate: '2026-12-16' };
  it('holds a normal position mid-window', () => {
    expect(decideExit(t, 101, S, { etDate: '2026-12-15', minutesToClose: 200 }).sell).toBe(false);
  });
  it('stops out and takes profit', () => {
    expect(decideExit(t, 94, S, { etDate: '2026-12-15', minutesToClose: 200 }).sell).toBe(true);
    expect(decideExit(t, 109, S, { etDate: '2026-12-15', minutesToClose: 200 }).sell).toBe(true);
  });
  it('sells on the deadline day inside the exit window, and immediately if the deadline passed', () => {
    expect(decideExit(t, 100, S, { etDate: '2026-12-16', minutesToClose: 100 }).sell).toBe(true);
    expect(decideExit(t, 100, S, { etDate: '2026-12-16', minutesToClose: 300 }).sell).toBe(false);
    expect(decideExit(t, 100, S, { etDate: '2026-12-17', minutesToClose: 380 }).sell).toBe(true);
  });
  it('trims a position that grew past the cap', () => {
    expect(trimAmount(12000, 100000, S)).toBe(2000);
    expect(trimAmount(9000, 100000, S)).toBe(0);
  });
});

describe('3-trading-day deadline', () => {
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21'];
  it('counts the entry day as day 1 and is safe under either reading of "within three days"', () => {
    expect(deadlineFromDays(days, '2026-12-14', 3)).toBe('2026-12-16');
    expect(deadlineFromDays(days, '2026-12-18', 3)).toBe('2026-12-21'); // skips the weekend
  });
});
