import type { ReactNode } from 'react';
import Link from 'next/link';
import { guardrail, type ViewKey } from './guardrails';

export const usd = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const pct = (n: number | null | undefined) => (n == null ? '—' : (n >= 0 ? '+' : '') + (n * 100).toFixed(2) + '%');
export const cls = (n: number | null | undefined) => (n == null || n === 0 ? '' : n > 0 ? 'up' : 'down');
export const when = (d: string | Date | null) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST' : '—');
const compact = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : n.toFixed(0));

const ICONS: Record<string, ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  head: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  all: <><circle cx="8" cy="9" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M2 20c.6-3.2 3-5 6-5s5.4 1.8 6 5M15 15c3 0 5 1.5 5.6 4.5" /></>,
  family: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><circle cx="12" cy="14" r="2" /></>,
  owner: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
};
const NAV: { key: string; href: string; label: string; icon: string }[] = [
  { key: 'home', href: '/', label: 'Overview', icon: 'home' },
  { key: 'karthik', href: '/karthik', label: 'Investment head', icon: 'head' },
  { key: 'families', href: '/families', label: 'All 14 families', icon: 'all' },
  { key: 'family', href: '/family/1', label: 'One family', icon: 'family' },
  { key: 'anand', href: '/anand', label: 'Owner summary', icon: 'owner' },
];
const WHO: Record<string, [string, string]> = {
  home: ['AC', 'Anchorline|Pilot overview'], karthik: ['K', 'Karthik|Investment head'], families: ['PC', 'Points of contact|14 families'],
  family: ['F', 'Family contact|One family'], anand: ['MA', 'Mr Anand|Owner'],
};

/** Page frame in the Nexus-style dark layout. Server component: `active` is passed by each page. */
export function Shell({ active, heartbeat, children }: { active: string; heartbeat?: string; children: ReactNode }) {
  const [initials, who] = WHO[active] ?? WHO.home;
  const [name, role] = who.split('|');
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="logo">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none"><path d="M16 3l11 6.3v12.4L16 28 5 21.7V9.3z" stroke="#fff" strokeWidth="3" strokeLinejoin="round" /><path d="M5 9.3l11 6.4 11-6.4M16 15.7V28" stroke="#fff" strokeWidth="3" strokeLinejoin="round" opacity=".55" /></svg>
          Anchorline Capital
        </Link>
        <div className="nav-label">Views</div>
        <nav className="nav">
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} className={n.key === active ? 'on' : ''}>
              <svg viewBox="0 0 24 24">{ICONS[n.icon]}</svg>{n.label}
            </Link>
          ))}
        </nav>
        <div className="sidecard"><b>Paper money only</b><span>Simulated $100,000 pilot on a paper-trading account. No real funds are connected.</span></div>
      </aside>
      <div className="main">
        <div className="top">
          <div className="pill"><i />{heartbeat ?? 'News-driven pilot · 14–18 Dec 2026'}</div>
          <div className="user"><div className="avatar">{initials}</div><div><b>{name}</b><small>{role}</small></div></div>
        </div>
        {children}
        <footer>Learning exercise. Nothing here is investment advice. Dashboards are read-only.</footer>
      </div>
    </div>
  );
}

export function Stat({ k, v, chip, chipTone, className }: { k: string; v: ReactNode; chip?: string; chipTone?: 'up' | 'down' | 'grey'; className?: string }) {
  return (
    <div className="card stat">
      <div className="k"><span>{k}</span><span>⋮</span></div>
      <div className={`v ${className ?? ''}`}>{v}{chip && <span className={`chip ${chipTone === 'down' ? 'red' : chipTone === 'grey' ? 'grey' : ''}`}>{chipTone === 'down' ? '↘' : chipTone === 'grey' ? '' : '↗'} {chip}</span>}</div>
    </div>
  );
}

