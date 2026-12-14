/**
 * trainDisplay.js - what the Train tab says, as plain functions (LOC-864, piece 7).
 *
 * Pure: no I/O, no store, no clock of its own. The screen passes what it already read and draws what comes
 * back. Nothing here decides anything about training; it only names what the programme position, the block
 * status and the logged sessions already say.
 *
 *  - the workout SEQUENCE: this week's required workouts in programme order, each done, next or still to
 *    come (the owner's brief: sequence-based, never fixed weekdays);
 *  - the block progress words and the segment bar's numbers (the actual block);
 *  - one line per recent session: date, minutes and set count (the owner's brief, section 3).
 */
import { SESSION_STATE, sessionDisplayName } from './blockProgression';
import { safeDate, safeFormatDate } from './safeFormat';
import { splitLabel } from './planDiff';

/**
 * The week's workouts in programme order for the sequence list.
 * A workout the lifter finished is done, in full or ended early (owner, 14 Dec: a finished session counts); a
 * skipped one was not done, so it stays "to do" with its own word.
 * @param {{ sessions?: Array<object>, nextSession?: object|null }|null} position resolveProgrammePosition's result
 * @param {Record<string, number>} [exerciseCounts] exercises per routine id
 * @returns {Array<{ key: string, routineId: string|null, name: string, state: 'done'|'next'|'todo', detail: string }>}
 */
export function buildWorkoutSequence(position, exerciseCounts = {}) {
  const sessions = Array.isArray(position?.sessions) ? position.sessions : [];
  const next = position?.nextSession ?? null;
  return sessions
    .filter((s) => s && (s.name || s.routineId))
    .map((s, i) => {
      const isNext = !!next && (next.routineId != null ? next.routineId === s.routineId : next.order === s.order);
      const done = s.state === SESSION_STATE.COMPLETED || s.state === SESSION_STATE.ENDED_EARLY;
      let state = 'todo';
      if (done) state = 'done';
      else if (isNext) state = 'next';
      const count = Number(exerciseCounts?.[s.routineId]);
      let detail = Number.isFinite(count) && count > 0 ? `${count} exercise${count === 1 ? '' : 's'}` : '';
      if (s.state === SESSION_STATE.SKIPPED_BY_USER) detail = detail ? `Skipped · ${detail}` : 'Skipped';
      else if (s.state === SESSION_STATE.ENDED_EARLY) detail = detail ? `Completed, ended early · ${detail}` : 'Completed, ended early';
      else if (done) detail = detail ? `Completed · ${detail}` : 'Completed';
      else if (isNext) detail = detail ? `Next workout · ${detail}` : 'Next workout';
      return {
        key: `${s.routineId ?? 'workout'}-${s.order ?? i}`,
        routineId: s.routineId ?? null,
        name: sessionDisplayName(s, sessions) || s.name || `Workout ${i + 1}`,
        state,
        detail,
      };
    });
}

/**
 * The block week words and the segment bar's numbers, from getBlockAdvice's `blockStatus`.
 * @param {{ status?: string, currentWeek?: number, totalWeeks?: number }|null|undefined} blockStatus
 * @returns {{ label: string, total: number, done: number, current: boolean }|null} null with no block
 */
export function blockProgress(blockStatus) {
  if (!blockStatus) return null;
  const total = Math.max(0, Math.floor(Number(blockStatus.totalWeeks)) || 0);
  const week = Math.max(1, Math.floor(Number(blockStatus.currentWeek)) || 1);
  if (blockStatus.status === 'completed_awaiting_decision') {
    return { label: 'Block finished', total, done: total, current: false };
  }
  const label = blockStatus.status === 'recovery'
    ? `Recovery week, week ${week} of ${total}`
    : `Week ${week} of ${total}`;
  return { label, total, done: Math.min(week - 1, total), current: true };
}

/**
 * One line under a recent session: "Mon 1 Dec · 52 min · 18 sets". A part with no value is left out, never
 * printed as zero or as a placeholder.
 * @param {object} workout a completed workout row
 * @param {number} [setCount] logged sets in it
 * @param {number} [now] the clock, for "Today" and "Yesterday" in place of the date
 */
export function recentSessionDetail(workout, setCount, now = Date.now()) {
  const at = workout?.startedAt ?? workout?.createdAt ?? workout?.created_at ?? 0;
  const parts = [];
  if (at && safeDate(at)) {
    const day = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const ago = Math.round((day(now) - day(at)) / 86400000);
    parts.push(ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : safeFormatDate(at, 'EEE d MMM'));
  }
  const minutes = Number(workout?.durationMinutes);
  if (Number.isFinite(minutes) && minutes > 0) parts.push(`${Math.round(minutes)} min`);
  const sets = Number(setCount);
  if (Number.isFinite(sets) && sets > 0) parts.push(`${sets} set${sets === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

const FOCUS_LABELS = Object.freeze({
  hypertrophy: 'Muscle building',
  strength: 'Strength',
  endurance: 'Endurance',
  power: 'Power',
  maintenance: 'Maintenance',
  deload: 'Recovery',
  recovery: 'Recovery',
});

/** A stored code in words: "upper_lower" is "Upper/Lower" through the shared split names, never the raw code (F-158). */
export function splitName(code) {
  const label = splitLabel(code);
  if (!label) return '';
  return String(label).includes('_') ? String(label).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : String(label);
}

/** A block focus in words ("hypertrophy" is "Muscle building"); an unknown code is sentence-cased, never shown raw. */
export function focusName(code) {
  if (!code) return '';
  const key = String(code).toLowerCase();
  if (FOCUS_LABELS[key]) return FOCUS_LABELS[key];
  const plain = String(code).replace(/[_-]+/g, ' ').trim().toLowerCase();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

/**
 * A recovery average (1 to 5, lower is better) as a figure with its scale and a word, so a bare "1.4" is never the
 * whole message (F-158): "1.4 of 5, low".
 * @param {number|null|undefined} value
 */
export function recoveryReading(value) {
  if (value == null || value === '') return null;
  const v = Number(value);
  if (!Number.isFinite(v)) return null;
  let word = 'high';
  if (v <= 2) word = 'low';
  else if (v <= 3.5) word = 'moderate';
  return `${v.toFixed(1)} of 5, ${word}`;
}

/**
 * With no plan, the one line that counts this week's sessions ("1 session so far this week"), from the shared plan
 * week view-model; null at zero, so a big "0 sessions" is never drawn (F-156).
 */
export function noPlanWeekLine(summary) {
  if (!summary || !(Number(summary.done) > 0)) return null;
  return `${summary.headlineNumber} ${summary.headlineWords}`;
}
