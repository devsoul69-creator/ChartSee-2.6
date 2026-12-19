// ChartSee src/api/api.js RW1-2026-12-12
// Owner: api. Backend client only. No DOM, no store, no global storage. Fetch is injected.
console.log('ChartSee src/api/api.js RW1-2026-12-12 LOADED');

export const DEFAULT_API_BASE = 'http://127.0.0.1:8000';
export const TOKEN_HEADER = 'x-chartsee-token';

export function normalizeBase(base) {
  const b = typeof base === 'string' ? base.trim() : '';
  if (!b) return DEFAULT_API_BASE;
  return b.replace(/\/$/, '');
}

export function buildUrl(base, path, params) {
  const cleanBase = normalizeBase(base);
  const cleanPath = typeof path === 'string' && path.startsWith('/') ? path : `/${String(path || '')}`;
  const url = `${cleanBase}${cleanPath}`;
  if (!params || typeof params !== 'object') return url;
  const parts = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  }
  if (!parts.length) return url;
  return `${url}?${parts.join('&')}`;
}

// Factory: createApi({ base, token, fetchImpl }) -> client.
// fetchImpl must be a fetch-like fn (input, init) -> { status, json() }. No global fetch fallback.
export function createApi(config) {
  let base = normalizeBase(config?.base);
  let token = typeof config?.token === 'string' ? config.token : '';
  const fetchImpl = typeof config?.fetchImpl === 'function' ? config.fetchImpl : null;

  const getToken = () => token;
  const getBase = () => base;
  const setToken = (next) => { token = typeof next === 'string' ? next : ''; return token; };
  const setBase = (next) => { base = normalizeBase(next); return base; };

  const request = async (path, options) => {
    if (!fetchImpl) return { ok: false, error: 'No fetchImpl - pass fetchImpl to createApi' };
    const method = (options?.method || 'GET').toUpperCase();
    const params = options?.params || null;
    const body = options?.body;
    const url = buildUrl(base, path, params);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers[TOKEN_HEADER] = token;
    try {
      const res = await fetchImpl(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
      const status = Number(res?.status) || 200;
      let data = null;
      try { data = typeof res?.json === 'function' ? await res.json() : null; } catch (_) { data = null; }
      if (status >= 400) {
        return { ok: false, error: (data && data.error) || `HTTP ${status}`, status, data };
      }
      if (data && typeof data === 'object' && data.ok === false) {
        return { ok: false, error: data.error || 'Backend error', status, data };
      }
      return { ok: true, status, data };
    } catch (e) {
      return { ok: false, error: (e && e.message) || String(e) };
    }
  };

  const get = async (path, params) => request(path, { method: 'GET', params });
  const post = async (path, body, params) => request(path, { method: 'POST', body, params });

  // Typed helpers for the endpoints data.js / live.js need. All return { ok, data } or { ok:false, error }.
  const health = async () => get('/health');
  const account = async (accountId) => get('/account', { account_id: accountId || 'xm' });
  const tick = async (symbol, accountId) => get('/tick', { symbol: String(symbol || 'XAUUSD'), account_id: accountId || 'xm' });
  const candles = async (symbol, timeframe, count, accountId, fromTime) => get('/candles', {
    symbol: String(symbol || 'XAUUSD'), timeframe: String(timeframe || 'M15'), count: Number(count) || 5000,
    account_id: accountId || 'xm', from_time: Number(fromTime) || 0,
  });
  const symbols = async (search, accountId) => get('/symbols', { search: String(search || ''), account_id: accountId || 'xm' });
  const resolve = async (symbol, accountId) => get('/resolve', { symbol: String(symbol || ''), account_id: accountId || 'xm' });
  const positions = async (accountId) => get('/positions', { account_id: accountId || 'xm' });

  return { base, token, getToken, getBase, setToken, setBase, request, get, post, health, account, tick, candles, symbols, resolve, positions };
}

export default createApi;
