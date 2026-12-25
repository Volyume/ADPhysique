/**
 * "Short on time": a shorter version of today's workout, chosen by the person ("Short on time" in the decisions
 * register). For this workout only: the plan is never written, and what is left out is never counted as missed.
 *
 * THE RULE, the same answer for the same workout every time:
 *   1. A main lift is a compound lift, or the workout's first lift. Everything else is an accessory lift. A superset or
 *      circuit moves as one: it is a main lift when any of its lifts is.
 *   2. Until the workout fits: accessory lifts drop to two sets, then whole accessory lifts go, then main lifts lose
 *      their last sets, the lift with the most sets first. A main lift always keeps at least one set.
 *   3. Within each step the plan's focus muscles go last, and otherwise the later lift goes first (plan order).
 * The first sets are always the ones kept. Rest is not cut: shorter rest means fewer reps, and the coach would read that
 * as a worse day. Warm-ups are not touched.
 *
 * On a workout's slot: `_shortKeep` is the number of sets kept (0 with `_timeCrunchSkipped` for a lift left out). It is a
 * ceiling on whatever the slot would be served, so it never adds a set and never stacks with an easier day.
 * `_shortOf` is the full count at the start, needed when a swap part-way has closed the slot at what was done.
 *
 * What was left out is written at the finish as adaptation events (SHORT_ON_TIME), one a lift, by workout id. Older
 * builds and the session engine do not read that code. Two decisions do: the block review (shortfallByChoice) and the
 * next weight of a lift that did fewer sets (database.stampShortenedSessions).
 *
 * Pure: no I/O, no clock, no store.
 */
import { sessionMinutes } from './plan/allocate';
import { plural } from './displayFormat';
import { countProgressSets, slotAllSets } from './workoutHelpers';

/** Not `session_*`: that prefix is what the session engine reads back as its own decisions. */
export const SHORT_ON_TIME = 'short_on_time';

const SHARES = [2 / 3, 1 / 2];
const ACCESSORY_FLOOR = 2;
const DEFAULT_REST_SECONDS = 90; // the logger's own default (restSecondsForEntry)
const EPS = 1e-9;

const count = (n, word) => `${n} ${plural(n, word)}`;
const toFive = (minutes) => Math.max(5, Math.round(minutes / 5) * 5);
const minutesFor = (slots, keep) => sessionMinutes(slots.map((s, i) => ({ sets: keep[i], restSec: s.restSec })));

/**
 * The one workout-length figure shown anywhere a workout is shortened: `slots` are `{ sets, restSec }`, a lift left out
 * has 0 sets. The same rule both sides, so a workout with fewer sets or shorter rest never reads longer than the fuller one.
 */
export const workoutMinutes = (slots) => toFive(sessionMinutes(slots));

/** The lifts as the rule trims them, in plan order: one lift, or one superset or circuit. */
function unitsOf(slots) {
  const units = [];
  const byGroup = new Map();
  slots.forEach((slot, i) => {
    const known = slot.group != null ? byGroup.get(slot.group) : null;
    if (known) known.members.push(i);
    else {
      const unit = { at: i, members: [i] };
      units.push(unit);
      if (slot.group != null) byGroup.set(slot.group, unit);
    }
  });
  return units.map((u) => ({
    ...u,
    main: u.at === 0 || u.members.some((i) => slots[i].compound),
    focus: u.members.some((i) => slots[i].focus),
  }));
}

/** Sets kept per slot for a workout of at most `target` minutes, or as near as the floors allow. */
export function trimToMinutes(slots, target) {
  const keep = slots.map((s) => s.sets);
  const over = () => minutesFor(slots, keep) > target + EPS;
  const most = (u) => Math.max(...u.members.map((i) => keep[i]));
  // Chosen part-way through a workout, a set already logged is never taken away ("done" is 0 before the start).
  const done = (i) => Math.min(slots[i].done || 0, slots[i].sets);
  const canTake = (u, floor) => u.members.some((i) => keep[i] > Math.max(floor, done(i)));
  const takeOne = (u, floor) => u.members.forEach((i) => { if (keep[i] > Math.max(floor, done(i))) keep[i] -= 1; });
  const givesWayFirst = (a, b) => (Number(a.focus) - Number(b.focus)) || (b.at - a.at);

  const units = unitsOf(slots);
  const accessories = units.filter((u) => !u.main).sort(givesWayFirst);
  const mains = units.filter((u) => u.main).sort(givesWayFirst);
  for (const u of accessories) while (over() && canTake(u, ACCESSORY_FLOOR)) takeOne(u, ACCESSORY_FLOOR);
  for (const u of accessories) if (over() && !u.members.some(done)) u.members.forEach((i) => { keep[i] = 0; });
  while (over()) {
    const longest = mains.filter((u) => canTake(u, 1)).reduce((best, u) => (!best || most(u) > most(best) ? u : best), null);
    if (!longest) break;
    takeOne(longest, 1);
  }
  return keep;
}

