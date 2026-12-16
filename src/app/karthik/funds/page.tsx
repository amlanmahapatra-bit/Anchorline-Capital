import Link from 'next/link';
import { getFunds } from '@/lib/market';
import { AutoRefresh } from '@/lib/AutoRefresh';
import { IndexCard, Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function KarthikFunds() {
  const funds = await getFunds();
  return (
    <Shell karthik active="funds">
      <h1>Funds</h1>
      <p className="sub">Real funds with live prices. Karthik can trade them with paper money, within the same limits as every other position. Choose a fund to trade it.</p>
      <div style={{ margin: '0 0 14px' }}><Link href="/karthik/trade" className="btn">Trade a fund</Link></div>
      <div className="grid g3">{funds.map((f) => <Link key={f.sym} href={`/karthik/trade?symbol=${f.sym}`} style={{ textDecoration: 'none', color: 'inherit' }}><IndexCard name={f.name} tag={f.tag} d={f.d} /></Link>)}</div>
      <AutoRefresh every={60} />
    </Shell>
  );
}
