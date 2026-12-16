import type { Settings } from './settings';
import { sectorOf } from './universe';

export interface PortfolioState {
  equity: number;
  cash: number;
  /** market value per symbol currently held */
  holdings: Record<string, number>;
  /** notional of buy orders placed but not yet filled */
  pendingBuys: number;
  openTradeSymbols: Set<string>;
  newTradesToday: number;
  /** equity at start of today's session; used for the daily-loss halt */
  dayStartEquity: number;
}

export interface Candidate { symbol: string; score: number; dayChangePct: number | null }

export type EntryDecision = { ok: true; notional: number } | { ok: false; reason: string };

const MIN_ORDER = 50;

/** The sole gate every buy passes through. Pure, so it is unit-tested. */
export function sizeEntry(c: Candidate, s: Settings, p: PortfolioState): EntryDecision {
  if (s.paused) return { ok: false, reason: 'Trading is paused by instruction.' };
  if (s.excludedSymbols.includes(c.symbol)) return { ok: false, reason: `${c.symbol} is excluded by instruction.` };
  const sector = sectorOf(c.symbol);
  if (sector && s.excludedSectors.includes(sector as any)) return { ok: false, reason: `Sector "${sector}" is excluded by instruction.` };
  if (s.onlySymbols.length && !s.onlySymbols.includes(c.symbol)) return { ok: false, reason: `${c.symbol} is outside the instructed symbol list.` };
  if (p.openTradeSymbols.has(c.symbol)) return { ok: false, reason: `Already holding ${c.symbol}; one position per stock keeps the 3-day exit rule clean.` };
  if (p.newTradesToday >= s.maxNewTradesPerDay) return { ok: false, reason: `Daily limit of ${s.maxNewTradesPerDay} new trades reached.` };
  if (c.score < s.minScore) return { ok: false, reason: `Score ${c.score.toFixed(2)} is below the ${s.minScore} bar.` };
  if (c.dayChangePct !== null && c.dayChangePct > s.maxChasePct) {
    return { ok: false, reason: `Already up ${(c.dayChangePct * 100).toFixed(1)}% today; the news looks priced in.` };
  }
  if (p.dayStartEquity > 0 && (p.dayStartEquity - p.equity) / p.dayStartEquity >= s.dailyLossHaltPct) {
    return { ok: false, reason: `Portfolio is down more than ${(s.dailyLossHaltPct * 100).toFixed(1)}% today; no new trades.` };
  }

  // Size: scales with conviction, then capped three ways.
  const wanted = p.equity * s.baseTradePct * (0.5 + c.score);
  const capPosition = p.equity * s.maxPositionPct - (p.holdings[c.symbol] ?? 0);
  const spendableCash = p.cash - p.pendingBuys - p.equity * s.cashReservePct;
  const notional = Math.floor(Math.min(wanted, capPosition, spendableCash) * 100) / 100;

  if (capPosition < MIN_ORDER) return { ok: false, reason: `${c.symbol} is already at the ${(s.maxPositionPct * 100).toFixed(0)}% position cap.` };
  if (spendableCash < MIN_ORDER) return { ok: false, reason: 'Not enough free cash after the cash reserve.' };
  if (notional < MIN_ORDER) return { ok: false, reason: `Order size $${notional.toFixed(2)} is below the $${MIN_ORDER} minimum.` };
  return { ok: true, notional };
}

export interface HeldTrade {
  symbol: string;
  entryPrice: number;
  deadlineDate: string; // last trading day the position may be held
}

export type ExitDecision = { sell: false } | { sell: true; reason: string };

/**
 * Exit rules: stop-loss, take-profit, and the hard time limit. On the deadline day the
 * exit starts `exitWindowMin` minutes before the close, so a missed cron run still leaves time.
 */
export function decideExit(
  t: HeldTrade, price: number, s: Settings,
  now: { etDate: string; minutesToClose: number }, exitWindowMin = 120,
): ExitDecision {
  const ret = (price - t.entryPrice) / t.entryPrice;
  if (ret <= -s.stopLossPct) return { sell: true, reason: `Stop-loss hit (${(ret * 100).toFixed(1)}%).` };
  if (ret >= s.takeProfitPct) return { sell: true, reason: `Take-profit hit (+${(ret * 100).toFixed(1)}%).` };
  if (now.etDate > t.deadlineDate) return { sell: true, reason: 'Past the 3-trading-day limit; closing at the first chance.' };
  if (now.etDate === t.deadlineDate && now.minutesToClose <= exitWindowMin) {
    return { sell: true, reason: 'Final allowed trading day; time-limit exit.' };
  }
  return { sell: false };
}

/** If a position drifted above the cap through price gains, how much to trim (0 = none). */
export function trimAmount(marketValue: number, equity: number, s: Settings): number {
  const excess = marketValue - equity * s.maxPositionPct;
  return excess > MIN_ORDER ? Math.floor(excess * 100) / 100 : 0;
}

/** Kept in one place so the dashboard and the email report describe the rule identically. */
export function deadlineFromDays(tradingDays: string[], entryDate: string, maxHold: number): string {
  // Entry day is day 1. Selling by day (maxHold - 1) satisfies both readings of
  // "within three trading days" (entry = day 0 or entry = day 1).
  const idx = tradingDays.indexOf(entryDate);
  const start = idx === -1 ? 0 : idx;
  const target = Math.min(start + Math.max(maxHold - 1, 0), tradingDays.length - 1);
  return tradingDays[target];
}
