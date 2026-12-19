// ChartSee src/state/broker.js RW1-2026-12-12
// Owner: broker. Per-broker state helpers. Pure: takes state, returns new state, never mutates input.
// Switching broker restores that broker's tabs / workspaces / favourites. New tab starts 0-clean.
console.log('ChartSee src/state/broker.js RW1-2026-12-12 LOADED');

let tabCounter = 0;
let workspaceCounter = 0;

export function createTabId() {
  tabCounter += 1;
  return `tab-${Date.now().toString(36)}-${tabCounter}-${Math.floor(Math.random() * 100000).toString(36)}`;
}

export function createWorkspaceId() {
  workspaceCounter += 1;
  return `ws-${Date.now().toString(36)}-${workspaceCounter}-${Math.floor(Math.random() * 100000).toString(36)}`;
}

export function createEmptyBrokerState(brokerId) {
  return {
    brokerId: String(brokerId || ''),
    tabs: [],
    activeTabId: null,
    workspaces: [],
    activeWorkspaceId: null,
    favourites: [],
  };
}

export function getBrokerState(state, brokerId) {
  const id = String(brokerId ?? state?.broker ?? '');
  const brokers = state?.brokers || {};
  if (brokers[id] && typeof brokers[id] === 'object') return brokers[id];
  return createEmptyBrokerState(id);
}

export function ensureBrokerState(state, brokerId) {
  const base = state && typeof state === 'object' ? state : {};
  const id = String(brokerId ?? base.broker ?? '');
  const brokers = { ...(base.brokers || {}) };
  if (!brokers[id] || typeof brokers[id] !== 'object') {
    brokers[id] = createEmptyBrokerState(id);
  }
  return { ...base, brokers };
}

export function switchBroker(state, brokerId) {
  const base = state && typeof state === 'object' ? state : {};
  const id = String(brokerId ?? '');
  if (!id) return { ...base };
  const ensured = ensureBrokerState(base, id);
  const target = getBrokerState(ensured, id);
  const activeTab = target.tabs.find((t) => t.id === target.activeTabId) || target.tabs[0] || null;
  return {
    ...ensured,
    broker: id,
    symbol: activeTab ? (activeTab.symbol || ensured.symbol || 'XAUUSD') : (ensured.symbol || 'XAUUSD'),
    timeframe: activeTab ? (activeTab.timeframe || ensured.timeframe || 'M15') : (ensured.timeframe || 'M15'),
    scale: activeTab ? (activeTab.scale || ensured.scale || null) : (ensured.scale || null),
  };
}

// New tab starts 0-clean: no drawings, no indicators, no history, default scale + view.
export function createTab(input) {
  const broker = String(input?.broker || '');
  const symbol = String(input?.symbol || 'XAUUSD').toUpperCase();
  const timeframe = String(input?.timeframe || 'M15').toUpperCase();
  return {
    id: String(input?.id || createTabId()),
    broker,
    symbol,
    timeframe,
    scale: input?.scale ? { ...input.scale } : {
      priceW: 72, timeH: 28, priceZoom: 1, priceCenter: null, pricePan: 0, userZoomed: false, scaleMode: 'normal',
    },
    view: input?.view ? { ...input.view } : { start: 0, end: 0 },
    drawings: [],
    indicators: [],
    createdAt: Date.now(),
  };
}

export function addTab(state, brokerId, tab) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const nextTab = tab && typeof tab === 'object' ? tab : createTab({ broker: id });
  const tabs = [...(current.tabs || []), nextTab];
  const nextBroker = { ...current, tabs, activeTabId: nextTab.id };
  return {
    ...ensured,
    brokers: { ...ensured.brokers, [id]: nextBroker },
    symbol: nextTab.symbol,
    timeframe: nextTab.timeframe,
    scale: nextTab.scale ? { ...nextTab.scale } : ensured.scale,
  };
}

