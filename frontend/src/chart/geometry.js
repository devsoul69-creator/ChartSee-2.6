// ChartSee src/chart/geometry.js RW1-2026-12-12
// Owner: geometry. Pure. Reads scale, never writes it, never heals, never persists.
// Inputs: candles, view, scale snapshot, canvas size, priceW, timeH.
// Amendment 3 locked: priceW (56-180, default 72) + timeH (20-56, default 28) are explicit inputs.
// Amendment 4: heal is NOT here. Heal lives only in scale.js.
console.log('ChartSee src/chart/geometry.js RW1-2026-12-12 LOADED');

export const DEFAULT_PRICE_W = 72;
export const MIN_PRICE_W = 56;
export const MAX_PRICE_W = 180;
export const DEFAULT_TIME_H = 28;
export const MIN_TIME_H = 20;
export const MAX_TIME_H = 56;
export const DEFAULT_PAD_RATIO = 0.08;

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

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function priceToY(value, lo, hi, chartH, scaleMode) {
  const h = Number(chartH) || 0;
  if (!h) return 0;
  if (scaleMode === 'log' && lo > 0 && hi > 0 && value > 0) {
    const a = Math.log(lo);
    const b = Math.log(hi);
    if (b === a) return h / 2;
    return h - ((Math.log(value) - a) / (b - a)) * h;
  }
  const range = (hi - lo) || 1;
  return ((hi - value) / range) * h;
}

export function yToPrice(y, lo, hi, chartH, scaleMode) {
  const h = Number(chartH) || 1;
  if (scaleMode === 'log' && lo > 0 && hi > 0) {
    const a = Math.log(lo);
    const b = Math.log(hi);
    return Math.exp(a + (1 - y / h) * (b - a));
  }
  return hi - (y / h) * (hi - lo);
}

