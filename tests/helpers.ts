import { PGlite } from '@electric-sql/pglite';
import { setRunner } from '../src/lib/db';

/** Fresh in-memory Postgres per test file. */
export async function useMemoryDb() {
  const pg = new PGlite();
  setRunner(async (text, params) => (await pg.query(text, params as any[])).rows as any[]);
  return pg;
}
