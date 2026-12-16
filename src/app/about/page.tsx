import Link from 'next/link';
import { GUARDRAILS } from '@/lib/guardrails';
import { FAMILIES } from '@/lib/families';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

const TOC = [['about', 'About'], ['how', 'How it works'], ['risk', 'Risk controls'], ['exits', 'Exit rules'], ['instructions', 'Standing instructions'], ['governance', 'Governance'], ['views', 'Dashboards']] as const;

/** One-pager: who Anchorline is, how the desk works, and links to every section of the site. */
export default function About() {
  return (
    <Shell active="about">
      <div className="about">
        <div className="card hero">
          <div className="eyebrow">Anchorline Capital · Coimbatore</div>
          <h1>A family office that trades the news, and explains every decision.</h1>
          <p>Anchorline Capital manages the savings of {FAMILIES.length} families. Its news-driven desk reads company announcements, regulator filings and market news before the US market opens, trades on specific events, and records the reason behind each trade so it can be checked later.</p>
          <div className="linkrow">{TOC.map(([id, label]) => <a key={id} href={`#${id}`} className="chip ghost">{label}</a>)}</div>
        </div>

        <div className="grid g3" style={{ marginBottom: 14 }}>
          <div className="card"><div className="eyebrow">Investment head</div><b style={{ fontSize: 18 }}>Karthik</b><p style={{ margin: '6px 0 0' }}>Sets the desk’s conditions and wants the full picture of every trade.</p></div>
          <div className="card"><div className="eyebrow">Owner</div><b style={{ fontSize: 18 }}>Mr Anand</b><p style={{ margin: '6px 0 0' }}>Wants a simple summary of how the portfolio is doing overall.</p></div>
          <div className="card"><div className="eyebrow">Oversight</div><b style={{ fontSize: 18 }}>The Committee</b><p style={{ margin: '6px 0 0' }}>Needs to see why each trade was made, and guards against one bad decision.</p></div>
        </div>

        <div className="card sec" id="about"><h2>About the desk</h2>
          <p>The desk runs on its own through every US trading day, from the market open at about 8:00 pm IST to the close at about 2:30 am IST. Nobody has to press a button. Each evening it emails Karthik a short report on what it bought or sold, why, and what happened to earlier trades. On a quiet day the report says so, and why.</p>
        </div>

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

        <div className="card sec" id="risk"><h2>Risk controls</h2>
          <ul className="plain">
            <li>No single stock may exceed <b>10%</b> of the portfolio, counting what is already held and pending orders. A position that grows past the cap is trimmed.</li>
            <li>The account never runs out of cash: orders use cash only, with a reserve held back.</li>
            <li>Every position is opened because of one specific news event, and the trade record keeps the news links.</li>
            <li>A daily trade limit, a minimum conviction score, and a halt on new trades after a large daily loss.</li>
            <li>A trade without a good reason is worse than no trade, so a quiet day is allowed.</li>
          </ul>
        </div>

        <div className="card sec" id="exits"><h2>Exit rules</h2>
          <ul className="plain">
            <li>Every position is sold within <b>three trading days</b>. The desk starts closing in the final two hours of the last allowed day, and immediately if a deadline was missed.</li>
            <li>Stop-loss and take-profit levels close a position early.</li>
          </ul>
        </div>

        <div className="card sec" id="instructions"><h2>Standing instructions</h2>
          <p>Karthik can change the desk’s conditions by email. Only his address is trusted. The change is checked against strict limits, applied from then on, confirmed by reply and logged. Emails from anyone else are recorded and shown on the dashboard, but never acted on.</p>
          <div className="linkrow"><Link href="/mailbox" className="chip ghost">See the mailbox</Link><Link href="/risk" className="chip ghost">Rules in force</Link></div>
        </div>

        <div className="card sec" id="governance"><h2>Governance</h2>
          <ul className="plain">
            <li>The committee needs <b>at least 20 completed trades</b> before it can judge the desk.</li>
            <li>Dashboards are read-only, except Karthik’s Trade page: it needs a PIN, a written reason and a news item, and keeps every limit.</li>
            <li>Each audience sees only what it needs: the guardrails are shown on every view.</li>
            <li>The cost of running the desk is measured per call and shown per day.</li>
          </ul>
          <div className="linkrow"><Link href="/reports" className="chip ghost">Daily running cost</Link><Link href="/trades" className="chip ghost">Decision log</Link><Link href="/reports" className="chip ghost">Daily reports</Link></div>
        </div>

        <div className="card sec" id="views"><h2>Dashboards</h2>
          <div className="grid g2">
            {GUARDRAILS.map((g) => <Link key={g.key} href={g.href} className="card" style={{ textDecoration: 'none' }}><div className="eyebrow">{g.audience}</div><b style={{ fontSize: 16 }}>{g.name}</b><p style={{ margin: '6px 0 0' }} className="muted">{g.purpose}</p></Link>)}
          </div>
        </div>
      </div>
    </Shell>
  );
}
