/** Live Dow Jones Industrial Average (^DJI), intraday 5-minute bars. Fetched fresh on each page load. */
export interface Dow { price: number; prevClose: number; change: number; pct: number; high: number; low: number; asOf: number; open: boolean; pts: { t: number; v: number }[] }

export async function getDow(): Promise<Dow | null> {
  try {
    const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/%5EDJI?interval=5m&range=1d', {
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
