import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { z } from 'zod';
import { useMemoryDb } from './helpers';
import { askJSON, provider, MODEL } from '../src/lib/llm';
import { q } from '../src/lib/db';

const S = z.object({ ok: z.boolean() });
const ENV = ['LLM_PROVIDER', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'GEMINI_MODEL'] as const;
let saved: Record<string, string | undefined>;
beforeAll(async () => { await useMemoryDb(); });
beforeEach(() => { saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]])); ENV.forEach((k) => delete process.env[k]); });
afterEach(() => { ENV.forEach((k) => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]))); vi.unstubAllGlobals(); });

describe('provider selection', () => {
  it('uses Gemini when only a Gemini key exists', () => { process.env.GEMINI_API_KEY = 'k'; expect(provider()).toBe('gemini'); expect(MODEL()).toBe('gemini-3.5-flash-lite'); });
  it('uses OpenRouter by default, and LLM_PROVIDER overrides', () => {
    process.env.GEMINI_API_KEY = 'k'; process.env.OPENROUTER_API_KEY = 'o';
    expect(provider()).toBe('openrouter');
    process.env.LLM_PROVIDER = 'gemini'; expect(provider()).toBe('gemini');
  });
});

describe('Gemini calls', () => {
  it('sends the key as a header, asks for JSON, parses the reply and records free-tier usage at $0', async () => {
    process.env.GEMINI_API_KEY = 'secret-key'; process.env.LLM_PROVIDER = 'gemini';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '```json\n{"ok": true}\n```' }] } }],
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 8 },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const out = await askJSON('t', 'sys', 'usr', S);
    expect(out).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(url).toContain('/models/gemini-3.5-flash-lite:generateContent');
    expect(url).not.toContain('secret-key');                        // key never in the URL
    expect(init.headers['x-goog-api-key']).toBe('secret-key');
    const body = JSON.parse(init.body);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.systemInstruction.parts[0].text).toContain('sys');
    const [row] = await q(`SELECT model, prompt_tokens, completion_tokens, cost_usd FROM llm_calls WHERE purpose='t'`);
    expect(row).toEqual({ model: 'gemini-3.5-flash-lite', prompt_tokens: 120, completion_tokens: 8, cost_usd: 0 });
  });
  it('explains a rate-limit error clearly', async () => {
    process.env.GEMINI_API_KEY = 'k'; process.env.LLM_PROVIDER = 'gemini';
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 }));
    await expect(askJSON('t2', 's', 'u', S)).rejects.toThrow(/rate limit/i);
  });
  it('reports a blocked or empty reply instead of crashing', async () => {
    process.env.GEMINI_API_KEY = 'k'; process.env.LLM_PROVIDER = 'gemini';
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }), { status: 200 }));
    await expect(askJSON('t3', 's', 'u', S)).rejects.toThrow(/no text/);
  });
});
