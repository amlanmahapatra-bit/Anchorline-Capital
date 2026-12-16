import { z } from 'zod';
import { q } from './db';
import { todayUTC } from './time';

export type Provider = 'gemini' | 'openrouter';

/** LLM_PROVIDER wins; otherwise use Gemini if only a Gemini key exists, else OpenRouter. */
export function provider(): Provider {
  const p = process.env.LLM_PROVIDER?.toLowerCase();
  if (p === 'gemini' || p === 'openrouter') return p;
  return process.env.GEMINI_API_KEY && !process.env.OPENROUTER_API_KEY ? 'gemini' : 'openrouter';
}

export const MODEL = () =>
  provider() === 'gemini'
    ? process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'
    : process.env.LLM_MODEL ?? 'google/gemini-3.7-flash';

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Model returned no JSON object');
  return JSON.parse(body.slice(start, end + 1));
}

interface Reply { text: string; promptTokens: number | null; completionTokens: number | null; costUsd: number }

async function callOpenRouter(system: string, user: string, maxTokens: number): Promise<Reply> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY is not set');
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL(), temperature: 0.1, max_tokens: maxTokens, usage: { include: true },
      // Google models are served only by Google's own infrastructure (no silent fallback to another host).
      ...(MODEL().startsWith('google/') && process.env.OPENROUTER_GOOGLE_ONLY !== '0'
        ? { provider: { only: ['google-vertex', 'google-ai-studio'], allow_fallbacks: false } } : {}),
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(60000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
  const u = data.usage ?? {};
  return { text: data.choices?.[0]?.message?.content ?? '', promptTokens: u.prompt_tokens ?? null, completionTokens: u.completion_tokens ?? null, costUsd: Number(u.cost ?? 0) };
}

/** Optional estimate for a paid Gemini key (USD per million tokens). On the free tier leave both unset: the cost is $0. */
function estimateCost(inTok: number | null, outTok: number | null): number {
  const pin = Number(process.env.LLM_PRICE_IN_PER_M ?? 0), pout = Number(process.env.LLM_PRICE_OUT_PER_M ?? 0);
  return ((inTok ?? 0) * pin + (outTok ?? 0) * pout) / 1e6;
}

async function callGemini(system: string, user: string, maxTokens: number): Promise<Reply> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL())}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: maxTokens, responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const hint = res.status === 429 ? ' (free-tier rate limit reached; the next scan will retry)' : '';
    throw new Error(`Gemini ${res.status}: ${String(data?.error?.message ?? JSON.stringify(data)).slice(0, 300)}${hint}`);
  }
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  if (!text) throw new Error(`Gemini returned no text (finishReason=${data.candidates?.[0]?.finishReason ?? 'none'}, blockReason=${data.promptFeedback?.blockReason ?? 'none'})`);
  const inTok = data.usageMetadata?.promptTokenCount ?? null, outTok = data.usageMetadata?.candidatesTokenCount ?? null;
  return { text, promptTokens: inTok, completionTokens: outTok, costUsd: estimateCost(inTok, outTok) };
}

/**
 * Ask the model for JSON that must satisfy `schema`. Every call's token usage and
 * dollar cost is stored: Karthik wants the cost of running the system per day.
 */
export async function askJSON<T>(purpose: string, system: string, user: string, schema: z.ZodType<T>, maxTokens = 3000): Promise<T> {
  const sys = system + '\nRespond with a single JSON object and nothing else.';
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    let reply: Reply;
    try {
      reply = provider() === 'gemini' ? await callGemini(sys, user, maxTokens) : await callOpenRouter(sys, user, maxTokens);
    } catch (e) { lastErr = e; continue; }
    await q(
      `INSERT INTO llm_calls(day, purpose, model, prompt_tokens, completion_tokens, cost_usd) VALUES ($1,$2,$3,$4,$5,$6)`,
      [todayUTC(), purpose, MODEL(), reply.promptTokens, reply.completionTokens, reply.costUsd],
    );
    try {
      return schema.parse(extractJson(reply.text));
    } catch (e) {
      lastErr = e; // malformed JSON: one retry
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
