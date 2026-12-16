import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import './globals.css';

export const metadata = { title: 'Anchorline Capital · News-Driven Pilot', description: 'News-driven trading desk dashboard' };

export default function Root({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
