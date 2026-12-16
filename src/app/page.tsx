import Link from 'next/link';
import { activityByDay, overview, recentDecisions } from '@/lib/dash';
import { getMarkets } from '@/lib/market';
import { Markets, RangeMenu, AreaChart, Panel, Promo, RangeBar, Shell, Stat, usd, pct, when } from '@/lib/ui';
import { parseRange, windowed } from '@/lib/range';
import { BalanceToggle } from '@/lib/BalanceToggle';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

/** Dashboard: portfolio headline, then one preview picture and the guardrails for each of the four views (previews are sample data). */
export default async function Home({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const [o, activity, decisions] = await Promise.all([overview(), activityByDay(), recentDecisions()]);
  const rg = parseRange((await searchParams).range);
  const w = windowed(o.snaps, rg, START_CAPITAL), wb = w.base;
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
            <BalanceToggle right={<RangeMenu current={rg} path="/"/>}><span className="big">{usd(eq)}</span><span className={`chip ghost ${eq >= wb ? '' : 'red'}`}>{pct(eq / wb - 1)}</span><span className="chip ghost">{usd(eq - wb)}</span></BalanceToggle>
            <AreaChart points={w.pts} base={wb} label="Latest value" />
            <RangeBar labels={['14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']} />
          </Panel>
        </div>
        <div className="dr">
          <Promo title="Switch to Algorithmic Trading" text="News-driven decisions, explained one trade at a time." cta="View trade log" href="/karthik/log#trades" />
        </div>
      </div>

      <h2>Latest decisions</h2>
      <div className="card tbl"><table>
        <thead><tr><th>When</th><th>Stock</th><th>Decision</th><th>Why</th></tr></thead>
        <tbody>
          {decisions.length === 0 && <tr><td colSpan={4} className="empty">The first decisions appear when the market opens.</td></tr>}
          {decisions.slice(0, 6).map((d) => <tr key={d.id}><td>{when(d.ts)}</td><td>{d.symbol ?? '—'}</td><td><span className={`tag ${d.action === 'buy' ? '' : 'grey'}`}>{d.action}</span></td><td>{d.reason}</td></tr>)}
        </tbody>
      </table></div>
      <Markets data={await getMarkets()} />
    </Shell>
  );
}
