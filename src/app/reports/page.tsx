import { costsByDay, recentDecisions, reportsSent } from '@/lib/dash';
import { Shell, usd, pct, cls, when } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Reports() {
  const [reports, costs, decisions] = await Promise.all([reportsSent(), costsByDay(), recentDecisions()]);
  return (
    <Shell active="reports">
      <h1>Daily reports</h1>
      <p className="sub">The evening report emails, decisions including quiet days, and the cost of running the system.</p>
<h2 className="sec">Daily reports emailed</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Trading day</th><th>Sent</th><th>Subject</th><th>Delivered</th></tr></thead>
        <tbody>
          {reports.length === 0 && <tr><td colSpan={4} className="empty">No report sent yet.</td></tr>}
          {reports.map((r) => <tr key={r.session_date}><td>{r.session_date}</td><td>{when(r.sent_at)}</td><td>{r.subject}</td><td>{r.delivered ? 'yes' : `no: ${r.error}`}</td></tr>)}
        </tbody>
      </table></div>

<h2 className="sec">Cost of running the system, per day</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Day (UTC)</th><th className="num">AI calls</th><th className="num">Tokens</th><th className="num">AI cost</th><th className="num">Hosting (set)</th><th className="num">Total</th></tr></thead>
        <tbody>
          {costs.length === 0 && <tr><td colSpan={6} className="empty">No AI usage recorded yet.</td></tr>}
          {costs.map((c) => <tr key={c.day}><td>{c.day}</td><td className="num">{c.calls}</td><td className="num">{c.tokens.toLocaleString()}</td><td className="num">{usd(c.llm)}</td><td className="num">{usd(c.infra)}</td><td className="num"><b>{usd(c.total)}</b></td></tr>)}
        </tbody>
      </table></div>
      <p className="sub" style={{ marginTop: 8 }}>AI cost is measured per call. Hosting is the fixed daily figure configured for this deployment.</p>

<h2 className="sec">Decisions, including quiet days</h2>
      <div className="card tbl"><table>
        <thead><tr><th>When</th><th>Stock</th><th>Decision</th><th>Why</th></tr></thead>
        <tbody>
          {decisions.length === 0 && <tr><td colSpan={4} className="empty">Nothing recorded yet.</td></tr>}
          {decisions.map((d) => <tr key={d.id}><td>{when(d.ts)}</td><td>{d.symbol ?? '—'}</td><td><span className={`tag ${d.action === 'buy' ? '' : 'grey'}`}>{d.action}</span></td><td>{d.reason}</td></tr>)}
        </tbody>
      </table></div>
    </Shell>
  );
}
