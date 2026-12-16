import { overview } from '@/lib/dash';
import { AreaChart, Donut, Guardrails, Panel, Shell, Stat, usd, pct, cls } from '@/lib/ui';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Anand() {
  const o = await overview();
  const eq = o.latest?.equity ?? START_CAPITAL, cash = o.latest?.cash ?? START_CAPITAL;
  const best = [...o.closed].sort((a, b) => (b.return_pct ?? 0) - (a.return_pct ?? 0))[0];
  const worst = [...o.closed].sort((a, b) => (a.return_pct ?? 0) - (b.return_pct ?? 0))[0];
  const invested = Math.max(eq - cash, 0);
  const head = eq >= START_CAPITAL ? 'The portfolio is ahead.' : 'The portfolio is behind.';
  return (
    <Shell active="anand">
      <h1>How the portfolio is doing</h1>
      <p className="sub">{o.closed.length ? `${head} ${o.closed.length} trades completed, ${o.wins} of them profitable.` : 'The pilot has not completed any trades yet.'}</p>
      <div className="grid g3">
        <Stat k="Portfolio value" v={usd(eq)} chip={pct(eq / START_CAPITAL - 1)} chipTone={eq >= START_CAPITAL ? 'up' : 'down'} />
        <Stat k="Trades completed" v={o.closed.length} chip={`${o.wins} profitable`} chipTone="up" />
        <Stat k="Best / worst trade" v={best ? `${best.symbol} ${pct(best.return_pct)}` : '—'} chip={worst ? `${worst.symbol} ${pct(worst.return_pct)}` : undefined} chipTone={worst && (worst.return_pct ?? 0) < 0 ? 'down' : 'grey'} />
      </div>
      <div className="grid split" style={{ marginTop: 14 }}>
        <Panel title="Total assets"><div className="big" style={{ marginBottom: 6 }}>{usd(eq)}</div><AreaChart points={o.snaps} base={START_CAPITAL} label="Latest value" /></Panel>
        <Guardrails view="anand" />
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Panel title="In the market vs cash"><Donut parts={[{ label: 'Cash', value: cash }, { label: 'Invested', value: invested }]} total={Math.max(eq, 1)} /></Panel>
        <Panel title="Return so far"><div className={`big ${cls(eq - START_CAPITAL)}`}>{usd(eq - START_CAPITAL)}</div><p className="sub">on a starting $100,000 of paper money</p></Panel>
      </div>
    </Shell>
  );
}
