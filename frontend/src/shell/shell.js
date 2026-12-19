// ChartSee src/shell/shell.js — RW1-2026-12-12
console.log('ChartSee src/shell/shell.js RW1-2026-12-12 LOADED');
// Step 7 — shell. DOM only.
// Owns: shell element tree (top bar, tab bar, canvas, bottom bar),
// canvas sizing, tab-bar rendering from state, pointer -> local coords,
// one draw call via chart.js. No fetch, no store, no business logic.
// Callbacks are injected by init.js. Every callback is optional.
// Shell never reads global storage, never calls fetch, never imports api/data/live.
// Destroy removes listeners + element. All methods are no-ops after destroy.

import { on } from '../utils/dom.js';
import { buildChartFrame, drawChart } from '../chart/chart.js';
import { getActiveEntry, tabTitle } from '../tabs/tabs.js';
import { getBrokerState } from '../state/broker.js';

export const SHELL_IDS = Object.freeze({
  shell: 'chartsee-shell',
  topBar: 'chartsee-topbar',
  tabBar: 'chartsee-tabbar',
  chartWrap: 'chartsee-chart-wrap',
  canvas: 'chartsee-canvas',
  bottomBar: 'chartsee-bottombar',
  status: 'chartsee-status',
  live: 'chartsee-live',
});

const BROKERS = Object.freeze(['XM', 'HFM']);

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function clearChildren(el) {
  if (!el) return;
  try {
    const kids = el.children ? Array.from(el.children) : [];
    for (const k of kids) {
      try { el.removeChild(k); } catch (_) {}
    }
  } catch (_) {}
}

function makeEl(doc, tag, cls, id) {
  const el = doc.createElement(tag || 'div');
  if (cls) el.className = cls;
  if (id) {
    try { el.id = id; } catch (_) {}
    try { el.setAttribute('id', id); } catch (_) {}
  }
  return el;
}

