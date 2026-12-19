// ChartSee src/utils/format.js RW1-2026-12-12
// Owner: format. Price / volume / time formatting. Pure, no DOM, no storage.
console.log('ChartSee src/utils/format.js RW1-2026-12-12 LOADED');

export function formatPrice(value, precision) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '—';
  const p = (typeof precision === 'number' && Number.isFinite(precision)) ? Math.max(0, Math.min(8, Math.floor(precision))) : 2;
  return v.toFixed(p);
}

export function formatNumber(value, decimals) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '—';
  const d = (typeof decimals === 'number' && Number.isFinite(decimals)) ? Math.max(0, Math.min(8, Math.floor(decimals))) : 2;
  return v.toFixed(d);
}

export function formatVolume(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (abs >= 1e3) return (v / 1e3).toFixed(2) + 'K';
  return String(v);
}

export function formatPercent(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return sign + (v * 100).toFixed(2) + '%';
}

// Change from open to close as { abs, pct } in plain numbers, caller formats.
export function changeParts(open, close) {
  const o = Number(open);
  const c = Number(close);
  if (!Number.isFinite(o) || !Number.isFinite(c) || o === 0) return { abs: 0, pct: 0 };
  const abs = c - o;
  return { abs, pct: abs / o };
}

export function formatChange(open, close, precision) {
  const { abs, pct } = changeParts(open, close);
  const p = (typeof precision === 'number' && Number.isFinite(precision)) ? precision : 2;
  const sign = abs > 0 ? '+' : '';
  return `${sign}${abs.toFixed(p)} (${sign}${(pct * 100).toFixed(2)}%)`;
}

// Seconds -> MM:SS or HH:MM:SS. -1 means do not show.
export function formatCountdown(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s < 0) return '—';
  const total = Math.floor(s);
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hh > 0) return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
  return `${pad(mm)}:${pad(ss)}`;
}

export function formatSymbol(symbol) {
  if (typeof symbol !== 'string') return '';
  return symbol.trim().toUpperCase();
}

export function formatTimeframe(tf) {
  const s = String(tf || 'M15').toUpperCase();
  const m = s.match(/^M(\d+)$/);
  if (m) return `${m[1]}m`;
  const h = s.match(/^H(\d+)$/);
  if (h) return `${h[1]}h`;
  const d = s.match(/^D(\d+)$/);
  if (d) return `${d[1]}d`;
  const w = s.match(/^W(\d+)$/);
  if (w) return `${w[1]}w`;
  return s;
}

export default formatPrice;
