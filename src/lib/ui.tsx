import type { ReactNode } from 'react';
import Link from 'next/link';
import { guardrail, type ViewKey } from './guardrails';

export const usd = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const pct = (n: number | null | undefined) => (n == null ? '—' : (n >= 0 ? '+' : '') + (n * 100).toFixed(2) + '%');
export const cls = (n: number | null | undefined) => (n == null || n === 0 ? '' : n > 0 ? 'up' : 'down');
export const when = (d: string | Date | null) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST' : '—');
const compact = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : n.toFixed(0));

const ICONS: Record<string, ReactNode> = {
  dash: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  wallet: <><path d="M3 7a2 2 0 0 1 2-2h13v4" /><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z" /><circle cx="16.5" cy="14.5" r="1.2" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  users: <><circle cx="8" cy="9" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M2 20c.6-3.2 3-5 6-5s5.4 1.8 6 5M15 15c3 0 5 1.5 5.6 4.5" /></>,
  home: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><circle cx="12" cy="14" r="2" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  news: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
  file: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></>,
  flow: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="12" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8.5 6.5L15.5 11M8.5 17.5L15.5 13" /></>,
  gov: <><path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></>,
  bell: <><path d="M6 17V11a6 6 0 1 1 12 0v6l1.5 2h-15z" /><path d="M10 21h4" /></>,
};
const I = ({ n }: { n: string }) => <svg viewBox="0 0 24 24">{ICONS[n]}</svg>;

type Item = { key: string; href: string; label: string; icon: string; children?: { href: string; label: string }[] };
const SECTIONS: { label?: string; items: Item[] }[] = [
  { items: [
    { key: 'dashboard', href: '/', label: 'Dashboard', icon: 'dash' },
    { key: 'portfolio', href: '/anand', label: 'Portfolio', icon: 'wallet' },
    { key: 'analytics', href: '/karthik', label: 'Analytics', icon: 'chart' },
  ] },
  { label: 'Clients', items: [
    { key: 'families', href: '/families', label: 'All Families', icon: 'users' },
    { key: 'family', href: '/family/1', label: 'My Family', icon: 'home' },
  ] },
  { label: 'Trading', items: [
    { key: 'trades', href: '/karthik#trades', label: 'Trade Log', icon: 'list' },
    { key: 'risk', href: '/about#risk', label: 'Risk Controls', icon: 'shield', children: [
      { href: '/about#risk', label: 'Position limits' }, { href: '/about#exits', label: 'Exit rules' }, { href: '/about#instructions', label: 'Standing instructions' },
    ] },
    { key: 'sources', href: '/karthik#sources', label: 'News Sources', icon: 'news', children: [
      { href: '/karthik#sources', label: 'Regulator filings' }, { href: '/karthik#sources', label: 'Company newswires' }, { href: '/karthik#sources', label: 'Source trust scores' },
    ] },
    { key: 'reports', href: '/karthik#reports', label: 'Daily Reports', icon: 'file' },
    { key: 'mailbox', href: '/karthik#emails', label: 'Mailbox', icon: 'mail' },
  ] },
  { label: 'Company', items: [
    { key: 'about', href: '/about', label: 'About Anchorline', icon: 'info' },
    { key: 'how', href: '/about#how', label: 'How It Works', icon: 'flow' },
    { key: 'governance', href: '/about#governance', label: 'Governance', icon: 'gov' },
  ] },
];

/** Page frame in the Nexus-style dark layout. Server component: `active` is passed by each page. */
export function Shell({ active, heartbeat, children }: { active: string; heartbeat?: string; children: ReactNode }) {
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width="32" height="32" />Anchorline Capital
        </Link>
        {SECTIONS.map((sec, i) => (
          <div key={i}>
            {sec.label && <div className="nav-label">{sec.label}</div>}
            <nav className="nav">
              {sec.items.map((n) => n.children ? (
                <details key={n.key}>
                  <summary><I n={n.icon} />{n.label}<span className="chev">⌄</span></summary>
                  <div className="sub-nav">{n.children.map((c) => <Link key={c.label} href={c.href}>{c.label}</Link>)}</div>
                </details>
              ) : (
                <Link key={n.key} href={n.href} className={n.key === active ? 'on' : ''}><I n={n.icon} />{n.label}</Link>
              ))}
            </nav>
          </div>
        ))}
        <div className="sidecard">
          <b>Never miss a trade</b>
          <span>Get the daily pre-market report in your inbox every evening.</span>
          <Link href="/karthik#reports" className="btn sm">View reports</Link>
          <Coins className="sidecoins" />
        </div>
      </aside>
      <div className="main">
        <div className="top">
          <form action="/search" method="get" className="search" role="search">
            <I n="search" />
            <input name="q" placeholder="Search trades, news, decisions" aria-label="Search" autoComplete="off" />
          </form>
          <div className="row">
            <Link href="/karthik#emails" className="bell" aria-label="Emails and alerts"><I n="bell" /></Link>
            <div className="user">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="Anchorline Capital" className="avatar" />
              <div><b>Anchorline Capital</b><small>Family Office</small></div>
            </div>
          </div>
        </div>
        {heartbeat && <div className="beat"><i />{heartbeat}</div>}
        {children}
        <footer>Simulated funds · Pilot environment · Learning exercise, not investment advice.</footer>
      </div>
    </div>
  );
}