/** A workout's entries as the rule reads them. `served(entry)` is the sets the week asks for; `isFocus(entry)` optional. */
export function slotsOf(entries, { served, isFocus = () => false } = {}) {
  return (Array.isArray(entries) ? entries : []).map((e) => ({
    rowId: e?.routineExercise?.id ?? null,
    name: e?.exercise?.name || 'Exercise',
    sets: Math.max(1, Math.round(Number(served?.(e) ?? e?.routineExercise?.recommendedSets) || 3)),
    restSec: Number(e?.routineExercise?.restSeconds) || DEFAULT_REST_SECONDS,
    compound: e?.exercise?.compoundIsolation === 'compound',
    focus: !!isFocus(e),
    group: e?.supersetGroupId ?? null,
    done: countProgressSets(slotAllSets(e)),
  }));
}

const joined = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/**
 * The shorter versions worth offering: about two thirds and about half of the workout's own estimate. Each says its own
 * length, which the floors can hold above the share asked for. One that is not shorter than the last is left out.
 *
 * @returns {{ fullMinutes: number, options: Array<{ key: string, minutes: number, keep: Array<{rowId: *, sets: number, of: number}>, detail: string }> }}
 */
export function shortOptions(slots) {
  if (!Array.isArray(slots) || slots.length < 2) return { fullMinutes: 0, options: [] };
  const full = minutesFor(slots, slots.map((s) => s.sets));
  const fullMinutes = workoutMinutes(slots);
  const options = [];
  let last = fullMinutes;
  for (const share of SHARES) {
    const keep = trimToMinutes(slots, full * share);
    const minutes = workoutMinutes(slots.map((s, i) => ({ sets: keep[i], restSec: s.restSec })));
    if (minutes >= last) continue;
    last = minutes;
    const kept = slots.map((s, i) => (keep[i] > 0 ? `${s.name} ${count(keep[i], 'set')}` : null)).filter(Boolean);
    const out = slots.filter((_, i) => keep[i] === 0).map((s) => s.name);
    options.push({
      key: String(minutes),
      minutes,
      keep: slots.map((s, i) => ({ rowId: s.rowId, sets: keep[i], of: s.sets })),
      detail: `Keeps ${joined(kept)}.${out.length ? ` Leaves out ${joined(out)}.` : ''}`,
    });
  }
  return { fullMinutes, options };
}

/** The workout's entries with the chosen version marked on them. Slots kept whole are the same objects. */
export function applyShortOption(entries, option) {
  const byRow = new Map((option?.keep ?? []).filter((k) => k.rowId != null).map((k) => [k.rowId, k]));
  return (Array.isArray(entries) ? entries : []).map((e) => {
    const k = byRow.get(e?.routineExercise?.id);
    if (!k || k.sets >= k.of) return e;
    const marked = { ...e, _shortKeep: k.sets, _shortOf: k.of };
    return k.sets > 0 ? marked : { ...marked, _timeCrunchSkipped: true };
  });
}

/** Was this slot shortened by the choice, and is it still? A lift left out and then done after all is back in full. */
const isShortSlot = (e) => (e?._shortKeep > 0) || (e?._shortKeep === 0 && !!e._timeCrunchSkipped);
export const isShortened = (entries) => (Array.isArray(entries) ? entries : []).some(isShortSlot);

/** Carries any mark of a shortening, this one or "Shorten workout", a lift left out and done after all included. */
export const hasShortMark = (e) => e?._shortKeep !== undefined || e?._timeCrunchSkipped !== undefined;

/** The full workout again. Sets logged, swaps, additions and the order stay as they are. */
export function restoreFullWorkout(entries) {
  return (Array.isArray(entries) ? entries : []).map((e) => {
    if (e?._shortKeep === undefined) return e;
    const { _shortKeep, _shortOf, _timeCrunchSkipped, ...rest } = e;
    return rest;
  });
}

/**
 * After any "Full workout" (`before` and `after` are the slots around it): the lifts it gave back start again from the
 * plan's own count. Add set and Remove set made while they were shortened are dropped, and the sets already logged are
 * noted (`_shortDone`), so neither is read at the finish as a change to the saved workout.
 *
 * @returns {{ list: Array, adjustments: Record<string, number> }}
 */
export function settleRestored(before, after, adjustments = {}) {
  const was = new Set((before ?? []).filter(hasShortMark).map((e) => e.routineExercise?.id ?? e.exercise?.id));
  const next = { ...adjustments };
  const list = (after ?? []).map((e) => {
    if (hasShortMark(e) || !was.has(e?.routineExercise?.id ?? e?.exercise?.id)) return e;
    delete next[e.exercise?.id];
    const done = countProgressSets(slotAllSets(e));
    return done > 0 ? { ...e, _shortDone: done } : e;
  });
  return { list, adjustments: next };
}

/**
 * A lift left out is planned again only once a set is logged on it, and left out again if that set is taken back.
 * Opening it changes nothing. The same list when nothing moved.
 */
