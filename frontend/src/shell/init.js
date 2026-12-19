// ChartSee src/shell/init.js — RW1-2026-12-12
console.log('ChartSee src/shell/init.js RW1-2026-12-12 LOADED');
// Step 7 — init. App bootstrap, the ONLY place that wires modules together.
// Owns: store + persist + api + shell + live creation, initial tab ensure,
// active-tab candle load, tick upsert, broker switch reload,
// pointer -> axis drag / dblclick / crosshair / drawing pick.
// Nothing runs on import. initApp() runs. destroy() undoes it.
// All external resources are injected: storage, fetchImpl, WebSocketImpl,
// nowImpl. No global fetch, no global storage, no global browser object.

import { createStore } from '../state/store.js';
import { createPersist, connectPersist } from '../state/persist.js';
import { createApi } from '../api/api.js';
import { loadCandles } from '../data/data.js';
import { createLive, upsertTick } from '../data/live.js';
import { createShell } from './shell.js';
import { switchBroker, updateTab } from '../state/broker.js';
import {
  ensureInitialTabs,
  getActiveChartTab,
  getActiveEntry,
  openNewTabPage,
  openChartTab,
  switchTab,
  closeTabGuarded,
  duplicateTab,
} from '../tabs/tabs.js';
import { classifyPointerZone, applyAxisDrag, applyAxisDoubleClick } from '../chart/chart.js';
import { tfSeconds } from '../chart/coords.js';
import { calcCrosshair } from '../chart/crosshair.js';
import { pickDrawing } from '../chart/drawings.js';

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function accountIdForBroker(broker) {
  const id = String(broker || '').toLowerCase();
  if (id.includes('hfm')) return 'hfm';
  return 'xm';
}

function activeTabOf(state) {
  try { return getActiveChartTab(state, state?.broker); } catch (_) { return null; }
}

