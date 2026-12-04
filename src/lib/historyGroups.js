/**
 * historyGroups: the pure grouping and wording behind the All sessions list
 * (LOC-868, piece 11, F-212, F-225, F-231, F-232, F-234).
 *
 *   - month sections ("This month", "November", "November 2025") so a long list
 *     has a heading to scan by;
 *   - one flat list of section headers and session rows for the list to draw;
 *   - what a tap on a calendar day means: nothing trained, one session (open
 *     it), several (show how many and list them);
 *   - the one detail line of a session row, each fact printed once, joined with
 *     the one separator: "50 min · 20 sets · 17,192 kg lifted";
 *   - the scope line of a search that has only read the loaded page.
 *
 * Pure: no I/O, no store, no randomness. Display only; stored sessions are never
 * changed. Dates are read in the phone's own local day (dayKey.js).
 */
import { formatDate, joinSep } from './displayFormat';
import { formatNumber, formatWithUnit } from './format';
import { workoutDayMs } from './workoutDate';
import { localDayKey } from './dayKey';

const validMs = (ms) => Number.isFinite(ms);

/** "2026-11": the local calendar month a timestamp falls in. */
export function monthKeyOf(ms) {
  const d = new Date(validMs(ms) ? ms : Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * The heading of a month section: "This month" for the month `nowMs` is in, the
 * month's name for another month of the same year, name and year for an earlier
 * year.
 * @param {number} ms
 * @param {number} [nowMs]
 */
export function monthTitleOf(ms, nowMs = Date.now()) {
  const d = new Date(validMs(ms) ? ms : nowMs);
  const now = new Date(validMs(nowMs) ? nowMs : Date.now());
  if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) return 'This month';
  const name = formatDate(d, 'month');
  return d.getFullYear() === now.getFullYear() ? name : `${name} ${d.getFullYear()}`;
}

/**
 * Sessions grouped into month sections, in the order they first appear (the
 * list is newest first, so the newest month leads and each month's sessions keep
 * their order).
 * @param {Array<{ workout: object }>} rows
 * @param {number} [nowMs]
 * @returns {Array<{ key: string, title: string, rows: Array<object> }>}
 */
export function groupRowsByMonth(rows, nowMs = Date.now()) {
  const sections = [];
  const byKey = new Map();
  for (const item of Array.isArray(rows) ? rows : []) {
    const ms = workoutDayMs(item.workout);
    const key = monthKeyOf(ms);
    let section = byKey.get(key);
    if (!section) {
      section = { key, title: monthTitleOf(ms, nowMs), rows: [] };
      byKey.set(key, section);
      sections.push(section);
    }
    section.rows.push(item);
  }
  return sections;
}

/**
 * The sections as one flat list a virtualised list can draw: a header entry,
 * then its rows. `type` is 'header' or 'row' (the list's item type).
 * @param {ReturnType<typeof groupRowsByMonth>} sections
 * @returns {Array<{ type: 'header', key: string, title: string } | { type: 'row', key: string, item: object }>}
 */
export function flattenMonthSections(sections) {
  const out = [];
  for (const s of sections) {
    out.push({ type: 'header', key: `month-${s.key}`, title: s.title });
    for (const item of s.rows) out.push({ type: 'row', key: String(item.workout.id), item });
  }
  return out;
}

/** The same rows as plain list entries, no headers (the calendar shows one month). */
export function plainRowEntries(rows) {
  return (Array.isArray(rows) ? rows : []).map((item) => ({ type: 'row', key: String(item.workout.id), item }));
}

/**
 * What a tap on a calendar day means.
 *   none  nothing was trained that day ("No session on 5 Nov")
 *   one   a single session: open it
 *   many  several: show how many and list them
 * @param {Array<{ workout: object }>} rows the sessions of the visible month (or the loaded page)
 * @param {Date} day
 * @returns {{ kind: 'none'|'one'|'many', count: number, rows: Array<object> }}
 */
export function dayOutcome(rows, day) {
  const key = localDayKey(day.getTime());
  const onDay = (Array.isArray(rows) ? rows : []).filter((item) => localDayKey(workoutDayMs(item.workout)) === key);
  if (onDay.length === 0) return { kind: 'none', count: 0, rows: [] };
  return { kind: onDay.length === 1 ? 'one' : 'many', count: onDay.length, rows: onDay };
}

/** "No session on 5 Nov". */
export function noSessionOnLabel(day) {
  return `No session on ${formatDate(day, 'short')}`;
}

/** "2 sessions on 5 Nov". */
export function sessionsOnDayLabel(count, day) {
  return `${count} session${count === 1 ? '' : 's'} on ${formatDate(day, 'short')}`;
}

/** "137 sessions". */
export function sessionCountLabel(count) {
  return `${count} session${count === 1 ? '' : 's'}`;
}

/**
 * The facts of one session row, each printed once, in the one order: minutes,
 * working sets, load lifted. A session with no sets says so in place of the
 * sets and the load, never "0 sets · 0 kg lifted"; a session with only warm-ups
 * says that.
 * @param {{ durationMinutes?: number|null, setCount?: number, workingSetCount?: number, tonnage?: number }} facts
 * @param {string} [units]
 * @returns {string[]}
 */
export function sessionFactParts(facts, units = 'kg') {
  const { durationMinutes, setCount = 0, workingSetCount = 0, tonnage = 0 } = facts || {};
  const parts = [];
  const minutes = Number(durationMinutes);
  if (Number.isFinite(minutes) && minutes > 0) parts.push(`${Math.round(minutes)} min`);
  if (!(setCount > 0)) {
    parts.push('No sets logged');
  } else if (!(workingSetCount > 0)) {
    parts.push('Warm-ups only');
  } else {
    parts.push(`${workingSetCount} set${workingSetCount === 1 ? '' : 's'}`);
    if (tonnage > 0) parts.push(`${formatWithUnit(formatNumber(Math.round(tonnage)), units)} lifted`);
  }
  return parts;
}

/** The facts of a session row as the one line: "50 min · 20 sets · 17,192 kg lifted". */
export function sessionFactLine(facts, units = 'kg') {
  return joinSep(sessionFactParts(facts, units));
}

/**
 * The line over a search that has read only the loaded page, or null when the
 * page is everything (or the total is not known).
 * @param {number} loaded
 * @param {number|null} total
 */
export function searchScopeLine(loaded, total) {
  if (total == null || !Number.isFinite(total) || !(loaded < total)) return null;
  return `Searching the latest ${loaded} of ${total} sessions`;
}
