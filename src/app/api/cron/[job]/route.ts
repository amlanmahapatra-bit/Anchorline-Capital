import { NextRequest, NextResponse } from 'next/server';
import { tick } from '@/lib/engine';
import { ensureSchema } from '@/lib/db';
import { seedSources } from '@/lib/sources';
import { askJSON, provider, MODEL } from '@/lib/llm';
import { sendMail, REPORT_TO } from '@/lib/mail';
import { z } from 'zod';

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
    if (job === 'llmcheck') {
      // One tiny call so you can confirm the AI key and model work right after deploying.
      const r = await askJSON('llmcheck', 'You reply with JSON only.', 'Reply with {"ok":true,"word":"ready"}', z.object({ ok: z.boolean() }), 50);
      return NextResponse.json({ ok: r.ok, job, provider: provider(), model: MODEL() });
    }
    if (job === 'mailcheck') {
      // Sends one clearly-labelled test message from the system mailbox to the report address.
      const to = REPORT_TO();
      await sendMail(to, 'Anchorline test email', `This is a test message from the Anchorline Capital system, sent ${new Date().toISOString()}.\n\nIf you can read this, the daily pre-market report will reach this inbox. No action is needed.`);
      return NextResponse.json({ ok: true, job, sentTo: to, from: process.env.MAIL_FROM ?? process.env.MAIL_USER });
    }
    if (job === 'tick') return NextResponse.json({ ok: true, job, ...(await tick()) });
    return NextResponse.json({ error: 'unknown job' }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
