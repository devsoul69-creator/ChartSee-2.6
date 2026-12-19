// ChartSee src/tabs/tabs.js RW1-2026-12-12
// Owner: tabs. Tab bar state only. Pure: takes state, returns new state, never mutates input. No DOM, no fetch, no storage.
console.log('ChartSee src/tabs/tabs.js RW1-2026-12-12 LOADED');

import { createTab, createTabId, getBrokerState, ensureBrokerState } from '../state/broker.js';
import { toMYTParts } from '../utils/time.js';

function deepClone(value) {
  if (value === null || value === undefined) return value;
  try { return JSON.parse(JSON.stringify(value)); } catch (_) { return Array.isArray(value) ? [...value] : (typeof value === 'object' ? { ...value } : value); }
}

export function defaultSymbolForBroker(brokerId) {
  const id = String(brokerId || '').toLowerCase();
  if (id.includes('hfm')) return 'GOLD#';
  return 'XAUUSD';
}

export function isNewTab(tab) {
  return !!tab && tab.kind === 'newtab';
}

export function isChartTab(tab) {
  return !!tab && tab.kind !== 'newtab';
}

export function createChartTabObject(brokerId, input) {
  const broker = String(brokerId || '');
  const symbol = String(input?.symbol || defaultSymbolForBroker(broker)).toUpperCase();
  const timeframe = String(input?.timeframe || 'M15').toUpperCase();
  const base = createTab({ broker, symbol, timeframe, scale: input?.scale, view: input?.view });
  return {
    ...base,
    kind: 'chart',
    chartType: String(input?.chartType || 'candles'),
    candles: [],
    layoutName: input?.layoutName ?? null,
    layoutTime: input?.layoutTime ?? null,
    createdAt: Date.now(),
  };
}

export function createNewTabEntry(brokerId) {
  return {
    id: createTabId(),
    kind: 'newtab',
    broker: String(brokerId || ''),
    symbol: null,
    timeframe: null,
    chartType: null,
    scale: null,
    view: { start: 0, end: 0 },
    drawings: [],
    indicators: [],
    candles: [],
    layoutName: null,
    layoutTime: null,
    createdAt: Date.now(),
  };
}

// Fresh broker starts with 2 tabs: XM XAUUSD M15 + EURUSD H1, HFM GOLD# M15 + #BTCUSD H1.
export function initialTabsForBroker(brokerId) {
  const id = String(brokerId || '').toLowerCase();
  if (id.includes('hfm')) {
    return [
      createChartTabObject(brokerId, { symbol: 'GOLD#', timeframe: 'M15' }),
      createChartTabObject(brokerId, { symbol: '#BTCUSD', timeframe: 'H1' }),
    ];
  }
  return [
    createChartTabObject(brokerId, { symbol: 'XAUUSD', timeframe: 'M15' }),
    createChartTabObject(brokerId, { symbol: 'EURUSD', timeframe: 'H1' }),
  ];
}

export function tabTitle(tab) {
  if (!tab || typeof tab !== 'object') return '';
  if (isNewTab(tab)) return 'New tab';
  const sym = String(tab.symbol || 'XAUUSD').toUpperCase();
  const tf = String(tab.timeframe || 'M15').toUpperCase();
  return `${sym} \u2022 ${tf}`;
}

