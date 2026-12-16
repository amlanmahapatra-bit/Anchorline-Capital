import { describe, it, expect, beforeAll } from 'vitest';
import { trustOf, weightOf, isMuted, learnFromClosedTrade } from '../src/lib/learning';
import { useMemoryDb } from './helpers';
import { q } from '../src/lib/db';

describe('source trust', () => {
  it('starts neutral', () => { expect(trustOf({ n_trades: 0, wins: 0, sum_return: 0 })).toBeCloseTo(0.5); });
  it('a source that keeps leading us wrong counts for less, and eventually nothing', () => {
    const bad = { n_trades: 8, wins: 0, sum_return: -0.24 };
    expect(trustOf(bad)).toBeLessThan(0.2);
    expect(weightOf(bad)).toBeLessThan(weightOf({ n_trades: 0, wins: 0, sum_return: 0 }));
    expect(isMuted(bad)).toBe(true);
    expect(isMuted({ n_trades: 2, wins: 0, sum_return: -0.05 })).toBe(false); // too little evidence to mute
  });
  it('a source that keeps being right counts for more', () => {
    expect(weightOf({ n_trades: 8, wins: 7, sum_return: 0.2 })).toBeGreaterThan(1.2);
  });
});

describe('learning from closed trades', () => {
  beforeAll(async () => { await useMemoryDb(); await q(`INSERT INTO sources(id,name,kind) VALUES ('a','A','rss'),('b','B','rss')`); });
  it('credits only the sources cited, once each', async () => {
    await learnFromClosedTrade(['a', 'a'], -0.03);
    await learnFromClosedTrade(['a', 'b'], 0.04);
    const r = await q(`SELECT id, n_trades, wins FROM sources ORDER BY id`);
    expect(r).toEqual([{ id: 'a', n_trades: 2, wins: 1 }, { id: 'b', n_trades: 1, wins: 1 }]);
  });
});
