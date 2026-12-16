import { AutoRefresh } from './AutoRefresh';
import { RANGES, type RangeKey } from './range';
import type { Dow, Markets as MarketsData } from './market';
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
    { key: 'trades', href: '/trades', label: 'Trade Log', icon: 'list' },
    { key: 'risk', href: '/risk', label: 'Risk Controls', icon: 'shield', children: [
      { href: '/risk/limits', label: 'Position limits' }, { href: '/risk/exits', label: 'Exit rules' }, { href: '/risk/instructions', label: 'Standing instructions' },
    ] },
    { key: 'sources', href: '/sources', label: 'News Sources', icon: 'news', children: [
      { href: '/sources/regulators', label: 'Regulator filings' }, { href: '/sources/newswires', label: 'Company newswires' }, { href: '/sources/trust', label: 'Source trust scores' },
    ] },
    { key: 'funds', href: '/funds', label: 'Funds', icon: 'wallet' },
    { key: 'reports', href: '/reports', label: 'Daily Reports', icon: 'file' },
    { key: 'mailbox', href: '/mailbox', label: 'Mailbox', icon: 'mail' },
  ] },
  { label: 'Company', items: [
    { key: 'about', href: '/about', label: 'About Anchorline', icon: 'info' },
    { key: 'how', href: '/how-it-works', label: 'How It Works', icon: 'flow' },
    { key: 'governance', href: '/governance', label: 'Governance', icon: 'gov' },
  ] },
];

/** Page frame in the Nexus-style dark layout. Server component: `active` is passed by each page. */
const WHO: Record<string, { img: string; name: string; role: string }> = {
  karthik: { img: '/avatars/karthik.svg', name: 'Karthik', role: 'Investment Head' },
  families: { img: '/avatars/poc.svg', name: 'Family POC', role: 'All 14 families' },
  family: { img: '/avatars/poc.svg', name: 'Family POC', role: 'Single family' },
  anand: { img: '/avatars/anand.svg', name: 'Mr Anand', role: 'Owner' },
  home: { img: '/logo.svg', name: 'Anchorline Capital', role: 'Family Office' },
};

export function Shell({ active, heartbeat, karthik, view, children }: { active: string; heartbeat?: string; karthik?: boolean; view?: 'karthik' | 'families' | 'family' | 'anand'; children: ReactNode }) {
  const who = WHO[view ?? (karthik ? 'karthik' : 'home')];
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
                <Link key={n.key} href={karthik && n.key === 'funds' ? '/karthik/funds' : n.href} className={n.key === active ? 'on' : ''}><I n={n.icon} />{n.label}</Link>
              ))}
            </nav>
          </div>
        ))}
        <div className="sidecard">
          <b>Never miss a trade</b>
          <span>Get the daily pre-market report in your inbox every evening.</span>
          <Link href="/reports" className="btn sm">View reports</Link>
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
            <Link href="/mailbox" className="bell" aria-label="Emails and alerts"><I n="bell" /></Link>
            <details className="who">
              <summary className="user">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={who.img} alt={who.name} className="avatar" />
                <div><b>{who.name}</b><small>{who.role}</small></div>
                <span className="chev">⌄</span>
              </summary>
              <div className="menu">
                <div className="mh">Switch view</div>
                {[
                  ['/karthik', '/avatars/karthik.svg', 'Karthik', 'Investment Head · every trade'],
                  ['/families', '/avatars/poc.svg', 'Family POC', 'All 14 families'],
                  ['/family/1', '/avatars/poc.svg', 'One family', 'Single family view'],
                  ['/anand', '/avatars/anand.svg', 'Mr Anand', 'Owner · overall summary'],
                  ['/about', '/logo.svg', 'About Anchorline', 'One-page overview'],
                ].map(([h, img, t, d]) => (
                  <Link key={h} href={h} className="mi">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt="" width="38" height="38" /><span><b>{t}</b><small>{d}</small></span>
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </div>
        {heartbeat && <div className="beat"><i />{heartbeat}</div>}
        {children}
        <footer>Simulated funds · Pilot environment · Learning exercise, not investment advice.</footer>
      </div>
    </div>
  );
}

/** Smooth curve through points (Catmull-Rom converted to cubic Béziers), like the reference's flowing lines. */
function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return '';
  const f = (n: number) => n.toFixed(1);
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), cl = (y: number) => Math.max(lo, Math.min(hi, y));
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(cl(p1[1] + (p2[1] - p0[1]) / 6))} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(cl(p2[1] - (p3[1] - p1[1]) / 6))} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

