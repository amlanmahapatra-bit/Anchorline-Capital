import { getFunds } from '@/lib/market';
import { AutoRefresh } from '@/lib/AutoRefresh';
import Link from 'next/link';
import { IndexCard, Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Funds() {
  const funds = await getFunds();
  return (
    <Shell active="funds">
      <h1>Funds</h1>
      <p className="sub">Well-known funds the desk keeps an eye on, with live prices. Investment head can trade them with paper money from the Trade page, within the same limits as every other position.</p>
      <div style={{ margin: '0 0 14px' }}><Link href="/karthik/trade" className="btn">Trade a fund</Link></div>
      <div className="grid g3">{funds.map((f) => <Link key={f.sym} href={`/karthik/trade?symbol=${f.sym}`} style={{ textDecoration: 'none', color: 'inherit' }}><IndexCard name={f.name} tag={f.tag} d={f.d} /></Link>)}</div>
      <AutoRefresh every={60} />
    </Shell>
  );
}