// Pure price range: slicing + auto range + zoom/pan math. Zero writes.
// Used by createGeometry and by scale.js heal (heal reads this, never the other way).
export function purePriceRange(input) {
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  if (!candles.length) return null;
  const view = input?.view || {};
  const scale = input?.scale || {};
  const replay = input?.replay || {};
  const replayMode = replay.mode === true;
  const replayIdx = Number(replay.idx);
  const replayPhase = Number(replay.phase) || 0;

  let s = Number(view.start);
  let e = Number(view.end);
  if (!Number.isFinite(s)) s = 0;
  if (!Number.isFinite(e)) e = candles.length;
  let span = Math.max(20, e - s);
  if (replayMode) {
    e = Math.max(1, Number.isFinite(replayIdx) ? replayIdx : candles.length);
    s = Math.max(0, e - span);
  }
  if (e - s < 5) {
    if (replayMode) {
      s = Math.max(0, e - span);
    } else {
      s = 0;
      e = candles.length;
    }
  }
  s = Math.max(0, Math.min(candles.length - 1, Math.floor(s)));
  e = Math.max(s + 1, Math.min(candles.length, Math.ceil(e)));

  let vis = candles.slice(s, e);
  if (!vis.length) return null;

  // Replay forming bar: phase 0 shows open-only bar. Later phases keep the bar as stored.
  // Replay animation itself lives in shell/replay.js. Geometry only reflects the bar it is given.
  if (replayMode && vis.length && replayPhase < 3) {
    const last = vis[vis.length - 1];
    if (last && replayPhase === 0) {
      const copy = vis.slice();
      copy[copy.length - 1] = { ...last, high: last.open, low: last.open, close: last.open };
      vis = copy;
    }
  }

  let lo = Infinity;
  let hi = -Infinity;
  for (const c of vis) {
    if (isFiniteNumber(c?.low) && c.low < lo) lo = c.low;
    if (isFiniteNumber(c?.high) && c.high > hi) hi = c.high;
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;

  const pad = (hi - lo) * DEFAULT_PAD_RATIO || 1;
  hi = hi + pad;
  lo = lo - pad;

  const autoLo = lo;
  const autoHi = hi;
  const autoRange = (hi - lo) || 1;

  const scaleMode = scale.scaleMode || input?.scaleMode || 'normal';
  if (scaleMode === 'log' && lo <= 0) {
    lo = Math.max(hi * 1e-6, 0.0000001);
  }

  // Zoom / pan: zoom squeezes range around center, pan shifts whole range.
  // zoom 1 = auto. >1 = zoomed in (narrower). <1 = zoomed out (wider).
  const zoomRaw = Number(scale.priceZoom);
  const zoom = Number.isFinite(zoomRaw) ? Math.min(20, Math.max(0.05, zoomRaw)) : 1;
  const panRaw = Number(scale.pricePan);
  const pan = Number.isFinite(panRaw) ? panRaw : 0;
  // Blocker fix (Step 7): Number(null) is 0, which IS finite, so a null
  // priceCenter (the default = auto-center) was read as price 0 and the
  // whole range centred on 0. Null/undefined = no center = auto-center.
  const centerRaw = (scale.priceCenter === null || scale.priceCenter === undefined) ? NaN : Number(scale.priceCenter);
  const hasCenter = Number.isFinite(centerRaw);
  const center = hasCenter ? centerRaw : (autoLo + autoHi) / 2;

  // Apply zoom around center, then pan.
  const halfRange = (autoRange / 2) / zoom;
  lo = center - halfRange + pan;
  hi = center + halfRange + pan;
  if (scaleMode === 'log' && lo <= 0) {
    lo = Math.max(hi * 1e-6, 0.0000001);
  }

  return { lo, hi, autoLo, autoHi, autoRange, vis, s, e, span };
}

// Pure geometry snapshot. No DOM, no storage, no heal, no mutation of inputs.
export function createGeometry(input) {
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  if (!candles.length) return null;
  const width = Number(input?.width) || 0;
  const height = Number(input?.height) || 0;
  if (!width || !height) return null;

  const scale = input?.scale || {};
  // Amendment 3: priceW / timeH are explicit inputs. Top-level wins, then scale snapshot, then default.
  const priceW = clampPriceW(
    input?.priceW !== undefined && input?.priceW !== null ? input.priceW : scale.priceW
  );
  const timeH = clampTimeH(
    input?.timeH !== undefined && input?.timeH !== null ? input.timeH : scale.timeH
  );
  const hasPanes = input?.hasPanes === true;
  const scaleMode = scale.scaleMode || input?.scaleMode || 'normal';

  const w = purePriceRange(input);
  if (!w) return null;
  const { lo, hi, autoLo, autoHi, autoRange, vis, s, e, span } = w;

  const chartW = Math.max(0, width - priceW);
  const chartH = Math.max(0, height - (hasPanes ? 4 : timeH));
  const denom = Math.max(vis.length, span);

  const X = (relativeIndex) => {
    const r = Number(relativeIndex) || 0;
    return (r / (denom || 1)) * (chartW - 4) + 2;
  };
  const Y = (value) => priceToY(value, lo, hi, chartH, scaleMode);
  const invertY = (y) => yToPrice(Number(y) || 0, lo, hi, chartH, scaleMode);
  const indexToX = (absoluteIndex) => X((Number(absoluteIndex) || 0) - s);
  const xToIndex = (x) => {
    const px = Number(x) || 0;
    const rel = Math.floor(((px - 2) / Math.max(1, chartW - 4)) * (denom || 1));
    return s + rel;
  };

  return {
    s, e, vis, lo, hi, autoLo, autoHi, autoRange, span, denom,
    chartW, chartH, priceW, timeH, fullW: width, fullH: height, hasPanes, scaleMode,
    X, Y, invertY, priceToY: Y, yToPrice: invertY, indexToX, xToIndex,
  };
}

export default createGeometry;
