import Link from 'next/link';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default function HowItWorks() {
  return (
    <Shell active="how">
      <h1>How it works</h1>
      <p className="sub">From reading the news to the daily report, step by step.</p>
      <div className="about">
        <div className="card sec" id="how"><h2>How it works</h2>
          <div className="grid g2">
            {[
              ['1', 'Read', 'Public newswires, company announcements and regulator filings are collected through the session.'],
              ['2', 'Decide', 'An AI analyst picks only specific, verifiable company events, and must cite the news it relied on.'],
              ['3', 'Size', 'Each idea is scored and sized under fixed risk limits. Weak or already-priced-in ideas are skipped and logged.'],
              ['4', 'Trade and exit', 'Positions are opened for one event and closed on a stop, a target, or the three-day time limit.'],
              ['5', 'Learn', 'After a trade closes, every source it relied on is scored. Sources that keep leading the desk wrong count for less.'],
              ['6', 'Report', 'A daily email and live dashboards show every trade, reason and cost.'],
            ].map(([n, t, d]) => <div key={n} className="step"><b className="n">{n}</b><div><b>{t}</b><div className="muted">{d}</div></div></div>)}
          </div>
        </div>

      </div>
    </Shell>
  );
}
