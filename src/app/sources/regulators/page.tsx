import { sourceTable } from '@/lib/dash';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Regulators() {
  const sources = await sourceTable();
  return (
    <Shell active="sources">
      <h1>Regulator filings</h1>
      <p className="sub">Official filings read directly from regulators.</p>
<h2 className="sec">News sources and how far each is trusted</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Source</th><th>Health</th><th className="num">Items seen</th><th className="num">Trades</th><th className="num">Wins</th><th className="num">Trust</th></tr></thead>
        <tbody>{sources.filter((s) => /sec|edgar|filing|regulat|8-?k/i.test(`${s.id} ${s.name}`)).map((s) => <tr key={s.id}><td>{s.name}<div className="sub" style={{ margin: 0 }}>{s.url ?? 'API'}</div></td><td>{s.last_error ? <span className="tag warn" title={s.last_error}>error</span> : s.last_ok ? <span className="tag">ok</span> : <span className="tag grey">not yet polled</span>}</td><td className="num">{s.items_seen}</td><td className="num">{s.n_trades}</td><td className="num">{s.wins}</td><td className="num">{Math.round(s.trust * 100)}%</td></tr>)}</tbody>
      </table></div>
    </Shell>
  );
}
