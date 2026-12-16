import { z } from 'zod';
import { q } from './db';
import { SECTORS } from './universe';

/**
 * Every pilot rule that Karthik may change by email lives here. The defaults are the
 * rules in the brief. `.strict()` means an unknown knob is rejected, never silently applied.
 */
export const SettingsSchema = z.object({
  maxPositionPct: z.number().min(0.01).max(0.3),       // brief: no stock > 10% of portfolio
  cashReservePct: z.number().min(0).max(0.9),          // brief: never run out of cash
  maxHoldTradingDays: z.number().int().min(1).max(10), // brief: sell within 3 trading days
  baseTradePct: z.number().min(0.005).max(0.3),        // typical position size at score 1.0
  stopLossPct: z.number().min(0.005).max(0.5),
  takeProfitPct: z.number().min(0.005).max(1),
  minScore: z.number().min(0.1).max(0.99),             // a trade without a good reason is worse than none
  maxNewTradesPerDay: z.number().int().min(0).max(30),
  maxChasePct: z.number().min(0.005).max(0.5),         // skip if the stock already moved this much today
  dailyLossHaltPct: z.number().min(0.005).max(0.5),    // stop opening new trades after this daily drawdown
  paused: z.boolean(),
  excludedSymbols: z.array(z.string().regex(/^[A-Z.]{1,6}$/)).max(100),
  excludedSectors: z.array(z.enum(SECTORS as [string, ...string[]])).max(20),
  onlySymbols: z.array(z.string().regex(/^[A-Z.]{1,6}$/)).max(100), // empty = whole universe
  standingNotes: z.array(z.string().max(500)).max(20),              // free-text guidance from Karthik shown to the analyst model
}).strict();

export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  maxPositionPct: 0.10,
  cashReservePct: 0.05,
  maxHoldTradingDays: 3,
  baseTradePct: 0.04,
  stopLossPct: 0.05,
  takeProfitPct: 0.08,
  minScore: 0.55,
  maxNewTradesPerDay: 10,
  maxChasePct: 0.06,
  dailyLossHaltPct: 0.03,
  paused: false,
  excludedSymbols: [],
  excludedSectors: [],
  onlySymbols: [],
  standingNotes: [],
};

/** The subset of settings an email is allowed to touch (all of them, as a partial). */
export const SettingsPatchSchema = SettingsSchema.partial().strict();
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>;

export async function getSettings(): Promise<Settings> {
  const rows = await q(`SELECT value FROM kv WHERE key = 'settings'`);
  const stored = rows[0]?.value ?? {};
  const merged = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });
  return merged.success ? merged.data : DEFAULT_SETTINGS;
}

export async function applySettingsPatch(patch: SettingsPatch, emailId: number | null, note: string): Promise<Settings> {
  const current = await getSettings();
  const next = SettingsSchema.parse({ ...current, ...SettingsPatchSchema.parse(patch) });
  await q(
    `INSERT INTO kv(key, value) VALUES ('settings', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [JSON.stringify(next)],
  );
  await q(`INSERT INTO settings_log(email_id, changes, note) VALUES ($1, $2::jsonb, $3)`, [emailId, JSON.stringify(patch), note]);
  return next;
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const rows = await q(`SELECT value FROM kv WHERE key = $1`, [key]);
  return (rows[0]?.value as T) ?? null;
}
export async function kvSet(key: string, value: unknown) {
  await q(
    `INSERT INTO kv(key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}