/** Gold and silver coin artwork for promo cards (pure SVG, no image files). */
export function Coins({ className }: { className?: string }) {
  const ridge = (cx: number, cy: number, r: number) => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * 2 * Math.PI; return <line key={i} x1={cx + Math.cos(a) * (r - 4)} y1={cy + Math.sin(a) * (r - 4)} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} stroke="#7a5314" strokeOpacity=".55" strokeWidth="2" />; });
  return (
    <svg className={className} viewBox="0 0 240 220" aria-hidden="true">
      <defs>
        <radialGradient id="cg" cx=".32" cy=".25" r=".95"><stop offset="0" stopColor="#fff6c9" /><stop offset=".3" stopColor="#f0c04a" /><stop offset=".7" stopColor="#b97f1d" /><stop offset="1" stopColor="#5e3d0c" /></radialGradient>
        <radialGradient id="sg" cx=".32" cy=".25" r=".95"><stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#c9ced2" /><stop offset=".8" stopColor="#6c7378" /><stop offset="1" stopColor="#3c4145" /></radialGradient>
        <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#000" floodOpacity=".55" /></filter>
      </defs>
      <g filter="url(#sh)" transform="rotate(-24 95 140)"><circle cx="95" cy="150" r="64" fill="url(#sg)" />{ridge(95, 150, 64)}<circle cx="95" cy="150" r="48" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="3" /><path d="M82 168v-36h14c10 0 16 5 16 18s-6 18-16 18zM90 140v20h6c6 0 8-4 8-10s-2-10-8-10z" fill="#e8ecee" fillOpacity=".7" /></g>
      <g filter="url(#sh)" transform="rotate(18 150 100)"><circle cx="150" cy="104" r="62" fill="url(#cg)" />{ridge(150, 104, 62)}<circle cx="150" cy="104" r="46" fill="none" stroke="#fff3c4" strokeOpacity=".6" strokeWidth="3" /><path d="M136 124V84h16c11 0 18 6 18 20s-7 20-18 20zM144 92v24h8c7 0 10-5 10-12s-3-12-10-12z" fill="#fff3c4" fillOpacity=".8" /></g>
      <g filter="url(#sh)" transform="rotate(-10 190 170)"><circle cx="186" cy="172" r="40" fill="url(#cg)" />{ridge(186, 172, 40)}<circle cx="186" cy="172" r="28" fill="none" stroke="#fff3c4" strokeOpacity=".55" strokeWidth="2.5" /></g>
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
  const tone = chipTone ?? 'up';
  return (
    <div className="card stat">
      <div className="k"><span>{k}</span><span className="dots">⋮</span></div>
      <div className={`v ${className ?? ''}`}>{v}
        {chip && (tone === 'grey'
          ? <span className="chip grey">{chip}</span>
          : <span className={`delta ${tone === 'down' ? 'dn' : ''}`}><i>{tone === 'down' ? '↘' : '↗'}</i>{chip}</span>)}
      </div>
    </div>
  );
}

