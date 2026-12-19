// ChartSee src/chart/drawings.js — RW1-2026-12-12
console.log('ChartSee src/chart/drawings.js RW1-2026-12-12 LOADED');
// Step 6 — drawing model + painting.
// Owns: drawing types, normalisation / migration (legacy -> {t,p}),
// persistence shape, hit-testing, move / duplicate / flip / style,
// measure, and canvas painting (drawDrawings + handles + preview).
// Pure except canvas drawing. Never reads/writes storage, DOM,
// network, or global state. Never touches scale, never heals,
// never mutates inputs: every list / drawing op returns new objects.
// Time is the source of truth: points are { t, p } (epoch seconds,
// price). Bar index { i } is derived via coords.js and is never
// persisted. Legacy shapes (i1/p1, idx/price, x/y points) are
// migrated by migrateDrawings(), never by mutating the caller.

import { indexToTime, timeToIndex, tfSeconds } from './coords.js';

// All types the old app could draw (06-Drawings drawDrawings).
export const DRAWING_TYPES = Object.freeze([
  'trend', 'ray', 'extline', 'info', 'angle',
  'hline', 'hray', 'vline', 'crossline',
  'rect', 'rotatedRect', 'circle', 'ellipse',
  'triangleShape', 'trianglePat',
  'fib', 'fibExt', 'fibChannel', 'fibWedge', 'fibTimezone', 'fibFan', 'fibArc', 'fibSpiral',
  'gannFan', 'gannBox',
  'channel', 'regression', 'flatChannel', 'disjoint', 'pitchfork',
  'harmonic', 'hs', 'elliott', 'cycle',
  'longPos', 'shortPos',
  'barsPattern', 'ghost', 'anchoredVWAP', 'volumeProfile',
  'measure', 'measurePrice', 'measureDate', 'measureBoth',
  'polyline', 'path', 'curve', 'arc',
  'brush', 'highlighter',
  'arrow', 'arrowMark', 'dot', 'arrowCursor', 'demo',
  'text', 'priceNote', 'pin', 'callout', 'tableDraw', 'emoji',
]);

// How many points a tool needs before it is a finished drawing.
export function pointsForType(type) {
  if (type === 'channel' || type === 'flatChannel' || type === 'pitchfork') return 3;
  if (type === 'disjoint') return 4;
  if (type === 'harmonic' || type === 'hs') return 5;
  if (type === 'elliott') return 8;
  if (type === 'hline' || type === 'vline' || type === 'dot' || type === 'text'
    || type === 'priceNote' || type === 'pin' || type === 'callout'
    || type === 'tableDraw' || type === 'emoji' || type === 'arrowCursor'
    || type === 'demo' || type === 'anchoredVWAP') return 1;
  return 2;
}

export function isMultiPointType(type) {
  return ['channel', 'flatChannel', 'pitchfork', 'disjoint', 'harmonic', 'hs', 'elliott', 'polyline', 'brush', 'highlighter'].includes(type);
}

export const DEFAULT_DRAWING_STYLE = Object.freeze({
  color: '#2962ff',
  width: 2,
  style: 'solid',
  extend: 'none',
  text: '',
});

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

let drawingCounter = 0;
export function createDrawingId() {
  drawingCounter += 1;
  return 'd-' + Date.now().toString(36) + '-' + drawingCounter.toString(36);
}

// Resolve a tf-seconds value: explicit arg wins, else tfSeconds(tfLabel),
// else 900 (M15).
export function resolveTfSeconds(tfSecondsValue, tfLabel) {
  if (isNum(tfSecondsValue) && tfSecondsValue > 0) return tfSecondsValue;
  if (typeof tfLabel === 'string' && tfLabel) {
    const v = tfSeconds(tfLabel);
    if (isNum(v) && v > 0) return v;
  }
  return 900;
}

// Normalise ONE point to { t, p, i }.
// Accepts: { t, p }, { i, p }, { idx, p|price }, { x, y } (x = bar index),
// { t, p, i }. Never mutates the input point.
export function normalizePoint(point, candles, tfSecondsValue) {
  if (!point || typeof point !== 'object') return null;
  const tf = resolveTfSeconds(tfSecondsValue);
  let t = null;
  let p = null;
  if (isNum(point.p)) p = point.p;
  else if (isNum(point.price)) p = point.price;
  else if (isNum(point.y)) p = point.y;
  if (isNum(point.t)) t = point.t;
  else if (isNum(point.time)) t = point.time;
  let i = null;
  if (isNum(point.i)) i = point.i;
  else if (isNum(point.idx)) i = point.idx;
  else if (isNum(point.index)) i = point.index;
  else if (isNum(point.x) && t === null && i === null) i = point.x;
  if (t === null && i !== null) t = indexToTime(candles, i, tf);
  if (i === null && t !== null) i = timeToIndex(candles, t, tf);
  if (t === null) t = 0;
  if (i === null) i = 0;
  if (!isNum(p)) p = 0;
  return { t, p, i };
}

// All points of a drawing, normalised to { t, p, i }.
// Handles new points[] and legacy i1/p1/i2/p2 + legacy point shapes.
export function drawingPts(drawing, candles, tfSecondsValue) {
  if (!drawing || typeof drawing !== 'object') return [];
  const tf = resolveTfSeconds(tfSecondsValue);
  const raw = Array.isArray(drawing.points) ? drawing.points : null;
  if (raw) {
    const out = [];
    for (const pt of raw) {
      const n = normalizePoint(pt, candles, tf);
      if (n) out.push(n);
    }
    return out;
  }
  // Legacy i1/p1/i2/p2 (and i3/p3, i4/p4 for multi-point tools).
  const out = [];
  for (let k = 1; k <= 8; k += 1) {
    const ik = drawing['i' + k];
    const pk = drawing['p' + k];
    if (isNum(ik) && isNum(pk)) {
      const n = normalizePoint({ i: ik, p: pk }, candles, tf);
      if (n) out.push(n);
    }
  }
  return out;
}

// Normalise a drawing (points -> { t, p, i }), preserving style/meta.
// Returns a NEW drawing; input is untouched.
export function normalizeDrawing(drawing, candles, tfSecondsValue) {
  if (!drawing || typeof drawing !== 'object') return null;
  const pts = drawingPts(drawing, candles, tfSecondsValue);
  const next = { ...drawing, points: pts };
  return next;
}

