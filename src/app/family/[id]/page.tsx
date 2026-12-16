import { notFound } from 'next/navigation';
import Link from 'next/link';
import { overview } from '@/lib/dash';
import { EquityChart, Stat, usd, pct, cls, when } from '@/lib/ui';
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
  return (
    <>
      <h1>{fam.name}: your share of the portfolio</h1>
      <p className="sub">{(fam.share * 100).toFixed(2)}% of a simulated $100,000 pilot. Paper money only. Every figure below is your family's proportional share.</p>
      <div className="grid">
        <Stat k="Your share is worth" v={usd(value)} />
        <Stat k="Started with" v={usd(start)} />
        <Stat k="Gain / loss" v={`${usd(value - start)} (${pct(value / start - 1)})`} className={cls(value - start)} />
        <Stat k="Trades completed" v={o.closed.length} />
      </div>
      <h2>Value over time</h2>
      <EquityChart points={series} base={start} />
      <h2>What the portfolio holds now</h2>
      <table>
        <thead><tr><th>Stock</th><th>Why we own it</th><th className="num">Your amount</th><th>Sell by</th></tr></thead>
        <tbody>
          {o.open.length === 0 && <tr><td colSpan={4} className="empty">Fully in cash right now.</td></tr>}
          {o.open.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{t.thesis}</td><td className="num">{usd((t.entry_notional ?? 0) * fam.share)}</td><td>{t.deadline_date ?? 'to be set'}</td></tr>)}
        </tbody>
      </table>
      <h2>Completed trades</h2>
      <table>
        <thead><tr><th>Stock</th><th>Closed</th><th className="num">Result</th><th className="num">Your gain / loss</th></tr></thead>
        <tbody>
          {o.closed.length === 0 && <tr><td colSpan={4} className="empty">No trades completed yet.</td></tr>}
          {o.closed.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td>{when(t.exit_at)}</td><td className={`num ${cls(t.return_pct)}`}>{pct(t.return_pct)}</td><td className={`num ${cls(t.pnl)}`}>{usd((t.pnl ?? 0) * fam.share)}</td></tr>)}
        </tbody>
      </table>
      <p className="sub">Other families: {FAMILIES.map((f) => <span key={f.id}><Link href={`/family/${f.id}`}>{f.id}</Link>{f.id < FAMILIES.length ? ' · ' : ''}</span>)}</p>
    </>
  );
}
