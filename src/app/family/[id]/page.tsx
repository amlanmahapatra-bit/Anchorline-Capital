import { notFound } from 'next/navigation';
import { overview } from '@/lib/dash';
import { AreaChart, Bars, Guardrails, Panel, Shell, Stat, usd, pct, cls, when } from '@/lib/ui';
import { FAMILIES, START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Family({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fam = FAMILIES.find((f) => f.id === Number(id));
  if (!fam) notFound();
  const o = await overview();
  const eq = o.latest?.equity ?? START_CAPITAL;
  const start = START_CAPITAL * fam.share, value = eq * fam.share;
  const series = o.snaps.map((s) => ({ ts: s.ts, equity: s.equity * fam.share }));
  const bars = o.closed.slice(0, 5).reverse().map((t) => ({ label: t.symbol as string, value: (t.pnl ?? 0) * fam.share }));
  return (
    <Shell active="family">
      <h1>{fam.name}: your share</h1>
      <p className="sub">{(fam.share * 100).toFixed(2)}% of a simulated $100,000 pilot. Paper money only. Every figure is your family’s proportional share.</p>
      <div className="grid g3">
        <Stat k="Your share is worth" v={usd(value)} />
        <Stat k="Started with" v={usd(start)} />
        <Stat k="Gain / loss" v={usd(value - start)} chip={pct(value / start - 1)} chipTone={value >= start ? 'up' : 'down'} />
      </div>
      <div className="grid split" style={{ marginTop: 14 }}>
        <Panel title="Value over time"><AreaChart points={series} base={start} label="Your share" /></Panel>
        <Guardrails view="family" />
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Panel title="Gain / loss per completed trade (your share)"><Bars items={bars} /></Panel>
        <div className="card tbl"><div className="eyebrow" style={{ padding: '10px 12px 0' }}>What the portfolio holds now</div><table>
          <thead><tr><th>Stock</th><th>Why we own it</th><th className="num">Your amount</th><th>Sell by</th></tr></thead>
          <tbody>
            {o.open.length === 0 && <tr><td colSpan={4} className="empty">Fully in cash right now.</td></tr>}
            {o.open.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{t.thesis}</td><td className="num">{usd((t.entry_notional ?? 0) * fam.share)}</td><td>{t.deadline_date ?? 'to be set'}</td></tr>)}
          </tbody>
        </table></div>
      </div>
      <h2>Completed trades</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Stock</th><th>Closed</th><th className="num">Result</th><th className="num">Your gain / loss</th></tr></thead>
        <tbody>
          {o.closed.length === 0 && <tr><td colSpan={4} className="empty">No trades completed yet.</td></tr>}
          {o.closed.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{when(t.exit_at)}</td><td className={`num ${cls(t.return_pct)}`}>{pct(t.return_pct)}</td><td className={`num ${cls(t.pnl)}`}>{usd((t.pnl ?? 0) * fam.share)}</td></tr>)}
        </tbody>
      </table></div>
    </Shell>
  );
}