// initApp(config) -> Promise<app>.
// config: { root, doc, store, api, storage, persistKey, apiBase, token,
//   accountId, initialState, fetchImpl, WebSocketImpl, nowImpl,
//   width, height, dpr, autoLoad (default true), startLive (default true) }
export async function initApp(config) {
  const root = config?.root || null;
  const doc = config?.doc || (typeof document !== 'undefined' ? document : null);
  if (!root) return { ok: false, error: 'initApp needs root' };

  const store = config?.store || createStore(config?.initialState);
  const persist = createPersist(config?.storage);
  const disconnectPersist = connectPersist(store, persist, config?.persistKey);
  const api = config?.api || createApi({ base: config?.apiBase, token: config?.token, fetchImpl: config?.fetchImpl });
  const accountId = String(config?.accountId || accountIdForBroker(store.getState().broker));

  let destroyed = false;
  let loading = false;
  let lastLoadKey = '';
  let dragState = null;
  let crosshair = { visible: false, idx: 0, i: 0, t: 0, price: 0, x: 0, y: 0, candle: null, timeLabel: '', priceText: '' };
  let selectedIndex = -1;
  let liveStatus = 'idle';
  let statusText = '';

  // Forward-declared so shell callbacks can call app actions.
  let app = null;

  function getState() { return store.getState(); }
  function getActive() { return activeTabOf(store.getState()); }

  function syncShell() {
    if (destroyed || !app?.shell) return false;
    const st = store.getState();
    const active = getActive();
    const candles = Array.isArray(active?.candles) ? active.candles : [];
    const last = candles.length ? candles[candles.length - 1] : null;
    return app.shell.render(st, {
      candlesCount: candles.length,
      lastPrice: last ? Number(last.close) : null,
      liveStatus,
      selectedIndex,
      status: statusText,
    });
  }

  function drawActive() {
    if (destroyed || !app?.shell) return { geometry: null, drawn: false };
    const st = store.getState();
    const active = getActive();
    const candles = Array.isArray(active?.candles) ? active.candles : [];
    return app.shell.draw({
      candles,
      drawings: Array.isArray(active?.drawings) ? active.drawings : [],
      crosshair,
      scale: active?.scale || st.scale || {},
      view: active?.view || st.view || { start: 0, end: candles.length },
      timeframe: active?.timeframe || st.timeframe || 'M15',
      settings: st.settings || {},
      replay: st.replay || { mode: false },
      tfSecondsValue: tfSeconds(active?.timeframe || st.timeframe || 'M15'),
      selectedIndex,
    });
  }

  function updateActiveTab(patch) {
    const st = store.getState();
    const active = getActive();
    if (!active) return st;
    const next = updateTab(st, st.broker, active.id, patch);
    store.replaceState(next);
    return next;
  }

  async function loadActiveTab(force) {
    if (destroyed) return { loaded: false, reason: 'destroyed' };
    if (loading) return { loaded: false, reason: 'loading' };
    const st = store.getState();
    const active = getActive();
    if (!active) return { loaded: false, reason: 'no-active-tab' };
    const key = `${st.broker}|${active.id}|${active.symbol}|${active.timeframe}`;
    if (!force && key === lastLoadKey) return { loaded: false, reason: 'same-tab' };
    loading = true;
    try {
      const res = await loadCandles(api, {
        symbol: active.symbol,
        timeframe: active.timeframe,
        accountId: accountIdForBroker(st.broker),
        tfSecondsValue: tfSeconds(active.timeframe),
      });
      if (destroyed) return { loaded: false, reason: 'destroyed' };
      lastLoadKey = key;
      if (!res || !Array.isArray(res.candles) || !res.candles.length) {
        statusText = res?.error ? `load failed: ${res.error}` : 'no candles';
        syncShell();
        return { loaded: false, reason: 'empty', tried: res?.tried || [] };
      }
      statusText = '';
      const len = res.candles.length;
      updateActiveTab({ candles: res.candles, view: { start: Math.max(0, len - 120), end: len } });
      syncShell();
      drawActive();
      return { loaded: true, count: len, resolvedSymbol: res.resolvedSymbol };
    } finally {
      loading = false;
    }
  }

  async function switchBrokerAction(brokerId) {
    if (destroyed) return { switched: false, reason: 'destroyed' };
    const id = String(brokerId || '');
    if (!id) return { switched: false, reason: 'no-broker' };
    const st = store.getState();
    if (st.broker === id) return { switched: false, reason: 'same-broker' };
    const next = switchBroker(st, id);
    store.replaceState(next);
    const ensured = ensureInitialTabs(store.getState(), id);
    if (ensured.created) store.replaceState(ensured.state);
    lastLoadKey = '';
    if (app?.live) {
      try { app.live.setAccount(accountIdForBroker(id)); } catch (_) {}
      try { app.live.setSymbols([String(getActive()?.symbol || store.getState().symbol || 'XAUUSD')]); } catch (_) {}
    }
    syncShell();
    const loaded = await loadActiveTab(true);
    return { switched: true, broker: id, loaded };
  }

  function onLiveTick(tick, meta) {
    if (destroyed || !meta?.forChart) return;
    const st = store.getState();
    const active = getActive();
    if (!active) return;
    const candles = Array.isArray(active.candles) ? active.candles : [];
    const next = upsertTick(candles, tick, tfSeconds(active.timeframe));
    if (!next || next.updated !== true) return;
    updateActiveTab({ candles: next.candles });
    drawActive();
  }

  function onLiveStatus(kind) {
    liveStatus = String(kind || 'idle');
    syncShell();
  }

  // Pointer wiring: axis drag / dblclick / crosshair / drawing pick.
  function onPointerDown(e) {
    if (destroyed) return;
    const st = store.getState();
    const active = getActive();
    if (!active) return;
    const geometry = app?.shell?.getGeometry() || e?.geometry || null;
    if (!geometry) return;
    const zone = classifyPointerZone({ x: e.x, y: e.y, geometry });
    if (zone === 'price-divider' || zone === 'time-divider' || zone === 'corner-divider' || zone === 'price-body' || zone === 'time-body' || zone === 'corner-cell') {
      dragState = { zone, startX: e.x, startY: e.y, scale: { ...(active.scale || st.scale || {}) }, view: { ...(active.view || st.view || { start: 0, end: 0 }) } };
      return;
    }
    if (zone !== 'chart') return;
    const candles = Array.isArray(active.candles) ? active.candles : [];
    const hit = pickDrawing({
      drawings: Array.isArray(active.drawings) ? active.drawings : [],
      x: e.x, y: e.y, geometry, candles, tfSecondsValue: tfSeconds(active.timeframe),
    });
    selectedIndex = hit ? hit.index : -1;
    drawActive();
  }

  function onPointerMove(e) {
    if (destroyed) return;
    const st = store.getState();
    const active = getActive();
    if (!active) return;
    const candles = Array.isArray(active.candles) ? active.candles : [];
    const geometry = app?.shell?.getGeometry() || e?.geometry || null;
    if (dragState && geometry) {
      const result = applyAxisDrag({
        scale: dragState.scale,
        view: dragState.view,
        candlesLen: candles.length,
        zone: dragState.zone,
        start: { x: dragState.startX, y: dragState.startY, scale: dragState.scale, view: dragState.view },
        current: { x: e.x, y: e.y },
        geometry,
      });
      if (result && result.changed !== false) updateActiveTab({ scale: result.scale, view: result.view });
      drawActive();
      return;
    }
    if (!geometry) return;
    let rect = { left: 0, top: 0 };
    try {
      if (app?.shell?.canvas && typeof app.shell.canvas.getBoundingClientRect === 'function') rect = app.shell.canvas.getBoundingClientRect() || rect;
    } catch (_) {}
    crosshair = calcCrosshair({
      clientX: e.clientX, clientY: e.clientY, rect, geometry, candles,
      tfSecondsValue: tfSeconds(active.timeframe), tfLabel: active.timeframe || 'M15',
    });
    drawActive();
  }

  function onPointerUp() { dragState = null; }

  function onDoubleClick(e) {
    if (destroyed) return;
    const st = store.getState();
    const active = getActive();
    if (!active) return;
    const geometry = app?.shell?.getGeometry() || e?.geometry || null;
    if (!geometry) return;
    const zone = classifyPointerZone({ x: e.x, y: e.y, geometry });
    const result = applyAxisDoubleClick({ scale: active.scale || st.scale || {}, view: active.view || st.view || {}, candlesLen: (active.candles || []).length, zone });
    if (!result) return;
    updateActiveTab({ scale: result.scale, view: result.view });
    drawActive();
  }

  function onPointerLeave() {
    crosshair = { visible: false, idx: 0, i: 0, t: 0, price: 0, x: 0, y: 0, candle: null, timeLabel: '', priceText: '' };
    drawActive();
  }

  const shell = createShell({
    root, doc,
    onTabClick: async (tabId) => {
      if (destroyed) return;
      const st = store.getState();
      const r = switchTab(st, st.broker, tabId);
      store.replaceState(r.state);
      if (r.switched && !r.isNewTabPage) { lastLoadKey = ''; await loadActiveTab(true); }
      syncShell(); drawActive();
    },
    onTabClose: async (tabId) => {
      if (destroyed) return;
      const st = store.getState();
      const r = closeTabGuarded(st, st.broker, tabId);
      if (!r.closed) { statusText = `cannot close: ${r.reason}`; syncShell(); return; }
      statusText = '';
      store.replaceState(r.state);
      lastLoadKey = ''; await loadActiveTab(true);
      syncShell(); drawActive();
    },
    onNewTab: () => {
      if (destroyed) return;
      const st = store.getState();
      const r = openNewTabPage(st, st.broker);
      store.replaceState(r.state);
      syncShell(); drawActive();
    },
    onBrokerChange: (brokerId) => { switchBrokerAction(brokerId); },
    onPointerMove, onPointerDown, onPointerUp, onDoubleClick, onPointerLeave,
  });
  if (!shell) return { ok: false, error: 'shell failed - root/doc cannot build DOM' };

  const live = createLive({
    api,
    base: config?.apiBase || 'http://127.0.0.1:8000',
    token: config?.token || '',
    accountId,
    symbols: [String(store.getState().symbol || 'XAUUSD')],
    getActiveSymbol: () => String(getActive()?.symbol || store.getState().symbol || 'XAUUSD'),
    isReplayMode: () => store.getState().replay?.mode === true,
    getTfSeconds: () => tfSeconds(getActive()?.timeframe || store.getState().timeframe || 'M15'),
    onTick: onLiveTick,
    onStatus: onLiveStatus,
    WebSocketImpl: config?.WebSocketImpl || null,
    nowImpl: typeof config?.nowImpl === 'function' ? config.nowImpl : () => Date.now(),
  });

  // Ensure the current broker has its 2 default tabs on first run.
  const ensured = ensureInitialTabs(store.getState(), store.getState().broker);
  if (ensured.created) store.replaceState(ensured.state);

  const unsubscribe = store.subscribe(() => {
    if (destroyed) return;
    syncShell();
    drawActive();
  });

  app = {
    ok: true,
    store, api, persist, live, shell,
    getState, getActive,
    loadActiveTab,
    switchBroker: switchBrokerAction,
    openNewTab: () => {
      const st = store.getState();
      const r = openNewTabPage(st, st.broker);
      store.replaceState(r.state);
      syncShell(); drawActive();
      return r;
    },
    openChartTab: async (input) => {
      const st = store.getState();
      const r = openChartTab(st, st.broker, input || {});
      store.replaceState(r.state);
      lastLoadKey = ''; await loadActiveTab(true);
      syncShell(); drawActive();
      return r;
    },
    switchTab: async (tabId) => {
      const st = store.getState();
      const r = switchTab(st, st.broker, tabId);
      store.replaceState(r.state);
      if (r.switched && !r.isNewTabPage) { lastLoadKey = ''; await loadActiveTab(true); }
      syncShell(); drawActive();
      return r;
    },
    closeTab: async (tabId) => {
      const st = store.getState();
      const r = closeTabGuarded(st, st.broker, tabId);
      if (!r.closed) return r;
      store.replaceState(r.state);
      lastLoadKey = ''; await loadActiveTab(true);
      syncShell(); drawActive();
      return r;
    },
    duplicateTab: async (tabId) => {
      const st = store.getState();
      const r = duplicateTab(st, st.broker, tabId);
      store.replaceState(r.state);
      lastLoadKey = ''; await loadActiveTab(true);
      syncShell(); drawActive();
      return r;
    },
    setStatus: (text) => { if (typeof text === 'string') statusText = text; syncShell(); return statusText; },
    draw: drawActive,
    sync: syncShell,
    getCrosshair: () => ({ ...crosshair }),
    getSelectedIndex: () => selectedIndex,
    getLiveStatus: () => liveStatus,
    destroy: () => {
      if (destroyed) return true;
      destroyed = true;
      dragState = null;
      try { unsubscribe(); } catch (_) {}
      try { disconnectPersist(); } catch (_) {}
      try { live.disconnect(); } catch (_) {}
      try { shell.destroy(); } catch (_) {}
      return true;
    },
    get destroyed() { return destroyed; },
  };

  // First paint + size + load. Live WS only when an impl was injected.
  try { shell.resize(config?.width, config?.height, config?.dpr); } catch (_) {}
  syncShell();
  if (config?.autoLoad !== false) await loadActiveTab(true);
  syncShell();
  drawActive();
  if (config?.startLive !== false && config?.WebSocketImpl) {
    try { live.connect(); } catch (_) {}
  }

  return app;
}

export default initApp;
