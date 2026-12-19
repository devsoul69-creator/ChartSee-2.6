// ChartSee src/tabs/workspaces.js RW1-2026-12-12
// Owner: workspaces. Workspace snapshots only. Pure: takes state, returns new state, never mutates input. No DOM, no fetch, no storage.
console.log('ChartSee src/tabs/workspaces.js RW1-2026-12-12 LOADED');

import { createWorkspaceId, createTabId, getBrokerState, ensureBrokerState } from '../state/broker.js';
import { serializableTab, createChartTabObject } from './tabs.js';

function deepClone(value) {
  if (value === null || value === undefined) return value;
  try { return JSON.parse(JSON.stringify(value)); } catch (_) { return Array.isArray(value) ? [...value] : (typeof value === 'object' ? { ...value } : value); }
}

export function workspaceTitle(workspace) {
  if (!workspace || typeof workspace !== 'object') return 'Workspace';
  const n = String(workspace.name || '').trim();
  return n || 'Workspace';
}

export function workspaceTabsCount(workspace) {
  if (!workspace || !Array.isArray(workspace.tabs)) return 0;
  return workspace.tabs.length;
}

export function createWorkspaceSnapshot(input) {
  const brokerId = String(input?.brokerId || input?.broker || '');
  const name = String(input?.name || 'Workspace').trim() || 'Workspace';
  const tabs = Array.isArray(input?.tabs) ? input.tabs.map((t) => serializableTab(t)).filter(Boolean) : [];
  return {
    id: String(input?.id || createWorkspaceId()),
    brokerId,
    name,
    tabs,
    fav: input?.fav === true,
    createdAt: input?.createdAt || Date.now(),
    updatedAt: input?.updatedAt || Date.now(),
  };
}

// Single-tab workspace: for a single chart snapshot (backward compat with old single-chart layouts).
export function workspaceFromTab(tab, input) {
  const brokerId = String(input?.brokerId || tab?.broker || '');
  const name = String(input?.name || '').trim() || `${String(tab?.symbol || 'XAUUSD')} ${String(tab?.timeframe || 'M15')}`;
  return createWorkspaceSnapshot({ brokerId, name, tabs: tab ? [tab] : [], fav: input?.fav === true, id: input?.id });
}

// Old single-chart layout -> new multi-tab workspace. Preserves drawings / indicators / style / view.
export function migrateLegacyLayout(legacy, brokerId) {
  const broker = String(brokerId || legacy?.account_id || 'xm');
  const name = String(legacy?.name || '').trim() || `${String(legacy?.sym || 'XAUUSD')} ${String(legacy?.tf || 'M15')}`;
  const attached = legacy?.attachedScripts && typeof legacy.attachedScripts === 'object' ? legacy.attachedScripts : {};
  const indicators = Object.entries(attached).map(([indicatorName, params]) => ({ name: indicatorName, params: deepClone(params), enabled: true }));
  const tabLike = {
    id: createTabId(),
    broker,
    kind: 'chart',
    symbol: String(legacy?.sym || legacy?.symbol || 'XAUUSD').toUpperCase(),
    timeframe: String(legacy?.tf || legacy?.timeframe || 'M15').toUpperCase(),
    chartType: String(legacy?.chartType || 'candles'),
    scale: legacy?.chartScale ? deepClone(legacy.chartScale) : null,
    view: legacy?.view ? { ...legacy.view } : { start: 0, end: 0 },
    drawings: Array.isArray(legacy?.drawings) ? deepClone(legacy.drawings) : [],
    indicators,
    customPlots: legacy?.customPlots ? deepClone(legacy.customPlots) : {},
    chartBg: legacy?.chartBg ?? null,
    chartUp: legacy?.chartUp ?? null,
    chartDown: legacy?.chartDown ?? null,
    showGrid: legacy?.showGrid !== false,
    layoutName: name,
    layoutTime: legacy?.time ?? null,
    createdAt: Number(legacy?.time) || Date.now(),
  };
  return createWorkspaceSnapshot({ brokerId: broker, name, tabs: [tabLike], fav: legacy?.fav === true, id: undefined, createdAt: Number(legacy?.time) || Date.now(), updatedAt: Number(legacy?.time) || Date.now() });
}

