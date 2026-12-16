import Link from 'next/link';
import { searchAll } from '@/lib/dash';
import { Shell, when } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const term = ((await searchParams).q ?? '').trim().slice(0, 80);
  const r = term ? await searchAll(term) : { trades: [], decisions: [], news: [] };
  const none = term && !r.trades.length && !r.decisions.length && !r.news.length;
  return (
    <Shell active="">
      <h1 style={{ fontSize: 22 }}>{term ? <>Results for “{term}”</> : 'Search'}</h1>
      {!term && <p className="sub">Type a stock, company or keyword in the search box above to search trades, decisions and news.</p>}
      {none && <p className="sub">Nothing matched “{term}”.</p>}
      {r.trades.length > 0 && <><h2>Trades</h2><div className="card">{r.trades.map((t) => <div key={t.id} className="hit"><b>{t.symbol}</b> <span className="tag grey">{t.status.replace('_', ' ')}</span> <span className="muted">{t.session_date}</span><div>{t.thesis}</div><Link href="/karthik/log#trades" className="muted">Open trade log</Link></div>)}</div></>}
      {r.decisions.length > 0 && <><h2>Decisions</h2><div className="card">{r.decisions.map((d) => <div key={d.id} className="hit"><span className={`tag ${d.action === 'buy' ? '' : 'grey'}`}>{d.action}</span> <b>{d.symbol ?? ''}</b> <span className="muted">{when(d.ts)}</span><div>{d.reason}</div></div>)}</div></>}
      {r.news.length > 0 && <><h2>News</h2><div className="card">{r.news.map((n) => <div key={n.id} className="hit"><a href={n.url} target="_blank" rel="noreferrer">{n.title}</a> <span className="muted">({n.source_id}, {when(n.published_at)})</span></div>)}</div></>}
    </Shell>
  );
}
