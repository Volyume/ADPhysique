/**
 * planWeek.js - the "Your plan week" view-model shared by the Progress root
 * and Consistency (register D214 addendum 1, Q5 = A; plan
 * `docs/audit/progress-recovery-consistency-audit-2026-10-01/00-AUDIT-AND-PLAN.md`
 * sections 7.1 item 2 and 7.3 item 2).
 *
 * One builder, so the two screens print the same count, the same next session
 * and the same seven cells, and can never disagree with each other or with
 * Home (which reads the same programme position). Pure: takes
 * resolveProgrammePosition's result (or null) and the set rows a screen has
 * already loaded; no I/O, no store, no clock of its own.
 *
 * Two different weeks live here and are named apart on purpose (and every lit cell and counted session the count
 * does not show is accounted for in the sentence, "Monday's session counted towards week 3", `weekAccountNotes`,
 * so the count and the cells never read as a contradiction):
 *   - the PLAN week: completed over required for the week the programme is
 *     on (`position.activeWeekIndex`, `programmePosition.js`), which can lag
 *     the calendar when a session is outstanding; the words "in week 2 of
 *     your plan" say so, so the count is never read as Monday to Sunday;
 *   - the CALENDAR week: the Monday-anchored local week (`dayKey.js`), which
 *     the seven cells read, and which the count falls back to when there is
 *     no plan ("2 sessions so far this week": the week is still open, so the
 *     count says so, D214 addendum 9, P13).
 *
 * ONE DEFINITION OF A TRAINED DAY (addendum 9, census 6.13): a day with a
 * COMPLETED SESSION, a completed workout's START day, the twelve-week grid's
 * own definition and the caption's ("51 days trained in the last 12 weeks").
 * The cells used to light by each set's own `createdAt`, so a session started
 * at 23:30 on Monday with sets after midnight lit Monday on the grid and Monday
 * and Tuesday in the cells. Callers pass `completedDays` (the day keys the grid
 * reads, `useProgressData.calValues`' dates) and the cells read those. Sets are
 * still read for the no-plan count, and for the cells only by a caller that has
 * no day list to pass.
 *
 * D166 and D204: a record beside a denominator, never a streak, never "rest",
 * never an instruction. "Every session done" is the complete-week fact Home
 * reads through `isWeekComplete` (inlined here to keep this module pure).
 */
import { weeklyWorkoutCount } from './weeklyWorkoutCount';
import { localWeekStartMs, localWeekEndMs, localDayKeysEndingAt } from '../dayKey';
import { sessionDisplayName, SESSION_STATE } from '../blockProgression';
import { RECOVERY_STATE } from '../recoveryState';
import { plural } from '../displayFormat';

// Day keys in the vocabulary `src/components/community/DayDots.js` draws
// ('mon'..'sun', Monday first); getDay() is Sunday-first, hence the two lists.
const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/**
 * The local weekday key of a timestamp ('mon'..'sun').
 * @param {number} ms
 * @returns {string}
 */
export function weekdayKey(ms) {
  return WEEKDAY_KEYS[new Date(ms).getDay()];
}

function setTime(s) {
  const at = Number(s?.createdAt ?? s?.created_at);
  return Number.isFinite(at) ? at : null;
}

/**
 * The days of the current Monday-anchored local week with at least one set
 * logged, Monday first. A set outside the week (last Sunday, next Monday) is
 * ignored; the week's end comes from `localWeekEndMs` so a clock-change week
 * keeps its true length.
 * @param {Array<object>} sets - set rows with `createdAt` (or `created_at`)
 * @param {number} [now]
 * @returns {string[]} 'mon'..'sun' keys, in week order
 */
export function trainedDayKeys(sets, now = Date.now()) {
  const start = localWeekStartMs(now);
  const end = localWeekEndMs(start);
  const keys = new Set();
  for (const s of Array.isArray(sets) ? sets : []) {
    const at = setTime(s);
    if (at == null || at < start || at >= end) continue;
    keys.add(weekdayKey(at));
  }
  return DAY_ORDER.filter((k) => keys.has(k));
}

