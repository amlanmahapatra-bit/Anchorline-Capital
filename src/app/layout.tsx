import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'Anchorline Capital · News-Driven Pilot', description: 'Paper-trading pilot dashboard' };

export default function Root({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
