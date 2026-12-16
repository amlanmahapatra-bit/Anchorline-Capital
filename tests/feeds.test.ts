import { describe, it, expect } from 'vitest';
import { parseFeed, itemId } from '../src/lib/sources';

describe('feed parsing', () => {
  it('parses RSS', () => {
    const rss = `<rss><channel><item><title><![CDATA[Acme beats <b>estimates</b>]]></title><link>https://x.test/a</link><description>Rev up 12%</description><pubDate>Tue, 15 Dec 2026 14:00:00 GMT</pubDate></item></channel></rss>`;
    const [i] = parseFeed('t', rss);
    expect(i.title).toBe('Acme beats estimates');
    expect(i.url).toBe('https://x.test/a');
    expect(i.publishedAt.toISOString()).toBe('2026-12-15T14:00:00.000Z');
  });
  it('parses Atom (SEC style)', () => {
    const atom = `<feed><entry><title>8-K - Acme Corp (0001) (Filer)</title><link href="https://sec.test/x"/><summary>Item 2.02</summary><updated>2026-12-15T10:00:00-05:00</updated></entry></feed>`;
    const [i] = parseFeed('sec', atom);
    expect(i.title).toContain('8-K');
    expect(i.url).toBe('https://sec.test/x');
  });
  it('gives the same item the same id', () => { expect(itemId('u')).toBe(itemId('u')); });
});