/** Gold coin artwork for promo cards (pure SVG, no image files). */
export function Coins({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 200" aria-hidden="true">
      <defs>
        <radialGradient id="cg" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#fff0b3" /><stop offset=".45" stopColor="#d9a93a" /><stop offset="1" stopColor="#7a5314" /></radialGradient>
        <radialGradient id="sg" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#b9bec2" /><stop offset="1" stopColor="#5d6367" /></radialGradient>
      </defs>
      <g transform="rotate(-18 110 100)"><ellipse cx="110" cy="118" rx="62" ry="62" fill="url(#sg)" /><ellipse cx="110" cy="118" rx="46" ry="46" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" /></g>
      <g transform="rotate(14 80 80)"><circle cx="86" cy="86" r="58" fill="url(#cg)" /><circle cx="86" cy="86" r="42" fill="none" stroke="#fff3c4" strokeOpacity=".55" strokeWidth="3" /><path d="M70 104V68h16c10 0 17 6 17 18s-7 18-17 18zM78 76v20h8c6 0 9-4 9-10s-3-10-9-10z" fill="#fff3c4" fillOpacity=".75" /></g>
      <g transform="rotate(-8 150 150)"><circle cx="150" cy="148" r="40" fill="url(#cg)" /><circle cx="150" cy="148" r="28" fill="none" stroke="#fff3c4" strokeOpacity=".5" strokeWidth="2.5" /></g>
    </svg>
  );
}

/** The large "ad-style" card at the top of the right column. */
export function Promo({ title, text, cta, href }: { title: string; text: string; cta: string; href: string }) {
  return (
    <div className="card promo">
      <h3>{title}</h3><p>{text}</p>
      <Link href={href} className="btn">{cta}</Link>
      <Coins className="coins" />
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

/** Day-by-day timeline under the chart (like the range selector in the reference). */
export function RangeBar({ labels }: { labels: string[] }) {
  return (
    <div className="range">
      <div className="track">{labels.map((_, i) => <span key={i} className="seg">{i < labels.length - 1 && <em>◆</em>}</span>)}</div>
      <div className="rl">{labels.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  );
}

/** Two-line card: buys (green) vs sells (red) per day. */
export function ActivityCard({ data, title, pnl }: { data: { label: string; buys: number; sells: number }[]; title: string; pnl: number }) {
  const W = 300, H = 170, L = 24, B = 24, T = 10, R = 8;
  const max = Math.max(4, ...data.flatMap((d) => [d.buys, d.sells]));
  const X = (i: number) => L + (i / (data.length - 1)) * (W - L - R), Y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = (k: 'buys' | 'sells') => data.map((d, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(d[k]).toFixed(1)}`).join(' ');
  return (
    <div className="card">
      <div className="row spread"><b>{title}</b><span className="muted">⋮</span></div>
      <div className="legend"><span><i style={{ background: '#3ddc97' }} />Buy</span><span><i style={{ background: '#ef5a5f' }} />Sell</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Buys and sells per day">
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={Y(max * f)} y2={Y(max * f)} stroke="rgba(255,255,255,.06)" /><text x={L - 6} y={Y(max * f) + 4} fontSize="10" fill="#8a9390" textAnchor="end">{Math.round(max * f)}</text></g>)}
        <path d={path('buys')} fill="none" stroke="#3ddc97" strokeWidth="2" strokeLinejoin="round" />
        <path d={path('sells')} fill="none" stroke="#ef5a5f" strokeWidth="2" strokeLinejoin="round" />
        {data.map((d, i) => <text key={i} x={X(i)} y={H - 6} fontSize="10" fill="#8a9390" textAnchor="middle">{d.label}</text>)}
      </svg>
      <div className="row spread foot"><span>Realised P&amp;L</span><b className={cls(pnl)}>{usd(pnl)}</b></div>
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
        {(() => { let a = 0; return parts.filter((p) => p.value > 0).map((p, i) => {
          const frac = p.value / total, mid = (a + frac / 2) * 2 * Math.PI - Math.PI / 2; a += frac;
          if (p.label === 'Cash') return null;
          const x = 80 + R * Math.cos(mid), y = 80 + R * Math.sin(mid);
          return <g key={p.label}><circle cx={x} cy={y} r="10" fill={PALETTE[i % PALETTE.length]} stroke="#0f1213" strokeWidth="2" /><text x={x} y={y + 3.5} fontSize="9" fontWeight="700" fill="#fff" textAnchor="middle">{p.label.slice(0, 1)}</text></g>;
        }); })()}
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
