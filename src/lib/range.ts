export const RANGES = [
  { key: 'day', label: 'Day' }, { key: '1w', label: '1 Week' }, { key: '1m', label: '1 Month' }, { key: '3m', label: '3 Months' },
  { key: '6m', label: '6 Months' }, { key: 'ytd', label: 'YTD' }, { key: '1y', label: '1 Year' }, { key: '5y', label: '5 Years' },
] as const;
export type RangeKey = (typeof RANGES)[number]['key'] | 'all';
export const parseRange = (v?: string | string[]): RangeKey => (RANGES.find((r) => r.key === (Array.isArray(v) ? v[0] : v))?.key ?? 'all');

const DAY = 86400000;
function cutoff(r: RangeKey, end: number): number {
  const d = new Date(end);
  switch (r) {
    case 'day': return end - DAY;
    case '1w': return end - 7 * DAY;
    case '1m': return end - 30 * DAY;
    case '3m': return end - 91 * DAY;
    case '6m': return end - 182 * DAY;
    case '1y': return end - 365 * DAY;
    case '5y': return end - 5 * 365 * DAY;
    case 'ytd': return Date.UTC(d.getUTCFullYear(), 0, 1);
    default: return 0;
  }
}
/** Snapshots inside the chosen window, and the value the change is measured from. */
export function windowed<T extends { ts: string | Date; equity: number }>(snaps: T[], r: RangeKey, startValue: number) {
  if (!snaps.length || r === 'all') return { pts: snaps, base: startValue };
  const end = +new Date(snaps[snaps.length - 1].ts), c = cutoff(r, end);
  const pts = snaps.filter((s) => +new Date(s.ts) >= c);
  const covers = pts.length === snaps.length; // the window reaches back past the first snapshot
  return { pts: pts.length >= 2 ? pts : snaps.slice(-2), base: covers ? startValue : pts[0].equity };
}
