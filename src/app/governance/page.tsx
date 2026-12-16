import Link from 'next/link';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default function Governance() {
  return (
    <Shell active="governance">
      <h1>Governance</h1>
      <p className="sub">Who oversees the desk, and what it is held to.</p>
      <div className="about">
        <div className="card sec" id="governance"><h2>Governance</h2>
          <ul className="plain">
            <li>The committee needs <b>at least 20 completed trades</b> before it can judge the desk.</li>
            <li>Dashboards are read-only, except Karthik’s Trade page: it needs a PIN, a written reason and a news item, and keeps every limit.</li>
            <li>Each audience sees only what it needs: the guardrails are shown on every view.</li>
            <li>The cost of running the desk is measured per call and shown per day.</li>
          </ul>
          <div className="linkrow"><Link href="/reports" className="chip ghost">Daily running cost</Link><Link href="/trades" className="chip ghost">Decision log</Link><Link href="/reports" className="chip ghost">Daily reports</Link></div>
        </div>

      </div>
    </Shell>
  );
}