/**
 * The days of the current Monday-anchored local week on which a completed
 * workout STARTED, Monday first (addendum 9, census 6.13): the cells' reading
 * of "a day with a completed session". The input is the same local day keys
 * the twelve-week grid draws from, so card, grid and caption cannot disagree
 * about which days were trained. The week's seven keys come from
 * `localDayKeysEndingAt` (noon-anchored, stepped with setDate), so a
 * clock-change week keeps its true length; keys outside the week, and
 * anything that is not a key, are ignored.
 * @param {Array<string>} dayKeys - local day keys 'YYYY-MM-DD'
 * @param {number} [now]
 * @returns {string[]} 'mon'..'sun' keys, in week order
 */
export function sessionDayKeysThisWeek(dayKeys, now = Date.now()) {
  const trained = new Set(Array.isArray(dayKeys) ? dayKeys : []);
  // Monday first: the seven local days ending on this week's Sunday.
  const weekKeys = localDayKeysEndingAt(7, localWeekEndMs(now) - 1);
  return DAY_ORDER.filter((_, i) => trained.has(weekKeys[i]));
}

/**
 * Distinct sessions with a set in the current Monday-anchored local week: the
 * no-plan count, the same reading the Progress root's old context line made.
 * @param {Array<object>} sets
 * @param {number} [now]
 * @returns {number}
 */
export function sessionsThisWeek(sets, now = Date.now()) {
  const start = localWeekStartMs(now);
  const end = localWeekEndMs(start);
  const ids = new Set();
  for (const s of Array.isArray(sets) ? sets : []) {
    const at = setTime(s);
    if (at == null || at < start || at >= end) continue;
    ids.add(s.workoutId ?? s.workout_id ?? at);
  }
  return ids.size;
}

const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