// Factory: createShell({ root, doc, onTabClick, onTabClose, onNewTab,
//   onBrokerChange, onPointerMove, onPointerDown, onPointerUp, onDoubleClick, onPointerLeave })
// Returns null when root/doc cannot build DOM. Never throws.
export function createShell(input) {
  const root = input?.root || null;
  const doc = input?.doc || (typeof document !== 'undefined' ? document : null);
  if (!root || !doc || typeof doc.createElement !== 'function') return null;
  if (typeof root.appendChild !== 'function') return null;

  const cb = {
    onTabClick: typeof input?.onTabClick === 'function' ? input.onTabClick : () => {},
    onTabClose: typeof input?.onTabClose === 'function' ? input.onTabClose : () => {},
    onNewTab: typeof input?.onNewTab === 'function' ? input.onNewTab : () => {},
    onBrokerChange: typeof input?.onBrokerChange === 'function' ? input.onBrokerChange : () => {},
    onPointerMove: typeof input?.onPointerMove === 'function' ? input.onPointerMove : () => {},
    onPointerDown: typeof input?.onPointerDown === 'function' ? input.onPointerDown : () => {},
    onPointerUp: typeof input?.onPointerUp === 'function' ? input.onPointerUp : () => {},
    onDoubleClick: typeof input?.onDoubleClick === 'function' ? input.onDoubleClick : () => {},
    onPointerLeave: typeof input?.onPointerLeave === 'function' ? input.onPointerLeave : () => {},
  };

  let destroyed = false;
  let lastGeometry = null;
  let lastSize = { width: 1000, height: 600, dpr: 1 };
  let statusText = '';
  let liveText = 'idle';
  let selectedIndex = -1;

  const shellEl = makeEl(doc, 'div', 'chartsee-shell', SHELL_IDS.shell);
  const topBar = makeEl(doc, 'div', 'chartsee-topbar', SHELL_IDS.topBar);
  const tabBar = makeEl(doc, 'div', 'chartsee-tabbar', SHELL_IDS.tabBar);
  const chartWrap = makeEl(doc, 'div', 'chartsee-chart-wrap', SHELL_IDS.chartWrap);
  const canvas = makeEl(doc, 'canvas', 'chartsee-canvas', SHELL_IDS.canvas);
  const bottomBar = makeEl(doc, 'div', 'chartsee-bottombar', SHELL_IDS.bottomBar);
  const statusEl = makeEl(doc, 'div', 'chartsee-status', SHELL_IDS.status);
  const liveEl = makeEl(doc, 'div', 'chartsee-live', SHELL_IDS.live);

  // Top bar: broker switch + symbol label. Buttons created once, updated on render.
  const brokerBtns = {};
  for (const b of BROKERS) {
    const btn = makeEl(doc, 'button', 'chartsee-broker-btn');
    try { btn.textContent = b; } catch (_) {}
    try { btn.dataset.broker = b; } catch (_) {}
    const off = on(btn, 'click', () => { if (!destroyed) cb.onBrokerChange(b); });
    brokerBtns[b] = { btn, off };
    try { topBar.appendChild(btn); } catch (_) {}
  }
  const symbolEl = makeEl(doc, 'div', 'chartsee-symbol');
  try { topBar.appendChild(symbolEl); } catch (_) {}
  try { chartWrap.appendChild(canvas); } catch (_) {}
  try { bottomBar.appendChild(statusEl); } catch (_) {}
  try { bottomBar.appendChild(liveEl); } catch (_) {}
  try { shellEl.appendChild(topBar); } catch (_) {}
  try { shellEl.appendChild(tabBar); } catch (_) {}
  try { shellEl.appendChild(chartWrap); } catch (_) {}
  try { shellEl.appendChild(bottomBar); } catch (_) {}
  try { root.appendChild(shellEl); } catch (_) {}

  try { canvas.width = 1000; } catch (_) {}
  try { canvas.height = 600; } catch (_) {}

  function localPos(e) {
    let rect = { left: 0, top: 0 };
    try {
      if (canvas && typeof canvas.getBoundingClientRect === 'function') rect = canvas.getBoundingClientRect() || rect;
    } catch (_) {}
    const clientX = isNum(e?.clientX) ? e.clientX : (isNum(e?.x) ? e.x : 0);
    const clientY = isNum(e?.clientY) ? e.clientY : (isNum(e?.y) ? e.y : 0);
    return { x: clientX - (Number(rect.left) || 0), y: clientY - (Number(rect.top) || 0), clientX, clientY, button: e?.button ?? 0 };
  }

  const unsubs = [];
  unsubs.push(on(canvas, 'pointermove', (e) => { if (!destroyed) cb.onPointerMove({ ...localPos(e), geometry: lastGeometry }); }));
  unsubs.push(on(canvas, 'pointerdown', (e) => { if (!destroyed) cb.onPointerDown({ ...localPos(e), geometry: lastGeometry }); }));
  unsubs.push(on(canvas, 'pointerup', (e) => { if (!destroyed) cb.onPointerUp({ ...localPos(e), geometry: lastGeometry }); }));
  unsubs.push(on(canvas, 'dblclick', (e) => { if (!destroyed) cb.onDoubleClick({ ...localPos(e), geometry: lastGeometry }); }));
  unsubs.push(on(canvas, 'pointerleave', (e) => { if (!destroyed) cb.onPointerLeave({ ...localPos(e), geometry: lastGeometry }); }));

  function getCtx() {
    try {
      if (!canvas || typeof canvas.getContext !== 'function') return null;
      return canvas.getContext('2d');
    } catch (_) { return null; }
  }

  function render(state, extra) {
    if (destroyed) return false;
    const s = state && typeof state === 'object' ? state : {};
    const broker = String(s.broker || 'XM');
    const symbol = String(s.symbol || 'XAUUSD');
    const timeframe = String(s.timeframe || 'M15');
    try { symbolEl.textContent = `${symbol} • ${timeframe}`; } catch (_) {}
    for (const b of BROKERS) {
      try { brokerBtns[b].btn.className = 'chartsee-broker-btn' + (broker === b ? ' active' : ''); } catch (_) {}
    }
    // Tab bar: rebuild from state. ALL entries, including the New Tab landing
    // page, or the landing tab disappears the moment it becomes active.
    clearChildren(tabBar);
    let tabs = [];
    try { const bs = getBrokerState(s, broker); tabs = Array.isArray(bs.tabs) ? bs.tabs : []; } catch (_) { tabs = []; }
    let activeId = null;
    try {
      const active = getActiveEntry(s, broker);
      activeId = active ? active.id : null;
    } catch (_) {}
    for (const t of tabs) {
      const btn = makeEl(doc, 'button', 'chartsee-tab-btn' + (t.id === activeId ? ' active' : ''));
      try { btn.textContent = tabTitle(t); } catch (_) {}
      try { btn.dataset.tabId = String(t.id); } catch (_) {}
      on(btn, 'click', () => { if (!destroyed) cb.onTabClick(t.id); });
      const close = makeEl(doc, 'span', 'chartsee-tab-close');
      try { close.textContent = '×'; } catch (_) {}
      on(close, 'click', (e) => {
        try { if (e && typeof e.stopPropagation === 'function') e.stopPropagation(); } catch (_) {}
        if (!destroyed) cb.onTabClose(t.id);
      });
      try { btn.appendChild(close); } catch (_) {}
      try { tabBar.appendChild(btn); } catch (_) {}
    }
    const plus = makeEl(doc, 'button', 'chartsee-tab-plus');
    try { plus.textContent = '+'; } catch (_) {}
    on(plus, 'click', () => { if (!destroyed) cb.onNewTab(); });
    try { tabBar.appendChild(plus); } catch (_) {}
    // Bottom bar: status + live. Extra wins over stored text when given.
    if (extra && typeof extra.status === 'string') statusText = extra.status;
    if (extra && typeof extra.liveStatus === 'string') liveText = extra.liveStatus;
    if (extra && isNum(extra.selectedIndex)) selectedIndex = extra.selectedIndex;
    const candlesCount = isNum(extra?.candlesCount) ? extra.candlesCount : 0;
    const lastPrice = isNum(extra?.lastPrice) ? extra.lastPrice : null;
    const base = `${broker} ${symbol} ${timeframe} | ${candlesCount} bars` + (lastPrice !== null ? ` | last ${lastPrice}` : '');
    try { statusEl.textContent = statusText ? `${base} | ${statusText}` : base; } catch (_) {}
    try { liveEl.textContent = `live: ${liveText}`; } catch (_) {}
    return true;
  }

  function resize(width, height, dpr) {
    if (destroyed) return { ...lastSize };
    const w = isNum(width) ? width : (isNum(root.clientWidth) ? root.clientWidth : 1000);
    const h = isNum(height) ? height : (isNum(root.clientHeight) ? root.clientHeight : 600);
    const d = isNum(dpr) && dpr > 0 ? dpr : 1;
    lastSize = { width: Math.max(1, w), height: Math.max(1, h), dpr: d };
    try { canvas.width = Math.round(lastSize.width * d); } catch (_) {}
    try { canvas.height = Math.round(lastSize.height * d); } catch (_) {}
    try { if (canvas.style) { canvas.style.width = `${lastSize.width}px`; canvas.style.height = `${lastSize.height}px`; } } catch (_) {}
    return { ...lastSize };
  }

  function draw(input) {
    if (destroyed) return { geometry: null, drawn: false };
    const candles = Array.isArray(input?.candles) ? input.candles : [];
    if (!candles.length) {
      lastGeometry = null;
      const ctx0 = getCtx();
      try { if (ctx0 && typeof ctx0.clearRect === 'function') ctx0.clearRect(0, 0, canvas.width || lastSize.width, canvas.height || lastSize.height); } catch (_) {}
      return { geometry: null, drawn: false };
    }
    const geometry = buildChartFrame({
      candles,
      view: input?.view || { start: 0, end: candles.length },
      scale: input?.scale || {},
      width: lastSize.width,
      height: lastSize.height,
      replay: input?.replay || { mode: false },
    });
    if (!geometry) { lastGeometry = null; return { geometry: null, drawn: false }; }
    lastGeometry = geometry;
    const ctx = getCtx();
    if (!ctx) return { geometry, drawn: false };
    try { if (typeof ctx.setTransform === 'function') ctx.setTransform(lastSize.dpr, 0, 0, lastSize.dpr, 0, 0); } catch (_) {}
    const result = drawChart({
      ctx,
      geometry,
      candles,
      drawings: Array.isArray(input?.drawings) ? input.drawings : [],
      crosshair: input?.crosshair || null,
      settings: input?.settings || {},
      tfLabel: input?.tfLabel || input?.timeframe || 'M15',
      replay: input?.replay || { mode: false },
      tfSecondsValue: input?.tfSecondsValue,
      selectedIndex: isNum(input?.selectedIndex) ? input.selectedIndex : selectedIndex,
      hideDrawings: input?.hideDrawings === true,
    });
    return { geometry, drawn: result !== false };
  }

  function setStatus(text) {
    if (typeof text === 'string') statusText = text;
    return statusText;
  }

  function setLiveStatus(text) {
    if (typeof text === 'string') liveText = text;
    return liveText;
  }

  function destroy() {
    if (destroyed) return true;
    destroyed = true;
    for (const off of unsubs) { try { off(); } catch (_) {} }
    try { if (root && shellEl && typeof root.removeChild === 'function') root.removeChild(shellEl); } catch (_) {}
    lastGeometry = null;
    return true;
  }

  return {
    root, shellEl, topBar, tabBar, chartWrap, canvas, bottomBar, statusEl, liveEl,
    render, resize, draw, setStatus, setLiveStatus, destroy,
    getGeometry: () => lastGeometry,
    getSize: () => ({ ...lastSize }),
    getCtx,
    get destroyed() { return destroyed; },
  };
}

export default createShell;
