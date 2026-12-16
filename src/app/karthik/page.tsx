import { overview, costsByDay, recentDecisions, recentEmails, settingsLog, reportsSent, sourceTable } from '@/lib/dash';
import { AreaChart, Bars, Donut, Guardrails, Panel, Shell, Stat, usd, pct, cls, when } from '@/lib/ui';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Karthik() {
  const [o, costs, decisions, emails, changes, reports, sources] = await Promise.all([overview(), costsByDay(), recentDecisions(), recentEmails(), settingsLog(), reportsSent(), sourceTable()]);
  const eq = o.latest?.equity ?? START_CAPITAL, cash = o.latest?.cash ?? START_CAPITAL;
  const totalCost = costs.reduce((a, c) => a + c.total, 0);
  const alloc = [{ label: 'Cash', value: Math.max(cash, 0) }, ...o.open.filter((t) => t.entry_notional).map((t) => ({ label: t.symbol as string, value: t.entry_notional as number }))];
  const allocTotal = alloc.reduce((a, p) => a + p.value, 0) || 1;
  const tradeBars = o.closed.slice(0, 5).reverse().map((t) => ({ label: t.symbol as string, value: (t.pnl ?? 0) as number }));
  const costBars = costs.slice(0, 5).reverse().map((c) => ({ label: c.day.slice(5), value: c.total }));
  return (
    <Shell active="karthik" heartbeat={`Last heartbeat · ${when(o.latest?.ts ?? null)}`}>
      <h1>Investment head</h1>
      <p className="sub">Every trade with the news that caused it, and what the system costs to run.</p>
      <div className="grid g3">
        <Stat k="Completed trades" v={`${o.closed.length} / 20`} chip="needed by 18 Dec" chipTone="grey" />
        <Stat k="Win rate" v={o.closed.length ? `${Math.round((o.wins / o.closed.length) * 100)}%` : '—'} chip={`${o.wins} of ${o.closed.length}`} chipTone={o.wins * 2 >= o.closed.length ? 'up' : 'down'} />
        <Stat k="Cost of running, total" v={usd(totalCost)} chip={`${costs.length} day(s)`} chipTone="grey" />
      </div>
      <div className="grid split" style={{ marginTop: 14 }}>
        <Panel title="Total assets">
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Portfolio analytics</div>
          <div className="row spread"><div className="row"><span className="big">{usd(eq)}</span><span className={`chip ${eq >= START_CAPITAL ? '' : 'red'} ghost`}>{pct(eq / START_CAPITAL - 1)}</span><span className="chip ghost">{usd(eq - START_CAPITAL)}</span></div><span className="chip grey">Since 14 Dec</span></div>
          <AreaChart points={o.snaps} base={START_CAPITAL} label="Latest value" />
        </Panel>
        <Guardrails view="karthik" />
      </div>
      <div className="grid g3" style={{ marginTop: 14 }}>
        <Panel title="Profit / loss per completed trade"><Bars items={tradeBars} /></Panel>
        <Panel title="Where the money is"><Donut parts={alloc} total={allocTotal} /></Panel>
        <Panel title="Running cost per day (AI + hosting)"><Bars items={costBars} fmt={(n) => '$' + n.toFixed(3)} /></Panel>
      </div>

      <h2>Trades and reasons</h2>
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

      <h2>Cost of running the system, per day</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Day (UTC)</th><th className="num">AI calls</th><th className="num">Tokens</th><th className="num">AI cost</th><th className="num">Hosting (set)</th><th className="num">Total</th></tr></thead>
        <tbody>
          {costs.length === 0 && <tr><td colSpan={6} className="empty">No AI usage recorded yet.</td></tr>}
          {costs.map((c) => <tr key={c.day}><td>{c.day}</td><td className="num">{c.calls}</td><td className="num">{c.tokens.toLocaleString()}</td><td className="num">{usd(c.llm)}</td><td className="num">{usd(c.infra)}</td><td className="num"><b>{usd(c.total)}</b></td></tr>)}
        </tbody>
      </table></div>
      <p className="sub" style={{ marginTop: 8 }}>AI cost is measured per call. Hosting is the fixed daily figure configured for this deployment.</p>

      <h2>Decisions, including quiet days</h2>
      <div className="card tbl"><table>
        <thead><tr><th>When</th><th>Stock</th><th>Decision</th><th>Why</th></tr></thead>
        <tbody>
          {decisions.length === 0 && <tr><td colSpan={4} className="empty">Nothing recorded yet.</td></tr>}
          {decisions.map((d) => <tr key={d.id}><td>{when(d.ts)}</td><td>{d.symbol ?? '—'}</td><td><span className={`tag ${d.action === 'buy' ? '' : 'grey'}`}>{d.action}</span></td><td>{d.reason}</td></tr>)}
        </tbody>
      </table></div>

      <h2>Emails and rule changes</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Received</th><th>From</th><th>Subject</th><th>What the system did</th></tr></thead>
        <tbody>
          {emails.length === 0 && <tr><td colSpan={4} className="empty">No emails yet.</td></tr>}
          {emails.map((e) => <tr key={e.id}><td>{when(e.received_at)}</td><td>{e.from_addr}{!e.authorised && <> <span className="tag warn">not authorised</span></>}</td><td>{e.subject}</td><td><span className={`tag ${e.outcome === 'applied' ? '' : 'grey'}`}>{e.outcome}</span> {e.detail}</td></tr>)}
        </tbody>
      </table></div>
      {changes.length > 0 && <><h2>Rules changed by instruction</h2><div className="card tbl"><table><thead><tr><th>When</th><th>Change</th></tr></thead><tbody>{changes.map((c, i) => <tr key={i}><td>{when(c.ts)}</td><td>{c.note}<div className="sub" style={{ margin: 0 }}>{JSON.stringify(c.changes)}</div></td></tr>)}</tbody></table></div></>}

      <h2>Rules in force</h2>
      <div className="card"><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>{JSON.stringify(o.settings, null, 2)}</pre></div>

      <h2>News sources and how far each is trusted</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Source</th><th>Health</th><th className="num">Items seen</th><th className="num">Trades</th><th className="num">Wins</th><th className="num">Trust</th></tr></thead>
        <tbody>{sources.map((s) => <tr key={s.id}><td>{s.name}<div className="sub" style={{ margin: 0 }}>{s.url ?? 'API'}</div></td><td>{s.last_error ? <span className="tag warn" title={s.last_error}>error</span> : s.last_ok ? <span className="tag">ok</span> : <span className="tag grey">not yet polled</span>}</td><td className="num">{s.items_seen}</td><td className="num">{s.n_trades}</td><td className="num">{s.wins}</td><td className="num">{Math.round(s.trust * 100)}%</td></tr>)}</tbody>
      </table></div>

      <h2>Daily reports emailed</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Trading day</th><th>Sent</th><th>Subject</th><th>Delivered</th></tr></thead>
        <tbody>
          {reports.length === 0 && <tr><td colSpan={4} className="empty">No report sent yet.</td></tr>}
          {reports.map((r) => <tr key={r.session_date}><td>{r.session_date}</td><td>{when(r.sent_at)}</td><td>{r.subject}</td><td>{r.delivered ? 'yes' : `no: ${r.error}`}</td></tr>)}
        </tbody>
      </table></div>
    </Shell>
  );
}
