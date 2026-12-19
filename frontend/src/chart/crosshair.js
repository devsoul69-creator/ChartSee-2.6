// ChartSee src/chart/crosshair.js RW1-2026-12-12
// Owner: crosshair. Pointer -> coords + crosshair drawing. Pure calc, drawing only. Never writes scale, never heals, never fetches.
console.log('ChartSee src/chart/crosshair.js RW1-2026-12-12 LOADED');

import { chartCoords, indexToTime } from './coords.js';
import { formatPrice } from '../utils/format.js';
import { formatBarTime } from '../utils/time.js';

export const DEFAULT_CROSSHAIR_SETTINGS = Object.freeze({
  precision: 2,
  axisSize: 12,
  axisText: '#8A93A6',
  lineColor: 'rgba(138,147,166,.5)',
  labelBg: 'rgba(11,14,20,.9)',
  labelText: '#0B0E11',
});

// Calc: pointer -> bar + price + time. Magnet already handled inside chartCoords.
export function calcCrosshair(input) {
  const geometry = input?.geometry || null;
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  if (!geometry || !candles.length) {
    return { visible: false, idx: 0, i: 0, t: 0, price: 0, snappedPrice: 0, x: 0, y: 0, candle: null, timeLabel: '', priceText: '' };
  }
  const tfSecondsValue = (typeof input?.tfSecondsValue === 'number' && Number.isFinite(input.tfSecondsValue))
    ? input.tfSecondsValue : 900;
  const magnetMode = input?.magnetMode || 'off';
  const tfLabel = input?.tfLabel || 'M15';
  const precision = (typeof input?.precision === 'number' && Number.isFinite(input.precision)) ? input.precision : 2;
  const base = chartCoords({
    clientX: Number(input?.clientX) || 0,
    clientY: Number(input?.clientY) || 0,
    rect: input?.rect || { left: 0, top: 0 },
    geometry,
    candles,
    tfSecondsValue,
    magnetMode,
  });
  const idx = Number(base.idx) || 0;
  const candle = candles[idx] || null;
  const price = Number(base.price) || 0;
  const t = indexToTime(candles, idx, tfSecondsValue);
  const x = typeof geometry.indexToX === 'function' ? geometry.indexToX(idx) : base.x;
  const y = typeof geometry.Y === 'function' ? geometry.Y(price) : base.y;
  return {
    visible: true,
    idx, i: idx, t, price, snappedPrice: price,
    x, y,
    candle,
    timeLabel: formatBarTime(t * 1000, tfLabel),
    priceText: formatPrice(price, precision),
  };
}

// Info: price + time + OHLC text for status line / tooltip.
export function formatCrosshairInfo(crosshair, settings, tfLabel) {
  if (!crosshair || crosshair.visible !== true) return { priceText: '', timeText: '', ohlcText: '' };
  const precision = (typeof settings?.precision === 'number' && Number.isFinite(settings.precision)) ? settings.precision : 2;
  const c = crosshair.candle || null;
  const priceText = crosshair.priceText || formatPrice(crosshair.price, precision);
  const timeText = crosshair.timeLabel || formatBarTime((Number(crosshair.t) || 0) * 1000, tfLabel || 'M15');
  let ohlcText = '';
  if (c) {
    ohlcText = `O ${formatPrice(c.open, precision)} H ${formatPrice(c.high, precision)} L ${formatPrice(c.low, precision)} C ${formatPrice(c.close, precision)}`;
  }
  return { priceText, timeText, ohlcText };
}

// Draw: vertical + horizontal lines + price label on price axis + time label on time axis.
export function drawCrosshair(ctx, geometry, crosshair, settings) {
  if (!ctx || !geometry || !crosshair || crosshair.visible !== true) return false;
  const s = { ...DEFAULT_CROSSHAIR_SETTINGS, ...(settings || {}) };
  const chartW = Number(geometry.chartW) || 0;
  const chartH = Number(geometry.chartH) || 0;
  const priceW = Number(geometry.priceW) || 0;
  const timeH = Number(geometry.timeH) || 0;
  const fullH = Number(geometry.fullH) || 0;
  const x = Number(crosshair.x) || 0;
  const y = Number(crosshair.y) || 0;
  ctx.strokeStyle = s.lineColor;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, chartH);
  ctx.moveTo(0, y);
  ctx.lineTo(chartW, y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Price label on price axis
  const priceText = crosshair.priceText || formatPrice(crosshair.price, s.precision);
  ctx.fillStyle = s.labelBg;
  ctx.fillRect(chartW, y - 9, priceW, 18);
  ctx.fillStyle = s.axisText;
  ctx.font = `${Number(s.axisSize) || 12}px system-ui`;
  ctx.fillText(priceText, chartW + 7, y + 4);
  // Time label on time axis, only when price chart owns it
  if (geometry.hasPanes !== true && timeH > 0) {
    const timeText = crosshair.timeLabel || '';
    const w = Math.max(80, timeText.length * 7 + 16);
    const lx = Math.max(0, Math.min(chartW - w, x - w / 2));
    ctx.fillStyle = s.labelBg;
    ctx.fillRect(lx, chartH, w, timeH);
    ctx.fillStyle = s.axisText;
    ctx.fillText(timeText, lx + 8, fullH - 5);
  }
  return true;
}

export default calcCrosshair;
