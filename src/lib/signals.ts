import { z } from 'zod';
import { askJSON } from './llm';
import { UNIVERSE, SYMBOLS } from './universe';
import type { Settings } from './settings';

export interface NewsRow { id: string; source_id: string; title: string; summary: string | null; url: string; published_at: string; symbols: string[] }

const SignalSchema = z.object({
  signals: z.array(z.object({
    itemIds: z.array(z.string()).min(1).max(5),
    symbol: z.string(),
    event_type: z.string().max(60),
    thesis: z.string().min(20).max(600),
    confidence: z.number().min(0).max(1),
  })).max(15),
});
export type Signal = z.infer<typeof SignalSchema>['signals'][number];

const SYSTEM = `You are the news analyst for a small family-office paper-trading pilot. You read headlines and filings and
decide which of them justify BUYING a US stock for a holding period of 1 to 3 trading days.

Act only on a specific, verifiable, company-specific event that is likely to move the stock in the next few days and is
not yet fully priced in: earnings or guidance surprises, M&A, regulatory approvals/rejections (FDA etc.), large contracts,
buyback or dividend changes, material 8-K events, credible analyst actions with substance, major product news.
Do NOT act on: opinion pieces, listicles, generic market commentary, rumours with no named source, old news, anything
vague, anything that is bad news (you can only buy, so skip negative news), or anything about a company outside the
allowed list. A day with no good signal is a fine day: return an empty list.

Confidence is a calibrated probability (0-1) that the stock closes higher at the end of the holding period than where it
is now. Be conservative: 0.5 is a coin flip, 0.7 is a strong, clear catalyst. The thesis must name the event and say why
it should move the stock, in plain English a committee member can check. Every signal must cite item ids that appear
in the input, and the item must actually be about that company.
Reply as: {"signals":[{"itemIds":["..."],"symbol":"AAPL","event_type":"earnings_beat","thesis":"...","confidence":0.65}]}`;

export async function extractSignals(items: NewsRow[], settings: Settings): Promise<Signal[]> {
  if (!items.length) return [];
  const universe = UNIVERSE.map((s) => `${s.symbol}=${s.name}`).join('; ');
  const lines = items.map((i) => {
    const tagged = i.symbols?.length ? ` [tagged: ${i.symbols.join(',')}]` : '';
    return `id=${i.id} | ${i.source_id} | ${i.published_at}${tagged}\n  ${i.title}\n  ${i.summary ?? ''}`.trimEnd();
  });
  const notes = settings.standingNotes.length
    ? `\n\nStanding instructions from the investment head (follow them):\n- ${settings.standingNotes.join('\n- ')}`
    : '';
  const user = `Allowed companies (symbol=name): ${universe}${notes}\n\nNews items:\n${lines.join('\n')}`;

  const { signals } = await askJSON('extract_signals', SYSTEM, user, SignalSchema, 3500);
  const valid = new Set(items.map((i) => i.id));
  const seen = new Set<string>();
  const out: Signal[] = [];
  for (const s of signals) {
    const symbol = s.symbol.trim().toUpperCase();
    const ids = s.itemIds.filter((id) => valid.has(id)); // drop hallucinated citations
    if (!SYMBOLS.has(symbol) || !ids.length || seen.has(symbol)) continue;
    seen.add(symbol);
    out.push({ ...s, symbol, itemIds: ids });
  }
  return out;
}
