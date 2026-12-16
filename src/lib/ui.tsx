import type { ReactNode } from 'react';

export const usd = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const pct = (n: number | null | undefined) => (n == null ? '—' : (n >= 0 ? '+' : '') + (n * 100).toFixed(2) + '%');
export const cls = (n: number | null | undefined) => (n == null || n === 0 ? '' : n > 0 ? 'up' : 'down');
export const when = (d: string | Date | null) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST' : '—');

export function Stat({ k, v, className }: { k: string; v: ReactNode; className?: string }) {
  return <div className="card"><div className="k">{k}</div><div className={`v ${className ?? ''}`}>{v}</div></div>;
}

/** Equity curve as inline SVG: no chart library, renders on the server. */
export function EquityChart({ points, base }: { points: { ts: string | Date; equity: number }[]; base: number }) {
  if (points.length < 2) return <div className="chart empty">The equity curve will appear after the first few heartbeats.</div>;
  const W = 1000, H = 240, P = 36;
  const xs = points.map((p) => +new Date(p.ts)), ys = points.map((p) => p.equity);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo = Math.min(base, ...ys), hi = Math.max(base, ...ys), span = hi - lo || 1;
  const X = (t: number) => P + ((t - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const Y = (v: number) => H - P - ((v - lo) / span) * (H - 2 * P);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(+new Date(p.ts)).toFixed(1)},${Y(p.equity).toFixed(1)}`).join(' ');
  const up = ys[ys.length - 1] >= base;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Portfolio value over time">
        <line x1={P} x2={W - P} y1={Y(base)} y2={Y(base)} stroke="#9aa39e" strokeDasharray="4 4" />
        <text x={W - P} y={Y(base) - 6} textAnchor="end" fontSize="12" fill="#6b746f">start {usd(base)}</text>
        <path d={d} fill="none" stroke={up ? '#1a7f4b' : '#b3372f'} strokeWidth="2.5" strokeLinejoin="round" />
        <text x={P} y={H - 8} fontSize="12" fill="#6b746f">{when(points[0].ts)}</text>
        <text x={W - P} y={H - 8} textAnchor="end" fontSize="12" fill="#6b746f">{when(points[points.length - 1].ts)}</text>
        <text x={P} y={16} fontSize="12" fill="#6b746f">{usd(hi)}</text>
        <text x={P} y={H - P + 16} fontSize="12" fill="#6b746f">{usd(lo)}</text>
      </svg>
    </div>
  );
}
