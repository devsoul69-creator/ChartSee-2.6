// ChartSee src/chart/chart.js — RW1-2026-12-12
console.log('ChartSee src/chart/chart.js RW1-2026-12-12 LOADED');
// Step 6 — chart orchestrator + axis interaction (divider vs body).
// Owns: frame building (via geometry.js), pointer-zone classification,
// axis drag / double-click state transitions, draw order.
// Does NOT own: geometry math (geometry.js), scale clamps (scale.js),
// candle/axis painting (render.js), crosshair (crosshair.js),
// drawing model / painting (drawings.js). It composes them.
// Pure except canvas drawing. Never reads or writes storage, DOM,
// network, or global state. Never heals scale. Never mutates inputs:
// every drag / dblclick returns a NEW scale / view object (or the
// same reference when that side is untouched, so callers can prove
// the guard with ===).

import { createGeometry, yToPrice } from './geometry.js';
import {
  setAxisSize,
  resetAxisSize,
  setPriceZoom,
  resetPriceScale,
  resetScale,
} from './scale.js';
import { renderChart } from './render.js';
import { drawCrosshair } from './crosshair.js';
import { drawDrawings } from './drawings.js';

// Locked from old app (06-Drawings _p3AxisZone):
// divider was 8px into the plot (grabbed drawings), 3px was
// pixel-perfect (resize felt dead). 6px = 12px hit area, still
// outside the drawing area. Divider wins over body.
export const DIVIDER_HALF = 6;

// New explicit zone names. axisZone() maps them to the old names
// ('price' / 'time' / 'both' / 'priceScale' / 'timeScale' / null)
// so old call sites keep working.
export const CHART_ZONES = Object.freeze([
  'outside',
  'chart',
  'price-divider',
  'time-divider',
  'corner-divider',
  'price-body',
  'time-body',
  'corner-cell',
]);

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function pickCoord(input, names) {
  for (const n of names) {
    if (isNum(input?.[n])) return input[n];
  }
  return 0;
}

// Classify a pointer (canvas-local x/y) against a geometry frame.
// geometry: createGeometry() output { chartW, chartH, priceW, timeH, fullW, fullH }.
// Rules (old _p3AxisZone, made explicit):
//  - divider: |x - chartW| <= 6 and on the axis side, y in [0, chartH+6]
//             for price; |y - chartH| <= 6 and on the axis side, x in [0, chartW+6] for time.
//  - both dividers hit at once -> 'corner-divider'.
//  - price body: x strictly inside price axis (x > chartW + 6), y in [0, chartH].
//  - time body: y strictly inside time axis (y > chartH + 6), x in [0, chartW].
//  - corner cell: x inside price axis AND y inside time axis -> 'corner-cell' (panel, not scale).
//  - else inside full rect -> 'chart'. Outside full rect -> 'outside'.
// Divider is checked BEFORE body, so a divider drag can never be
// mistaken for a scale drag, and a body drag can never resize a panel.
export function classifyPointerZone(input) {
  const g = input?.geometry || null;
  if (!g) return 'outside';
  const x = pickCoord(input, ['x', 'px', 'clientX']);
  const y = pickCoord(input, ['y', 'py', 'clientY']);
  const chartW = Number(g.chartW) || 0;
  const chartH = Number(g.chartH) || 0;
  const priceW = Number(g.priceW) || 0;
  const timeH = Number(g.timeH) || 0;
  const fullW = Number(g.fullW) || chartW + priceW;
  const fullH = Number(g.fullH) || chartH + timeH;
  if (x < 0 || y < 0 || x > fullW || y > fullH) return 'outside';
  const nearPrice = Math.abs(x - chartW) <= DIVIDER_HALF && x >= chartW - DIVIDER_HALF && y >= 0 && y <= chartH + DIVIDER_HALF;
  const nearTime = Math.abs(y - chartH) <= DIVIDER_HALF && y >= chartH - DIVIDER_HALF && x >= 0 && x <= chartW + DIVIDER_HALF;
  if (nearPrice && nearTime) return 'corner-divider';
  if (nearPrice) return 'price-divider';
  if (nearTime) return 'time-divider';
  if (x > chartW && y > chartH) return 'corner-cell';
  if (x > chartW && y >= 0 && y <= chartH) return 'price-body';
  if (y > chartH && x >= 0 && x <= chartW) return 'time-body';
  return 'chart';
}

// Old zone names for call sites that still use _p3AxisZone vocabulary.
export function axisZone(input) {
  const z = typeof input === 'string' ? input : classifyPointerZone(input);
  if (z === 'price-divider') return 'price';
  if (z === 'time-divider') return 'time';
  if (z === 'corner-divider' || z === 'corner-cell') return 'both';
  if (z === 'price-body') return 'priceScale';
  if (z === 'time-body') return 'timeScale';
  return null;
}

