import { ImageResponse } from 'next/og';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
const START = Number(process.env.START_CAPITAL ?? 100000);

/** Live equity chart picture for the daily email (public, read-only, contains no account identifiers). */
export async function GET() {
  let rows: { ts: string; equity: number }[] = [];
  try { rows = (await q(`SELECT ts, equity FROM snapshots ORDER BY ts DESC LIMIT 400`)).reverse() as { ts: string; equity: number }[]; } catch { /* draw an empty chart rather than a broken picture */ }
  const W = 1120, H = 360, L = 20, R = 20, T = 30, B = 40;
  let body = '';
  if (rows.length >= 2) {
    const xs = rows.map((r) => +new Date(r.ts)), ys = rows.map((r) => r.equity);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), lo0 = Math.min(START, ...ys), hi0 = Math.max(START, ...ys), pad = (hi0 - lo0 || 1) * 0.2, lo = lo0 - pad, hi = hi0 + pad;
    const X = (t: number) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R), Y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const step = Math.max(1, Math.floor(rows.length / 120));
    const pts = rows.filter((_, i) => i % step === 0 || i === rows.length - 1).map((r) => [X(+new Date(r.ts)), Y(r.equity)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const up = ys[ys.length - 1] >= START, col = up ? '#3ddc97' : '#ef5a5f';
    body = `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <line x1="${L}" x2="${W - R}" y1="${Y(START)}" y2="${Y(START)}" stroke="#4b5552" stroke-dasharray="6 8" stroke-width="2"/>
      <path d="${line} L${pts[pts.length - 1][0]},${H - B} L${pts[0][0]},${H - B} Z" fill="url(#a)"/>
      <path d="${line}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="8" fill="#0b0f0e" stroke="${col}" stroke-width="4"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
  const last = rows[rows.length - 1]?.equity ?? START;
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: W, height: H + 70, background: '#0f1413', color: '#f1f4f2', padding: 24, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ display: 'flex', fontSize: 28, color: '#8a9390' }}>Portfolio value</div>
          <div style={{ display: 'flex', fontSize: 44, fontWeight: 700 }}>{'$' + last.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} width={W - 48} height={H - 60} alt="" />
      </div>
    ),
    { width: W, height: H + 70 + 48 - 48 },
  );
}
