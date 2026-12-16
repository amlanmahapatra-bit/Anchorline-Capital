import { q } from './db';

export interface SourceStats { n_trades: number; wins: number; sum_return: number }

const PRIOR_WINS = 2;
const PRIOR_TRADES = 4; // Beta(2,2): an unproven source starts at 0.5 and moves with evidence

/** Trust in [0,1]: Bayesian win-rate with a mild nudge from average return size. */
export function trustOf(s: SourceStats): number {
  const winRate = (s.wins + PRIOR_WINS) / (s.n_trades + PRIOR_TRADES);
  const avgRet = s.n_trades ? s.sum_return / s.n_trades : 0;
  const nudge = Math.max(-0.1, Math.min(0.1, avgRet * 2)) * (s.n_trades / (s.n_trades + PRIOR_TRADES));
  return Math.max(0, Math.min(1, winRate + nudge));
}

/** Multiplier applied to the model's confidence: 0.5 (distrusted) .. 1.5 (proven). */
export const weightOf = (s: SourceStats) => 0.5 + trustOf(s);

/** A source that keeps leading the system wrong stops counting. */
export function isMuted(s: SourceStats): boolean {
  return s.n_trades >= 5 && trustOf(s) < 0.2;
}

/** Called once per closed trade, crediting every source that was cited as the reason. */
export async function learnFromClosedTrade(sourceIds: string[], returnPct: number) {
  const unique = Array.from(new Set(sourceIds));
  for (const id of unique) {
    await q(
      `UPDATE sources SET n_trades = n_trades + 1, wins = wins + $2, sum_return = sum_return + $3 WHERE id = $1`,
      [id, returnPct > 0.002 ? 1 : 0, returnPct],
    );
  }
}
