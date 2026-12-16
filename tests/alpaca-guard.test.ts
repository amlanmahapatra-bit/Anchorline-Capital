import { describe, it, expect, afterEach } from 'vitest';
import { getClock } from '../src/lib/alpaca';

describe('paper-only guard', () => {
  const old = process.env.ALPACA_BASE_URL;
  afterEach(() => { process.env.ALPACA_BASE_URL = old; });
  it('refuses to talk to the live trading API', async () => {
    process.env.ALPACA_BASE_URL = 'https://api.alpaca.markets';
    await expect((async () => getClock())()).rejects.toThrow(/paper/i);
  });
  it('refuses look-alike hosts', async () => {
    process.env.ALPACA_BASE_URL = 'https://paper-api.alpaca.markets.evil.example';
    await expect((async () => getClock())()).rejects.toThrow(/paper/i);
  });
});
