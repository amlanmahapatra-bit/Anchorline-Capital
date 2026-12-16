import Link from 'next/link';
import { activityByDay, overview } from '@/lib/dash';
import { getMarkets } from '@/lib/market';
import { Markets, Guardrails, Promo, Shell, Stat, usd, pct, cls } from '@/lib/ui';
import { FAMILIES, START_CAPITAL } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default async function Families() {
  const [o, activity] = await Promise.all([overview(), activityByDay()]);
  const eq = o.latest?.equity ?? START_CAPITAL;
  return (
    <Shell view="families" active="families">
      <h1 className="sr">All client families</h1>
      <div className="dash">
        <div className="dl">
          <div className="grid g3">
            <Stat k="Client families" v={FAMILIES.length} />
            <Stat k="Portfolio value" v={usd(eq)} chip={pct(eq / START_CAPITAL - 1)} chipTone={eq >= START_CAPITAL ? 'up' : 'down'} />
            <Stat k="Trades completed" v={o.closed.length} chip="portfolio-wide" chipTone="grey" />
          </div>
          <div className="card tbl"><table>
            <thead><tr><th>Family</th><th>Point of contact</th><th className="num">Share</th><th className="num">Value now</th><th className="num">Gain / loss</th><th /></tr></thead>
            <tbody>{FAMILIES.map((f) => {
              const start = START_CAPITAL * f.share, value = eq * f.share;
              return <tr key={f.id}><td><b>{f.name}</b></td><td className="muted">{f.poc}</td><td className="num">{(f.share * 100).toFixed(2)}%</td><td className="num">{usd(value)}</td>
                <td className={`num ${cls(value - start)}`}>{usd(value - start)} <span className="chip grey">{pct(value / start - 1)}</span></td><td className="num"><Link href={`/family/${f.id}`} className="chip ghost">Open view</Link></td></tr>;
            })}</tbody>
          </table></div>
        </div>
        <div className="dr">
          <Promo title="Find your family" text="One row per family. Open yours to see its share of the portfolio." cta="Open Family 01" href="/family/1" />
          <Guardrails view="families" />
        </div>
      </div>
      <Markets data={await getMarkets()} />
    </Shell>
  );
}