function dayList(items) {
  const names = [...new Set(items.map((x) => DAY_NAMES[weekdayKey(x.startedAt)]))];
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Account, in words, for every cell this calendar week lights and every counted session that is not on a cell
 * (owner req 2: the headline, the sentence and the cells never contradict each other). From the position's own
 * ledger (`blockWorkouts`, each workout's plan week as the resolver attributes it, never matched by date):
 *   - a workout in this plan week's sessions: no words, it is the count;
 *   - a workout the ledger attributes to an EARLIER plan week: "Monday's session counted towards week 3";
 *   - a blank workout or one of a routine the plan does not hold: "Wednesday's workout was outside your plan"
 *     (plural: "Tuesday and Thursday's workouts were outside your plan");
 *   - a repeat of a plan routine already counted: "Thursday's session was an extra session";
 *   - a counted session whose workout started before this calendar week: "1 session was done before this week".
 * Returns the parts in that order; empty when the cells and the count already agree.
 * @param {object} position
 * @param {number} now
 * @returns {string[]}
 */
export function weekAccountNotes(position, now = Date.now()) {
  const ledger = (Array.isArray(position?.blockWorkouts) ? position.blockWorkouts : [])
    .filter((x) => Number.isFinite(x?.startedAt));
  if (ledger.length === 0) return [];
  const start = localWeekStartMs(now);
  const end = localWeekEndMs(start);
  const counted = new Set((Array.isArray(position?.sessions) ? position.sessions : [])
    .filter((x) => x?.workoutId && (x.state === SESSION_STATE.COMPLETED || x.state === SESSION_STATE.ENDED_EARLY))
    .map((x) => x.workoutId));
  const active = Number(position?.activeWeekIndex);
  const thisWeek = ledger.filter((x) => x.startedAt >= start && x.startedAt < end).sort((a, b) => a.startedAt - b.startedAt);
  const earlier = thisWeek.filter((x) => !counted.has(x.id) && Number.isFinite(active) && x.weekIndex != null && x.weekIndex < active);
  const extra = thisWeek.filter((x) => !counted.has(x.id) && !earlier.includes(x));
  // A workout of a routine the plan owns that is not counted is a repeat: an extra session. A blank workout, or a
  // routine the plan does not hold, is outside the plan. The two are different facts, so they are said apart.
  const planRoutines = new Set((Array.isArray(position?.sessions) ? position.sessions : []).map((x) => x?.routineId).filter(Boolean));
  const repeats = extra.filter((x) => x.routineId && planRoutines.has(x.routineId));
  const outside = extra.filter((x) => !repeats.includes(x));
  const notes = [];
  if (earlier.length > 0) {
    const weeks = [...new Set(earlier.map((x) => x.weekIndex))];
    const noun = earlier.length === 1 ? 'workout' : 'workouts';
    notes.push(weeks.length > 1
      ? `${earlier.length} workouts this week counted towards earlier plan weeks`
      : `${dayList(earlier)}'s ${noun} counted towards week ${weeks[0]}`);
  }
  if (outside.length > 0) {
    notes.push(`${dayList(outside)}'s ${outside.length === 1 ? 'workout was' : 'workouts were'} outside your plan`);
  }
  if (repeats.length > 0) {
    notes.push(`${dayList(repeats)}'s ${repeats.length === 1 ? 'workout was an extra workout' : 'workouts were extra workouts'}`);
  }
  const before = ledger.filter((x) => counted.has(x.id) && x.startedAt < start).length;
  if (before > 0) notes.push(`${before} ${before === 1 ? 'workout was' : 'workouts were'} done before this week`);
  return notes;
}

/**
 * @typedef {object} PlanWeekSummary
 * @property {boolean} hasPlan - a readable programme position with required sessions
 * @property {number} done - completed sessions (plan week) or sessions this calendar week
 * @property {number|null} required - required sessions in the plan week; null without a plan
 * @property {number|null} weekIndex - the plan week the programme is on
 * @property {number|null} plannedWeeks - the block's length in weeks
 * @property {string|null} nextName - the next required session's display name
 * @property {boolean} weekComplete - every required session resolved, nothing next
 * @property {boolean} recoveryWeek - the block's own planned recovery week is active
 * @property {string[]} trainedDays - 'mon'..'sun' keys with a completed session this calendar week
 * @property {string} todayKey - today's 'mon'..'sun' key
 * @property {string} headlineNumber - "2 of 4" or "2"
 * @property {string} headlineWords - "sessions" or "sessions so far this week"
 * @property {string|null} subline - "in week 2 of your plan · Upper A is next"; null without a plan
 * @property {string} accessibilityLabel - the whole card in one sentence
 */

/**
 * Build the plan-week view-model both screens render.
 *
 * @param {{position?: object|null, sets?: Array<object>, completedDays?: Array<string>,
 *   now?: number, finished?: boolean}} [input]
 *   position: resolveProgrammePosition's result (null on a read failure or
 *   with no block); sets: the set rows the screen already loaded (any span;
 *   only this week's are read, for the no-plan count); completedDays: the local
 *   day keys of the completed workouts' start days (the grid's input), which
 *   the seven cells read (a caller that passes none gets the cells from the set
 *   rows' own times, the old reading); calendarCount: the calendar week's finished workouts
 *   (readCalendarWeekWorkouts), the no-plan count; finished: the block is over and awaits the
 *   athlete's decision (the calendar row's awaitingDecision), so no live
 *   plan week is claimed (D214 addendum 6, lane 4 review S2: the card used
 *   to read "in week 6 of your plan · Upper B is next" over a block card
 *   that said "Block finished").
 * @returns {PlanWeekSummary}
 */
export function buildPlanWeekSummary({
  position = null, sets = [], completedDays, now = Date.now(), finished = false, calendarCount,
} = {}) {
  const trainedDays = Array.isArray(completedDays)
    ? sessionDayKeysThisWeek(completedDays, now)
    : trainedDayKeys(sets, now);
  const todayKey = weekdayKey(now);
  const sessions = Array.isArray(position?.sessions) ? position.sessions : [];

  if (!position || sessions.length === 0 || finished) {
    // LOC-1163: the no-plan count is the shared producer's calendar count (finished workouts), the figure Today and
    // Progress draw. Only a caller that has not read it (calendarCount undefined) falls back to the sets' own count.
    const n = calendarCount == null ? sessionsThisWeek(sets, now) : weeklyWorkoutCount({ position: null, calendarCount }).done;
    const words = n === 1 ? 'workout so far this week' : 'workouts so far this week';
    const subline = finished ? 'Block finished' : null;
    return {
      hasPlan: false,
      done: n,
      required: null,
      weekIndex: null,
      plannedWeeks: null,
      nextName: null,
      weekComplete: false,
      recoveryWeek: false,
      trainedDays,
      todayKey,
      finished: !!finished,
      headlineNumber: String(n),
      headlineWords: words,
      subline,
      accessibilityLabel: subline ? `${n} ${words}. ${subline}.` : `${n} ${words}.`,
    };
  }

  // LOC-1118: a session the lifter finished counts as done, in full or ended early (the owner's rule); only a
  // skipped or outstanding one does not.
  const endedEarlyCount = sessions.filter((s) => s?.state === SESSION_STATE.ENDED_EARLY).length;
  const skippedCount = sessions.filter((s) => s?.state === SESSION_STATE.SKIPPED_BY_USER).length;
  // LOC-1163: done / of are the shared weekly count's own, the one Today and Progress read.
  const { done, of: required } = weeklyWorkoutCount({ position });
  const next = position.nextSession ?? null;
  const nextName = next ? (sessionDisplayName(next, sessions) || null) : null;
  // isWeekComplete (programmePosition.js), inlined: nothing next and the
  // week's required sessions all resolved.
  const weekComplete = next == null && position.weekResolved === true;
  const recoveryWeek = position.recoveryState?.state === RECOVERY_STATE.PLANNED_BLOCK_RECOVERY;
  const weekIndexRaw = Number(position.activeWeekIndex);
  const weekIndex = Number.isFinite(weekIndexRaw) && weekIndexRaw >= 1 ? weekIndexRaw : null;
  const plannedRaw = Number(position.plannedWeeks);
  const plannedWeeks = Number.isFinite(plannedRaw) && plannedRaw >= 1 ? plannedRaw : null;

  let weekWords = 'in your plan this week';
  if (weekIndex != null) {
    weekWords = recoveryWeek
      ? `in week ${weekIndex} of your plan, a recovery week`
      : `in week ${weekIndex} of your plan`;
  }
  let nextWords = null;
  if (nextName) nextWords = `${nextName} is next`;
  else if (weekComplete) {
    // The sentence must agree with the headline: "every session done" only when it is N of N. A week closed
    // by skips says so, and a session cut short is named.
    const cutShort = endedEarlyCount > 0 ? `${endedEarlyCount} ended early` : null;
    if (skippedCount > 0) {
      nextWords = ['week finished', `${skippedCount} skipped`, cutShort].filter(Boolean).join(', ');
    } else {
      nextWords = cutShort ? `every workout done, ${cutShort}` : 'every workout done';
    }
  }
  // LOC-1118 (owner req 2): account for every lit cell and every counted session that is not on a cell, in words
  // (weekAccountNotes, from the position's own ledger).
  const accountNote = weekAccountNotes(position, now).join(' · ') || null;
  const subline = [weekWords, nextWords, accountNote].filter(Boolean).join(' · ');

  return {
    hasPlan: true,
    done,
    required,
    weekIndex,
    plannedWeeks,
    nextName,
    weekComplete,
    recoveryWeek,
    trainedDays,
    todayKey,
    headlineNumber: `${done} of ${required}`,
    headlineWords: required === 1 ? 'workout' : 'workouts',
    subline,
    accountNote,
    accessibilityLabel: `${done} of ${required} ${plural(required, 'workout')} ${weekWords}.${nextWords ? ` ${nextWords[0].toUpperCase()}${nextWords.slice(1)}.` : ''}${accountNote ? ` ${accountNote[0].toUpperCase()}${accountNote.slice(1)}.` : ''}`,
  };
}
