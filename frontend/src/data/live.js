// ChartSee src/data/live.js RW1-2026-12-12
// Owner: live. Live tick stream only. Takes api + callbacks as params, never imports api, never touches DOM or store.
console.log('ChartSee src/data/live.js RW1-2026-12-12 LOADED');

export const DEFAULT_LIVE_CONFIG = Object.freeze({
  retryMs: 1000,
  maxRetryMs: 15000,
  fallbackAfterMs: 1500,
  fallbackEveryMs: 2000,
});

// Broker server clock offset: tick time (seconds) minus now (seconds). Sanity -12h..+14h, outside = stale/bad tick.
export function calibrateServerOffset(tickTimeSec, nowMs) {
  const tt = Number(tickTimeSec);
  const now = Number(nowMs);
  if (!Number.isFinite(tt) || tt <= 0 || !Number.isFinite(now)) return null;
  const off = tt - now / 1000;
  if (off < -43200 || off > 50400) return null;
  return off;
}

export function bucketForTick(tickTimeSec, tfSecondsValue) {
  const t = Number(tickTimeSec);
  const sec = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0) ? tfSecondsValue : 900;
  if (!Number.isFinite(t)) return 0;
  return Math.floor(t / sec) * sec;
}

// Pure tick upsert: returns new candles, never mutates input. D1+ never guesses a new bar, caller rolls it over.
export function upsertTick(candles, tick, tfSecondsValue) {
  const arr = Array.isArray(candles) ? candles : [];
  const bid = Number(tick?.bid);
  if (!arr.length || !Number.isFinite(bid)) return { candles: [...arr], isNewBar: false, updated: false, ignored: true };
  const sec = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0) ? tfSecondsValue : 900;
  const last = arr[arr.length - 1];
  if (!last || !Number.isFinite(Number(last.time))) return { candles: [...arr], isNewBar: false, updated: false, ignored: true };
  let next = [...arr];
  let isNewBar = false;
  if (sec < 86400 && tick?.time !== null && tick?.time !== undefined) {
    const bucket = bucketForTick(Number(tick.time), sec);
    if (bucket > last.time) {
      next.push({ time: bucket, open: bid, high: bid, low: bid, close: bid, volume: 0 });
      isNewBar = true;
    } else if (bucket < last.time) {
      return { candles: [...arr], isNewBar: false, updated: false, ignored: true };
    }
  }
  const cur = { ...next[next.length - 1] };
  cur.close = bid;
  if (bid > cur.high) cur.high = bid;
  if (bid < cur.low) cur.low = bid;
  next[next.length - 1] = cur;
  return { candles: next, isNewBar, updated: true, ignored: false };
}

export function buildWsUrl(base, symbols, accountId, token) {
  const b = String(base || 'http://127.0.0.1:8000').trim() || 'http://127.0.0.1:8000';
  const wsBase = b.replace(/^http/i, 'ws').replace(/\/$/, '');
  const list = Array.isArray(symbols) ? symbols.filter(Boolean).map((s) => String(s).toUpperCase()) : [];
  const symParam = encodeURIComponent(list.join(','));
  const acct = encodeURIComponent(String(accountId || 'xm'));
  let url = `${wsBase}/ws/stream?symbols=${symParam}&account_id=${acct}`;
  if (typeof token === 'string' && token) url += `&token=${encodeURIComponent(token)}`;
  return url;
}