// Migrate a list to the persistence shape: points are { t, p } only.
// Legacy i/idx/price/x/y and i1/p1 fields are dropped.
// Returns { drawings, changed } — changed is true when any drawing
// needed migration (legacy fields present or points were not {t,p}).
export function migrateDrawings(drawings, candles, tfSecondsValue) {
  const list = Array.isArray(drawings) ? drawings : [];
  const tf = resolveTfSeconds(tfSecondsValue);
  let changed = false;
  const out = list.map((d) => {
    if (!d || typeof d !== 'object') return d;
    const hasLegacy = isNum(d.i1) || isNum(d.p1) || isNum(d.i2) || isNum(d.p2)
      || (Array.isArray(d.points) && d.points.some((pt) => pt && (isNum(pt.i) || isNum(pt.idx) || isNum(pt.price) || isNum(pt.x))));
    const pts = drawingPts(d, candles, tf).map((pt) => ({ t: pt.t, p: pt.p }));
    const next = { ...d, points: pts };
    delete next.i1; delete next.p1; delete next.i2; delete next.p2;
    delete next.i3; delete next.p3; delete next.i4; delete next.p4;
    delete next.i5; delete next.p5; delete next.i6; delete next.p6;
    if (hasLegacy) changed = true;
    return next;
  });
  return { drawings: out, changed };
}

// Persistence shape: strip derived { i }, keep { t, p } + style/meta.
export function serializableDrawing(drawing) {
  if (!drawing || typeof drawing !== 'object') return null;
  const pts = (Array.isArray(drawing.points) ? drawing.points : []).map((pt) => ({
    t: isNum(pt?.t) ? pt.t : 0,
    p: isNum(pt?.p) ? pt.p : 0,
  }));
  return {
    id: drawing.id || createDrawingId(),
    type: drawing.type || 'trend',
    points: pts,
    color: drawing.color || DEFAULT_DRAWING_STYLE.color,
    width: isNum(drawing.width) ? drawing.width : DEFAULT_DRAWING_STYLE.width,
    style: drawing.style || DEFAULT_DRAWING_STYLE.style,
    extend: drawing.extend || DEFAULT_DRAWING_STYLE.extend,
    text: typeof drawing.text === 'string' ? drawing.text : '',
    hidden: drawing.hidden === true,
    locked: drawing.locked === true,
    visibleIntervals: Array.isArray(drawing.visibleIntervals) ? [...drawing.visibleIntervals] : [],
  };
}

export function persistableDrawings(drawings) {
  const list = Array.isArray(drawings) ? drawings : [];
  return list.map((d) => serializableDrawing(d)).filter(Boolean);
}

export function createDrawing(input) {
  const type = input?.type || 'trend';
  const pts = (Array.isArray(input?.points) ? input.points : []).map((pt) => ({
    t: isNum(pt?.t) ? pt.t : 0,
    p: isNum(pt?.p) ? pt.p : 0,
  }));
  return {
    id: input?.id || createDrawingId(),
    type,
    points: pts,
    color: input?.color || DEFAULT_DRAWING_STYLE.color,
    width: isNum(input?.width) ? input.width : DEFAULT_DRAWING_STYLE.width,
    style: input?.style || DEFAULT_DRAWING_STYLE.style,
    extend: input?.extend || DEFAULT_DRAWING_STYLE.extend,
    text: typeof input?.text === 'string' ? input.text : '',
    hidden: input?.hidden === true,
    locked: input?.locked === true,
    visibleIntervals: Array.isArray(input?.visibleIntervals) ? [...input.visibleIntervals] : [],
  };
}

export function isDrawingVisible(drawing, timeframe) {
  if (!drawing || drawing.hidden === true) return false;
  const vis = drawing.visibleIntervals;
  if (!Array.isArray(vis) || !vis.length) return true;
  if (!timeframe) return true;
  return vis.includes(timeframe);
}

// ---- Geometry helpers (canvas space) ----

function ptToXY(pt, geometry) {
  const s = Number(geometry?.s) || 0;
  const x = typeof geometry?.X === 'function' ? geometry.X((Number(pt?.i) || 0) - s) : 0;
  const y = typeof geometry?.Y === 'function' ? geometry.Y(Number(pt?.p) || 0) : 0;
  return { x, y, t: pt?.t || 0, p: pt?.p || 0, i: pt?.i || 0 };
}

// Points + first-two-point shortcut for a drawing, in canvas space.
export function drawingXY(drawing, geometry, candles, tfSecondsValue) {
  const pts = drawingPts(drawing, candles, tfSecondsValue);
  const xy = pts.map((pt) => ptToXY(pt, geometry));
  const first = xy[0] || { x: 0, y: 0 };
  const second = xy[1] || first;
  return { points: xy, x1: first.x, y1: first.y, x2: second.x, y2: second.y };
}

// Extended segment for ray / extline / trend with extend.
// Port of old drawDrawings trend/ray/extline math.
// - ray: start at P1, through P2, keep going in the AIMED direction only.
//   Degenerate P1 == P2 -> null (draw nothing, not a phantom line).
// - extline: both directions to the edges.
// - trend extend right / both / left: extend to the edges in that direction.
export function extendedSegment(drawing, xy, geometry) {
  const chartW = Number(geometry?.chartW) || 0;
  const chartH = Number(geometry?.chartH) || 0;
  const { x1, y1, x2, y2 } = xy;
  const type = drawing?.type;
  const extend = drawing?.extend || 'none';
  if (type === 'ray') {
    if (x1 === x2 && y1 === y2) return null;
    if (x2 > x1) {
      const ex = chartW;
      const ey = y1 + ((y2 - y1) * (chartW - x1)) / (x2 - x1);
      return { x1, y1, x2: ex, y2: ey };
    }
    if (x2 < x1) {
      const ex = 0;
      const ey = y1 + ((y2 - y1) * (0 - x1)) / (x2 - x1);
      return { x1, y1, x2: ex, y2: ey };
    }
    return { x1, y1, x2: x1, y2: y2 > y1 ? chartH : 0 };
  }
  if (type === 'extline') {
    if (x1 === x2) return { x1, y1: 0, x2: x1, y2: chartH };
    const ya = y1 + ((y2 - y1) * (0 - x1)) / (x2 - x1);
    const yb = y1 + ((y2 - y1) * (chartW - x1)) / (x2 - x1);
    return { x1: 0, y1: ya, x2: chartW, y2: yb };
  }
  if (type === 'trend' && (extend === 'right' || extend === 'both' || extend === 'left')) {
    if (x1 === x2) {
      if (extend === 'both') return { x1, y1: 0, x2, y2: chartH };
      if (extend === 'right') return { x1, y1, x2, y2: y2 > y1 ? chartH : 0 };
      return { x1, y1, x2, y2: y2 > y1 ? 0 : chartH };
    }
    const slope = (y2 - y1) / (x2 - x1);
    let sx1 = x1; let sy1 = y1; let sx2 = x2; let sy2 = y2;
    if (extend === 'right' || extend === 'both') {
      sx2 = chartW;
      sy2 = y1 + slope * (chartW - x1);
    }
    if (extend === 'both' || extend === 'left') {
      sx1 = 0;
      sy1 = y1 + slope * (0 - x1);
    }
    return { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  }
  return { x1, y1, x2, y2 };
}

export function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}
export const pointToSegmentDistance = segDist;

