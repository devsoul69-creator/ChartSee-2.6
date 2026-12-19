// ChartSee src/data/data.js RW1-2026-12-12
// Owner: data. Candle data layer only. Takes an api client as a param, never imports it, never touches DOM or store.
console.log('ChartSee src/data/data.js RW1-2026-12-12 LOADED');

// Count scale: keep time span ~52 days (5000 x M15) with a 500-bar floor, cap 5000. Same rule as old loadAll.
export function countForTf(tfSecondsValue) {
  const sec = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0) ? tfSecondsValue : 900;
  return Math.min(5000, Math.max(500, Math.round(4500000 / sec)));
}

// Broker symbol variants in retry order. Full list includes the original first.
export function brokerVariants(symbol) {
  const orig = String(symbol || '').toUpperCase().trim();
  if (!orig) return [];
  const base = orig.replace(/^#+|#+$/g, '');
  const out = [orig, base, `${base}#`, `#${base}`];
  if (base === 'XAUUSD') out.push('GOLD#', 'GOLD');
  if (base === 'GOLD') out.push('XAUUSD', 'XAUUSD#');
  return [...new Set(out)].filter(Boolean);
}

export function brokerRetryVariants(symbol) {
  const orig = String(symbol || '').toUpperCase().trim();
  return brokerVariants(orig).filter((v) => v !== orig);
}

function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

// Normalize any backend shape (array, { candles }, { data }) into sorted, deduped candles.
export function normalizeCandles(raw) {
  let arr = raw;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    if (Array.isArray(raw.candles)) arr = raw.candles;
    else if (Array.isArray(raw.data)) arr = raw.data;
    else return [];
  }
  if (!Array.isArray(arr)) return [];
  const byTime = new Map();
  for (const k of arr) {
    if (!k || typeof k !== 'object') continue;
    const time = toNumber(k.time);
    const open = toNumber(k.open);
    const high = toNumber(k.high);
    const low = toNumber(k.low);
    const close = toNumber(k.close);
    if (!Number.isFinite(time) || !Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) continue;
    byTime.set(time, { time, open, high, low, close, volume: toNumber(k.volume) || 0 });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

// Merge: old + next deduped by time, sorted. Empty next keeps old (never wipe to black on a transient empty fetch).
export function mergeCandles(oldCandles, nextCandles) {
  const oldArr = Array.isArray(oldCandles) ? oldCandles : [];
  const nextArr = Array.isArray(nextCandles) ? nextCandles : [];
  if (!nextArr.length) return [...oldArr];
  const byTime = new Map();
  for (const k of oldArr) { if (k && Number.isFinite(k.time)) byTime.set(k.time, { ...k }); }
  for (const k of nextArr) { if (k && Number.isFinite(k.time)) byTime.set(k.time, { ...k }); }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export function upsertCandle(candles, candle) {
  const arr = Array.isArray(candles) ? candles : [];
  if (!candle || !Number.isFinite(Number(candle.time))) return [...arr];
  const next = [...arr];
  const idx = next.findIndex((k) => k && k.time === Number(candle.time));
  const clean = { time: Number(candle.time), open: Number(candle.open), high: Number(candle.high), low: Number(candle.low), close: Number(candle.close), volume: Number(candle.volume) || 0 };
  if (idx >= 0) next[idx] = clean;
  else next.push(clean);
  next.sort((a, b) => a.time - b.time);
  return next;
}

// Load candles with broker-variant retry. Returns { candles, resolvedSymbol, tried, empty, error }.
export async function loadCandles(api, input) {
  const symbol = String(input?.symbol || 'XAUUSD').toUpperCase();
  const timeframe = String(input?.timeframe || 'M15').toUpperCase();
  const accountId = String(input?.accountId || input?.account_id || 'xm');
  const tfSecondsValue = (typeof input?.tfSecondsValue === 'number' && Number.isFinite(input.tfSecondsValue)) ? input.tfSecondsValue : 900;
  const count = (typeof input?.count === 'number' && Number.isFinite(input.count)) ? input.count : countForTf(tfSecondsValue);
  const tried = [];
  if (!api || typeof api.candles !== 'function') return { candles: [], resolvedSymbol: symbol, tried, empty: true, error: 'No api client' };
  const attempts = brokerVariants(symbol);
  for (const attempt of attempts) {
    tried.push(attempt);
    const res = await api.candles(attempt, timeframe, count, accountId, 0);
    if (!res || res.ok !== true) {
      if (res && res.error) continue;
      continue;
    }
    const arr = normalizeCandles(res.data);
    if (arr.length) return { candles: arr, resolvedSymbol: attempt, tried, empty: false, error: null };
  }
  return { candles: [], resolvedSymbol: symbol, tried, empty: true, error: null };
}

export async function loadTick(api, input) {
  if (!api || typeof api.tick !== 'function') return null;
  const res = await api.tick(String(input?.symbol || 'XAUUSD'), String(input?.accountId || input?.account_id || 'xm'));
  if (!res || res.ok !== true) return null;
  const d = res.data || null;
  if (!d || d.bid === null || d.bid === undefined) return null;
  return d;
}

export async function loadSymbols(api, input) {
  if (!api || typeof api.symbols !== 'function') return [];
  const res = await api.symbols(String(input?.search || ''), String(input?.accountId || input?.account_id || 'xm'));
  if (!res || res.ok !== true) return [];
  const d = res.data;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.symbols)) return d.symbols;
  if (d && Array.isArray(d.data)) return d.data;
  return [];
}

export async function resolveBrokerSymbol(api, input) {
  const symbol = String(input?.symbol || '').toUpperCase();
  if (!api || typeof api.resolve !== 'function') return symbol;
  const res = await api.resolve(symbol, String(input?.accountId || input?.account_id || 'xm'));
  if (!res || res.ok !== true) return symbol;
  const brokerSymbol = res.data && res.data.broker_symbol ? String(res.data.broker_symbol) : '';
  return brokerSymbol || symbol;
}

export async function loadAccount(api, input) {
  if (!api || typeof api.account !== 'function') return null;
  const res = await api.account(String(input?.accountId || input?.account_id || 'xm'));
  if (!res || res.ok !== true) return null;
  return res.data || null;
}

export async function loadPositions(api, input) {
  if (!api || typeof api.positions !== 'function') return [];
  const res = await api.positions(String(input?.accountId || input?.account_id || 'xm'));
  if (!res || res.ok !== true) return [];
  const d = res.data;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.positions)) return d.positions;
  return [];
}

export default loadCandles;