// Change % for a tab: last close vs today's MYT open. Falls back to previous close when no candle today.
export function tabChange(tab, nowMs) {
  const candles = Array.isArray(tab?.candles) ? tab.candles : [];
  if (candles.length < 2) return null;
  const last = candles[candles.length - 1];
  const lastClose = Number(last?.close);
  if (!Number.isFinite(lastClose)) return null;
  const nowParts = toMYTParts(Number(nowMs) || Date.now());
  if (!nowParts) return null;
  let dayOpen = null;
  for (const k of candles) {
    if (!k || !Number.isFinite(Number(k.time))) continue;
    const p = toMYTParts(Number(k.time) * 1000);
    if (p && p.year === nowParts.year && p.month === nowParts.month && p.day === nowParts.day) {
      dayOpen = Number(k.open);
      break;
    }
  }
  if (dayOpen === null || !Number.isFinite(dayOpen) || dayOpen === 0) {
    const prev = candles[candles.length - 2];
    dayOpen = Number(prev?.close);
    if (!Number.isFinite(dayOpen) || dayOpen === 0) return null;
  }
  const pct = ((lastClose - dayOpen) / dayOpen) * 100;
  return { pct, direction: pct >= 0 ? 'up' : 'down', dayOpen, lastClose };
}

// Serializable tab: no candles, no transient. New-tab entries are never persisted.
export function serializableTab(tab) {
  if (!tab || isNewTab(tab)) return null;
  return {
    id: String(tab.id),
    broker: String(tab.broker || ''),
    kind: 'chart',
    symbol: String(tab.symbol || 'XAUUSD').toUpperCase(),
    timeframe: String(tab.timeframe || 'M15').toUpperCase(),
    chartType: String(tab.chartType || 'candles'),
    scale: tab.scale ? deepClone(tab.scale) : null,
    view: tab.view ? { ...tab.view } : { start: 0, end: 0 },
    drawings: Array.isArray(tab.drawings) ? deepClone(tab.drawings) : [],
    indicators: Array.isArray(tab.indicators) ? deepClone(tab.indicators) : [],
    layoutName: tab.layoutName ?? null,
    layoutTime: tab.layoutTime ?? null,
    createdAt: tab.createdAt || Date.now(),
  };
}

export function persistableTabs(tabs) {
  if (!Array.isArray(tabs)) return [];
  const out = [];
  for (const t of tabs) {
    const s = serializableTab(t);
    if (s) out.push(s);
  }
  return out;
}

export function getChartTabs(state, brokerId) {
  const brokerState = getBrokerState(state, brokerId);
  const tabs = Array.isArray(brokerState.tabs) ? brokerState.tabs : [];
  return tabs.filter((t) => isChartTab(t));
}

export function getActiveEntry(state, brokerId) {
  const brokerState = getBrokerState(state, brokerId);
  const tabs = Array.isArray(brokerState.tabs) ? brokerState.tabs : [];
  return tabs.find((t) => t.id === brokerState.activeTabId) || tabs[0] || null;
}

export function getActiveChartTab(state, brokerId) {
  const entry = getActiveEntry(state, brokerId);
  if (entry && isChartTab(entry)) return entry;
  const charts = getChartTabs(state, brokerId);
  return charts[0] || null;
}

function withBroker(state, brokerId, nextBrokerState) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBrokerState } };
}

// '+' opens the New Tab landing page, not a chart. No duplicate landing page if already on one.
export function openNewTabPage(state, brokerId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const active = tabs.find((t) => t.id === current.activeTabId) || null;
  if (active && isNewTab(active)) return { state: { ...ensured }, opened: false, tab: active };
  const entry = createNewTabEntry(id);
  const nextBroker = { ...current, tabs: [...tabs, entry], activeTabId: entry.id };
  return { state: withBroker(ensured, id, nextBroker), opened: true, tab: entry };
}

// Explicit symbol open: 0-clean chart tab. Replaces the active landing page in place when present.
export function openChartTab(state, brokerId, input) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const tab = createChartTabObject(id, input || {});
  const active = tabs.find((t) => t.id === current.activeTabId) || null;
  let nextTabs;
  if (active && isNewTab(active)) {
    nextTabs = tabs.map((t) => (t.id === active.id ? tab : t));
  } else {
    nextTabs = [...tabs, tab];
  }
  const nextBroker = { ...current, tabs: nextTabs, activeTabId: tab.id };
  const nextState = withBroker(ensured, id, nextBroker);
  nextState.symbol = tab.symbol;
  nextState.timeframe = tab.timeframe;
  nextState.scale = tab.scale ? { ...tab.scale } : nextState.scale;
  return { state: nextState, tab };
}