// Hit-test: topmost (last-drawn) drawing first.
// Returns { index, part, handleIdx } or null.
// part: 'handle' | 'body'. Handles win (10px), then body (8px).
// Hidden / locked / timeframe-invisible drawings are never picked.
export function pickDrawing(input) {
  const drawings = Array.isArray(input?.drawings) ? input.drawings : [];
  const geometry = input?.geometry || null;
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  const tf = resolveTfSeconds(input?.tfSecondsValue, input?.timeframe);
  const x = Number(input?.x) || 0;
  const y = Number(input?.y) || 0;
  const timeframe = input?.timeframe;
  if (!geometry) return null;
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  for (let di = drawings.length - 1; di >= 0; di -= 1) {
    const d = drawings[di];
    if (!d || d.hidden === true || d.locked === true) continue;
    if (!isDrawingVisible(d, timeframe)) continue;
    const xy = drawingXY(d, geometry, candles, tf);
    const pts = xy.points;
    if (!pts.length) continue;
    // Handles first.
    for (let hi = 0; hi < pts.length; hi += 1) {
      if (Math.abs(x - pts[hi].x) <= 10 && Math.abs(y - pts[hi].y) <= 10) {
        return { index: di, part: 'handle', handleIdx: hi };
      }
    }
    const col = d.color || DEFAULT_DRAWING_STYLE.color;
    void col;
    const { x1, y1, x2, y2 } = xy;
    const type = d.type;
    let hit = false;
    if (type === 'hline' || type === 'hray' || type === 'priceNote') {
      hit = Math.abs(y - y1) <= 8;
    } else if (type === 'vline') {
      hit = Math.abs(x - x1) <= 8;
    } else if (type === 'crossline') {
      hit = Math.min(Math.abs(y - y1), Math.abs(x - x1)) <= 8;
    } else if (type === 'rect' || type === 'rotatedRect' || type === 'gannBox') {
      hit = x >= Math.min(x1, x2) - 6 && x <= Math.max(x1, x2) + 6
        && y >= Math.min(y1, y2) - 6 && y <= Math.max(y1, y2) + 6;
    } else if (type === 'circle' || type === 'ellipse') {
      const cx = (x1 + x2) / 2; const cy = (y1 + y2) / 2;
      const rx = Math.max(4, Math.abs(x2 - x1)); const ry = type === 'circle' ? rx : Math.max(4, Math.abs(y2 - y1));
      const nx = (x - cx) / rx; const ny = (y - cy) / ry;
      hit = Math.abs(Math.hypot(nx, ny) - 1) <= 0.18;
    } else if (type === 'channel' || type === 'pitchfork' || type === 'flatChannel') {
      if (pts.length >= 3) {
        const a = pts[0]; const b = pts[1]; const c = pts[2];
        const offX = c.x - a.x; const offY = c.y - a.y;
        if (type === 'channel') {
          hit = Math.min(segDist(x, y, a.x, a.y, b.x, b.y), segDist(x, y, a.x + offX, a.y + offY, b.x + offX, b.y + offY)) <= 8;
        } else if (type === 'pitchfork') {
          const mx = (b.x + c.x) / 2; const my = (b.y + c.y) / 2;
          const sl = mx !== a.x ? (my - a.y) / (mx - a.x) : 0;
          const ex = mx >= a.x ? chartW : 0;
          hit = Math.min(
            segDist(x, y, a.x, a.y, ex, a.y + sl * (ex - a.x)),
            segDist(x, y, b.x, b.y, ex, b.y + sl * (ex - b.x)),
            segDist(x, y, c.x, c.y, ex, c.y + sl * (ex - c.x)),
          ) <= 8;
        } else {
          hit = Math.min(
            segDist(x, y, a.x, a.y, b.x, a.y),
            segDist(x, y, a.x, a.y, c.x, c.y),
          ) <= 8;
        }
      }
    } else if (type === 'disjoint') {
      if (pts.length >= 4) {
        hit = Math.min(
          segDist(x, y, pts[0].x, pts[0].y, pts[1].x, pts[1].y),
          segDist(x, y, pts[2].x, pts[2].y, pts[3].x, pts[3].y),
        ) <= 8;
      }
    } else if (type === 'fibTimezone' || type === 'cycle') {
      hit = pts.length >= 2 && Math.abs(x - x1) <= 8;
    } else if (type === 'longPos' || type === 'shortPos') {
      hit = x >= 0 && x <= chartW && y >= Math.min(y1, y2) - 8 && y <= Math.max(y1, y2) + 8;
    } else if (type === 'polyline' || type === 'brush' || type === 'highlighter' || type === 'harmonic' || type === 'hs' || type === 'elliott') {
      for (let k = 0; k + 1 < pts.length; k += 1) {
        if (segDist(x, y, pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y) <= 8) { hit = true; break; }
      }
    } else if (type === 'text' || type === 'emoji' || type === 'pin' || type === 'callout' || type === 'tableDraw' || type === 'dot' || type === 'arrowCursor' || type === 'demo') {
      hit = Math.abs(x - x1) <= 14 && Math.abs(y - y1) <= 14;
    } else {
      const seg = extendedSegment(d, xy, geometry);
      if (seg) hit = segDist(x, y, seg.x1, seg.y1, seg.x2, seg.y2) <= 8;
    }
    if (hit) return { index: di, part: 'body', handleIdx: -1 };
  }
  return null;
}

// ---- Pure list / drawing ops ----

