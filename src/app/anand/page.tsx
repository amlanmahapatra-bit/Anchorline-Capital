import { activityByDay, overview } from '@/lib/dash';
import { getDow } from '@/lib/market';
import { DowCard, AreaChart, Donut, Guardrails, Panel, Promo, RangeBar, Shell, Stat, usd, pct, cls } from '@/lib/ui';
import { BalanceToggle } from '@/lib/BalanceToggle';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Anand() {
  const [o, activity] = await Promise.all([overview(), activityByDay()]);
  const eq = o.latest?.equity ?? START_CAPITAL, cash = o.latest?.cash ?? START_CAPITAL;
  const best = [...o.closed].sort((a, b) => (b.return_pct ?? 0) - (a.return_pct ?? 0))[0];
  const worst = [...o.closed].sort((a, b) => (a.return_pct ?? 0) - (b.return_pct ?? 0))[0];
  const invested = Math.max(eq - cash, 0);
  return (
    <Shell active="portfolio">
      <h1 className="sr">Portfolio summary</h1>
      <div className="dash">
        <div className="dl">
          <div className="grid g3">
            <Stat k="Portfolio value" v={usd(eq)} chip={pct(eq / START_CAPITAL - 1)} chipTone={eq >= START_CAPITAL ? 'up' : 'down'} />
            <Stat k="Trades completed" v={o.closed.length} chip={`${o.wins} profitable`} chipTone="up" />
            <Stat k="Best / worst trade" v={best ? `${best.symbol} ${pct(best.return_pct)}` : '—'} chip={worst ? `${worst.symbol} ${pct(worst.return_pct)}` : undefined} chipTone={worst && (worst.return_pct ?? 0) < 0 ? 'down' : 'grey'} />
          </div>
          <Panel title="Total assets">
            <div style={{ fontWeight: 600, marginBottom: 8 }}>How the portfolio is doing</div>
            <BalanceToggle right={<span className="pillbtn">Since 14 Dec ▾</span>}><span className="big">{usd(eq)}</span><span className={`chip ghost ${eq >= START_CAPITAL ? '' : 'red'}`}>{pct(eq / START_CAPITAL - 1)}</span><span className="chip ghost">{usd(eq - START_CAPITAL)}</span></BalanceToggle>
            <AreaChart points={o.snaps} base={START_CAPITAL} label="Latest value" />
            <RangeBar labels={['14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']} />
          </Panel>
          <div className="grid g2">
            <Panel title="In the market vs cash"><Donut parts={[{ label: 'Cash', value: cash }, { label: 'Invested', value: invested }]} total={Math.max(eq, 1)} /></Panel>
            <Panel title="Return so far"><div className={`big ${cls(eq - START_CAPITAL)}`}>{usd(eq - START_CAPITAL)}</div><p className="sub">on a starting {usd(START_CAPITAL)}</p><p className="sub">{o.closed.length ? `${o.closed.length} trades completed, ${o.wins} profitable.` : 'No trades completed yet.'}</p></Panel>
          </div>
        </div>
        <div className="dr">
          <Promo title="Your portfolio at a glance" text="A short, plain answer to how the portfolio is doing overall." cta="See analytics" href="/karthik" />
          <DowCard dow={await getDow()} pnl={o.realised} />
          <Guardrails view="anand" />
        </div>
      </div>
    </Shell>
  );
}
