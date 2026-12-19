// ChartSee src/chart/render.js RW1-2026-12-12
// Owner: render. Canvas drawing only. Takes geometry snapshot + candles + settings, never writes scale, never heals, never fetches, never touches store.
console.log('ChartSee src/chart/render.js RW1-2026-12-12 LOADED');

import { formatPrice } from '../utils/format.js';
import { formatBarTime } from '../utils/time.js';

export const DEFAULT_RENDER_SETTINGS = Object.freeze({
  bg: '#0B0E11',
  up: '#2BD598',
  down: '#F6465D',
  borderOn: true,
  borderUp: '#2BD598',
  borderDown: '#F6465D',
  wickOn: true,
  wickUp: '#2BD598',
  wickDown: '#F6465D',
  grid: true,
  gridV: true,
  gridH: true,
  precision: 2,
  axisText: '#8A93A6',
  axisSize: 12,
  axisLine: 'rgba(37,44,58,.8)',
  chartType: 'candles',
  lastPrice: true,
});

function mergeSettings(settings) {
  if (!settings || typeof settings !== 'object') return { ...DEFAULT_RENDER_SETTINGS };
  return { ...DEFAULT_RENDER_SETTINGS, ...settings };
}

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

// Nice step: 1 / 2 / 5 / 10 x power of 10. Same idea as price axis in reference.
export function niceStep(range, targetCount) {
  const r = Number(range);
  if (!(r > 0) || !Number.isFinite(r)) return 1;
  const target = Math.max(1, Number(targetCount) || 8);
  const raw = r / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let step = 10;
  if (norm < 1.5) step = 1;
  else if (norm < 3.5) step = 2;
  else if (norm < 7.5) step = 5;
  return step * mag;
}

export function priceTicks(lo, hi, targetCount) {
  const low = Number(lo);
  const high = Number(hi);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return [];
  const step = niceStep(high - low, targetCount);
  if (!(step > 0)) return [];
  const out = [];
  const start = Math.ceil(low / step) * step;
  for (let v = start; v <= high + step * 0.5; v += step) {
    const rounded = Math.round(v / step) * step;
    if (rounded >= low - step * 0.01 && rounded <= high + step * 0.01) out.push(rounded);
    if (out.length > 50) break;
  }
  if (out.length < 2) return [low, high];
  return out;
}

// Time ticks: evenly spaced bars, calendar label by TF. Caller draws them.
export function timeTicks(vis, geometry, tfLabel) {
  if (!Array.isArray(vis) || !vis.length || !geometry) return [];
  const step = Math.max(1, Math.floor(vis.length / 6));
  const out = [];
  for (let i = 0; i < vis.length; i += step) {
    const bar = vis[i];
    if (!bar || !isFiniteNumber(bar.time)) continue;
    const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
    out.push({ idx: i, x, label: formatBarTime(bar.time * 1000, tfLabel), time: bar.time });
  }
  return out;
}

export function drawBackground(ctx, geometry, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  const fullW = Number(geometry.fullW) || 0;
  const fullH = Number(geometry.fullH) || 0;
  if (!fullW || !fullH) return false;
  ctx.fillStyle = s.bg;
  ctx.fillRect(0, 0, fullW, fullH);
  return true;
}

export function drawGrid(ctx, geometry, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  if (s.grid === false) return false;
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  if (!chartW || !chartH) return false;
  const ticks = priceTicks(geometry.lo, geometry.hi, 5);
  ctx.strokeStyle = 'rgba(120,130,150,.10)';
  ctx.lineWidth = 1;
  if (s.gridH !== false) {
    for (const v of ticks) {
      const y = typeof geometry.Y === 'function' ? geometry.Y(v) : 0;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(chartW, y);
      ctx.stroke();
    }
  }
  if (s.gridV !== false) {
    const vis = geometry.vis || [];
    const step = Math.max(1, Math.floor(vis.length / 6));
    for (let i = 0; i < vis.length; i += step) {
      const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, chartH);
      ctx.stroke();
    }
  }
  return true;
}