// Normalise either naming to the explicit form.
export function normalizeZone(zone) {
  if (zone === 'price' || zone === 'price-divider') return 'price-divider';
  if (zone === 'time' || zone === 'time-divider') return 'time-divider';
  if (zone === 'both' || zone === 'corner-divider' || zone === 'corner-cell') return 'corner-divider';
  if (zone === 'priceScale' || zone === 'price-body') return 'price-body';
  if (zone === 'timeScale' || zone === 'time-body') return 'time-body';
  if (zone === 'chart') return 'chart';
  return 'outside';
}

export function cursorForZone(zone) {
  const z = normalizeZone(zone);
  if (z === 'price-divider') return 'ew-resize';
  if (z === 'time-divider') return 'ns-resize';
  if (z === 'corner-divider') return 'nwse-resize';
  if (z === 'price-body') return 'ns-resize';
  if (z === 'time-body') return 'ew-resize';
  return '';
}

// Build a geometry frame from candles + view + scale. Pure, no heal.
// Input: { candles, view, scale, width, height, priceW, timeH, replay, scaleMode, hasPanes }.
// Returns createGeometry() output or null (no candles / no size).
export function buildChartFrame(input) {
  if (!input || typeof input !== 'object') return null;
  return createGeometry(input);
}

// Price zoom factor for a body drag.
// Old rule: drag DOWN = zoom in, drag UP = zoom out.
// dy is currentY - startY. Exponential so a long drag never flips sign.
export function calcPriceZoom(input) {
  const startZoom = isNum(input?.startZoom) ? input.startZoom : 1;
  const dy = isNum(input?.dy) ? input.dy : 0;
  return startZoom * Math.exp(dy / 250);
}

// Time span for a body drag.
// Old rule: drag LEFT = zoom in (span shrinks), drag RIGHT = zoom out.
// dx is currentX - startX. Exponential, clamped to [20, candlesLen].
export function calcTimeSpan(input) {
  const startSpan = isNum(input?.startSpan) ? input.startSpan : 120;
  const dx = isNum(input?.dx) ? input.dx : 0;
  const candlesLen = isNum(input?.candlesLen) ? input.candlesLen : startSpan;
  const raw = startSpan * Math.exp(dx / 250);
  return Math.max(20, Math.min(Math.max(20, candlesLen), raw));
}

function cloneView(view) {
  if (!view || typeof view !== 'object') return { start: 0, end: 0 };
  return { start: view.start || 0, end: view.end || 0 };
}

// Time-view reset: last 120 bars. Old csScaleResetTime.
export function resetTimeView(view, candlesLen) {
  const total = isNum(candlesLen) ? candlesLen : (isNum(view?.end) ? view.end : 0);
  const span = Math.min(120, Math.max(0, total));
  return { start: Math.max(0, total - span), end: total };
}

// One axis drag, computed from the START snapshot (not incrementally,
// so a long drag cannot drift). Returns { scale, view, changed, kind }.
//  - price-divider / time-divider / corner-divider: panel size ONLY.
//    scale zoom / pan / center are untouched (same values, via setAxisSize).
//    view is returned by reference (untouched).
//  - price-body: scale zoom ONLY. Panel size untouched (setPriceZoom
//    clones scale and keeps priceW/timeH). View returned by reference.
//  - time-body: view span ONLY. Scale returned by reference (untouched).
//  - chart / outside: nothing changes (both returned by reference).
// Input: { scale, view, candlesLen, zone, start: { x, y, scale, view },
//          current: { x, y }, geometry? }.
// geometry is optional: when given, the price-body zoom anchors on
// the price at start.y (geometry.invertY / yToPrice). Otherwise the
// start scale's priceCenter is kept.
export function applyAxisDrag(input) {
  const scale = input?.scale || null;
  const view = input?.view || null;
  const zone = normalizeZone(input?.zone);
  const start = input?.start || {};
  const current = input?.current || {};
  const startScale = start.scale || scale;
  const startView = start.view || view;
  const sx = isNum(start.x) ? start.x : (isNum(start.px) ? start.px : 0);
  const sy = isNum(start.y) ? start.y : (isNum(start.py) ? start.py : 0);
  const cx = isNum(current.x) ? current.x : (isNum(current.px) ? current.px : sx);
  const cy = isNum(current.y) ? current.y : (isNum(current.py) ? current.py : sy);
  const dx = cx - sx;
  const dy = cy - sy;
  if (!startScale && zone !== 'time-body') return { scale, view, changed: false, kind: 'none' };

  if (zone === 'price-divider') {
    const next = setAxisSize(startScale, { priceW: (Number(startScale.priceW) || 0) - dx });
    return { scale: next, view, changed: true, kind: 'resize-price' };
  }
  if (zone === 'time-divider') {
    const next = setAxisSize(startScale, { timeH: (Number(startScale.timeH) || 0) - dy });
    return { scale: next, view, changed: true, kind: 'resize-time' };
  }
  if (zone === 'corner-divider') {
    const next = setAxisSize(startScale, {
      priceW: (Number(startScale.priceW) || 0) - dx,
      timeH: (Number(startScale.timeH) || 0) - dy,
    });
    return { scale: next, view, changed: true, kind: 'resize-both' };
  }
  if (zone === 'price-body') {
    const g = input?.geometry || null;
    let center = startScale ? startScale.priceCenter : null;
    if (g && typeof g.invertY === 'function') {
      const c = g.invertY(sy);
      if (isNum(c)) center = c;
    } else if (g && isNum(g.lo) && isNum(g.hi)) {
      const c = yToPrice(sy, g);
      if (isNum(c)) center = c;
    }
    const zoom = calcPriceZoom({ startZoom: Number(startScale?.priceZoom) || 1, dy });
    const next = setPriceZoom(startScale, zoom, center);
    return { scale: next, view, changed: true, kind: 'zoom-price' };
  }
  if (zone === 'time-body') {
    const candlesLen = isNum(input?.candlesLen) ? input.candlesLen : (isNum(startView?.end) ? startView.end : 0);
    const startSpan = Math.max(20, (Number(startView?.end) || 0) - (Number(startView?.start) || 0));
    const newSpan = calcTimeSpan({ startSpan, dx, candlesLen });
    const end = Math.max(0, Math.min(candlesLen, Number(startView?.end) || 0));
    const startV = Math.max(0, end - newSpan);
    return { scale, view: { start: startV, end }, changed: true, kind: 'zoom-time' };
  }
  return { scale, view, changed: false, kind: 'none' };
}