// Move a drawing by { di: bars, dp: price }. Time-anchored: t += di * tf.
// Patch-6A: moveDrawing accepts dt in seconds.
// t += dt + di * tf. dt wins for exact time shifts (replay, drag by time),
// di is bar-count convenience. Both given -> they add. Neither -> no move.
export function moveDrawing(drawing, delta, tfSecondsValue) {
  if (!drawing || typeof drawing !== 'object') return drawing;
  const di = isNum(delta?.di) ? delta.di : 0;
  const dt = isNum(delta?.dt) ? delta.dt : 0;
  const dp = isNum(delta?.dp) ? delta.dp : 0;
  const tf = resolveTfSeconds(tfSecondsValue);
  const shift = dt + di * tf;
  const points = (Array.isArray(drawing.points) ? drawing.points : []).map((pt) => ({
    t: (isNum(pt?.t) ? pt.t : 0) + shift,
    p: (isNum(pt?.p) ? pt.p : 0) + dp,
  }));
  return { ...drawing, points };
}

export function moveDrawingHandle(drawing, handleIdx, nextPoint) {
  if (!drawing || typeof drawing !== 'object') return drawing;
  const pts = Array.isArray(drawing.points) ? [...drawing.points] : [];
  if (handleIdx < 0 || handleIdx >= pts.length) return { ...drawing, points: pts };
  pts[handleIdx] = {
    t: isNum(nextPoint?.t) ? nextPoint.t : pts[handleIdx].t,
    p: isNum(nextPoint?.p) ? nextPoint.p : pts[handleIdx].p,
  };
  return { ...drawing, points: pts };
}

// Patch-6A: duplicateDrawing passes dt through. dt alone -> di 0 (no +5 bars surprise).
export function duplicateDrawing(drawing, opts) {
  if (!drawing || typeof drawing !== 'object') return null;
  const hasDt = isNum(opts?.dt);
  const hasDi = isNum(opts?.di);
  const di = hasDi ? opts.di : (hasDt ? 0 : 5);
  const dt = hasDt ? opts.dt : 0;
  const tf = resolveTfSeconds(opts?.tfSecondsValue);
  const moved = moveDrawing(drawing, { di, dt, dp: 0 }, tf);
  return { ...moved, id: createDrawingId() };
}

export function flipDrawing(drawing) {
  if (!drawing || typeof drawing !== 'object') return drawing;
  return { ...drawing, points: [...(drawing.points || [])].reverse() };
}

export function setDrawingStyle(drawing, patch) {
  if (!drawing || typeof drawing !== 'object') return drawing;
  const next = { ...drawing };
  if (patch && typeof patch === 'object') {
    if (typeof patch.color === 'string') next.color = patch.color;
    if (isNum(patch.width)) next.width = patch.width;
    if (typeof patch.style === 'string') next.style = patch.style;
    if (typeof patch.extend === 'string') next.extend = patch.extend;
    if (typeof patch.text === 'string') next.text = patch.text;
    if (typeof patch.hidden === 'boolean') next.hidden = patch.hidden;
    if (typeof patch.locked === 'boolean') next.locked = patch.locked;
    if (Array.isArray(patch.visibleIntervals)) next.visibleIntervals = [...patch.visibleIntervals];
  }
  return next;
}

// Patch-6A: addDrawing dedupes by id. Same id -> replace in place (same position),
// never append a second copy. No id -> append. Never mutates input.
export function addDrawing(drawings, drawing) {
  const list = Array.isArray(drawings) ? drawings : [];
  if (!drawing || typeof drawing !== 'object') return [...list];
  const id = drawing.id;
  if (id === undefined || id === null || id === '') return [...list, drawing];
  const idx = list.findIndex((d) => d && d.id === id);
  if (idx < 0) return [...list, drawing];
  const next = [...list];
  next[idx] = drawing;
  return next;
}

export function updateDrawing(drawings, id, patch) {
  const list = Array.isArray(drawings) ? drawings : [];
  return list.map((d) => {
    if (!d || d.id !== id) return d;
    if (typeof patch === 'function') return patch(d);
    return { ...d, ...patch };
  });
}

export function deleteDrawing(drawings, idOrIndex) {
  const list = Array.isArray(drawings) ? drawings : [];
  if (typeof idOrIndex === 'number') return list.filter((_, i) => i !== idOrIndex);
  return list.filter((d) => d?.id !== idOrIndex);
}

export function duplicateDrawingInList(drawings, idOrIndex, opts) {
  const list = Array.isArray(drawings) ? drawings : [];
  const idx = typeof idOrIndex === 'number' ? idOrIndex : list.findIndex((d) => d?.id === idOrIndex);
  if (idx < 0 || idx >= list.length) return { drawings: list, drawing: null };
  const dup = duplicateDrawing(list[idx], opts);
  const next = [...list];
  next.splice(idx + 1, 0, dup);
  return { drawings: next, drawing: dup };
}

// Measure for info / angle / measure tools: dp, pct, bars, angle.
export function measureDrawing(drawing, candles, tfSecondsValue) {
  const pts = drawingPts(drawing, candles, tfSecondsValue);
  if (pts.length < 2) return { dp: 0, pct: 0, bars: 0, angleDeg: 0 };
  const a = pts[0]; const b = pts[1];
  const dp = Math.abs(b.p - a.p);
  const pct = a.p ? (dp / Math.abs(a.p)) * 100 : 0;
  const bars = Math.round(Math.abs(b.i - a.i));
  return { dp, pct, bars, angleDeg: 0 };
}

export function fibLevels(type) {
  if (type === 'fibExt') {
    return [[0, '0%'], [0.382, '38.2%'], [0.618, '61.8%'], [1, '100%'], [1.272, '127.2%'], [1.618, '161.8%'], [2, '200%']];
  }
  return [[0, '0%'], [0.236, '23.6%'], [0.382, '38.2%'], [0.5, '50%'], [0.618, '61.8%'], [0.786, '78.6%'], [1, '100%']];
}

// ---- Canvas painting ----

function applyStroke(ctx, drawing) {
  const col = drawing?.color || DEFAULT_DRAWING_STYLE.color;
  const w = isNum(drawing?.width) ? drawing.width : DEFAULT_DRAWING_STYLE.width;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  if (drawing?.style === 'dashed') ctx.setLineDash([6, 4]);
  else ctx.setLineDash([]);
  return { col, w };
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  ctx.fillStyle = color || '#d1d4dc';
  ctx.font = '11px system-ui';
  ctx.fillText(String(text), x, y);
}