export function closeTab(state, brokerId, tabId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const tabs = (current.tabs || []).filter((t) => t.id !== tabId);
  let activeTabId = current.activeTabId;
  if (activeTabId === tabId) {
    activeTabId = tabs.length ? tabs[tabs.length - 1].id : null;
  }
  const nextBroker = { ...current, tabs, activeTabId };
  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  return {
    ...ensured,
    brokers: { ...ensured.brokers, [id]: nextBroker },
    symbol: activeTab ? activeTab.symbol : ensured.symbol,
    timeframe: activeTab ? activeTab.timeframe : ensured.timeframe,
    scale: activeTab ? activeTab.scale : ensured.scale,
  };
}

export function setActiveTab(state, brokerId, tabId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const target = (current.tabs || []).find((t) => t.id === tabId);
  if (!target) return { ...ensured };
  const nextBroker = { ...current, activeTabId: tabId };
  return {
    ...ensured,
    brokers: { ...ensured.brokers, [id]: nextBroker },
    symbol: target.symbol,
    timeframe: target.timeframe,
    scale: target.scale ? { ...target.scale } : ensured.scale,
  };
}

export function updateTab(state, brokerId, tabId, patch) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  if (!patch || typeof patch !== 'object') return { ...ensured };
  const tabs = (current.tabs || []).map((t) => (t.id === tabId ? { ...t, ...patch } : t));
  const nextBroker = { ...current, tabs };
  const activeTab = tabs.find((t) => t.id === current.activeTabId) || null;
  const next = { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
  if (activeTab && activeTab.id === tabId) {
    if (patch.symbol) next.symbol = patch.symbol;
    if (patch.timeframe) next.timeframe = patch.timeframe;
    if (patch.scale) next.scale = { ...patch.scale };
  }
  return next;
}

export function getActiveTab(state, brokerId) {
  const id = String(brokerId ?? state?.broker ?? '');
  const brokerState = getBrokerState(state, id);
  const tabs = brokerState.tabs || [];
  return tabs.find((t) => t.id === brokerState.activeTabId) || tabs[0] || null;
}

export function createWorkspace(input) {
  return {
    id: String(input?.id || createWorkspaceId()),
    brokerId: String(input?.brokerId || input?.broker || ''),
    name: String(input?.name || 'Workspace'),
    tabs: Array.isArray(input?.tabs) ? input.tabs.map((t) => ({ ...t })) : [],
    createdAt: Date.now(),
  };
}

export function addWorkspace(state, brokerId, workspace) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const nextWs = workspace && typeof workspace === 'object' ? workspace : createWorkspace({ brokerId: id });
  const workspaces = [...(current.workspaces || []), nextWs];
  const nextBroker = { ...current, workspaces, activeWorkspaceId: nextWs.id };
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
}

export function removeWorkspace(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const workspaces = (current.workspaces || []).filter((w) => w.id !== workspaceId);
  let activeWorkspaceId = current.activeWorkspaceId;
  if (activeWorkspaceId === workspaceId) {
    activeWorkspaceId = workspaces.length ? workspaces[workspaces.length - 1].id : null;
  }
  const nextBroker = { ...current, workspaces, activeWorkspaceId };
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
}

export function setActiveWorkspace(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const target = (current.workspaces || []).find((w) => w.id === workspaceId);
  if (!target) return { ...ensured };
  const nextBroker = { ...current, activeWorkspaceId: workspaceId };
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
}

export function getActiveWorkspace(state, brokerId) {
  const id = String(brokerId ?? state?.broker ?? '');
  const brokerState = getBrokerState(state, id);
  const list = brokerState.workspaces || [];
  return list.find((w) => w.id === brokerState.activeWorkspaceId) || list[0] || null;
}

export function addFavourite(state, brokerId, symbol) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const sym = String(symbol || '').toUpperCase();
  if (!sym) return { ...ensured };
  if ((current.favourites || []).includes(sym)) return { ...ensured };
  const nextBroker = { ...current, favourites: [...(current.favourites || []), sym] };
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
}

export function removeFavourite(state, brokerId, symbol) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const sym = String(symbol || '').toUpperCase();
  const favourites = (current.favourites || []).filter((s) => s !== sym);
  const nextBroker = { ...current, favourites };
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBroker } };
}

export function getFavourites(state, brokerId) {
  const id = String(brokerId ?? state?.broker ?? '');
  return [...(getBrokerState(state, id).favourites || [])];
}

export default getBrokerState;
