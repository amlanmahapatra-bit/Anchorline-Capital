import Link from 'next/link';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default function Instructions() {
  return (
    <Shell active="risk">
      <h1>Standing instructions</h1>
      <p className="sub">How Karthik changes the desk’s conditions by email.</p>
      <div className="about">
        <div className="card sec" id="instructions"><h2>Standing instructions</h2>
          <p>Karthik can change the desk’s conditions by email. Only his address is trusted. The change is checked against strict limits, applied from then on, confirmed by reply and logged. Emails from anyone else are recorded and shown on the dashboard, but never acted on.</p>
          <div className="linkrow"><Link href="/mailbox" className="chip ghost">See the mailbox</Link><Link href="/risk" className="chip ghost">Rules in force</Link></div>
        </div>

      </div>
    </Shell>
  );
}
