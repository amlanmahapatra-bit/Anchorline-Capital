/** Live Dow Jones Industrial Average (^DJI), intraday 5-minute bars. Fetched fresh on each page load. */
export interface Dow { price: number; prevClose: number; change: number; pct: number; high: number; low: number; asOf: number; open: boolean; pts: { t: number; v: number }[] }

export const INDEXES = [
  { sym: '^DJI', name: 'Dow Jones', tag: 'DJI' },
  { sym: '^GSPC', name: 'S&P 500', tag: 'SPX' },
  { sym: '^IXIC', name: 'Nasdaq Composite', tag: 'IXIC' },
] as const;

export async function getIndex(sym: string): Promise<Dow | null> {
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=5m&range=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const res = (await r.json())?.chart?.result?.[0];
    const m = res?.meta, ts: number[] = res?.timestamp ?? [], cl: (number | null)[] = res?.indicators?.quote?.[0]?.close ?? [];
    const pts = ts.map((t, i) => ({ t, v: cl[i] as number })).filter((p) => typeof p.v === 'number' && p.v > 0);
    if (!m || pts.length < 2) return null;
    const price = m.regularMarketPrice ?? pts[pts.length - 1].v;
    const prevClose = m.chartPreviousClose ?? m.previousClose ?? pts[0].v;
    const asOf = m.regularMarketTime ?? pts[pts.length - 1].t;
    return {
      price, prevClose, change: price - prevClose, pct: ((price - prevClose) / prevClose) * 100,
      high: m.regularMarketDayHigh ?? Math.max(...pts.map((p) => p.v)), low: m.regularMarketDayLow ?? Math.min(...pts.map((p) => p.v)),
      asOf, open: Date.now() / 1000 - asOf < 20 * 60, pts,
    };
  } catch { return null; }
}

export interface NewsItem { title: string; link: string; desc: string; ts: number; img?: string; src: string }
const dec = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").trim();

/** The article's own picture (its og:image / twitter:image tag), if the page offers one. */
async function pageImage(url: string): Promise<string | undefined> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(4500), redirect: 'follow' });
    if (!r.ok) return undefined;
    const html = (await r.text()).slice(0, 200_000);
    for (const tag of html.match(/<meta[^>]+>/gi) ?? []) {
      if (!/(property|name)=["'](og:image|twitter:image)(:src)?["']/i.test(tag)) continue;
      const c = tag.match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&');
      if (c && /^https?:\/\//.test(c)) return c;
    }
  } catch { /* no picture */ }
  return undefined;
}

/** Latest market headlines (Yahoo Finance feed for the three indexes), newest first, de-duplicated. */
export async function getMarketNews(n = 6, withImages = true): Promise<NewsItem[]> {
  try {
    const r = await fetch('https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EDJI,%5EGSPC,%5EIXIC&region=US&lang=en-US', {
      headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return [];
    const xml = await r.text();
    const out: NewsItem[] = [], seen = new Set<string>();
    for (const [, b] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const g = (t: string) => dec(b.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '');
      const title = g('title'), link = g('link');
      if (!title || !link || seen.has(title)) continue;
      seen.add(title);
      out.push({ title, link, desc: g('description'), ts: Date.parse(g('pubDate')) / 1000 || 0, src: new URL(link).hostname.replace(/^www\./, '') });
    }
    const top = out.sort((a, b) => b.ts - a.ts).slice(0, n);
    if (withImages) await Promise.all(top.map(async (it) => { it.img = await pageImage(it.link); }));
    return top;
  } catch { return []; }
}

export async function getMarkets() {
  const [idx, news] = await Promise.all([Promise.all(INDEXES.map((i) => getIndex(i.sym))), getMarketNews(6)]);
  return { indexes: INDEXES.map((i, k) => ({ ...i, d: idx[k] })), news };
}
export type Markets = Awaited<ReturnType<typeof getMarkets>>;

/** Well-known funds shown as a watchlist (Karthik can trade them with paper money, within the same limits). */
export const FUNDS = [
  { sym: 'SPY', name: 'SPDR S&P 500 ETF', tag: 'SPY' }, { sym: 'QQQ', name: 'Invesco QQQ Trust', tag: 'QQQ' },
  { sym: 'DIA', name: 'SPDR Dow Jones Industrial ETF', tag: 'DIA' }, { sym: 'IWM', name: 'iShares Russell 2000 ETF', tag: 'IWM' },
  { sym: 'VTI', name: 'Vanguard Total Stock Market ETF', tag: 'VTI' }, { sym: 'VOO', name: 'Vanguard S&P 500 ETF', tag: 'VOO' },
  { sym: 'XLK', name: 'Technology Select Sector SPDR', tag: 'XLK' }, { sym: 'XLF', name: 'Financial Select Sector SPDR', tag: 'XLF' },
  { sym: 'XLV', name: 'Health Care Select Sector SPDR', tag: 'XLV' }, { sym: 'GLD', name: 'SPDR Gold Shares', tag: 'GLD' },
  { sym: 'TLT', name: 'iShares 20+ Year Treasury Bond ETF', tag: 'TLT' }, { sym: 'INDA', name: 'iShares MSCI India ETF', tag: 'INDA' },
] as const;
export async function getFunds() {
  const d = await Promise.all(FUNDS.map((f) => getIndex(f.sym)));
  return FUNDS.map((f, i) => ({ ...f, d: d[i] }));
}
