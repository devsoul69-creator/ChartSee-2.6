// ChartSee src/chart/coords.js RW1-2026-12-12
// Owner: coords. Index <-> time + pointer -> chart coords. Defined at TOP, never after another function.
// Pure: takes candles + geometry snapshot as inputs. Never writes scale, never calls heal.
console.log('ChartSee src/chart/coords.js RW1-2026-12-12 LOADED');

// Timeframe -> bar length in seconds. MYT everywhere, bar time is epoch seconds.
export const TF_SECONDS = Object.freeze({
  M1: 60, M2: 120, M3: 180, M4: 240, M5: 300, M6: 360, M8: 480, M10: 600, M12: 720,
  M15: 900, M20: 1200, M30: 1800, M45: 2700,
  H1: 3600, H2: 7200, H3: 10800, H4: 14400, H6: 21600, H8: 28800, H12: 43200,
  D1: 86400, W1: 604800, MN1: 2592000,
});

export function tfSeconds(tfLabel) {
  const key = String(tfLabel || 'M15').toUpperCase();
  if (Object.prototype.hasOwnProperty.call(TF_SECONDS, key)) return TF_SECONDS[key];
  // Tolerate labels like "15M" or "15m" by normalising to M15 shape.
  const m = key.match(/^(\d+)\s*([MHDW]|MN)$/);
  if (m) {
    const rebuilt = m[2] + m[1];
    if (Object.prototype.hasOwnProperty.call(TF_SECONDS, rebuilt)) return TF_SECONDS[rebuilt];
    if (m[2] === 'M') return Number(m[1]) * 60;
    if (m[2] === 'H') return Number(m[1]) * 3600;
    if (m[2] === 'D') return Number(m[1]) * 86400;
  }
  return 900;
}

// Index -> time. Fractional index interpolates between bars. Extrapolates beyond ends with tf seconds.
export function indexToTime(candles, index, tfSecondsValue) {
  if (!Array.isArray(candles) || !candles.length) return 0;
  if (index === null || index === undefined || !Number.isFinite(Number(index))) return 0;
  const i = Number(index);
  const ts = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0)
    ? tfSecondsValue : 900;
  const n = candles.length;
  const first = candles[0];
  const last = candles[n - 1];
  if (!first || !Number.isFinite(first.time) || !last || !Number.isFinite(last.time)) return 0;
  if (i <= 0) return first.time + i * ts;
  if (i >= n - 1) return last.time + (i - (n - 1)) * ts;
  const lo = Math.floor(i);
  const frac = i - lo;
  const t0 = candles[lo].time;
  const t1 = candles[lo + 1].time;
  if (!Number.isFinite(t0) || !Number.isFinite(t1)) return first.time + i * ts;
  return t0 + frac * (t1 - t0);
}

// Time -> index. Fractional index interpolates inside the bar. Binary search, no linear scan.
export function timeToIndex(candles, time, tfSecondsValue) {
  if (!Array.isArray(candles) || !candles.length) return 0;
  if (time === null || time === undefined || !Number.isFinite(Number(time))) return 0;
  const t = Number(time);
  const ts = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0)
    ? tfSecondsValue : 900;
  const n = candles.length;
  const first = candles[0];
  const last = candles[n - 1];
  if (!first || !Number.isFinite(first.time) || !last || !Number.isFinite(last.time)) return 0;
  if (t <= first.time) return (t - first.time) / ts;
  if (t >= last.time) return (n - 1) + (t - last.time) / ts;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time <= t) lo = mid;
    else hi = mid;
  }
  const t0 = candles[lo].time;
  const t1 = candles[hi].time;
  const span = t1 - t0;
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || span <= 0) return lo;
  return lo + (t - t0) / Math.max(1, span);
}

// Pointer event -> chart coords. Pure: caller passes rect + geometry snapshot, no DOM read here.
// magnetMode: 'off' | 'weak' | 'strong'. Weak snaps only within 8px, strong always snaps to nearest OHLC.
export function chartCoords(input) {
  const clientX = Number(input?.clientX) || 0;
  const clientY = Number(input?.clientY) || 0;
  const rect = input?.rect || {};
  const rectLeft = Number(rect.left) || 0;
  const rectTop = Number(rect.top) || 0;
  const x = clientX - rectLeft;
  const y = clientY - rectTop;
  const geometry = input?.geometry || null;
  const candles = Array.isArray(input?.candles) ? input.candles : [];
  if (!geometry || !candles.length) {
    return { idx: 0, i: 0, t: 0, price: 0, x, y };
  }
  const chartW = Number(geometry.chartW) || 0;
  const denom = Number(geometry.denom) || Number(geometry.vis?.length) || 1;
  const s = Number(geometry.s) || 0;
  const tfSecondsValue = (typeof input?.tfSecondsValue === 'number' && Number.isFinite(input.tfSecondsValue))
    ? input.tfSecondsValue : 900;

  // X uses zoom span (denom), not vis.length, so bar width stays constant in replay / zoom.
  let idx = Math.floor((x - 2) / Math.max(1, chartW - 4) * denom) + s;
  idx = Math.max(0, Math.min(candles.length - 1, idx));

  let price = 0;
  if (typeof geometry.invertY === 'function') {
    price = geometry.invertY(y);
  } else if (typeof geometry.yToPrice === 'function') {
    price = geometry.yToPrice(y);
  } else if (Number.isFinite(geometry.lo) && Number.isFinite(geometry.hi) && Number.isFinite(geometry.chartH)) {
    price = geometry.hi - (y / Math.max(1, geometry.chartH)) * (geometry.hi - geometry.lo);
  }

  const magnetMode = input?.magnetMode || 'off';
  if (magnetMode !== 'off' && candles[idx]) {
    const c = candles[idx];
    const opts = [c.high, c.low, c.open, c.close].filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (opts.length) {
      let best = opts[0];
      for (const v of opts) {
        if (Math.abs(v - price) < Math.abs(best - price)) best = v;
      }
      let snapPx = Infinity;
      if (typeof geometry.Y === 'function' && Number.isFinite(geometry.lo) && Number.isFinite(geometry.hi)) {
        snapPx = Math.abs(geometry.Y(best) - y);
      }
      if (magnetMode === 'strong' || snapPx < 8) price = best;
    }
  }

  return { idx, i: idx, t: indexToTime(candles, idx, tfSecondsValue), price, x, y };
}

export default chartCoords;
