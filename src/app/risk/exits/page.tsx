import Link from 'next/link';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default function Exits() {
  return (
    <Shell active="risk">
      <h1>Exit rules</h1>
      <p className="sub">How and when every position is closed.</p>
      <div className="about">
        <div className="card sec" id="exits"><h2>Exit rules</h2>
          <ul className="plain">
            <li>Every position is sold within <b>three trading days</b>. The desk starts closing in the final two hours of the last allowed day, and immediately if a deadline was missed.</li>
            <li>Stop-loss and take-profit levels close a position early.</li>
          </ul>
        </div>

      </div>
    </Shell>
  );
}
