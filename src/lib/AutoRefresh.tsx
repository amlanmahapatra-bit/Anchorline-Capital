'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Re-renders the server page every `every` seconds so live figures stay current. */
export function AutoRefresh({ every = 60 }: { every?: number }) {
  let router: ReturnType<typeof useRouter> | null = null;
  try { router = useRouter(); } catch { /* not mounted in an app router (static preview) */ }
  useEffect(() => { if (!router) return; const id = setInterval(() => router!.refresh(), every * 1000); return () => clearInterval(id); }, [router, every]);
  return null;
}
