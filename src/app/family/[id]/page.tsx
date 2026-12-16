import { notFound } from 'next/navigation';
import { activityByDay, overview } from '@/lib/dash';
import { getMarkets } from '@/lib/market';
import { Markets, RangeMenu, AreaChart, Bars, Guardrails, Panel, Promo, RangeBar, Shell, Stat, usd, pct, cls, when } from '@/lib/ui';
import { parseRange, windowed } from '@/lib/range';
import { BalanceToggle } from '@/lib/BalanceToggle';
import { FAMILIES, START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Family({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string }> }) {
  const { id } = await params;
  const fam = FAMILIES.find((f) => f.id === Number(id));
  if (!fam) notFound();
  const [o, activity] = await Promise.all([overview(), activityByDay()]);
  const rg = parseRange((await searchParams).range);
  const eq = o.latest?.equity ?? START_CAPITAL;
  const start = START_CAPITAL * fam.share, value = eq * fam.share;
  const w = windowed(o.snaps.map((s) => ({ ts: s.ts, equity: s.equity * fam.share })), rg, start);
  const series = w.pts, wb = w.base;
  const bars = o.closed.slice(0, 5).reverse().map((t) => ({ label: t.symbol as string, value: (t.pnl ?? 0) * fam.share }));
  return (
    <Shell view="family" active="family">
      <h1 className="sr">{fam.name}</h1>
      <div className="dash">
        <div className="dl">
          <div className="grid g3">
            <Stat k="Your share is worth" v={usd(value)} />
            <Stat k="Started with" v={usd(start)} />
            <Stat k="Gain / loss" v={usd(value - start)} chip={pct(value / start - 1)} chipTone={value >= start ? 'up' : 'down'} />
          </div>
          <Panel title={`${fam.name} · ${(fam.share * 100).toFixed(2)}% of the portfolio`}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Your share over time</div>
            <BalanceToggle right={<RangeMenu current={rg} path={`/family/${fam.id}`}/>}><span className="big">{usd(value)}</span><span className={`chip ghost ${value >= wb ? '' : 'red'}`}>{pct(value / wb - 1)}</span><span className="chip ghost">{usd(value - wb)}</span></BalanceToggle>
            <AreaChart points={series} base={wb} label="Your share" />
            <RangeBar labels={['14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']} />
          </Panel>
          <div className="grid g2">
            <Panel title="Gain / loss per completed trade (your share)"><Bars items={bars} /></Panel>
            <div className="card tbl"><div className="eyebrow" style={{ padding: '10px 12px 0' }}>What the portfolio holds now</div><table>
              <thead><tr><th>Stock</th><th>Why we own it</th><th className="num">Your amount</th><th>Sell by</th></tr></thead>
              <tbody>
                {o.open.length === 0 && <tr><td colSpan={4} className="empty">Fully in cash right now.</td></tr>}
                {o.open.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{t.thesis}</td><td className="num">{usd((t.entry_notional ?? 0) * fam.share)}</td><td>{t.deadline_date ?? 'to be set'}</td></tr>)}
              </tbody>
            </table></div>
          </div>
        </div>
        <div className="dr">
          <Promo title="Your family's share" text="Every figure here is your family's proportional share of the portfolio." cta="All families" href="/families" />
          <Guardrails view="family" />
        </div>
      </div>
      <h2>Completed trades</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Stock</th><th>Closed</th><th className="num">Result</th><th className="num">Your gain / loss</th></tr></thead>
        <tbody>
          {o.closed.length === 0 && <tr><td colSpan={4} className="empty">No trades completed yet.</td></tr>}
          {o.closed.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{when(t.exit_at)}</td><td className={`num ${cls(t.return_pct)}`}>{pct(t.return_pct)}</td><td className={`num ${cls(t.pnl)}`}>{usd((t.pnl ?? 0) * fam.share)}</td></tr>)}
        </tbody>
      </table></div>
      <Markets data={await getMarkets()} />
    </Shell>
  );
}
