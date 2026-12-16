import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <>
      <h1>News-driven trading pilot</h1>
      <p className="sub">An autonomous system that reads public news and filings, trades a $100,000 paper account, and explains every decision.</p>
      <div className="grid">
        <Link href="/karthik" className="card"><div className="k">For Karthik</div><div className="v">Full picture</div><p className="sub">Every trade, its reason and news source, daily running cost, emails, sources.</p></Link>
        <Link href="/family/1" className="card"><div className="k">For client families</div><div className="v">Your family's share</div><p className="sub">A representative family view (14 families, one view shown).</p></Link>
        <Link href="/anand" className="card"><div className="k">For Mr Anand</div><div className="v">How are we doing?</div><p className="sub">One-screen summary of the portfolio.</p></Link>
      </div>
    </>
  );
}
