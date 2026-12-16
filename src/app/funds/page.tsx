import { getFunds } from '@/lib/market';
import { AutoRefresh } from '@/lib/AutoRefresh';
import { IndexCard, Shell } from '@/lib/ui';

export const dynamic = 'force-dynamic';

export default async function Funds() {
  const funds = await getFunds();
  return (
    <Shell active="funds">
      <h1>Funds</h1>
      <p className="sub">Well-known funds the desk keeps an eye on, with live prices. Shown for reference and comparison only: the desk places no orders in them.</p>
      <div className="grid g3">{funds.map((f) => <IndexCard key={f.sym} name={f.name} tag={f.tag} d={f.d} />)}</div>
      <AutoRefresh every={60} />
    </Shell>
  );
}
