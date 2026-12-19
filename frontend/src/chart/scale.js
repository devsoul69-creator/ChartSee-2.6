// ChartSee src/chart/scale.js RW1-2026-12-12
// Owner: scale. ONLY writer of scale. Heal only on explicit events, never per-draw.
// Geometry reads scale, never writes it. Drawings read snapshot, never write scale, never call heal.
// Amendment 4 locked: allowed heal reasons include workspace-loaded + replay-seek.
// Amendment 3: axis sizes live in scale snapshot (priceW 56-180 default 72, timeH 20-56 default 28).
console.log('ChartSee src/chart/scale.js RW1-2026-12-12 LOADED');

export const DEFAULT_PRICE_W = 72;
export const MIN_PRICE_W = 56;
export const MAX_PRICE_W = 180;
export const DEFAULT_TIME_H = 28;
export const MIN_TIME_H = 20;
export const MAX_TIME_H = 56;

export const DEFAULT_PRICE_ZOOM = 1;
export const MIN_PRICE_ZOOM = 0.05;
export const MAX_PRICE_ZOOM = 20;

// Amendment 4 — complete allowed list. Anything else is rejected by healScale.
export const ALLOWED_HEAL_REASONS = Object.freeze([
  'candles-loaded',
  'symbol-changed',
  'tf-changed',
  'broker-changed',
  'workspace-loaded',
  'replay-seek',
  'user-double-click-reset',
]);

// NOT allowed, locked: per-draw, per-tick, per-mousemove, per-render.
// healScale returns healed:false for those, it does not heal.

export function clampPriceW(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_PRICE_W;
  return Math.min(MAX_PRICE_W, Math.max(MIN_PRICE_W, n));
}

export function clampTimeH(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_TIME_H;
  return Math.min(MAX_TIME_H, Math.max(MIN_TIME_H, n));
}

export function clampPriceZoom(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_PRICE_ZOOM;
  return Math.min(MAX_PRICE_ZOOM, Math.max(MIN_PRICE_ZOOM, n));
}

function cloneScale(scale) {
  return {
    priceW: clampPriceW(scale?.priceW),
    timeH: clampTimeH(scale?.timeH),
    priceZoom: clampPriceZoom(scale?.priceZoom),
    priceCenter: (typeof scale?.priceCenter === 'number' && Number.isFinite(scale.priceCenter)) ? scale.priceCenter : null,
    pricePan: (typeof scale?.pricePan === 'number' && Number.isFinite(scale.pricePan)) ? scale.pricePan : 0,
    userZoomed: scale?.userZoomed === true,
    scaleMode: scale?.scaleMode === 'log' ? 'log' : 'normal',
  };
}

// Create a fresh scale snapshot. Pure: never mutates the input.
export function createScale(initial) {
  if (!initial || typeof initial !== 'object') {
    return {
      priceW: DEFAULT_PRICE_W,
      timeH: DEFAULT_TIME_H,
      priceZoom: DEFAULT_PRICE_ZOOM,
      priceCenter: null,
      pricePan: 0,
      userZoomed: false,
      scaleMode: 'normal',
    };
  }
  return cloneScale(initial);
}

// Axis size: divider drag changes panel size, NOT zoom. Pure.
export function setAxisSize(scale, next) {
  const base = cloneScale(scale);
  if (next && typeof next === 'object') {
    if (next.priceW !== undefined && next.priceW !== null) base.priceW = clampPriceW(next.priceW);
    if (next.timeH !== undefined && next.timeH !== null) base.timeH = clampTimeH(next.timeH);
  }
  return base;
}

// Axis size reset: price -> 72, time -> 28. Pure.
export function resetAxisSize(scale, kind) {
  const base = cloneScale(scale);
  if (kind === 'price') {
    base.priceW = DEFAULT_PRICE_W;
  } else if (kind === 'time') {
    base.timeH = DEFAULT_TIME_H;
  } else {
    base.priceW = DEFAULT_PRICE_W;
    base.timeH = DEFAULT_TIME_H;
  }
  return base;
}

// Price zoom: axis BODY drag changes scale, NOT panel size. Pivots around center. Pure.
export function setPriceZoom(scale, zoom, center) {
  const base = cloneScale(scale);
  base.priceZoom = clampPriceZoom(zoom);
  if (typeof center === 'number' && Number.isFinite(center)) {
    base.priceCenter = center;
  }
  base.userZoomed = base.priceZoom !== 1 || base.priceCenter !== null;
  return base;
}

// Vertical pan: shifts whole range in price units. 0 = auto-fit. Pure.
export function setPricePan(scale, pan) {
  const base = cloneScale(scale);
  base.pricePan = (typeof pan === 'number' && Number.isFinite(pan)) ? pan : 0;
  return base;
}

export function addPricePan(scale, delta) {
  const base = cloneScale(scale);
  const d = (typeof delta === 'number' && Number.isFinite(delta)) ? delta : 0;
  base.pricePan = base.pricePan + d;
  return base;
}

// Price scale reset: clears zoom + center + pan + userZoomed. Pure.
export function resetPriceScale(scale) {
  const base = cloneScale(scale);
  base.priceZoom = DEFAULT_PRICE_ZOOM;
  base.priceCenter = null;
  base.pricePan = 0;
  base.userZoomed = false;
  return base;
}

// Full scale reset: price scale + axis sizes. Time view reset is a view operation, not scale.
export function resetScale(scale, kind) {
  if (kind === 'price' || kind === 'priceScale') return resetPriceScale(scale);
  if (kind === 'time' || kind === 'timeScale') return cloneScale(scale);
  const base = resetPriceScale(scale);
  base.priceW = DEFAULT_PRICE_W;
  base.timeH = DEFAULT_TIME_H;
  return base;
}

// Heal: explicit-only. Caller must pass an allowed reason, else it is rejected.
// priceRange is the pure range from geometry.js: { lo, hi, autoLo, autoHi, autoRange }.
// Returns { scale, healed, branch, reason }. Never mutates input. Never calls draw.
export function healScale(scale, priceRange, reason) {
  const base = cloneScale(scale);
  if (!ALLOWED_HEAL_REASONS.includes(reason)) {
    return { scale: base, healed: false, branch: 'rejected-not-allowed', reason: String(reason || '') };
  }
  if (!priceRange || typeof priceRange !== 'object') {
    return { scale: base, healed: false, branch: 'no-range', reason };
  }
  const lo = Number(priceRange.lo);
  const hi = Number(priceRange.hi);
  const autoLo = Number(priceRange.autoLo);
  const autoHi = Number(priceRange.autoHi);
  const autoRange = Number(priceRange.autoRange);
  if (![lo, hi, autoLo, autoHi, autoRange].every((v) => Number.isFinite(v))) {
    return { scale: base, healed: false, branch: 'bad-range', reason };
  }
  const visRange = hi - lo;

  // Branch 1: pathological zoom-out. Only when user has NOT intentionally zoomed.
  if (!base.userZoomed && visRange > 6 * autoRange) {
    const next = resetPriceScale(base);
    return { scale: next, healed: true, branch: 'flat-zoom-reset', reason };
  }
  // Branch 2: range completely off-screen (pan pushed candles away). Reset pan only.
  if (lo > autoHi || hi < autoLo) {
    const next = cloneScale(base);
    next.pricePan = 0;
    return { scale: next, healed: true, branch: 'offscreen-pan-reset', reason };
  }
  return { scale: base, healed: false, branch: 'none', reason };
}

export default createScale;
