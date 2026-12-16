import Link from 'next/link';
import { activityByDay, overview, recentDecisions } from '@/lib/dash';
import { GUARDRAILS } from '@/lib/guardrails';
import { getDow } from '@/lib/market';
import { DowCard, AreaChart, Panel, Promo, RangeBar, Shell, Stat, usd, pct, when } from '@/lib/ui';
import { BalanceToggle } from '@/lib/BalanceToggle';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

/** Dashboard: portfolio headline, then one preview picture and the guardrails for each of the four views (previews are sample data). */
export default async function Home() {
  const [o, activity, decisions] = await Promise.all([overview(), activityByDay(), recentDecisions()]);
  const eq = o.latest?.equity ?? START_CAPITAL;
  return (
    <Shell active="dashboard" heartbeat={`Last heartbeat · ${when(o.latest?.ts ?? null)}`}>
      <h1 className="sr">Dashboard</h1>
      <div className="dash">
        <div className="dl">
          <div className="grid g3">
            <Stat k="Total Trades" v={o.trades.length} chip={`${o.open.length} open`} chipTone="grey" />
            <Stat k="Completed Trades" v={`${o.closed.length} / 20`} chip={o.closed.length ? `${o.wins} profitable` : 'pilot target'} chipTone={o.closed.length ? 'up' : 'grey'} />
            <Stat k="Portfolio Return" v={pct(eq / START_CAPITAL - 1)} chip={usd(eq - START_CAPITAL)} chipTone={eq >= START_CAPITAL ? 'up' : 'down'} />
          </div>
          <Panel title="Total assets">
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Portfolio Analytics</div>
            <BalanceToggle right={<span className="pillbtn">Since 14 Dec ▾</span>}><span className="big">{usd(eq)}</span><span className={`chip ghost ${eq >= START_CAPITAL ? '' : 'red'}`}>{pct(eq / START_CAPITAL - 1)}</span><span className="chip ghost">{usd(eq - START_CAPITAL)}</span></BalanceToggle>
            <AreaChart points={o.snaps} base={START_CAPITAL} label="Latest value" />
            <RangeBar labels={['14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']} />
          </Panel>
        </div>
        <div className="dr">
          <Promo title="Switch to Algorithmic Trading" text="News-driven decisions, explained one trade at a time." cta="View trade log" href="/karthik#trades" />
          <DowCard dow={await getDow()} pnl={o.realised} />
        </div>
      </div>

      <h2>Choose your view</h2>
      <div className="grid g2">
        {GUARDRAILS.map((g) => (
          <Link key={g.key} href={g.href} className="card vcard">
            <div className="row spread"><div><div className="eyebrow">{g.audience}</div><div style={{ fontSize: 18, fontWeight: 600 }}>{g.name}</div></div><span className="chip ghost">Open view</span></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/previews/${g.key}.png`} alt={`Preview of the ${g.name} view (sample data)`} />
            <div className="gr">
              <h4>Shows</h4><ul>{g.sees.slice(0, 3).map((s) => <li key={s}>{s}</li>)}</ul>
              <h4>Never</h4><ul className="no">{g.never.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          </Link>
        ))}
      </div>

      <h2>Latest decisions</h2>
      <div className="card tbl"><table>
        <thead><tr><th>When</th><th>Stock</th><th>Decision</th><th>Why</th></tr></thead>
        <tbody>
          {decisions.length === 0 && <tr><td colSpan={4} className="empty">The first decisions appear when the market opens.</td></tr>}
          {decisions.slice(0, 6).map((d) => <tr key={d.id}><td>{when(d.ts)}</td><td>{d.symbol ?? '—'}</td><td><span className={`tag ${d.action === 'buy' ? '' : 'grey'}`}>{d.action}</span></td><td>{d.reason}</td></tr>)}
        </tbody>
      </table></div>
    </Shell>
  );
}
