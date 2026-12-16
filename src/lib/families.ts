/**
 * The 14 client families. The brief gives no allocation, so shares default to equal (1/14).
 * Edit `FAMILIES` (shares must sum to 1) once the real split is known.
 */
export interface Family { id: number; name: string; share: number }
export const FAMILIES: Family[] = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: `Family ${String(i + 1).padStart(2, '0')}`, share: 1 / 14 }));
export const START_CAPITAL = Number(process.env.START_CAPITAL ?? 100000);
