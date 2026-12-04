import { formatDate } from './displayFormat';

function finiteTimestamp(ts) {
  const n = Number(ts);
  return Number.isFinite(n) ? n : null;
}

// The one date producer (displayFormat.formatDate), not the platform's own date text: its en-GB data spells
// September "Sept" where every other month is three letters ("17 Sept 2026" beside "27 Aug 2026", F-116).
function format(ts, fn) {
  const n = finiteTimestamp(ts);
  if (n == null) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  return fn(d);
}

export function formatProgressPhotoDay(ts) {
  return format(ts, (d) => formatDate(d, 'short-year'));
}

export function formatProgressPhotoShortDay(ts) {
  return format(ts, (d) => formatDate(d, 'short'));
}

export function formatProgressPhotoMonth(ts) {
  return format(ts, (d) => `${formatDate(d, 'month')} ${d.getFullYear()}`);
}