// Duplicate: copy symbol / TF / style / drawings / indicators, fresh id, candles cleared, no layout link.
export function duplicateTab(state, brokerId, tabId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const idx = tabs.findIndex((t) => t.id === tabId);
  if (idx < 0) return { state: { ...ensured }, duplicated: false, tab: null };
  const src = tabs[idx];
  if (isNewTab(src)) return { state: { ...ensured }, duplicated: false, tab: null };
  const copy = {
    ...deepClone(src),
    id: createTabId(),
    candles: [],
    layoutName: null,
    layoutTime: null,
    createdAt: Date.now(),
  };
  const nextTabs = [...tabs.slice(0, idx + 1), copy, ...tabs.slice(idx + 1)];
  const nextBroker = { ...current, tabs: nextTabs, activeTabId: copy.id };
  const nextState = withBroker(ensured, id, nextBroker);
  nextState.symbol = copy.symbol;
  nextState.timeframe = copy.timeframe;
  nextState.scale = copy.scale ? { ...copy.scale } : nextState.scale;
  return { state: nextState, duplicated: true, tab: copy };
}

// Close: last chart tab cannot close. Closing the active tab activates the previous entry (idx-1), matching old UX.
export function closeTabGuarded(state, brokerId, tabId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const idx = tabs.findIndex((t) => t.id === tabId);
  if (idx < 0) return { state: { ...ensured }, closed: false, reason: 'not-found', closedTab: null };
  const target = tabs[idx];
  if (isChartTab(target)) {
    const chartCount = tabs.filter((t) => isChartTab(t)).length;
    if (chartCount <= 1) return { state: { ...ensured }, closed: false, reason: 'last-tab', closedTab: null };
  }
  const remaining = tabs.filter((t) => t.id !== tabId);
  let nextActiveId = current.activeTabId;
  if (current.activeTabId === tabId) {
    const pick = remaining[Math.max(0, idx - 1)] || remaining[0] || null;
    nextActiveId = pick ? pick.id : null;
  }
  const nextBroker = { ...current, tabs: remaining, activeTabId: nextActiveId };
  const nextState = withBroker(ensured, id, nextBroker);
  const nextActive = remaining.find((t) => t.id === nextActiveId) || null;
  if (nextActive && isChartTab(nextActive)) {
    nextState.symbol = nextActive.symbol;
    nextState.timeframe = nextActive.timeframe;
    nextState.scale = nextActive.scale ? { ...nextActive.scale } : nextState.scale;
  }
  return { state: nextState, closed: true, reason: null, closedTab: target };
}

export function switchTab(state, brokerId, tabId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const target = tabs.find((t) => t.id === tabId) || null;
  if (!target) return { state: { ...ensured }, switched: false, isNewTabPage: false, tab: null };
  const nextBroker = { ...current, activeTabId: tabId };
  const nextState = withBroker(ensured, id, nextBroker);
  if (isChartTab(target)) {
    nextState.symbol = target.symbol;
    nextState.timeframe = target.timeframe;
    nextState.scale = target.scale ? { ...target.scale } : nextState.scale;
    return { state: nextState, switched: true, isNewTabPage: false, tab: target };
  }
  return { state: nextState, switched: true, isNewTabPage: true, tab: target };
}