// Stream: createLive({ api, base, token, accountId, symbols, getActiveSymbol, isReplayMode, getTfSeconds, onTick, onStatus, WebSocketImpl, nowImpl, setTimeoutImpl, clearTimeoutImpl, setIntervalImpl, clearIntervalImpl })
// onTick(tick, meta) where meta = { symbol, bid, time, offset, forChart }. Caller upserts via upsertTick when forChart.
// onStatus(kind, detail) where kind = connected | closed | unavailable | fallback | resumed | offset.
export function createLive(config) {
  const api = config?.api || null;
  let base = String(config?.base || 'http://127.0.0.1:8000');
  let token = typeof config?.token === 'string' ? config.token : '';
  let accountId = String(config?.accountId || config?.account_id || 'xm');
  let symbols = Array.isArray(config?.symbols) ? [...config.symbols] : [];
  const getActiveSymbol = typeof config?.getActiveSymbol === 'function' ? config.getActiveSymbol : () => String(symbols[0] || 'XAUUSD');
  const isReplayMode = typeof config?.isReplayMode === 'function' ? config.isReplayMode : () => false;
  const getTfSeconds = typeof config?.getTfSeconds === 'function' ? config.getTfSeconds : () => 900;
  const onTick = typeof config?.onTick === 'function' ? config.onTick : () => {};
  const onStatus = typeof config?.onStatus === 'function' ? config.onStatus : () => {};
  const WebSocketImpl = config?.WebSocketImpl || null;
  const nowImpl = typeof config?.nowImpl === 'function' ? config.nowImpl : () => Date.now();
  const setTimeoutImpl = typeof config?.setTimeoutImpl === 'function' ? config.setTimeoutImpl : (fn, ms) => setTimeout(fn, ms);
  const clearTimeoutImpl = typeof config?.clearTimeoutImpl === 'function' ? config.clearTimeoutImpl : (id) => clearTimeout(id);
  const setIntervalImpl = typeof config?.setIntervalImpl === 'function' ? config.setIntervalImpl : (fn, ms) => setInterval(fn, ms);
  const clearIntervalImpl = typeof config?.clearIntervalImpl === 'function' ? config.clearIntervalImpl : (id) => clearInterval(id);

  let ws = null;
  let retryMs = 1000;
  let fails = 0;
  let everConnected = false;
  let fallbackActive = false;
  let lastActiveTickAt = 0;
  let serverOffset = null;
  let retryTimer = null;
  let fallbackTimer = null;

  const getState = () => ({ connected: !!ws && ws.readyState === 1, everConnected, fails, fallbackActive, lastActiveTickAt, serverOffset, retryMs });

  const clearRetry = () => { if (retryTimer !== null) { try { clearTimeoutImpl(retryTimer); } catch (_) {} retryTimer = null; } };
  const clearFallback = () => { if (fallbackTimer !== null) { try { clearIntervalImpl(fallbackTimer); } catch (_) {} fallbackTimer = null; } };

  const scheduleRetry = () => {
    clearRetry();
    retryTimer = setTimeoutImpl(() => { retryTimer = null; connect(); }, retryMs);
    retryMs = Math.min(15000, retryMs * 2);
  };

  const handleTick = (json) => {
    if (!json || json.type !== 'tick' || !json.data || json.data.bid === null || json.data.bid === undefined) return false;
    const d = json.data;
    const symbol = String(json.symbol || d.symbol || '').toUpperCase();
    const bid = Number(d.bid);
    if (!Number.isFinite(bid)) return false;
    let offset = null;
    if (d.time !== null && d.time !== undefined) {
      offset = calibrateServerOffset(Number(d.time), nowImpl());
      if (offset !== null) { serverOffset = offset; onStatus('offset', offset); }
    }
    const active = String(getActiveSymbol() || '').toUpperCase();
    const replay = isReplayMode() === true;
    const forChart = symbol === active && !replay;
    if (forChart) {
      const wasFallback = fallbackActive;
      lastActiveTickAt = nowImpl();
      if (wasFallback) { fallbackActive = false; onStatus('resumed', null); }
    }
    onTick({ symbol, bid, time: d.time ?? null, ask: d.ask ?? null, data: d }, { symbol, bid, time: d.time ?? null, offset, forChart });
    return true;
  };

  const connect = () => {
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return false;
    if (!WebSocketImpl) { onStatus('unavailable', 'No WebSocketImpl'); return false; }
    const url = buildWsUrl(base, symbols, accountId, token);
    try { ws = new WebSocketImpl(url); } catch (_) { ws = null; return false; }
    ws.onopen = () => { retryMs = 1000; fails = 0; everConnected = true; onStatus('connected', null); };
    ws.onmessage = (e) => { try { handleTick(JSON.parse(e.data)); } catch (_) {} };
    ws.onclose = () => {
      ws = null;
      onStatus('closed', null);
      if (everConnected || fails < 5) { fails += 1; scheduleRetry(); }
      else { onStatus('unavailable', null); }
    };
    ws.onerror = () => { try { ws.close(); } catch (_) {} };
    return true;
  };

  const disconnect = () => {
    clearRetry();
    clearFallback();
    if (ws) { try { ws.close(); } catch (_) {} ws = null; }
  };

  const resubscribe = () => {
    if (ws && ws.readyState === 1) {
      try { ws.send(JSON.stringify({ type: 'subscribe', account_id: accountId, symbols })); return true; } catch (_) { return false; }
    }
    return connect();
  };

  const setSymbols = (next) => { symbols = Array.isArray(next) ? [...next] : []; return symbols; };
  const setAccount = (next) => { accountId = String(next || 'xm'); return accountId; };
  const setToken = (next) => { token = typeof next === 'string' ? next : ''; return token; };
  const setBase = (next) => { base = String(next || base); return base; };

  // Fallback: poll /tick over HTTP every 2s when WS silent for active symbol >1500ms. WS healthy => never fires.
  const pollOnce = async () => {
    if (isReplayMode() === true) return false;
    if (nowImpl() - lastActiveTickAt < 1500) return false;
    if (!api || typeof api.tick !== 'function') return false;
    const active = String(getActiveSymbol() || '');
    if (!active) return false;
    try {
      const res = await api.tick(active, accountId);
      if (res && res.ok === true && res.data && res.data.bid !== null && res.data.bid !== undefined) {
        if (!fallbackActive) { fallbackActive = true; onStatus('fallback', null); }
        handleTick({ type: 'tick', symbol: active, data: res.data });
        return true;
      }
    } catch (_) {}
    return false;
  };

  const startFallback = () => {
    clearFallback();
    fallbackTimer = setIntervalImpl(() => { pollOnce(); }, 2000);
    return true;
  };

  const stopFallback = () => { clearFallback(); };

  return { connect, disconnect, resubscribe, setSymbols, setAccount, setToken, setBase, getState, handleTick, pollOnce, startFallback, stopFallback, getServerOffset: () => serverOffset, getLastActiveTickAt: () => lastActiveTickAt, _setLastActiveTickAt: (v) => { lastActiveTickAt = Number(v) || 0; } };
}

export default createLive;
