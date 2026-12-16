import { overview } from '@/lib/dash';
import { EquityChart, Stat, usd, pct, cls } from '@/lib/ui';
import { START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Anand() {
  const o = await overview();
  const eq = o.latest?.equity ?? START_CAPITAL;
  const best = [...o.closed].sort((a, b) => (b.return_pct ?? 0) - (a.return_pct ?? 0))[0];
  const worst = [...o.closed].sort((a, b) => (a.return_pct ?? 0) - (b.return_pct ?? 0))[0];
  const head = eq >= START_CAPITAL ? 'The portfolio is ahead.' : 'The portfolio is behind.';
  return (
    <>
      <h1>How the portfolio is doing</h1>
      <p className="sub">{o.closed.length ? `${head} ${o.closed.length} trades completed, ${o.wins} of them profitable.` : 'The pilot has not completed any trades yet.'}</p>
      <div className="grid">
        <Stat k="Portfolio value" v={usd(eq)} />
        <Stat k="Return so far" v={`${usd(eq - START_CAPITAL)} (${pct(eq / START_CAPITAL - 1)})`} className={cls(eq - START_CAPITAL)} />
        <Stat k="Trades completed" v={o.closed.length} />
        <Stat k="Profitable trades" v={o.closed.length ? `${o.wins} of ${o.closed.length}` : '—'} />
        <Stat k="Money in the market now" v={usd(o.latest ? o.latest.equity - o.latest.cash : 0)} />
        <Stat k="Cash on hand" v={usd(o.latest?.cash ?? START_CAPITAL)} />
      </div>
      <h2>Portfolio value</h2>
      <EquityChart points={o.snaps} base={START_CAPITAL} />
      {best && <div className="grid" style={{ marginTop: 16 }}>
        <Stat k="Best trade" v={`${best.symbol} ${pct(best.return_pct)}`} className="up" />
        <Stat k="Worst trade" v={`${worst!.symbol} ${pct(worst!.return_pct)}`} className={cls(worst!.return_pct)} />
      </div>}
    </>
  );
}