export function getWorkspaces(state, brokerId) {
  const brokerState = getBrokerState(state, brokerId);
  return Array.isArray(brokerState.workspaces) ? [...brokerState.workspaces] : [];
}

export function getWorkspace(state, brokerId, workspaceId) {
  return getWorkspaces(state, brokerId).find((w) => w.id === workspaceId) || null;
}

export function getActiveWorkspace(state, brokerId) {
  const brokerState = getBrokerState(state, brokerId);
  const list = Array.isArray(brokerState.workspaces) ? brokerState.workspaces : [];
  return list.find((w) => w.id === brokerState.activeWorkspaceId) || null;
}

export function getFavouriteWorkspaces(state, brokerId) {
  return getWorkspaces(state, brokerId).filter((w) => w.fav === true);
}

function withBroker(state, brokerId, nextBrokerState) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  return { ...ensured, brokers: { ...ensured.brokers, [id]: nextBrokerState } };
}

// Save: by id if given, else by matching name, else create. Sets active workspace to the saved one.
export function saveWorkspace(state, brokerId, input) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  const name = String(input?.name || '').trim() || 'Workspace';
  const fav = input?.fav === true;
  const tabs = Array.isArray(input?.tabs) ? input.tabs.map((t) => serializableTab(t)).filter(Boolean) : [];
  let created = false;
  let workspace = null;
  let nextList;
  if (input?.workspaceId) {
    const idx = list.findIndex((w) => w.id === input.workspaceId);
    if (idx >= 0) {
      workspace = { ...deepClone(list[idx]), name, tabs: tabs.length ? tabs : deepClone(list[idx].tabs || []), fav: input?.fav !== undefined ? fav : !!list[idx].fav, updatedAt: Date.now() };
      nextList = list.map((w, i) => (i === idx ? workspace : w));
    } else {
      workspace = createWorkspaceSnapshot({ brokerId: id, name, tabs, fav, id: input.workspaceId });
      nextList = [...list, workspace];
      created = true;
    }
  } else {
    const idx = list.findIndex((w) => String(w.name || '').trim().toLowerCase() === name.toLowerCase());
    if (idx >= 0) {
      workspace = { ...deepClone(list[idx]), name, tabs: tabs.length ? tabs : deepClone(list[idx].tabs || []), fav: input?.fav !== undefined ? fav : !!list[idx].fav, updatedAt: Date.now() };
      nextList = list.map((w, i) => (i === idx ? workspace : w));
    } else {
      workspace = createWorkspaceSnapshot({ brokerId: id, name, tabs, fav });
      nextList = [...list, workspace];
      created = true;
    }
  }
  const nextBroker = { ...current, workspaces: nextList, activeWorkspaceId: workspace.id };
  return { state: withBroker(ensured, id, nextBroker), workspace, created };
}

export function renameWorkspace(state, brokerId, workspaceId, newName) {
  const name = String(newName || '').trim();
  if (!name) return { state: { ...(ensureBrokerState(state, brokerId)) }, renamed: false };
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  const target = list.find((w) => w.id === workspaceId) || null;
  if (!target) return { state: { ...ensured }, renamed: false };
  const nextList = list.map((w) => (w.id === workspaceId ? { ...w, name, updatedAt: Date.now() } : w));
  const nextBroker = { ...current, workspaces: nextList };
  return { state: withBroker(ensured, id, nextBroker), renamed: true, workspace: nextList.find((w) => w.id === workspaceId) };
}

export function duplicateWorkspace(state, brokerId, workspaceId, newName) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  const src = list.find((w) => w.id === workspaceId) || null;
  if (!src) return { state: { ...ensured }, duplicated: false, workspace: null };
  const copy = deepClone(src);
  copy.id = createWorkspaceId();
  copy.name = String(newName || '').trim() || `${String(src.name || 'Workspace')} Copy`;
  copy.createdAt = Date.now();
  copy.updatedAt = Date.now();
  const nextList = [...list, copy];
  const nextBroker = { ...current, workspaces: nextList, activeWorkspaceId: copy.id };
  return { state: withBroker(ensured, id, nextBroker), duplicated: true, workspace: copy };
}