export function updateTabMeta(state, brokerId, tabId, patch) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  if (!patch || typeof patch !== 'object') return { state: { ...ensured }, updated: false };
  const target = tabs.find((t) => t.id === tabId) || null;
  if (!target || isNewTab(target)) return { state: { ...ensured }, updated: false };
  const nextTabs = tabs.map((t) => {
    if (t.id !== tabId) return t;
    const next = { ...t };
    if (patch.symbol) next.symbol = String(patch.symbol).toUpperCase();
    if (patch.timeframe) next.timeframe = String(patch.timeframe).toUpperCase();
    if (patch.chartType) next.chartType = String(patch.chartType);
    if (patch.scale) next.scale = { ...patch.scale };
    if (patch.view) next.view = { ...patch.view };
    if (patch.drawings) next.drawings = deepClone(patch.drawings);
    if (patch.indicators) next.indicators = deepClone(patch.indicators);
    return next;
  });
  const nextBroker = { ...current, tabs: nextTabs };
  const nextState = withBroker(ensured, id, nextBroker);
  const updated = nextTabs.find((t) => t.id === tabId) || null;
  if (updated && current.activeTabId === tabId) {
    nextState.symbol = updated.symbol;
    nextState.timeframe = updated.timeframe;
    if (patch.scale) nextState.scale = { ...updated.scale };
  }
  return { state: nextState, updated: true, tab: updated };
}

export function setTabLayoutLink(state, brokerId, tabId, link) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  const target = tabs.find((t) => t.id === tabId) || null;
  if (!target || isNewTab(target)) return { state: { ...ensured }, updated: false };
  const nextTabs = tabs.map((t) => (t.id === tabId ? { ...t, layoutName: link?.layoutName ?? null, layoutTime: link?.layoutTime ?? null } : t));
  const nextBroker = { ...current, tabs: nextTabs };
  return { state: withBroker(ensured, id, nextBroker), updated: true };
}

// First run: broker with no tabs gets its 2 default tabs, first active.
export function ensureInitialTabs(state, brokerId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = Array.isArray(current.tabs) ? current.tabs : [];
  if (tabs.length) return { state: { ...ensured }, created: false, tabs };
  const fresh = initialTabsForBroker(id);
  const nextBroker = { ...current, tabs: fresh, activeTabId: fresh[0].id };
  const nextState = withBroker(ensured, id, nextBroker);
  nextState.symbol = fresh[0].symbol;
  nextState.timeframe = fresh[0].timeframe;
  nextState.scale = fresh[0].scale ? { ...fresh[0].scale } : nextState.scale;
  return { state: nextState, created: true, tabs: fresh };
}

// Favourites: per-broker favourite symbols, uppercased, deduped.
export function getFavourites(state, brokerId) {
  const brokerState = getBrokerState(state, brokerId);
  return Array.isArray(brokerState.favourites) ? [...brokerState.favourites] : [];
}

export function isFavourite(state, brokerId, symbol) {
  const sym = String(symbol || '').toUpperCase();
  if (!sym) return false;
  return getFavourites(state, brokerId).includes(sym);
}

export function addFavourite(state, brokerId, symbol) {
  const sym = String(symbol || '').toUpperCase().trim();
  if (!sym) return { state: { ...(ensureBrokerState(state, brokerId)) }, added: false };
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const favs = Array.isArray(current.favourites) ? current.favourites : [];
  if (favs.includes(sym)) return { state: { ...ensured }, added: false };
  const nextBroker = { ...current, favourites: [...favs, sym] };
  return { state: withBroker(ensured, id, nextBroker), added: true };
}

export function removeFavourite(state, brokerId, symbol) {
  const sym = String(symbol || '').toUpperCase().trim();
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const favs = Array.isArray(current.favourites) ? current.favourites : [];
  if (!favs.includes(sym)) return { state: { ...ensured }, removed: false };
  const nextBroker = { ...current, favourites: favs.filter((f) => f !== sym) };
  return { state: withBroker(ensured, id, nextBroker), removed: true };
}

export function toggleFavourite(state, brokerId, symbol) {
  if (isFavourite(state, brokerId, symbol)) {
    const r = removeFavourite(state, brokerId, symbol);
    return { state: r.state, added: false, removed: true };
  }
  const r = addFavourite(state, brokerId, symbol);
  return { state: r.state, added: true, removed: false };
}

export default openChartTab;
