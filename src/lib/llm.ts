import { z } from 'zod';
import { q } from './db';
import { todayUTC } from './time';

export const MODEL = () => process.env.LLM_MODEL ?? 'anthropic/claude-haiku-5.5';

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Model returned no JSON object');
  return JSON.parse(body.slice(start, end + 1));
}

/**
 * Ask the model for JSON that must satisfy `schema`. Every call's token usage and
 * dollar cost is stored: Karthik wants the cost of running the system per day.
 */
export async function askJSON<T>(purpose: string, system: string, user: string, schema: z.ZodType<T>, maxTokens = 3000): Promise<T> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY is not set');
  const model = MODEL();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, temperature: 0.1, max_tokens: maxTokens, usage: { include: true },
        messages: [
          { role: 'system', content: system + '\nRespond with a single JSON object and nothing else.' },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(60000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) { lastErr = new Error(`OpenRouter ${res.status}: ${JSON.stringify(data).slice(0, 300)}`); continue; }
    const u = data.usage ?? {};
    await q(
      `INSERT INTO llm_calls(day, purpose, model, prompt_tokens, completion_tokens, cost_usd) VALUES ($1,$2,$3,$4,$5,$6)`,
      [todayUTC(), purpose, model, u.prompt_tokens ?? null, u.completion_tokens ?? null, Number(u.cost ?? 0)],
    );
    try {
      return schema.parse(extractJson(data.choices?.[0]?.message?.content ?? ''));
    } catch (e) {
      lastErr = e; // malformed JSON: one retry
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
