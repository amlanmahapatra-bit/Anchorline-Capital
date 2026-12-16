import { NextRequest, NextResponse } from 'next/server';
import { tick } from '@/lib/engine';
import { ensureSchema } from '@/lib/db';
import { seedSources } from '@/lib/sources';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * Scheduler entry point. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; the GitHub Actions
 * workflow in .github/workflows sends the same header. Anything else is refused.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  }
  const { job } = await params;
  try {
    if (job === 'setup') {
      await ensureSchema();
      await seedSources();
      return NextResponse.json({ ok: true, job });
    }
    if (job === 'tick') return NextResponse.json({ ok: true, job, ...(await tick()) });
    return NextResponse.json({ error: 'unknown job' }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
