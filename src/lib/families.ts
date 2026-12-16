/**
 * The 14 client families. The brief gives no allocation or contact names, so shares default to
 * equal (1/14) and contacts are placeholders. Edit `FAMILIES` (shares must sum to 1) when known.
 */
export interface Family { id: number; name: string; share: number; poc: string }
export const FAMILIES: Family[] = Array.from({ length: 14 }, (_, i) => ({
  id: i + 1, name: `Family ${String(i + 1).padStart(2, '0')}`, share: 1 / 14, poc: 'Point of contact (to be set)',
}));
export const START_CAPITAL = Number(process.env.START_CAPITAL ?? 100000);
