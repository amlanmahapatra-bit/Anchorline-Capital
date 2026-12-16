import Link from 'next/link';
import { activityByDay, overview, costsByDay, recentDecisions, recentEmails, settingsLog, reportsSent, sourceTable } from '@/lib/dash';
import { getMarkets } from '@/lib/market';
import { Markets, RangeMenu, AreaChart, Bars, Donut, Guardrails, Panel, Promo, RangeBar, Shell, Stat, usd, pct, cls, when } from '@/lib/ui';
import { parseRange, windowed } from '@/lib/range';
import { BalanceToggle } from '@/lib/BalanceToggle';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Karthik({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const [o, costs, decisions, emails, changes, reports, sources, activity] = await Promise.all([overview(), costsByDay(), recentDecisions(), recentEmails(), settingsLog(), reportsSent(), sourceTable(), activityByDay()]);
  const rg = parseRange((await searchParams).range);
  const w = windowed(o.snaps, rg, START_CAPITAL), wb = w.base;
  const eq = o.latest?.equity ?? START_CAPITAL, cash = o.latest?.cash ?? START_CAPITAL;
  const totalCost = costs.reduce((a, c) => a + c.total, 0);
  const alloc = [{ label: 'Cash', value: Math.max(cash, 0) }, ...o.open.filter((t) => t.entry_notional).map((t) => ({ label: t.symbol as string, value: t.entry_notional as number }))];
  const allocTotal = alloc.reduce((a, p) => a + p.value, 0) || 1;
  const tradeBars = o.closed.slice(0, 5).reverse().map((t) => ({ label: t.symbol as string, value: (t.pnl ?? 0) as number }));
  const best = [...o.closed].sort((x, y) => (y.pnl ?? 0) - (x.pnl ?? 0))[0];
  const costBars = costs.slice(0, 5).reverse().map((c) => ({ label: c.day.slice(5), value: c.total }));
  return (
    <Shell karthik active="analytics">
      <h1 className="sr">Investment head</h1>
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 12 }}><Link href="/karthik/funds" className="btn sm">Funds and trading</Link></div>
      <div className="dash">
        <div className="dl">
          <div className="grid g3">
            <Stat k="Completed trades" v={`${o.closed.length} / 20`} chip="needed by 18 Dec" chipTone="grey" />
            <Stat k="Win rate" v={o.closed.length ? `${Math.round((o.wins / o.closed.length) * 100)}%` : '—'} chip={`${o.wins} of ${o.closed.length}`} chipTone={o.wins * 2 >= o.closed.length ? 'up' : 'down'} />
            <Stat k="Cost of running, total" v={usd(totalCost)} chip={`${costs.length} day(s)`} chipTone="grey" />
          </div>
          <Panel title="Total assets">
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Portfolio Analytics</div>
            <BalanceToggle right={<RangeMenu current={rg} path="/karthik"/>}><span className="big">{usd(eq)}</span><span className={`chip ${eq >= wb ? '' : 'red'} ghost`}>{pct(eq / wb - 1)}</span><span className="chip ghost">{usd(eq - wb)}</span></BalanceToggle>
            <AreaChart points={w.pts} base={wb} label="Latest value" />
            <RangeBar labels={['14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']} />
          </Panel>
          <div className="grid g2">
            <Panel title="Profit / loss per completed trade">
              <div className="row spread"><div className="head-sym"><span className="sym">{best ? (best.symbol as string).slice(0, 1) : '–'}</span><div><b>{best ? best.symbol : 'No trades yet'}</b><div className="muted">{best ? 'Best completed trade' : 'Awaiting first close'}</div></div></div>{best && <div className="row"><b>{usd(best.pnl)}</b><span className="chip">{pct(best.return_pct)}</span></div>}</div>
              <Bars items={tradeBars} />
            </Panel>
            <Panel title="Assets Allocation"><Donut parts={alloc} total={allocTotal} /></Panel>
          </div>
        </div>
        <div className="dr">
          <Promo title="Every trade, explained" text="Each position carries its news source, thesis and exit date." cta="View trade log" href="/trades" />
          <Guardrails view="karthik" />
          <Panel title="Running cost per day (AI + hosting)"><Bars items={costBars} fmt={(n) => '$' + n.toFixed(3)} /></Panel>
        </div>
      </div>

      <Markets data={await getMarkets()} />
    </Shell>
  );
}