/** Area chart: smooth line, vertical guides, right-hand axis, and a marker with a tooltip on the latest point (as in the reference). */
export function AreaChart({ points, base, label = 'Latest' }: { points: { ts: string | Date; equity: number }[]; base: number; label?: string }) {
  if (points.length < 2) return <div className="empty">The chart appears after the first few heartbeats.</div>;
  const W = 1000, H = 280, L = 12, R = 70, T = 16, B = 34;
  const xs = points.map((p) => +new Date(p.ts)), ys = points.map((p) => p.equity);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo0 = Math.min(base, ...ys), hi0 = Math.max(base, ...ys), pad = (hi0 - lo0 || 1) * 0.15, lo = lo0 - pad, hi = hi0 + pad;
  const X = (t: number) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  // thin the series so the curve stays smooth and light
  const step = Math.max(1, Math.floor(points.length / 80));
  const pts: [number, number][] = points.filter((_, i) => i % step === 0 || i === points.length - 1).map((p) => [X(+new Date(p.ts)), Y(p.equity)]);
  const line = smooth(pts);
  const area = `${line} L${X(x1).toFixed(1)},${H - B} L${X(x0).toFixed(1)},${H - B} Z`;
  const last = points[points.length - 1], lx = X(+new Date(last.ts)), ly = Y(last.equity);
  const ticks = [hi0, (hi0 + lo0) / 2, lo0];
  const labels = [0, 1, 2, 3, 4].map((i) => new Date(x0 + ((x1 - x0) * i) / 4));
  const tipX = Math.min(lx - 205, W - R - 210), change = last.equity / base - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Portfolio value over time">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3ddc97" stopOpacity=".22" /><stop offset="1" stopColor="#3ddc97" stopOpacity="0" /></linearGradient></defs>
      {[1, 2, 3, 4].map((i) => <line key={i} x1={L + (i / 4) * (W - L - R)} x2={L + (i / 4) * (W - L - R)} y1={T} y2={H - B} stroke="rgba(255,255,255,.045)" />)}
      <line x1={L} x2={W - R} y1={Y(base)} y2={Y(base)} stroke="rgba(255,255,255,.16)" strokeDasharray="4 5" />
      <path d={area} fill="url(#ag)" />
      <path d={line} fill="none" stroke="#3ddc97" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <line x1={lx} x2={lx} y1={ly} y2={H - B} stroke="rgba(61,220,151,.55)" strokeDasharray="3 4" />
      <line x1={L} x2={lx} y1={ly} y2={ly} stroke="rgba(61,220,151,.4)" strokeDasharray="3 4" />
      <circle cx={lx} cy={ly} r="9" fill="rgba(61,220,151,.18)" />
      <circle cx={lx} cy={ly} r="5" fill="#0f1213" stroke="#3ddc97" strokeWidth="2.5" />
      <g transform={`translate(${tipX},${Math.max(ly - 86, 2)})`}>
        <rect width="196" height="70" rx="12" fill="#161a1b" stroke="rgba(255,255,255,.1)" />
        <text x="14" y="20" fontSize="11" fill="#8a9390">{label}</text>
        <text x="14" y="43" fontSize="16" fontWeight="600" fill="#f1f4f2">{usd(last.equity)}</text>
        <rect x="134" y="29" width="48" height="20" rx="10" fill="rgba(61,220,151,.16)" stroke="rgba(61,220,151,.5)" />
        <text x="158" y="43" fontSize="11" fill="#3ddc97" textAnchor="middle">{change >= 0 ? '↗' : '↘'} {Math.abs(change * 100).toFixed(1)}%</text>
        <text x="14" y="61" fontSize="10" fill="#6b7370">{usd(last.equity - base)} since start</text>
      </g>
      {ticks.map((t, i) => <text key={i} x={W - R + 14} y={Y(t) + 4} fontSize="13" fill="#e3e8e5">{compact(t)}</text>)}
      {labels.map((d, i) => <text key={i} x={L + (i / 4) * (W - L - R)} y={H - 8} fontSize="12" fill="#e3e8e5" textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>{d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}</text>)}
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

/** Two-line card: buys (green) vs sells (amber) per day, as in the reference's ETH/USD card. */
export function ActivityCard({ data, title, pnl }: { data: { label: string; buys: number; sells: number }[]; title: string; pnl: number }) {
  const W = 300, H = 180, L = 26, B = 24, T = 10, R = 8;
  const top = Math.max(4, ...data.flatMap((d) => [d.buys, d.sells])), max = Math.ceil(top / 4) * 4;
  const X = (i: number) => L + (i / (data.length - 1)) * (W - L - R), Y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = (k: 'buys' | 'sells') => smooth(data.map((d, i) => [X(i), Y(d[k])] as [number, number]));
  const total = data.reduce((a, d) => a + d.buys, 0);
  return (
    <div className="card">
      <div className="row spread"><b>{title}</b><span className="dots">⋮</span></div>
      <div className="legend2"><span className="lg g"><i />Buy</span><span className="lg y"><i />Sell</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Buys and sells per day">
        {[0, 1, 2, 3, 4].map((f) => <g key={f}><line x1={L} x2={W - R} y1={Y((max / 4) * f)} y2={Y((max / 4) * f)} stroke="rgba(255,255,255,.05)" /><text x={L - 8} y={Y((max / 4) * f) + 4} fontSize="10" fill="#8a9390" textAnchor="end">{Math.round((max / 4) * f)}</text></g>)}
        <path d={path('buys')} fill="none" stroke="#3ddc97" strokeWidth="1.8" strokeLinecap="round" />
        <path d={path('sells')} fill="none" stroke="#c99a52" strokeWidth="1.8" strokeLinecap="round" />
        {data.map((d, i) => <text key={i} x={X(i)} y={H - 6} fontSize="10" fill="#8a9390" textAnchor="middle">{d.label}</text>)}
      </svg>
      <div className="foot2"><div className="row spread"><span>Realised P&amp;L</span><b className={cls(pnl)}>{usd(pnl)}</b></div><div className="row spread muted"><span>{total} buys this week</span><span>{data[0]?.label} – {data[data.length - 1]?.label}</span></div></div>
    </div>
  );
}

/** Period dropdown (Day … 5 Years). Plain links, so it works without JavaScript. */
export function RangeMenu({ current, path }: { current: RangeKey; path: string }) {
  const cur = RANGES.find((r) => r.key === current)?.label ?? 'Since 14 Dec';
  return (
    <details className="rangemenu">
      <summary className="pillbtn">{cur} <span className="chev">▾</span></summary>
      <div className="menu rm">
        <Link href={path} className={`mi${current === 'all' ? ' on' : ''}`}><span><b>Since 14 Dec</b></span></Link>
        {RANGES.map((r) => <Link key={r.key} href={`${path}?range=${r.key}`} className={`mi${current === r.key ? ' on' : ''}`}><span><b>{r.label}</b></span></Link>)}
      </div>
    </details>
  );
}

export function IndexCard({ name, tag, d }: { name: string; tag: string; d: Dow | null }) {
  const head = (live: string) => <div className="row spread"><b>{name} <span className="muted" style={{ fontWeight: 400 }}>· {tag}</span></b><span className="livepill lg g"><i />{live}</span></div>;
  if (!d) return <div className="card">{head('Unavailable')}<p className="muted" style={{ margin: '24px 0' }}>Live data unavailable right now. Retrying automatically.</p></div>;
  const W = 300, H = 120, L = 4, R = 4, T = 8, B = 8;
  const vs = d.pts.map((p) => p.v), lo = Math.min(...vs, d.prevClose), hi = Math.max(...vs, d.prevClose), pad = (hi - lo) * 0.12 || 1;
  const t0 = d.pts[0].t, t1 = d.pts[d.pts.length - 1].t;
  const X = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R), Y = (v: number) => T + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - T - B);
  const step = Math.max(1, Math.floor(d.pts.length / 50)), pts = d.pts.filter((_, i) => i % step === 0 || i === d.pts.length - 1).map((p) => [X(p.t), Y(p.v)] as [number, number]);
  const line = smooth(pts), up = d.change >= 0, col = up ? '#3ddc97' : '#ef5a5f', gid = `ix${tag}`;
  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <div className="card">
      {head(d.open ? 'Live' : 'Last close')}
      <div className="dowbig"><span>{fmt(d.price)}</span><span className={`delta ${up ? '' : 'dn'}`}><i>{up ? '↗' : '↘'}</i>{up ? '+' : ''}{d.pct.toFixed(2)}%</span></div>
      <div className="muted" style={{ fontSize: 12.5 }}>{up ? '+' : ''}{fmt(d.change)} today</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${name} intraday`}>
        <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".28" /><stop offset="1" stopColor={col} stopOpacity="0" /></linearGradient></defs>
        <line x1={L} x2={W - R} y1={Y(d.prevClose)} y2={Y(d.prevClose)} stroke="rgba(255,255,255,.22)" strokeDasharray="3 4" />
        <path d={`${line} L${pts[pts.length - 1][0].toFixed(1)},${H - B} L${pts[0][0].toFixed(1)},${H - B} Z`} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={col} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx={X(t1)} cy={Y(d.price)} r="3.5" fill="#0f1213" stroke={col} strokeWidth="2" />
      </svg>
      <div className="row spread muted" style={{ fontSize: 12 }}><span>L {fmt(d.low)}</span><span>H {fmt(d.high)}</span></div>
    </div>
  );
}

function ago(ts: number) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
}

/** Live markets: three index charts and a horizontally scrolling row of six headlines (four visible at a time). */
export function Markets({ data }: { data: MarketsData }) {
  return (
    <section className="markets">
      <h2 className="sec" style={{ marginTop: 26 }}>Live markets</h2>
      <div className="grid g3">{data.indexes.map((i) => <IndexCard key={i.sym} name={i.name} tag={i.tag} d={i.d} />)}</div>
      <div className="row spread" style={{ margin: '22px 0 10px' }}><h2 style={{ margin: 0 }}>Live market news</h2><span className="muted" style={{ fontSize: 12.5 }}>Scroll sideways for more →</span></div>
      <div className="newsrow">
        {data.news.length === 0 && <div className="card muted" style={{ flex: 1 }}>Headlines unavailable right now. Retrying automatically.</div>}
        {data.news.map((n) => (
          <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="card ncard">
            <div className="nimg">{n.img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={n.img} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span>{n.src.slice(0, 1).toUpperCase()}</span>}</div>
            <div className="row spread muted" style={{ fontSize: 12 }}><span>{n.src}</span><span>{n.ts ? ago(n.ts) : ''}</span></div>
            <b className="nt">{n.title}</b>
            <p className="nd">{n.desc}</p>
            <span className="chip ghost" style={{ alignSelf: 'flex-start' }}>Read ↗</span>
          </a>
        ))}
      </div>
      <AutoRefresh every={60} />
    </section>
  );
}

const PALETTE = ['#f7931a', '#627eea', '#26a17b', '#f0b90b', '#9b6bff', '#3ddc97', '#4aa3ff'];
export function Donut({ parts, total }: { parts: { label: string; value: number }[]; total: number }) {
  const R = 66, C = 2 * Math.PI * R;
  const shown = parts.filter((p) => p.value > 0);
  let off = 0, a = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
      <svg viewBox="0 0 176 176" width="190" height="190" role="img" aria-label="Allocation">
        <circle cx="88" cy="88" r={R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="3" />
        {shown.map((p, i) => {
          const len = (p.value / total) * C;
          const el = <circle key={p.label} cx="88" cy="88" r={R} fill="none" stroke={p.label === 'Cash' ? '#46504c' : PALETTE[i % PALETTE.length]} strokeWidth="4" strokeDasharray={`${Math.max(len - 6, 1)} ${C}`} strokeDashoffset={-off - 3} transform="rotate(-90 88 88)" strokeLinecap="round" />;
          off += len; return el;
        })}
        {shown.map((p, i) => {
          const frac = p.value / total, mid = (a + frac / 2) * 2 * Math.PI - Math.PI / 2; a += frac;
          const x = 88 + R * Math.cos(mid), y = 88 + R * Math.sin(mid), cash = p.label === 'Cash';
          return <g key={p.label}><circle cx={x} cy={y} r="13" fill={cash ? '#2b3330' : PALETTE[i % PALETTE.length]} stroke="#0f1213" strokeWidth="3" /><text x={x} y={y + 4} fontSize="11" fontWeight="700" fill="#fff" textAnchor="middle">{cash ? '$' : p.label.slice(0, 1)}</text></g>;
        })}
        <text x="88" y="82" textAnchor="middle" fontSize="10" fill="#8a9390">Total Balance</text>
        <text x="88" y="102" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f4f2">{usd(total)}</text>
      </svg>
      <div className="legend" style={{ flexDirection: 'column', gap: 6 }}>
        {parts.map((p, i) => <span key={p.label}><i style={{ background: p.label === 'Cash' ? '#46504c' : PALETTE[i % PALETTE.length] }} />{p.label} · {((p.value / total) * 100).toFixed(1)}%</span>)}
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
