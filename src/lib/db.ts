import { Pool } from 'pg';

export type Row = Record<string, any>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

let runner: Runner | null = null;
let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

/** Tests inject an in-memory Postgres (PGlite) here. */
export function setRunner(r: Runner | null) {
  runner = r;
  schemaReady = null;
}

function getPool(): Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    pool = new Pool({ connectionString: url, max: 3, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } });
  }
  return pool;
}

export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  return raw<T>(text, params);
}

async function raw<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (runner) return (await runner(text, params)) as T[];
  const res = await getPool().query(text, params as any[]);
  return res.rows as T[];
}

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const stmt of SCHEMA) await raw(stmt);
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

/** Simple lease so two overlapping cron invocations never trade at once. */
export async function withLock<T>(name: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T | { skipped: true }> {
  const got = await q(
    `INSERT INTO locks(name, expires_at) VALUES ($1, now() + ($2 || ' seconds')::interval)
     ON CONFLICT (name) DO UPDATE SET expires_at = EXCLUDED.expires_at WHERE locks.expires_at < now()
     RETURNING name`,
    [name, String(ttlSeconds)],
  );
  if (!got.length) return { skipped: true };
  try {
    return await fn();
  } finally {
    await q(`DELETE FROM locks WHERE name = $1`, [name]);
  }
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS locks (name text PRIMARY KEY, expires_at timestamptz NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS kv (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS sources (
     id text PRIMARY KEY, name text NOT NULL, kind text NOT NULL, url text,
     n_trades int NOT NULL DEFAULT 0, wins int NOT NULL DEFAULT 0, sum_return double precision NOT NULL DEFAULT 0,
     last_ok timestamptz, last_error text, items_seen int NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS news_items (
     id text PRIMARY KEY, source_id text NOT NULL, title text NOT NULL, summary text, url text NOT NULL,
     published_at timestamptz NOT NULL, symbols jsonb NOT NULL DEFAULT '[]', processed boolean NOT NULL DEFAULT false,
     fetched_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS news_items_processed ON news_items(processed, published_at)`,
  `CREATE TABLE IF NOT EXISTS trades (
     id serial PRIMARY KEY, symbol text NOT NULL, status text NOT NULL,
     session_date text NOT NULL, deadline_date text,
     entry_order_id text, entry_notional double precision, entry_qty double precision, entry_price double precision, entry_at timestamptz,
     exit_order_id text, exit_qty double precision, exit_price double precision, exit_at timestamptz, exit_reason text,
     return_pct double precision, pnl double precision,
     thesis text NOT NULL, event_type text, confidence double precision, score double precision,
     news jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS decisions (
     id serial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), session_date text NOT NULL,
     symbol text, action text NOT NULL, reason text NOT NULL, score double precision, news jsonb NOT NULL DEFAULT '[]')`,
  `CREATE TABLE IF NOT EXISTS snapshots (
     id serial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), equity double precision NOT NULL,
     cash double precision NOT NULL, positions_value double precision NOT NULL, n_positions int NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS llm_calls (
     id serial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), day text NOT NULL, purpose text NOT NULL, model text NOT NULL,
     prompt_tokens int, completion_tokens int, cost_usd double precision NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS emails_in (
     id serial PRIMARY KEY, message_id text UNIQUE, received_at timestamptz NOT NULL DEFAULT now(),
     from_addr text NOT NULL, subject text, body text, authorised boolean NOT NULL, outcome text NOT NULL, detail text)`,
  `CREATE TABLE IF NOT EXISTS settings_log (
     id serial PRIMARY KEY, ts timestamptz NOT NULL DEFAULT now(), email_id int, changes jsonb NOT NULL, note text)`,
  `CREATE TABLE IF NOT EXISTS reports (
     session_date text PRIMARY KEY, sent_at timestamptz NOT NULL DEFAULT now(), subject text NOT NULL, body_text text NOT NULL, delivered boolean NOT NULL, error text)`,
];