function drawCandlesType(ctx, geometry, settings) {
  const s = mergeSettings(settings);
  const vis = geometry.vis || [];
  const chartW = Number(geometry.chartW) || 0;
  const denom = Number(geometry.denom) || vis.length || 1;
  const bw = Math.max(2, (chartW / (denom || 1)) * 0.7);
  for (let i = 0; i < vis.length; i += 1) {
    const k = vis[i];
    if (!k) continue;
    const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
    const up = k.close >= k.open;
    const body = up ? s.up : s.down;
    const wick = up ? s.wickUp : s.wickDown;
    const border = up ? s.borderUp : s.borderDown;
    if (s.wickOn !== false) {
      ctx.strokeStyle = wick;
      ctx.beginPath();
      ctx.moveTo(x, geometry.Y(k.high));
      ctx.lineTo(x, geometry.Y(k.low));
      ctx.stroke();
    }
    const yTop = geometry.Y(Math.max(k.open, k.close));
    const h = Math.max(1.5, Math.abs(geometry.Y(k.open) - geometry.Y(k.close)));
    ctx.fillStyle = body;
    ctx.fillRect(x - bw / 2, yTop, bw, h);
    if (s.borderOn !== false) {
      ctx.strokeStyle = border;
      ctx.strokeRect(x - bw / 2, yTop, bw, h);
    }
  }
  return true;
}

function drawBarsType(ctx, geometry, settings) {
  const s = mergeSettings(settings);
  const vis = geometry.vis || [];
  const chartW = Number(geometry.chartW) || 0;
  const denom = Number(geometry.denom) || vis.length || 1;
  const bw = Math.max(4, (chartW / (denom || 1)) * 0.7);
  for (let i = 0; i < vis.length; i += 1) {
    const k = vis[i];
    if (!k) continue;
    const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
    const col = k.close >= k.open ? s.up : s.down;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - bw / 2, geometry.Y(k.open));
    ctx.lineTo(x, geometry.Y(k.open));
    ctx.moveTo(x, geometry.Y(k.high));
    ctx.lineTo(x, geometry.Y(k.low));
    ctx.moveTo(x, geometry.Y(k.close));
    ctx.lineTo(x + bw / 2, geometry.Y(k.close));
    ctx.stroke();
  }
  return true;
}