// Double-click on an axis.
//  - body -> reset scale (price-body: price scale; time-body: time view).
//  - divider -> reset panel (price-divider: priceW; time-divider: timeH).
//  - corner (divider or cell) -> reset both (scale + panel + time view).
//  - chart / outside -> nothing.
// Returns { scale, view, reset, kind }.
export function applyAxisDoubleClick(input) {
  const scale = input?.scale || null;
  const view = input?.view || null;
  const zone = normalizeZone(input?.zone);
  const candlesLen = isNum(input?.candlesLen) ? input.candlesLen : (isNum(view?.end) ? view.end : 0);
  if (zone === 'price-body') {
    return { scale: scale ? resetPriceScale(scale) : scale, view, reset: 'price-scale', kind: 'reset-price-scale' };
  }
  if (zone === 'time-body') {
    return { scale, view: resetTimeView(view, candlesLen), reset: 'time-view', kind: 'reset-time-view' };
  }
  if (zone === 'price-divider') {
    return { scale: scale ? resetAxisSize(scale, 'price') : scale, view, reset: 'price-panel', kind: 'reset-price-panel' };
  }
  if (zone === 'time-divider') {
    return { scale: scale ? resetAxisSize(scale, 'time') : scale, view, reset: 'time-panel', kind: 'reset-time-panel' };
  }
  if (zone === 'corner-divider') {
    return {
      scale: scale ? resetScale(scale) : scale,
      view: resetTimeView(view, candlesLen),
      reset: 'both',
      kind: 'reset-both',
    };
  }
  return { scale, view, changed: false, reset: 'none', kind: 'none' };
}

// Draw one frame, in the locked order:
//  1. renderChart (bg / grid / candles / replay shade / axes / last price)
//  2. drawings (above candles, below crosshair)
//  3. crosshair (topmost, only when visible)
// Input: { ctx, geometry, candles, drawings, crosshair, settings, tfLabel,
//          replay, tfSecondsValue, selectedIndex, hideDrawings }.
// Returns true when a frame was drawn, false when ctx/geometry missing.
export function drawChart(input) {
  const ctx = input?.ctx || null;
  const geometry = input?.geometry || null;
  if (!ctx || !geometry) return false;
  const settings = input?.settings || {};
  const tfLabel = input?.tfLabel || 'M15';
  const replay = input?.replay || { mode: false };
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  const drawings = Array.isArray(input?.drawings) ? input.drawings : [];
  renderChart({ ctx, geometry, settings, tfLabel, replay });
  const drawingsDrawn = drawDrawings(ctx, geometry, drawings, {
    candles,
    tfSecondsValue: input?.tfSecondsValue,
    selectedIndex: input?.selectedIndex,
    hideDrawings: input?.hideDrawings === true,
  });
  let crosshairDrawn = false;
  if (input?.crosshair && input.crosshair.visible === true) {
    crosshairDrawn = drawCrosshair(ctx, geometry, input.crosshair, settings);
  }
  return { drawn: true, drawingsDrawn, crosshairDrawn };
}

// Build + draw in one call. Returns { geometry, drawn }.
export function drawChartFrame(input) {
  const geometry = buildChartFrame(input);
  if (!geometry) return { geometry: null, drawn: false };
  const result = drawChart({ ...input, geometry });
  return { geometry, drawn: result !== false };
}

export default drawChart;