/** Area chart with gradient fill, right-hand axis ticks and a marker on the latest point (as in the reference design). */
export function AreaChart({ points, base, label = 'Latest' }: { points: { ts: string | Date; equity: number }[]; base: number; label?: string }) {
  if (points.length < 2) return <div className="empty">The chart appears after the first few heartbeats.</div>;
  const W = 1000, H = 280, L = 12, R = 70, T = 16, B = 34;
  const xs = points.map((p) => +new Date(p.ts)), ys = points.map((p) => p.equity);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo0 = Math.min(base, ...ys), hi0 = Math.max(base, ...ys), pad = (hi0 - lo0 || 1) * 0.15, lo = lo0 - pad, hi = hi0 + pad;
  const X = (t: number) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${X(+new Date(p.ts)).toFixed(1)},${Y(p.equity).toFixed(1)}`).join(' ');
  const area = `${line} L${X(x1).toFixed(1)},${H - B} L${X(x0).toFixed(1)},${H - B} Z`;
  const last = points[points.length - 1], lx = X(+new Date(last.ts)), ly = Y(last.equity);
  const ticks = [hi0, (hi0 + lo0) / 2, lo0];
  const labels = [0, 1, 2, 3, 4].map((i) => new Date(x0 + ((x1 - x0) * i) / 4));
  const tipX = Math.min(lx - 150, W - R - 160);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Portfolio value over time">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3ddc97" stopOpacity=".28" /><stop offset="1" stopColor="#3ddc97" stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={L} x2={W - R} y1={T + f * (H - T - B)} y2={T + f * (H - T - B)} stroke="rgba(255,255,255,.05)" />)}
      <line x1={L} x2={W - R} y1={Y(base)} y2={Y(base)} stroke="rgba(255,255,255,.18)" strokeDasharray="4 5" />
      <path d={area} fill="url(#ag)" />
      <path d={line} fill="none" stroke="#3ddc97" strokeWidth="2" strokeLinejoin="round" />
      <line x1={lx} x2={lx} y1={ly} y2={H - B} stroke="rgba(61,220,151,.5)" strokeDasharray="3 4" />
      <circle cx={lx} cy={ly} r="6" fill="#0f1213" stroke="#3ddc97" strokeWidth="3" />
      <g transform={`translate(${tipX},${Math.max(ly - 70, 4)})`}>
        <rect width="140" height="52" rx="10" fill="#1b2021" stroke="rgba(255,255,255,.1)" />
        <text x="12" y="19" fontSize="11" fill="#8a9390">{label}</text>
        <text x="12" y="39" fontSize="15" fontWeight="600" fill="#f1f4f2">{usd(last.equity)}</text>
      </g>
      {ticks.map((t, i) => <text key={i} x={W - R + 12} y={Y(t) + 4} fontSize="13" fill="#d5dbd8">{compact(t)}</text>)}
      {labels.map((d, i) => <text key={i} x={L + (i / 4) * (W - L - R)} y={H - 8} fontSize="12" fill="#d5dbd8" textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>{d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}</text>)}
    </svg>
  );
}

/** Bar card: positive bars green, negative red, with the value underneath. */
export function Bars({ items, fmt = usd }: { items: { label: string; value: number }[]; fmt?: (n: number) => string }) {
  if (!items.length) return <div className="empty">No data yet.</div>;
  const max = Math.max(...items.map((i) => Math.abs(i.value))) || 1;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, marginTop: 10 }}>
      {items.map((i, k) => (
        <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'stretch', height: '100%', minWidth: 0 }}>
          <div style={{ color: '#b9c2be', fontSize: 12, textAlign: 'center', marginBottom: 4 }}>{i.label}</div>
          <div style={{ height: `${Math.max(6, (Math.abs(i.value) / max) * 62)}%`, borderRadius: 8, background: i.value >= 0 ? 'linear-gradient(#2c6f55,#1c4637)' : 'linear-gradient(#8e3b3d,#4c2123)', borderTop: `2px solid ${i.value >= 0 ? '#3ddc97' : '#ef5a5f'}` }} />
          <div style={{ fontSize: 12, textAlign: 'center', marginTop: 6, color: i.value >= 0 ? '#3ddc97' : '#ef5a5f' }}>{fmt(i.value)}</div>
        </div>
      ))}
    </div>
  );
}

const PALETTE = ['#f7931a', '#627eea', '#26a17b', '#f0b90b', '#9b6bff', '#3ddc97', '#4aa3ff'];
export function Donut({ parts, total }: { parts: { label: string; value: number }[]; total: number }) {
  const R = 62, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <svg viewBox="0 0 160 160" width="170" height="170" role="img" aria-label="Allocation">
        <circle cx="80" cy="80" r={R} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="12" />
        {parts.filter((p) => p.value > 0).map((p, i) => {
          const len = (p.value / total) * C;
          const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.label === 'Cash' ? '#3a4340' : PALETTE[i % PALETTE.length]} strokeWidth="12" strokeDasharray={`${Math.max(len - 3, 0)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" strokeLinecap="round" />;
          off += len; return el;
        })}
        <text x="80" y="74" textAnchor="middle" fontSize="10" fill="#8a9390">Total balance</text>
        <text x="80" y="94" textAnchor="middle" fontSize="15" fontWeight="600" fill="#f1f4f2">{usd(total)}</text>
      </svg>
      <div className="legend" style={{ flexDirection: 'column', gap: 6 }}>
        {parts.map((p, i) => <span key={p.label}><i style={{ background: p.label === 'Cash' ? '#3a4340' : PALETTE[i % PALETTE.length] }} />{p.label} · {((p.value / total) * 100).toFixed(1)}%</span>)}
      </div>
    </div>
  );
}

/** The guardrails card shown on every view: what this audience can and cannot see. */
export function Guardrails({ view }: { view: ViewKey }) {
  const g = guardrail(view);
  return (
    <div className="card gr">
      <div className="eyebrow">Guardrails · {g.audience}</div>
      <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>{g.purpose}</p>
      <h4>This view shows</h4><ul>{g.sees.map((s) => <li key={s}>{s}</li>)}</ul>
      <h4>This view never</h4><ul className="no">{g.never.map((s) => <li key={s}>{s}</li>)}</ul>
    </div>
  );
}

export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return <div className={`card ${className ?? ''}`}>{title && <div className="eyebrow" style={{ marginBottom: 6 }}>{title}</div>}{children}</div>;
}
