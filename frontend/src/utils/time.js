// ChartSee src/utils/time.js RW1-2026-12-12
// Owner: time. MYT UTC+8 everywhere, bar time helpers. Pure, no DOM, no storage.
console.log('ChartSee src/utils/time.js RW1-2026-12-12 LOADED');

export const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
export const MYT_OFFSET_HOURS = 8;

// Current instant in ms. MYT is a display offset, not a different instant.
export function nowMs() {
  return Date.now();
}

// Break a timestamp into MYT parts using UTC maths + offset. No locale dependence.
export function toMYTParts(timestampMs) {
  const t = Number(timestampMs);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t + MYT_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    yearStr: String(d.getUTCFullYear()),
    monthStr: pad(d.getUTCMonth() + 1),
    dayStr: pad(d.getUTCDate()),
    hourStr: pad(d.getUTCHours()),
    minuteStr: pad(d.getUTCMinutes()),
    secondStr: pad(d.getUTCSeconds()),
  };
}

export function formatMYT(timestampMs, options) {
  const p = toMYTParts(timestampMs);
  if (!p) return '—';
  const withDate = options?.withDate !== false;
  const withSeconds = options?.withSeconds === true;
  const datePart = `${p.yearStr}-${p.monthStr}-${p.dayStr}`;
  const timePart = withSeconds
    ? `${p.hourStr}:${p.minuteStr}:${p.secondStr}`
    : `${p.hourStr}:${p.minuteStr}`;
  if (withDate) return `${datePart} ${timePart}`;
  return timePart;
}

export function formatMYTDate(timestampMs) {
  const p = toMYTParts(timestampMs);
  if (!p) return '—';
  return `${p.yearStr}-${p.monthStr}-${p.dayStr}`;
}

export function formatMYTTime(timestampMs, withSeconds) {
  const p = toMYTParts(timestampMs);
  if (!p) return '—';
  if (withSeconds) return `${p.hourStr}:${p.minuteStr}:${p.secondStr}`;
  return `${p.hourStr}:${p.minuteStr}`;
}

// Bar label by timeframe: intraday shows HH:MM, daily shows MMM D, weekly shows MMM D.
export function formatBarTime(timestampMs, tfLabel) {
  const p = toMYTParts(timestampMs);
  if (!p) return '—';
  const tf = String(tfLabel || 'M15').toUpperCase();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (tf.startsWith('D') || tf.startsWith('W') || tf === 'MN1') {
    const monthName = months[(p.month - 1) % 12] || '';
    return `${monthName} ${p.day}`;
  }
  return `${p.hourStr}:${p.minuteStr}`;
}

// Floor a timestamp to its bar start for a given bar length in seconds.
export function getBarStart(timestampSec, tfSecondsValue) {
  const t = Number(timestampSec);
  const sec = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0)
    ? tfSecondsValue : 900;
  if (!Number.isFinite(t)) return 0;
  return Math.floor(t / sec) * sec;
}

export function isSameMYTDay(aMs, bMs) {
  const a = toMYTParts(aMs);
  const b = toMYTParts(bMs);
  if (!a || !b) return false;
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

// Seconds left in the forming bar, given last bar time + bar length + now in seconds.
export function remainingInBar(lastBarTimeSec, tfSecondsValue, nowSec) {
  const last = Number(lastBarTimeSec);
  const sec = (typeof tfSecondsValue === 'number' && Number.isFinite(tfSecondsValue) && tfSecondsValue > 0)
    ? tfSecondsValue : 900;
  const now = Number(nowSec);
  if (!Number.isFinite(last) || !Number.isFinite(now)) return -1;
  let remain = (last + sec) - now;
  if (remain < 0) return 0;
  // Small overshoot (1s clock skew / tick delay) -> show full bar, do not blank.
  // Only blank when remain > 2x bar length (real clock problem).
  if (remain > sec) {
    if (remain > 2 * sec) return -1;
    remain = sec;
  }
  return remain;
}

export default toMYTParts;
