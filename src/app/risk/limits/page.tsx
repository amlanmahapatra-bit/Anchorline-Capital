import Link from 'next/link';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default function Limits() {
  return (
    <Shell active="risk">
      <h1>Position limits</h1>
      <p className="sub">The fixed limits every trade is sized under.</p>
      <div className="about">
        <div className="card sec" id="risk"><h2>Risk controls</h2>
          <ul className="plain">
            <li>No single stock may exceed <b>10%</b> of the portfolio, counting what is already held and pending orders. A position that grows past the cap is trimmed.</li>
            <li>The account never runs out of cash: orders use cash only, with a reserve held back.</li>
            <li>Every position is opened because of one specific news event, and the trade record keeps the news links.</li>
            <li>A daily trade limit, a minimum conviction score, and a halt on new trades after a large daily loss.</li>
            <li>A trade without a good reason is worse than no trade, so a quiet day is allowed.</li>
          </ul>
        </div>

      </div>
    </Shell>
  );
}
