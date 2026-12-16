import type { ReactNode } from 'react';
import Link from 'next/link';
import './globals.css';

export const metadata = { title: 'Anchorline Capital · News-Driven Pilot', description: 'Paper-trading pilot dashboard' };

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">Anchorline <span>Capital</span></Link>
          <nav>
            <Link href="/karthik">Investment head</Link>
            <Link href="/family/1">Client family</Link>
            <Link href="/anand">Owner summary</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>Paper-trading pilot on a simulated $100,000 account. No real money. Not investment advice.</footer>
      </body>
    </html>
  );
}