function drawLineAreaType(ctx, geometry, settings) {
  const s = mergeSettings(settings);
  const vis = geometry.vis || [];
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  if (!vis.length) return false;
  ctx.strokeStyle = '#2962FF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  vis.forEach((k, i) => {
    const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
    const y = geometry.Y(k.close);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  if (s.chartType === 'area') {
    ctx.lineTo(typeof geometry.X === 'function' ? geometry.X(vis.length - 1) : chartW, chartH);
    ctx.lineTo(typeof geometry.X === 'function' ? geometry.X(0) : 0, chartH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(41,98,255,.12)';
    ctx.fill();
  }
  return true;
}

function drawHeikinType(ctx, geometry, settings) {
  const s = mergeSettings(settings);
  const vis = geometry.vis || [];
  const chartW = Number(geometry.chartW) || 0;
  const denom = Number(geometry.denom) || vis.length || 1;
  const bw = Math.max(2, (chartW / (denom || 1)) * 0.7);
  let prev = null;
  for (let i = 0; i < vis.length; i += 1) {
    const k = vis[i];
    if (!k) continue;
    const hc = (k.open + k.high + k.low + k.close) / 4;
    const ho = prev ? (prev.open + prev.close) / 2 : k.open;
    const hh = Math.max(k.high, ho, hc);
    const ll = Math.min(k.low, ho, hc);
    const up = hc >= ho;
    const body = up ? s.up : s.down;
    const x = typeof geometry.X === 'function' ? geometry.X(i) : 0;
    ctx.strokeStyle = body;
    ctx.beginPath();
    ctx.moveTo(x, geometry.Y(hh));
    ctx.lineTo(x, geometry.Y(ll));
    ctx.stroke();
    const yTop = geometry.Y(Math.max(ho, hc));
    const h = Math.max(1.5, Math.abs(geometry.Y(ho) - geometry.Y(hc)));
    ctx.fillStyle = body;
    ctx.fillRect(x - bw / 2, yTop, bw, h);
    prev = { open: ho, close: hc };
  }
  return true;
}

export function drawCandles(ctx, geometry, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  const vis = geometry.vis || [];
  if (!vis.length) return false;
  if (s.chartType === 'bars') return drawBarsType(ctx, geometry, s);
  if (s.chartType === 'line' || s.chartType === 'area') return drawLineAreaType(ctx, geometry, s);
  if (s.chartType === 'heikin') return drawHeikinType(ctx, geometry, s);
  return drawCandlesType(ctx, geometry, s);
}

export function drawPriceAxis(ctx, geometry, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  const priceW = Number(geometry.priceW) || 0;
  if (!chartW || !chartH || !priceW) return false;
  ctx.fillStyle = 'rgba(11,14,20,.72)';
  ctx.fillRect(chartW, 0, priceW, chartH);
  ctx.strokeStyle = s.axisLine;
  ctx.beginPath();
  ctx.moveTo(chartW, 0);
  ctx.lineTo(chartW, chartH);
  ctx.stroke();
  const ticks = priceTicks(geometry.lo, geometry.hi, 5);
  ctx.font = `${Number(s.axisSize) || 12}px system-ui`;
  ctx.fillStyle = s.axisText;
  for (const v of ticks) {
    const y = typeof geometry.Y === 'function' ? geometry.Y(v) : 0;
    ctx.fillText(formatPrice(v, s.precision), chartW + 7, y + 3);
  }
  ctx.strokeStyle = s.axisLine;
  ctx.beginPath();
  ctx.moveTo(0, chartH);
  ctx.lineTo(chartW, chartH);
  ctx.stroke();
  return true;
}

export function drawTimeAxis(ctx, geometry, tfLabel, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  if (geometry.hasPanes === true) return false;
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  const timeH = Number(geometry.timeH) || 0;
  const fullH = Number(geometry.fullH) || 0;
  if (!chartW || !timeH) return false;
  ctx.fillStyle = s.bg;
  ctx.fillRect(0, chartH, chartW, timeH);
  ctx.strokeStyle = s.axisLine;
  ctx.beginPath();
  ctx.moveTo(0, chartH);
  ctx.lineTo(chartW, chartH);
  ctx.stroke();
  const ticks = timeTicks(geometry.vis || [], geometry, tfLabel);
  ctx.font = `${Number(s.axisSize) || 12}px system-ui`;
  ctx.fillStyle = s.axisText;
  for (const tk of ticks) {
    ctx.fillText(tk.label, tk.x, fullH - 5);
  }
  return true;
}

export function drawLastPrice(ctx, geometry, settings) {
  if (!ctx || !geometry) return false;
  const s = mergeSettings(settings);
  if (s.lastPrice === false) return false;
  const vis = geometry.vis || [];
  if (!vis.length) return false;
  const last = vis[vis.length - 1];
  if (!last || !isFiniteNumber(last.close)) return false;
  const chartW = Number(geometry.chartW) || 0;
  const priceW = Number(geometry.priceW) || 0;
  const y = typeof geometry.Y === 'function' ? geometry.Y(last.close) : 0;
  const up = vis.length > 1 ? last.close >= vis[vis.length - 2].close : last.close >= last.open;
  const col = up ? s.up : s.down;
  ctx.strokeStyle = col;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(chartW, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = col;
  ctx.fillRect(chartW, y - 9, priceW, 18);
  ctx.fillStyle = '#0B0E11';
  ctx.font = `${Number(s.axisSize) || 12}px system-ui`;
  ctx.fillText(formatPrice(last.close, s.precision), chartW + 7, y + 4);
  return true;
}

export function drawReplayShade(ctx, geometry, replay) {
  if (!ctx || !geometry) return false;
  if (!replay || replay.mode !== true) return false;
  const vis = geometry.vis || [];
  const denom = Number(geometry.denom) || vis.length || 1;
  if (vis.length >= denom) return false;
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  const x = typeof geometry.X === 'function' ? geometry.X(vis.length) : chartW;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x, 0, Math.max(0, chartW - x), chartH);
  ctx.strokeStyle = 'rgba(245,197,24,0.6)';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, chartH);
  ctx.stroke();
  ctx.setLineDash([]);
  return true;
}

// Main entry: draws price chart in order. Returns true when drawn, false when no geometry.
export function renderChart(input) {
  const ctx = input?.ctx || null;
  const geometry = input?.geometry || null;
  if (!ctx || !geometry) return false;
  const settings = mergeSettings(input?.settings);
  const tfLabel = input?.tfLabel || 'M15';
  const replay = input?.replay || { mode: false };
  drawBackground(ctx, geometry, settings);
  drawGrid(ctx, geometry, settings);
  drawCandles(ctx, geometry, settings);
  drawReplayShade(ctx, geometry, replay);
  drawPriceAxis(ctx, geometry, settings);
  drawTimeAxis(ctx, geometry, tfLabel, settings);
  drawLastPrice(ctx, geometry, settings);
  return true;
}

export default renderChart;
