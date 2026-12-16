import Link from 'next/link';
import { overview } from '@/lib/dash';
import { Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Risk() {
  const o = await overview();
  return (
    <Shell active="risk">
      <h1>Risk controls</h1>
      <p className="sub">The rules in force right now, and where each is explained.</p>
      <div className="grid g3" style={{ marginBottom: 14 }}>
        <Link href="/risk/limits" className="card" style={{ textDecoration: 'none' }}><div className="eyebrow">Position limits</div><b>Caps, cash reserve, daily limits</b></Link>
        <Link href="/risk/exits" className="card" style={{ textDecoration: 'none' }}><div className="eyebrow">Exit rules</div><b>Stops, targets, three-day limit</b></Link>
        <Link href="/risk/instructions" className="card" style={{ textDecoration: 'none' }}><div className="eyebrow">Standing instructions</div><b>Rule changes by email</b></Link>
      </div>
      <h2>Rules in force</h2>
      <div className="card"><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>{JSON.stringify(o.settings, null, 2)}</pre></div>
    </Shell>
  );
}
