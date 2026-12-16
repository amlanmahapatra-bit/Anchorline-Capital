import Link from 'next/link';
import { GUARDRAILS } from '@/lib/guardrails';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

/** Home: one preview picture and the guardrails for each of the four views. Previews are samples made with demo data. */
export default function Home() {
  return (
    <Shell active="home">
      <h1>News-driven trading pilot</h1>
      <p className="sub">An autonomous system reads public news and filings, trades a $100,000 paper account and explains every decision. Four views, one for each audience. Previews below use sample data.</p>
      <div className="grid g2">
        {GUARDRAILS.map((g) => (
          <Link key={g.key} href={g.href} className="card vcard">
            <div className="row spread"><div><div className="eyebrow">{g.audience}</div><div style={{ fontSize: 18, fontWeight: 600 }}>{g.name}</div></div><span className="chip ghost">Open view</span></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/previews/${g.key}.png`} alt={`Preview of the ${g.name} view (sample data)`} />
            <div className="gr">
              <h4>Shows</h4><ul>{g.sees.slice(0, 3).map((s) => <li key={s}>{s}</li>)}</ul>
              <h4>Never</h4><ul className="no">{g.never.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
