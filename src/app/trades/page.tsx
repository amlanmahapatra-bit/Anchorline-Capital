import { overview } from '@/lib/dash';
import { Shell, usd, pct, cls, when } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Trades() {
  const [o] = await Promise.all([overview()]);
  return (
    <Shell active="trades">
      <h1>Trade log</h1>
      <p className="sub">Every trade with the reason and the news behind it.</p>
<h2 className="sec">Trades and reasons</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Stock</th><th>Status</th><th className="num">In</th><th className="num">Out</th><th className="num">Return</th><th>Why it was bought (and the news behind it)</th></tr></thead>
        <tbody>
          {o.trades.length === 0 && <tr><td colSpan={6} className="empty">No trades yet.</td></tr>}
          {o.trades.map((t) => (
            <tr key={t.id}>
              <td><b>{t.symbol}</b><div className="sub" style={{ margin: 0 }}>{t.session_date}</div></td>
              <td><span className={`tag ${t.status === 'closed' ? 'grey' : ''}`}>{t.status.replace('_', ' ')}</span>{t.deadline_date && t.status !== 'closed' && <div className="sub" style={{ margin: 0 }}>sell by {t.deadline_date}</div>}</td>
              <td className="num">{usd(t.entry_price)}<div className="sub" style={{ margin: 0 }}>{when(t.entry_at)}</div></td>
              <td className="num">{usd(t.exit_price)}<div className="sub" style={{ margin: 0 }}>{when(t.exit_at)}</div></td>
              <td className={`num ${cls(t.return_pct)}`}>{pct(t.return_pct)}<div className="sub" style={{ margin: 0 }}>{usd(t.pnl)}</div></td>
              <td>{t.thesis}
                <div className="sub" style={{ margin: 0 }}>{t.event_type} · confidence {Math.round((t.confidence ?? 0) * 100)}% · score {(t.score ?? 0).toFixed(2)}{t.exit_reason ? ` · exit: ${t.exit_reason}` : ''}</div>
                <ul className="news">{(t.news as any[]).map((n) => <li key={n.id}><a href={n.url} target="_blank" rel="noreferrer">{n.title}</a> ({n.source_id})</li>)}</ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </Shell>
  );
}
