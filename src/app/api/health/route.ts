import { NextResponse } from 'next/server';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [s] = await q(`SELECT ts FROM snapshots ORDER BY ts DESC LIMIT 1`);
    return NextResponse.json({ ok: true, lastHeartbeat: s?.ts ?? null });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