export function followLoggedSets(entries) {
  let moved = false;
  const next = (Array.isArray(entries) ? entries : []).map((e) => {
    if (e?._timeCrunchSkipped === undefined) return e;
    const leftOut = slotAllSets(e).length === 0;
    if (e._timeCrunchSkipped === leftOut) return e;
    moved = true;
    return { ...e, _timeCrunchSkipped: leftOut };
  });
  return moved ? next : entries;
}

/** The slot's target with the choice applied: a ceiling, so an easier day's lower count still wins. */
export function shortCap(count, entry) {
  const keep = entry?._shortKeep;
  if (!(keep > 0)) return count;
  return Number.isFinite(count) ? Math.min(count, keep) : keep;
}

/**
 * What the finish records: one line a lift whose sets were left out on purpose. `planned` is what the slot was served
 * without the choice. Sets the person did anyway are not left out.
 *
 * @param {Array} entries  the workout's slots at the finish
 * @param {(entry: object) => number|null} plannedFor
 * @param {(entry: object) => number} loggedFor  working sets logged on the slot
 */
export function leftOutAtFinish(entries, { plannedFor, loggedFor }) {
  const out = [];
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!isShortSlot(e) && !e?._timeCrunchSkipped) continue;
    const planned = Number(e._ownSets ? e._shortOf : plannedFor(e));
    const keep = e._timeCrunchSkipped ? 0 : e._shortKeep;
    if (!e.exercise?.id || !Number.isFinite(planned) || planned <= Math.max(keep, Number(loggedFor(e)) || 0)) continue;
    out.push({ exerciseId: e.exercise.id, muscle: e.exercise.primaryMuscle ?? null, rowId: e.routineExercise?.id ?? null, planned, kept: keep });
  }
  return out;
}

/** One stored event for one of leftOutAtFinish's lines (database.createAdaptationEvent's argument). */
export const shortEvent = (line, { workoutId, mesocycleWeekId }) => ({
  mesocycleWeekId,
  muscle: line.muscle,
  exerciseId: line.exerciseId,
  decision: SHORT_ON_TIME,
  delta: line.kept - line.planned,
  reasonCode: SHORT_ON_TIME,
  reasonText: 'You chose a shorter workout.',
  id: `ae_short_${workoutId}_${line.rowId ?? line.exerciseId}`, // the same line written twice is one record
  signals: { workoutId, rowId: line.rowId, planned: line.planned, kept: line.kept },
});

const own = (e, camel, snake) => e?.[camel] ?? e?.[snake];

/** What was left out by choice, by workout id, from stored events. A finish that was retried counts once. */
export function leftOutByWorkout(events) {
  const byWorkout = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    if (own(e, 'reasonCode', 'reason_code') !== SHORT_ON_TIME) continue;
    let s = own(e, 'signalsJson', 'signals_json') ?? null;
    try { s = typeof s === 'string' ? JSON.parse(s) : s; } catch (_) { s = null; }
    const planned = Number(s?.planned);
    const kept = Number(s?.kept);
    const exerciseId = own(e, 'exerciseId', 'exercise_id');
    if (!s?.workoutId || !exerciseId || !(planned > kept) || !(kept >= 0)) continue;
    if (!byWorkout.has(s.workoutId)) byWorkout.set(s.workoutId, new Map());
    byWorkout.get(s.workoutId).set(s.rowId ?? exerciseId, { exerciseId, muscle: e.muscle ?? null, planned, kept });
  }
  return new Map([...byWorkout].map(([id, lines]) => [id, [...lines.values()]]));
}

/** Sets of one line that were neither asked for nor done. A set added to the workout later takes its place back. */
export const setsLeftOut = (line, logged = 0) => Math.max(0, line.planned - Math.max(line.kept, Number(logged) || 0));

/** Did a lift do fewer sets than planned that day because of the choice? `logged` is its working sets in that workout. */
export const trimmedByChoice = (lines, exerciseIds, logged) => (lines ?? [])
  .some((l) => exerciseIds.includes(l.exerciseId) && setsLeftOut(l, logged) > 0);

/**
 * The block review: was too little of a muscle's own plan done to judge its dose, because its sets were left out by
 * choice? Under `floor` of the plan, and either at least half of what is missing was left out, or taking those sets off
 * the plan is the only thing that would let the muscle be judged.
 */
export function shortfallByChoice({ planned, done, leftOut, floor }) {
  if (!(planned > 0) || !(leftOut > 0) || done / planned >= floor) return false;
  const asked = planned - leftOut;
  return leftOut * 2 >= planned - done || (asked > 0 && done / asked >= floor);
}

/** "You chose a shorter workout. 2 exercises left out and 3 sets fewer, by choice." or null. */
export function shortSummary(lines) {
  const list = Array.isArray(lines) ? lines : [];
  const whole = list.filter((l) => l.kept === 0).length;
  const sets = list.filter((l) => l.kept > 0).reduce((n, l) => n + setsLeftOut(l), 0);
  const parts = [whole ? `${count(whole, 'exercise')} left out` : null, sets ? `${count(sets, 'set')} fewer` : null].filter(Boolean);
  return parts.length ? `You chose a shorter workout: ${parts.join(' and ')}. Nothing here counts as missed.` : null;
}