// Draw ONE drawing. Returns true when something was painted.
function drawOne(ctx, d, xy, geometry, candles, tf) {
  const chartW = Number(geometry?.chartW) || 0;
  const chartH = Number(geometry?.chartH) || 0;
  const pts = xy.points;
  if (!pts.length) return false;
  const { x1, y1, x2, y2 } = xy;
  const { col, w } = applyStroke(ctx, d);
  const type = d.type;
  const ptXY = (pt) => ({ x: pt.x, y: pt.y });

  if (type === 'trend') {
    const seg = extendedSegment(d, xy, geometry) || { x1, y1, x2, y2 };
    line(ctx, seg.x1, seg.y1, seg.x2, seg.y2);
    if (d.text) label(ctx, d.text, (x1 + x2) / 2, y1 - 6, col);
    return true;
  }
  if (type === 'ray') {
    const seg = extendedSegment(d, xy, geometry);
    if (!seg) return false;
    line(ctx, seg.x1, seg.y1, seg.x2, seg.y2);
    return true;
  }
  if (type === 'extline') {
    const seg = extendedSegment(d, xy, geometry) || { x1, y1, x2, y2 };
    line(ctx, seg.x1, seg.y1, seg.x2, seg.y2);
    return true;
  }
  if (type === 'info' || type === 'angle' || type === 'measure' || type === 'measurePrice' || type === 'measureDate' || type === 'measureBoth') {
    line(ctx, x1, y1, x2, y2);
    const m = measureDrawing(d, candles, tf);
    let ang = '';
    if (type === 'angle') {
      const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      ang = 'Angle ' + a.toFixed(1) + '°  ';
    }
    label(ctx, ang + 'Δ ' + m.dp.toFixed(2) + '  ' + m.pct.toFixed(2) + '%  ' + m.bars + ' bars', (x1 + x2) / 2, Math.min(y1, y2) - 6, col);
    return true;
  }
  if (type === 'hline') {
    ctx.setLineDash([6, 4]);
    line(ctx, 0, y1, chartW, y1);
    ctx.setLineDash([]);
    label(ctx, (d.text || '') + ' ' + (pts[0]?.p || 0).toFixed(2), chartW - 110, y1 - 4, col);
    return true;
  }
  if (type === 'hray') {
    line(ctx, x1, y1, chartW, y1);
    label(ctx, (d.text || '') + ' ' + (pts[0]?.p || 0).toFixed(2), chartW - 110, y1 - 4, col);
    return true;
  }
  if (type === 'vline') {
    ctx.setLineDash([6, 4]);
    line(ctx, x1, 0, x1, chartH || 1000);
    ctx.setLineDash([]);
    label(ctx, d.text || new Date((pts[0]?.t || 0) * 1000).toLocaleString(), x1 + 4, 14, col);
    return true;
  }
  if (type === 'crossline') {
    ctx.setLineDash([4, 4]);
    line(ctx, 0, y1, chartW, y1);
    line(ctx, x1, 0, x1, chartH || 1000);
    ctx.setLineDash([]);
    label(ctx, (pts[0]?.p || 0).toFixed(2) + ' @ ' + new Date((pts[0]?.t || 0) * 1000).toLocaleString(), x1 + 4, y1 - 4, col);
    return true;
  }
  if (type === 'rect') {
    ctx.fillStyle = col + '33';
    ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    if (d.text) label(ctx, d.text, Math.min(x1, x2) + 4, Math.min(y1, y2) - 4, col);
    return true;
  }
  if (type === 'rotatedRect') {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
    ctx.rotate(ang);
    const ww = Math.hypot(x2 - x1, y2 - y1);
    const hh = ww * 0.4;
    ctx.fillStyle = col + '33';
    ctx.fillRect(-ww / 2, -hh / 2, ww, hh);
    ctx.strokeRect(-ww / 2, -hh / 2, ww, hh);
    ctx.restore();
    return true;
  }
  if (type === 'circle' || type === 'ellipse') {
    const rx = Math.abs(x2 - x1) || 10;
    const ry = type === 'circle' ? rx : (Math.abs(y2 - y1) || 10);
    ctx.beginPath();
    ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = col + '22';
    ctx.fill();
    return true;
  }
  if (type === 'triangleShape' || type === 'trianglePat') {
    if (pts.length < 3) return false;
    ctx.fillStyle = col + '33';
    ctx.beginPath();
    pts.slice(0, 3).forEach((pt, ii) => {
      const q = ptXY(pt);
      if (ii === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return true;
  }
  if (type === 'fib' || type === 'fibExt') {
    const levels = fibLevels(type);
    for (const [lv, lab] of levels) {
      const yy = y1 + (y2 - y1) * lv;
      ctx.strokeStyle = col;
      ctx.setLineDash([4, 3]);
      line(ctx, Math.min(x1, x2), yy, Math.max(x1, x2), yy);
      ctx.setLineDash([]);
      const price = (pts[0]?.p || 0) + ((pts[1]?.p || 0) - (pts[0]?.p || 0)) * lv;
      ctx.fillStyle = '#d1d4dc';
      ctx.textAlign = 'right';
      ctx.fillText(lab + '  ' + price.toFixed(2), Math.max(x1, x2) - 4, yy - 3);
      ctx.textAlign = 'left';
    }
    return true;
  }
  if (type === 'fibChannel') {
    const dx = x2 - x1; const dy = y2 - y1;
    for (const lv of [0, 0.382, 0.5, 0.618, 1]) {
      ctx.strokeStyle = col;
      ctx.setLineDash([4, 3]);
      line(ctx, x1, y1 + dy * lv, x2, y2 + dy * lv);
      ctx.setLineDash([]);
    }
    void dx;
    return true;
  }
  if (type === 'fibWedge') {
    for (const lv of [0, 0.5, 1]) line(ctx, x1, y1, x2, y1 + (y2 - y1) * lv);
    return true;
  }
  if (type === 'fibTimezone') {
    const base = pts[0]?.i || 0;
    const span = (pts[1]?.i ?? base + 10) - base;
    const s = Number(geometry?.s) || 0;
    for (const f of [0, 1, 2, 3, 5, 8, 13, 21]) {
      const xx = typeof geometry?.X === 'function' ? geometry.X(base + span * f - s) : 0;
      ctx.strokeStyle = col;
      ctx.setLineDash([4, 3]);
      line(ctx, xx, 0, xx, chartH || 1000);
      ctx.setLineDash([]);
      label(ctx, 'Fib ' + f, xx + 2, 12, col);
    }
    return true;
  }
  if (type === 'fibFan') {
    for (const lv of [0.382, 0.5, 0.618, 1]) line(ctx, x1, y1, x2, y1 + (y2 - y1) * lv);
    return true;
  }
  if (type === 'fibArc' || type === 'fibSpiral') {
    const r = Math.hypot(x2 - x1, y2 - y1);
    for (const lv of [0.382, 0.5, 0.618, 1]) {
      ctx.beginPath();
      ctx.arc(x1, y1, r * lv, 0, Math.PI * 2);
      ctx.stroke();
    }
    return true;
  }
  if (type === 'gannFan') {
    let s0 = (x2 - x1) ? (y2 - y1) / (x2 - x1) : -1;
    if (!Number.isFinite(s0) || s0 === 0) s0 = -1;
    for (const [a, b, lab] of [[1, 1, '1x1'], [1, 2, '1x2'], [2, 1, '2x1'], [1, 4, '1x4'], [4, 1, '4x1']]) {
      const sl = s0 * (a / b);
      const ye = y1 + sl * (chartW - x1);
      line(ctx, x1, y1, chartW, ye);
      label(ctx, lab, chartW - 40, Math.max(10, Math.min((chartH || 600) - 4, ye - 4)), col);
    }
    return true;
  }
  if (type === 'gannBox') {
    ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    line(ctx, Math.min(x1, x2), Math.max(y1, y2), Math.max(x1, x2), Math.min(y1, y2));
    return true;
  }
  if (type === 'channel') {
    if (pts.length < 3) return false;
    const a = pts[0]; const b = pts[1]; const c = pts[2];
    const offX = c.x - a.x; const offY = c.y - a.y;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.moveTo(a.x + offX, a.y + offY); ctx.lineTo(b.x + offX, b.y + offY);
    ctx.stroke();
    return true;
  }
  if (type === 'regression') {
    if (pts.length < 2) return false;
    const sIdx = Math.min(pts[0]?.i || 0, pts[1]?.i || 0);
    const eIdx = Math.max(pts[0]?.i || 0, pts[1]?.i || 0);
    const seg = candles.slice(sIdx, eIdx + 1);
    if (seg.length <= 2) return false;
    const n = seg.length;
    let sx = 0; let sy = 0; let sxx = 0; let sxy = 0;
    seg.forEach((c, ii) => { sx += ii; sy += c.close; sxx += ii * ii; sxy += ii * c.close; });
    const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
    const inter = (sy - slope * sx) / n;
    const sd = Math.sqrt(seg.reduce((acc, c, ii) => acc + Math.pow(c.close - (inter + slope * ii), 2), 0) / n);
    const s = Number(geometry?.s) || 0;
    for (const m of [0, -1, 1]) {
      ctx.strokeStyle = col;
      ctx.setLineDash(m ? [4, 3] : []);
      ctx.beginPath();
      const xa = typeof geometry?.X === 'function' ? geometry.X(sIdx - s) : 0;
      const xb = typeof geometry?.X === 'function' ? geometry.X(eIdx - s) : 0;
      ctx.moveTo(xa, geometry.Y(inter + m * sd));
      ctx.lineTo(xb, geometry.Y(inter + slope * (n - 1) + m * sd));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return true;
  }
  if (type === 'flatChannel') {
    if (pts.length >= 3) {
      const a = pts[0]; const b = pts[1]; const c = pts[2];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, a.y);
      ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
      ctx.stroke();
    } else {
      line(ctx, 0, y1, chartW, y1);
      line(ctx, x1, y1, x2, y2);
    }
    return true;
  }
  if (type === 'disjoint') {
    if (pts.length < 4) return false;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
    ctx.moveTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
    return true;
  }
  if (type === 'pitchfork') {
    if (pts.length < 3) return false;
    const a = pts[0]; const b = pts[1]; const c = pts[2];
    const mx = (b.x + c.x) / 2; const my = (b.y + c.y) / 2;
    const sl = mx !== a.x ? (my - a.y) / (mx - a.x) : 0;
    const ex = mx >= a.x ? chartW : 0;
    const lx = mx >= a.x ? Math.min(chartW - 50, a.x + 4) : Math.max(4, a.x - 50);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y + sl * (ex - a.x));
    ctx.moveTo(b.x, b.y); ctx.lineTo(ex, b.y + sl * (ex - b.x));
    ctx.moveTo(c.x, c.y); ctx.lineTo(ex, c.y + sl * (ex - c.x));
    ctx.stroke();
    label(ctx, 'Median', lx, a.y + sl * (lx - a.x) - 4, col);
    return true;
  }
  if (type === 'harmonic' || type === 'hs' || type === 'elliott') {
    if (pts.length < 2) return false;
    ctx.beginPath();
    pts.forEach((pt, ii) => {
      if (ii === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    const labels = type === 'harmonic' ? ['X', 'A', 'B', 'C', 'D'] : type === 'hs' ? ['L', 'S', 'H', 'S', 'L'] : ['1', '2', '3', '4', '5', 'A', 'B', 'C'];
    labels.forEach((L, ii) => {
      if (pts[ii]) label(ctx, L, pts[ii].x + 4, pts[ii].y - 4, col);
    });
    return true;
  }
  if (type === 'cycle') {
    const span = Math.abs((pts[1]?.i || 0) - (pts[0]?.i || 0)) || 10;
    const s = Number(geometry?.s) || 0;
    for (let k = 0; k < 8; k += 1) {
      const xx = typeof geometry?.X === 'function' ? geometry.X((pts[0]?.i || 0) + k * span - s) : 0;
      ctx.strokeStyle = col;
      ctx.setLineDash([4, 3]);
      line(ctx, xx, 0, xx, chartH || 1000);
      ctx.setLineDash([]);
    }
    return true;
  }
  if (type === 'longPos' || type === 'shortPos') {
    if (pts.length < 3) return false;
    const entry = pts[0].p; const sl = pts[1].p; const tp = pts[2].p;
    const isLong = type === 'longPos';
    const risk = Math.abs(entry - sl);
    const reward = Math.abs(tp - entry);
    const rr = reward / (risk || 1);
    const yEntry = geometry.Y(entry); const ySl = geometry.Y(sl); const yTp = geometry.Y(tp);
    ctx.fillStyle = isLong ? 'rgba(8,153,129,0.25)' : 'rgba(242,54,69,0.25)';
    ctx.fillRect(0, Math.min(yTp, yEntry), chartW, Math.abs(yEntry - yTp));
    ctx.fillStyle = isLong ? 'rgba(242,54,69,0.25)' : 'rgba(8,153,129,0.25)';
    ctx.fillRect(0, Math.min(yEntry, ySl), chartW, Math.abs(ySl - yEntry));
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui';
    ctx.fillText((isLong ? 'LONG' : 'SHORT') + '  RR 1:' + rr.toFixed(2) + '  Entry ' + entry.toFixed(2) + '  SL ' + sl.toFixed(2) + '  TP ' + tp.toFixed(2), 8, yEntry - 6);
    for (const v of [entry, sl, tp]) {
      ctx.strokeStyle = col;
      line(ctx, 0, geometry.Y(v), chartW, geometry.Y(v));
    }
    return true;
  }
  if (type === 'barsPattern') {
    if (pts.length < 2) return false;
    const sIdx = Math.min(pts[0]?.i || 0, pts[1]?.i || 0);
    const eIdx = Math.max(pts[0]?.i || 0, pts[1]?.i || 0);
    const seg = candles.slice(sIdx, eIdx + 1);
    const s = Number(geometry?.s) || 0;
    seg.forEach((c, ii) => {
      const xx = typeof geometry?.X === 'function' ? geometry.X(eIdx + ii - s) : 0;
      if (xx > chartW) return;
      ctx.strokeStyle = col;
      line(ctx, xx, geometry.Y(c.high), xx, geometry.Y(c.low));
    });
    label(ctx, 'Bars Pattern (projected)', (typeof geometry?.X === 'function' ? geometry.X(eIdx - s) : 0) + 4, 14, col);
    return true;
  }
  if (type === 'ghost') {
    const n = Math.min(20, candles.length);
    const s = Number(geometry?.s) || 0;
    const viewEnd = Number(geometry?.e) || candles.length;
    for (let ii = 0; ii < n; ii += 1) {
      const c = candles[candles.length - n + ii];
      if (!c) continue;
      const xx = typeof geometry?.X === 'function' ? geometry.X(viewEnd - s + ii) : 0;
      if (xx > chartW) break;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.5;
      line(ctx, xx, geometry.Y(c.high), xx, geometry.Y(c.low));
      ctx.globalAlpha = 1;
    }
    return true;
  }
  if (type === 'anchoredVWAP') {
    const aIdx = pts[0]?.i || 0;
    let cumPV = 0; let cumV = 0;
    const s = Number(geometry?.s) || 0;
    candles.forEach((c, ii) => {
      if (ii < aIdx) return;
      const tp = (c.high + c.low + c.close) / 3;
      cumPV += tp * (c.volume || 1000);
      cumV += (c.volume || 1000);
      const vwap = cumPV / (cumV || 1);
      const xx = typeof geometry?.X === 'function' ? geometry.X(ii - s) : 0;
      if (ii >= s && ii < (Number(geometry?.e) || candles.length)) {
        ctx.fillStyle = col;
        ctx.fillRect(xx - 1, geometry.Y(vwap) - 1, 2, 2);
      }
    });
    label(ctx, 'Anchored VWAP from bar ' + aIdx, (typeof geometry?.X === 'function' ? geometry.X(Math.min(aIdx, (Number(geometry?.e) || 1) - 1) - s) : 0) + 4, 14, col);
    return true;
  }
  if (type === 'volumeProfile') {
    if (pts.length < 2) return false;
    const lo = Math.min(pts[0].p, pts[1].p);
    const hi = Math.max(pts[0].p, pts[1].p);
    const bins = 12;
    // Deterministic: aggregate real candle volume by close into bins.
    const vols = new Array(bins).fill(0);
    for (const c of candles) {
      if (c.close < lo || c.close > hi) continue;
      const b = Math.min(bins - 1, Math.max(0, Math.floor(((c.close - lo) / ((hi - lo) || 1)) * bins)));
      vols[b] += (c.volume || 0);
    }
    let maxV = Math.max(...vols);
    if (!maxV) maxV = 1;
    const yLo = geometry.Y(lo); const yHi = geometry.Y(hi);
    for (let b = 0; b < bins; b += 1) {
      const bp = lo + ((hi - lo) * b) / bins;
      const wBar = (vols[b] / maxV) * Math.max(40, chartW * 0.4);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(0, geometry.Y(bp + (hi - lo) / bins), wBar, (yLo - yHi) / bins);
      ctx.globalAlpha = 1;
    }
    label(ctx, 'Volume Profile (range)', 8, 14, col);
    return true;
  }
  if (type === 'polyline') {
    if (pts.length < 2) return false;
    ctx.beginPath();
    pts.forEach((pt, ii) => { if (ii === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
    ctx.stroke();
    return true;
  }
  if (type === 'path' || type === 'curve') {
    if (pts.length < 3) return false;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
    ctx.stroke();
    return true;
  }
  if (type === 'arc') {
    if (pts.length < 2) return false;
    ctx.beginPath();
    ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(x2 - x1, y2 - y1) / 2, 0, Math.PI);
    ctx.stroke();
    return true;
  }
  if (type === 'brush' || type === 'highlighter') {
    if (pts.length < 2) return false;
    ctx.strokeStyle = col;
    ctx.lineWidth = type === 'highlighter' ? 10 : w;
    ctx.globalAlpha = type === 'highlighter' ? 0.35 : 1;
    ctx.beginPath();
    pts.forEach((pt, ii) => { if (ii === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = w;
    return true;
  }
  if (type === 'arrow' || type === 'arrowMark') {
    line(ctx, x1, y1, x2, y2);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 12 * Math.cos(ang - 0.4), y2 - 12 * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - 12 * Math.cos(ang + 0.4), y2 - 12 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
    return true;
  }
  if (type === 'dot') {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x1, y1, 4, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }
  if (type === 'arrowCursor') {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 10); ctx.lineTo(x1 + 6, y1 + 6); ctx.lineTo(x1, y1 + 2); ctx.lineTo(x1 - 6, y1 + 6);
    ctx.closePath();
    ctx.fill();
    return true;
  }
  if (type === 'demo') {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x1, y1, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x1, y1, 3, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }
  if (type === 'text') {
    ctx.fillStyle = col;
    ctx.font = 'bold 12px system-ui';
    ctx.fillText(d.text || '', x1, y1);
    return true;
  }
  if (type === 'priceNote') {
    ctx.setLineDash([6, 4]);
    line(ctx, 0, y1, chartW, y1);
    ctx.setLineDash([]);
    ctx.fillStyle = col;
    ctx.fillRect(chartW - 110, y1 - 10, 110, 18);
    ctx.fillStyle = '#fff';
    ctx.fillText((d.text || 'Note') + ' ' + (pts[0]?.p || 0).toFixed(2), chartW - 105, y1 + 3);
    return true;
  }
  if (type === 'pin') {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x1, y1 - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x1 - 6, y1 - 12); ctx.lineTo(x1 + 6, y1 - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('Pin ' + (d.text || ''), x1 + 10, y1 - 10);
    return true;
  }
  if (type === 'callout') {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(x1, y1 - 30, 160, 28);
    ctx.fillStyle = '#fff';
    ctx.font = '11px system-ui';
    ctx.fillText(d.text || 'Callout', x1 + 6, y1 - 12);
    ctx.strokeStyle = col;
    line(ctx, x1 + 10, y1 - 2, x2, y2);
    return true;
  }
  if (type === 'tableDraw') {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(x1, y1, 180, 70);
    ctx.fillStyle = '#fff';
    ctx.font = '11px system-ui';
    ctx.fillText(d.text || 'Table: Entry / SL / TP', x1 + 8, y1 + 16);
    ctx.fillText('RR 1:2  •  TP1 60  TP2 80', x1 + 8, y1 + 34);
    ctx.fillText('SL 30-35  •  Risk 1%', x1 + 8, y1 + 52);
    return true;
  }
  if (type === 'emoji') {
    ctx.font = '22px system-ui';
    ctx.fillText(d.text || '😀', x1, y1);
    return true;
  }
  // Unknown type: fall back to a plain segment so it is never invisible.
  line(ctx, x1, y1, x2, y2);
  return true;
}

function drawHandles(ctx, d, xy, selected) {
  if (!selected) return;
  const pts = xy.points;
  for (let hi = 0; hi < pts.length; hi += 1) {
    const h = pts[hi];
    ctx.fillStyle = hi === 0 ? '#2962ff' : '#fff';
    ctx.strokeStyle = '#2962ff';
    ctx.fillRect(h.x - 5, h.y - 5, 10, 10);
    ctx.strokeRect(h.x - 5, h.y - 5, 10, 10);
  }
  // Selected drawing prints its REAL type (old v26).
  ctx.font = 'bold 10px system-ui';
  const tl = String(d.type || '').toUpperCase();
  let tw = tl.length * 7 + 10;
  if (typeof ctx.measureText === 'function') {
    try { tw = ctx.measureText(tl).width + 10; } catch (e) { /* keep estimate */ }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(xy.x1 + 8, xy.y1 - 22, tw, 15);
  ctx.fillStyle = '#fff';
  ctx.fillText(tl, xy.x1 + 13, xy.y1 - 11);
}

// Draw all drawings in order. Returns true when at least one was painted.
export function drawDrawings(ctx, geometry, drawings, opts) {
  if (!ctx || !geometry) return false;
  if (opts?.hideDrawings === true) return false;
  const list = Array.isArray(drawings) ? drawings : [];
  if (!list.length) return false;
  const candles = Array.isArray(opts?.candles) ? opts.candles : [];
  const tf = resolveTfSeconds(opts?.tfSecondsValue, opts?.timeframe);
  const selectedIndex = isNum(opts?.selectedIndex) ? opts.selectedIndex : -1;
  const selectedId = opts?.selectedId || null;
  let painted = false;
  for (let di = 0; di < list.length; di += 1) {
    const d = list[di];
    if (!d || d.hidden === true) continue;
    if (!isDrawingVisible(d, opts?.timeframe)) continue;
    const xy = drawingXY(d, geometry, candles, tf);
    if (!xy.points.length) continue;
    const isSel = di === selectedIndex || (selectedId && d.id === selectedId);
    const drew = drawOne(ctx, d, xy, geometry, candles, tf);
    if (drew) painted = true;
    ctx.setLineDash([]);
    if (isSel) drawHandles(ctx, d, xy, true);
    ctx.setLineDash([]);
  }
  return painted;
}

export function drawDrawingHandles(ctx, geometry, drawing, opts) {
  if (!ctx || !geometry || !drawing) return false;
  const candles = Array.isArray(opts?.candles) ? opts.candles : [];
  const tf = resolveTfSeconds(opts?.tfSecondsValue, opts?.timeframe);
  const xy = drawingXY(drawing, geometry, candles, tf);
  if (!xy.points.length) return false;
  drawHandles(ctx, drawing, xy, true);
  return true;
}

// Rubber-band preview: dashed P1 -> cursor. Ray extends in the aimed
// direction (same math as the real ray). Returns false when nothing
// to preview (no from/to, or degenerate ray).
export function drawDrawingPreview(ctx, geometry, preview) {
  if (!ctx || !geometry || !preview) return false;
  const chartW = Number(geometry?.chartW) || 0;
  const chartH = Number(geometry?.chartH) || 0;
  const from = preview.from;
  const to = preview.to;
  if (!from || !to) return false;
  const x1 = Number(from.x) || 0; const y1 = Number(from.y) || 0;
  const x2 = Number(to.x) || 0; const y2 = Number(to.y) || 0;
  const type = preview.type || 'trend';
  const col = preview.color || DEFAULT_DRAWING_STYLE.color;
  const w = isNum(preview.width) ? preview.width : DEFAULT_DRAWING_STYLE.width;
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  if (type === 'ray') {
    if (x1 === x2 && y1 === y2) { ctx.setLineDash([]); return false; }
    if (x2 > x1) { ctx.moveTo(x1, y1); ctx.lineTo(chartW, y1 + ((y2 - y1) * (chartW - x1)) / (x2 - x1)); }
    else if (x2 < x1) { ctx.moveTo(x1, y1); ctx.lineTo(0, y1 + ((y2 - y1) * (0 - x1)) / (x2 - x1)); }
    else { ctx.moveTo(x1, y1); ctx.lineTo(x1, y2 > y1 ? chartH : 0); }
  } else {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  return true;
}

export default drawDrawings;