export function deleteWorkspace(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  if (!list.some((w) => w.id === workspaceId)) return { state: { ...ensured }, deleted: false };
  const nextList = list.filter((w) => w.id !== workspaceId);
  let nextActive = current.activeWorkspaceId;
  if (nextActive === workspaceId) nextActive = nextList.length ? nextList[nextList.length - 1].id : null;
  const nextBroker = { ...current, workspaces: nextList, activeWorkspaceId: nextActive };
  return { state: withBroker(ensured, id, nextBroker), deleted: true };
}

export function setActiveWorkspace(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  if (!list.some((w) => w.id === workspaceId)) return { state: { ...ensured }, set: false };
  const nextBroker = { ...current, activeWorkspaceId: workspaceId };
  return { state: withBroker(ensured, id, nextBroker), set: true };
}

export function toggleWorkspaceFav(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  const target = list.find((w) => w.id === workspaceId) || null;
  if (!target) return { state: { ...ensured }, toggled: false, fav: false };
  const nextList = list.map((w) => (w.id === workspaceId ? { ...w, fav: !(w.fav === true), updatedAt: Date.now() } : w));
  const nextBroker = { ...current, workspaces: nextList };
  return { state: withBroker(ensured, id, nextBroker), toggled: true, fav: !(target.fav === true) };
}

// Restore: replaces this broker's tabs with fresh live tabs from the workspace snapshot. Candles cleared, fresh ids.
export function restoreWorkspace(state, brokerId, workspaceId) {
  const ensured = ensureBrokerState(state, brokerId);
  const id = String(brokerId ?? ensured.broker ?? '');
  const current = getBrokerState(ensured, id);
  const list = Array.isArray(current.workspaces) ? current.workspaces : [];
  const ws = list.find((w) => w.id === workspaceId) || null;
  if (!ws || !Array.isArray(ws.tabs) || !ws.tabs.length) return { state: { ...ensured }, restored: false, tabs: [] };
  const restored = ws.tabs.map((snap) => {
    const tab = createChartTabObject(id, { symbol: snap.symbol, timeframe: snap.timeframe, chartType: snap.chartType, scale: snap.scale, view: snap.view });
    tab.drawings = Array.isArray(snap.drawings) ? deepClone(snap.drawings) : [];
    tab.indicators = Array.isArray(snap.indicators) ? deepClone(snap.indicators) : [];
    if (snap.customPlots) tab.customPlots = deepClone(snap.customPlots);
    tab.layoutName = ws.name;
    tab.layoutTime = ws.id;
    tab.candles = [];
    return tab;
  });
  const nextBroker = { ...current, tabs: restored, activeTabId: restored[0].id, activeWorkspaceId: ws.id };
  const nextState = withBroker(ensured, id, nextBroker);
  nextState.symbol = restored[0].symbol;
  nextState.timeframe = restored[0].timeframe;
  nextState.scale = restored[0].scale ? { ...restored[0].scale } : nextState.scale;
  return { state: nextState, restored: true, tabs: restored, workspace: ws };
}

export function persistableWorkspaces(workspaces) {
  if (!Array.isArray(workspaces)) return [];
  return workspaces.map((w) => {
    if (!w || typeof w !== 'object') return null;
    return {
      id: String(w.id),
      brokerId: String(w.brokerId || ''),
      name: String(w.name || 'Workspace'),
      tabs: Array.isArray(w.tabs) ? w.tabs.map((t) => serializableTab({ ...t, kind: 'chart' })).filter(Boolean) : [],
      fav: w.fav === true,
      createdAt: w.createdAt || Date.now(),
      updatedAt: w.updatedAt || Date.now(),
    };
  }).filter(Boolean);
}

export default saveWorkspace;
