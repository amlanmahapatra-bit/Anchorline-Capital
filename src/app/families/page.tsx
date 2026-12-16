import Link from 'next/link';
import { overview } from '@/lib/dash';
import { Guardrails, Panel, Shell, Stat, usd, pct, cls } from '@/lib/ui';
import { FAMILIES, START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Families() {
  const o = await overview();
  const eq = o.latest?.equity ?? START_CAPITAL;
  return (
    <Shell active="families">
      <h1>All 14 client families</h1>
      <p className="sub">One row per family, so each point of contact can find their own view. Headline numbers only.</p>
      <div className="grid g3">
        <Stat k="Client families" v={FAMILIES.length} />
        <Stat k="Portfolio value" v={usd(eq)} chip={pct(eq / START_CAPITAL - 1)} chipTone={eq >= START_CAPITAL ? 'up' : 'down'} />
        <Stat k="Trades completed" v={o.closed.length} chip="pilot-wide" chipTone="grey" />
      </div>
      <div className="grid split" style={{ marginTop: 14 }}>
        <div className="card tbl"><table>
          <thead><tr><th>Family</th><th>Point of contact</th><th className="num">Share</th><th className="num">Value now</th><th className="num">Gain / loss</th><th /></tr></thead>
          <tbody>{FAMILIES.map((f) => {
            const start = START_CAPITAL * f.share, value = eq * f.share;
            return <tr key={f.id}><td><b>{f.name}</b></td><td className="sub" style={{ margin: 0 }}>{f.poc}</td><td className="num">{(f.share * 100).toFixed(2)}%</td><td className="num">{usd(value)}</td>
              <td className={`num ${cls(value - start)}`}>{usd(value - start)} <span className="chip grey">{pct(value / start - 1)}</span></td><td className="num"><Link href={`/family/${f.id}`} className="chip ghost">Open view</Link></td></tr>;
          })}</tbody>
        </table></div>
        <div><Guardrails view="families" /><div style={{ height: 14 }} /><Panel title="Note"><span className="sub" style={{ margin: 0 }}>Shares are equal placeholders until the real split is confirmed.</span></Panel></div>
      </div>
    </Shell>
  );
}
