/**
 * Alpaca client. PAPER ONLY: the constructor refuses any host other than the paper API,
 * so a mis-set environment variable can never route an order to a live account.
 */
const PAPER_HOST = 'paper-api.alpaca.markets';
const DATA = 'https://data.alpaca.markets';

function base(): string {
  const b = (process.env.ALPACA_BASE_URL ?? `https://${PAPER_HOST}`).replace(/\/+$/, '');
  if (new URL(b).host !== PAPER_HOST) {
    throw new Error(`Refusing to run: ALPACA_BASE_URL must be the paper API (${PAPER_HOST}). Got ${b}.`);
  }
  return b;
}

function headers() {
  const id = process.env.ALPACA_KEY_ID, secret = process.env.ALPACA_SECRET_KEY;
  if (!id || !secret) throw new Error('ALPACA_KEY_ID / ALPACA_SECRET_KEY are not set');
  return { 'APCA-API-KEY-ID': id, 'APCA-API-SECRET-KEY': secret, 'Content-Type': 'application/json' };
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { ...headers(), ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Alpaca ${init.method ?? 'GET'} ${url.replace(/\?.*/, '')} -> ${res.status}: ${text.slice(0, 300)}`);
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export interface Clock { is_open: boolean; timestamp: string; next_open: string; next_close: string }
export interface Account { equity: string; cash: string; last_equity: string; status: string; trading_blocked: boolean; account_blocked: boolean }
export interface Position { symbol: string; qty: string; avg_entry_price: string; market_value: string; current_price: string; unrealized_pl: string }
export interface Order {
  id: string; client_order_id: string; symbol: string; side: string; status: string;
  filled_qty: string; filled_avg_price: string | null; filled_at: string | null; notional: string | null; qty: string | null;
}
export interface CalendarDay { date: string; open: string; close: string }
export interface AlpacaNews { id: number; headline: string; summary: string; url: string; source: string; created_at: string; symbols: string[] }

export const getClock = () => call<Clock>(`${base()}/v2/clock`);
export const getAccount = () => call<Account>(`${base()}/v2/account`);
export const getPositions = () => call<Position[]>(`${base()}/v2/positions`);
export const getOrder = (id: string) => call<Order>(`${base()}/v2/orders/${id}`);
export const getCalendar = (start: string, end: string) => call<CalendarDay[]>(`${base()}/v2/calendar?start=${start}&end=${end}`);
export const getAsset = (sym: string) => call<{ tradable: boolean; fractionable: boolean; status: string }>(`${base()}/v2/assets/${sym}`);

export async function assertPaperAccount() {
  const a = await getAccount();
  if (a.trading_blocked || a.account_blocked || a.status !== 'ACTIVE') {
    throw new Error(`Alpaca account not tradable (status=${a.status}, trading_blocked=${a.trading_blocked})`);
  }
  return a;
}

export function buyNotional(symbol: string, notional: number, clientOrderId: string) {
  return call<Order>(`${base()}/v2/orders`, {
    method: 'POST',
    body: JSON.stringify({ symbol, notional: notional.toFixed(2), side: 'buy', type: 'market', time_in_force: 'day', client_order_id: clientOrderId }),
  });
}

export function sellQty(symbol: string, qty: number, clientOrderId: string) {
  return call<Order>(`${base()}/v2/orders`, {
    method: 'POST',
    body: JSON.stringify({ symbol, qty: String(qty), side: 'sell', type: 'market', time_in_force: 'day', client_order_id: clientOrderId }),
  });
}

export const cancelOrder = (id: string) => call<void>(`${base()}/v2/orders/${id}`, { method: 'DELETE' });

export interface Snapshot { price: number; prevClose: number | null }
export async function getSnapshots(symbols: string[]): Promise<Record<string, Snapshot>> {
  if (!symbols.length) return {};
  const raw = await call<Record<string, any>>(`${DATA}/v2/stocks/snapshots?symbols=${symbols.join(',')}&feed=iex`);
  const out: Record<string, Snapshot> = {};
  for (const [sym, s] of Object.entries(raw)) {
    const price = s?.latestTrade?.p ?? s?.dailyBar?.c;
    if (typeof price === 'number') out[sym] = { price, prevClose: s?.prevDailyBar?.c ?? null };
  }
  return out;
}

export async function getNews(sinceISO: string, limit = 50): Promise<AlpacaNews[]> {
  const r = await call<{ news: AlpacaNews[] }>(`${DATA}/v1beta1/news?start=${encodeURIComponent(sinceISO)}&limit=${limit}&sort=desc&include_content=false`);
  return r.news ?? [];
}
