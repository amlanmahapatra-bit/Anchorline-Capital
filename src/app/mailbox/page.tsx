import { recentEmails, settingsLog } from '@/lib/dash';
import { Shell, usd, pct, cls, when } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Mailbox() {
  const [emails, changes] = await Promise.all([recentEmails(), settingsLog()]);
  return (
    <Shell active="mailbox">
      <h1>Mailbox</h1>
      <p className="sub">Emails received, and the rule changes they caused.</p>
<h2 className="sec">Emails and rule changes</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Received</th><th>From</th><th>Subject</th><th>What the system did</th></tr></thead>
        <tbody>
          {emails.length === 0 && <tr><td colSpan={4} className="empty">No emails yet.</td></tr>}
          {emails.map((e) => <tr key={e.id}><td>{when(e.received_at)}</td><td>{e.from_addr}{!e.authorised && <> <span className="tag warn">not authorised</span></>}</td><td>{e.subject}</td><td><span className={`tag ${e.outcome === 'applied' ? '' : 'grey'}`}>{e.outcome}</span> {e.detail}</td></tr>)}
        </tbody>
      </table></div>
      {changes.length > 0 && <><h2>Rules changed by instruction</h2><div className="card tbl"><table><thead><tr><th>When</th><th>Change</th></tr></thead><tbody>{changes.map((c, i) => <tr key={i}><td>{when(c.ts)}</td><td>{c.note}<div className="sub" style={{ margin: 0 }}>{JSON.stringify(c.changes)}</div></td></tr>)}</tbody></table></div></>}
    </Shell>
  );
}
