/**
 * Shared pure helpers for live-session set counting.
 *
 * Extracted from ActiveWorkoutScreen (COMP-001) so the screen, the
 * notification path, and the upcoming Live Activity fix (COMP-019) and
 * watch companion (COMP-020) all derive "Set N of M" from the same
 * counting rule. The original "Set 3 of 2" defect came from counting
 * warm-up sets alongside working sets in one consumer; one shared
 * derivation makes that defect class unrepresentable.
 */

import { kgByReps, unitLabel } from './format';
import { weightCarriesAcross } from './bestCoach/trainingEvidence';

// Drop sets count for weekly volume but NOT towards the set-target progress.
// Only straight, amrap, myo-reps, rest-pause and superset sets tick the
// target counter.
export function countProgressSets(sets) {
  return sets.filter(s => {
    const t = s.setType ?? s.set_type ?? 'straight';
    return t !== 'warmup' && t !== 'dropset';
  }).length;
}

/**
 * The set number to stamp on the next logged set, numbered WITHIN its own
 * kind: working sets read 1, 2, 3 regardless of any warm-ups logged first,
 * and warm-ups get their own 1, 2 sequence (set_type distinguishes them).
 * Counting warm-ups alongside working sets is the WK-3 defect this prevents
 * (the first working set after a warm-up used to read "2").
 *
 * @param {Array} loggedSets  sets already logged for the current exercise
 * @param {boolean} isWarmup  whether the set being logged is a warm-up
 * @returns {number} 1-based position within the matching kind
 */
export function setNumberForKind(loggedSets, isWarmup) {
  return (loggedSets ?? []).filter(s =>
    ((s.setType ?? s.set_type ?? 'straight') === 'warmup') === isWarmup
  ).length + 1;
}

/**
 * The set numbers a list of sets should carry, numbered WITHIN each kind in the
 * order given (the same split setNumberForKind uses for the next set): warm-ups
 * read 1, 2, 3 on their own, every other type reads 1, 2, 3 together. Pure: the
 * database renumber (database.renumberWorkoutSets) and the screen's local state
 * both read this one rule, so a delete, a type change or a reorder can never
 * leave the screen and the stored rows numbering differently.
 *
 * @param {Array} sets  one exercise's sets in display order ({ id, setType|set_type })
 * @returns {Array<{ id: *, setNumber: number }>} one entry per set, same order
 */
export function renumberSetsByKind(sets) {
  let warm = 0;
  let work = 0;
  return (sets ?? []).map((s) => {
    const isWarm = (s.setType ?? s.set_type ?? 'straight') === 'warmup';
    return { id: s.id, setNumber: isWarm ? ++warm : ++work };
  });
}

/**
 * Exercises the person has not touched: not dropped by Time Crunch
 * (`_timeCrunchSkipped`) and with no logged set at all, in session order.
 * Reads the same entries shouldConfirmBeforeFinish reads, so the finish
 * prompts and the ended-early confirm agree on what "missed" means.
 *
 * @param {Array} workoutExercises  session entries ({ exercise, sets, _timeCrunchSkipped })
 * @returns {Array<{ index: number, id: *, name: string }>}
 */
/**
 * Every set logged in a session slot, including the sets logged on an
 * exercise that was swapped out of it (LOC-860, F-179). A swap starts the new
 * exercise on an empty `sets` list; what was already logged stays on the slot
 * as `swappedOutSets: [{ exercise, sets }]`, so it is still shown, still
 * counted and never silently discarded.
 *
 * @param {?{sets?: Array, swappedOutSets?: Array<{sets?: Array}>}} slot
 * @returns {Array} swapped-out sets first, then the current exercise's
 */
export function slotAllSets(slot) {
  const before = Array.isArray(slot?.swappedOutSets)
    ? slot.swappedOutSets.flatMap((g) => (Array.isArray(g?.sets) ? g.sets : []))
    : [];
  return [...before, ...(Array.isArray(slot?.sets) ? slot.sets : [])];
}

/**
 * The slot after a mid-session swap: the new exercise with an empty set list,
 * and the sets already logged kept, with their weights, beside it.
 *
 * @param {object} slot  the session entry being swapped
 * @param {{exercise: object, routineExercise?: object, loggedSets?: Array}} swap
 * @returns {object} the replacement entry
 */
export function swapExerciseInSlot(slot, { exercise, routineExercise, loggedSets = [] }) {
  const sets = Array.isArray(slot?.sets) && slot.sets.length ? slot.sets : (loggedSets || []);
  const previous = Array.isArray(slot?.swappedOutSets) ? slot.swappedOutSets : [];
  return {
    ...slot,
    exercise,
    routineExercise,
    sets: [],
    swappedOutSets: sets.length && slot?.exercise
      ? [...previous, { exercise: slot.exercise, sets }]
      : previous,
    _userAdded: true,
  };
}

/**
 * The weight a swapped-in exercise starts from (LOC-860, F-179). A swap used
 * to leave the new exercise's weight empty, so the lifter retyped it. The
 * slot's weight carries instead: the last working set logged on the outgoing
 * exercise, or, before anything was logged, the weight the entry showed. It is
 * only ever a suggestion: the screen marks it as one (`isGhost`), so the
 * F-180 confirmation applies and it is never saved without the lifter. The
 * replacement's own last session, when there is one, wins over it.
 *
 * @param {{loggedSets?: Array, entry?: ?{weight?: *}}} input
 * @returns {?number} a positive weight, or null when there is none to carry
 */
export function swapCarryWeight({ loggedSets = [], entry = null, from = null, to = null } = {}) {
  // Best coach 5.2 item 5 (D278): a barbell weight is not a dumbbell weight, so it is left blank.
  if (from && to && !weightCarriesAcross(from, to)) return null;
  const working = (Array.isArray(loggedSets) ? loggedSets : [])
    .filter((s) => (s?.setType ?? s?.set_type ?? 'straight') !== 'warmup');
  const last = working.length ? working[working.length - 1] : null;
  const fromLogged = last ? Number(last.weight) : NaN;
  if (Number.isFinite(fromLogged) && fromLogged > 0) return fromLogged;
  const fromEntry = entry ? Number(entry.weight) : NaN;
  return Number.isFinite(fromEntry) && fromEntry > 0 ? fromEntry : null;
}

/**
 * How a finished session reads (LOC-1118). The Finish handler records `ended_early` from this, so it is the
 * one place that decides it: some planned slot has logged sets and some planned slot has none. Sets logged on
 * an exercise that was swapped out of a slot (`swappedOutSets`) and extra sets on any slot count as work done,
 * through `slotAllSets`; a swap or extra sets alone never make a session ended early. With nothing logged at
 * all it is not an ended-early session either (the ordinary empty-session copy stands).
 *
 * @param {Array} workoutExercises  the session's slots
 * @returns {{performed: Array, unperformed: Array, isEndedEarly: boolean}}
 */
export function classifyFinish(workoutExercises) {
  const slots = Array.isArray(workoutExercises) ? workoutExercises : [];
  const performed = slots.filter((e) => slotAllSets(e).length > 0);
  // A lift left out for time was not asked for, so it never makes the workout "ended early" (as shouldConfirmBeforeFinish).
  const unperformed = slots.filter((e) => slotAllSets(e).length === 0 && !e?._timeCrunchSkipped);
  return { performed, unperformed, isEndedEarly: performed.length > 0 && unperformed.length > 0 };
}

export function missedExercises(workoutExercises) {
  const out = [];
  (workoutExercises ?? []).forEach((e, index) => {
    if (!e || e._timeCrunchSkipped) return;
    if (slotAllSets(e).length > 0) return;
    out.push({ index, id: e.exercise?.id ?? null, name: e.exercise?.name ?? 'an exercise' });
  });
  return out;
}

/**
 * Whether every exercise the session intends to work (not Time Crunch
 * dropped) has at least one non-warm-up set (a warm-up alone is not "done").
 * Drives the "That is everything" finish prompt.
 */
export function everyExerciseHasWorkingSet(workoutExercises) {
  const planned = (workoutExercises ?? []).filter((e) => e && !e._timeCrunchSkipped);
  return planned.length > 0 && planned.every((e) => slotAllSets(e).some(
    (s) => (s.setType ?? s.set_type ?? 'straight') !== 'warmup',
  ));
}

/**
 * The names of the missed exercises as one calm phrase: "A", "A and B",
 * "A, B and N more".
 *
 * @param {Array<{ name: string }>} missed  output of missedExercises
 * @returns {string}
 */
export function missedNamesPhrase(missed) {
  const names = (missed ?? []).map((m) => m.name);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/**
 * Whether a set still to come can be removed (the swipe's Delete on a pending row, the row sheet's Remove set and the
 * exercise menu's Remove set).
 *
 * The floor (2026-12-18, owner: "I am done with this exercise at two sets"): once at least one WORKING set is logged,
 * every unlogged row may go, the last one included; the target then equals the sets logged and the exercise counts as
 * complete (Add set brings a row back). With nothing logged the exercise keeps its last row, because removing it would
 * leave an exercise with no set at all: that is "Remove exercise" in the More sheet.
 *
 * @param {number} targetSets     the exercise's current target
 * @param {number} workingLogged  working sets already logged
 */
export function canRemovePendingSet(targetSets, workingLogged) {
  if (!Number.isFinite(targetSets)) return false;
  const logged = workingLogged ?? 0;
  const pending = targetSets - logged;
  return logged > 0 ? pending >= 1 : pending > 1;
}

/**
 * The Remove set row's state. The row is always shown; when nothing can be
 * removed it is disabled and says why in plain words.
 *
 * @returns {{ enabled: boolean, reason: string|null }}
 */
export function removeSetState(targetSets, workingLogged) {
  if (canRemovePendingSet(targetSets, workingLogged)) return { enabled: true, reason: null };
  const logged = workingLogged ?? 0;
  if (logged > 0) return { enabled: false, reason: 'Every set is logged, so there is no set left to remove.' };
  return { enabled: false, reason: 'This is your only set. To drop the exercise, use More, then Remove exercise.' };
}

/**
 * The Last cell's source: the previous session's working set at this exact
 * position, or null. A row with no matching set shows the empty indicator; a
 * value from a different set is never carried over to it.
 */
export function lastWorkingSetAt(prevWorkingSets, workingIndex) {
  if (!Array.isArray(prevWorkingSets) || !Number.isInteger(workingIndex) || workingIndex < 0) return null;
  return prevWorkingSets[workingIndex] ?? null;
}

// getBestAnchorSet (best-working-set seed) and prefillRepsForTarget
// (beat-anchor-by-one-rep) were RETIRED in Campaign 20 Phase 2 Stage 12
// (docs/live-prescription-campaign-20-2026-08-16/
// CAMPAIGN-20-PHASE-1-DESIGN.md §3, authorities #2 and #3: MERGE). Both had
// zero production callers once ActiveWorkoutScreen.js was wired through the
// resolver. Their ideas live on inside src/lib/livePrescription.js: the
// never-seed-below-session-best rule is the resolver's session-start
// contract, and the beat-one-rep rule is the resolver's rep-progression
// micro-rule, applied consistently instead of on one path only.

/**
 * L07-F10: whether finishing the workout right now needs the "Finish
 * workout?" confirm.
 *
 * The confirm exists to stop a silent discard: either nothing was logged at
 * all, or a planned exercise is about to be left with zero sets. When every
 * exercise the session actually intends to work (i.e. not one Time Crunch
 * consciously dropped via `_timeCrunchSkipped` - that's a deliberate choice,
 * not an abandonment) already carries at least one logged set, AND at least
 * one set has been logged overall, finishing loses nothing, so the confirm
 * can be skipped.
 *
 * @param {Array} workoutExercises  session exercise entries ({ sets, _timeCrunchSkipped })
 * @returns {boolean} true when the "Finish workout?" confirm should show
 */
export function shouldConfirmBeforeFinish(workoutExercises) {
  const entries = workoutExercises ?? [];
  const totalLoggedSets = entries.reduce((sum, e) => sum + slotAllSets(e).length, 0);
  if (totalLoggedSets === 0) return true; // zero sets logged: warn accurately
  const planned = entries.filter(e => !e._timeCrunchSkipped);
  const everyPlannedExerciseLogged = planned.length > 0 && planned.every(e => slotAllSets(e).length > 0);
  return !everyPlannedExerciseLogged; // true = a planned exercise would be silently abandoned
}

/**
 * Whether a weight entry may be logged. Bodyweight movements accept any (no
 * load needed); everything else needs a positive numeric load, so a blank or
 * zero field blocks the save rather than silently persisting a 0 kg set.
 *
 * @param {string|number|null} weightRaw  the raw weight field value
 * @param {boolean} isBodyweight          whether the exercise is bodyweight
 * @returns {boolean} true when the set is safe to log
 */
export function isLoggableWeight(weightRaw, isBodyweight) {
  if (isBodyweight) return true;
  const weightNum = parseFloat(weightRaw);
  return !(weightRaw === '' || weightRaw == null || isNaN(weightNum) || weightNum <= 0);
}

// Parse a free-typed mm:ss (or plain seconds) string into total seconds.
// "1:30" -> 90, "90" -> 90, "" -> '' (kept blank so the field can be cleared).
export function parseTimeToSeconds(text) {
  if (text == null || text === '') return '';
  // Android's number pad has no colon (D220 addendum 37): the first dot or
  // comma typed is the minute separator, so 1.30 is 1:30, never 1 second.
  const t = String(text).trim().replace(/[.,]/, ':');
  if (t.includes(':')) {
    const [m, s] = t.split(':');
    const mm = parseInt(m, 10);
    const ss = parseInt(s, 10);
    if (Number.isNaN(mm) && Number.isNaN(ss)) return '';
    return (Number.isNaN(mm) ? 0 : mm) * 60 + (Number.isNaN(ss) ? 0 : ss);
  }
  const n = parseInt(t, 10);
  return Number.isNaN(n) ? '' : n;
}

// A prescribed range ("6-10", "6 - 10", "6–10") typed or pasted into a number
// field. Ranges belong to pending rows and the plan, never to a logged set.
function looksLikeRange(raw) {
  return typeof raw === 'string' && /\d\s*[-\u2013\u2014]\s*\d/.test(raw);
}

export function validateSetEntryValue({
  value,
  exercise,
  units = 'kg',
  actualRepsOverride = null,
  weightAction = 'completing this set',
}) {
  const exerciseType = exercise?.exerciseType || exercise?.exercise_type || 'weight_reps';
  const isTimed = exerciseType === 'duration' || exerciseType === 'distance';
  const isWeightReps = exerciseType === 'weight_reps' || exerciseType === 'weighted_bodyweight';
  const repsRaw = actualRepsOverride != null ? actualRepsOverride : value?.reps;
  // LOC-860 (F-180): "6-10" is the plan's range, not what was lifted. parseInt
  // would read it as 6 and log a number the lifter never typed, so a range (or
  // any text with a dash between numbers) in reps or weight is refused.
  if (looksLikeRange(repsRaw) || (!isTimed && looksLikeRange(value?.weight))) {
    return {
      ok: false,
      title: looksLikeRange(repsRaw) ? (isTimed ? 'Time needed' : 'Reps needed') : 'Weight needed',
      message: 'A range such as 6–10 is the plan, not what you lifted. Type the single number you did, then log the set.',
    };
  }
  const actualReps = typeof repsRaw === 'number' ? repsRaw : parseInt(repsRaw, 10);

  if (!Number.isFinite(actualReps) || actualReps < 1) {
    return {
      ok: false,
      title: isTimed ? 'Time needed' : 'Reps needed',
      message: isTimed
        ? 'Add how long the set lasted, then log the set.'
        : 'Add the number of reps you did, then log the set.',
    };
  }

  const isBodyweight = /body\s*weight/i.test(exercise?.equipment || '');
  const skipWeightCheck = exerciseType === 'reps_only' || exerciseType === 'duration';
  if (!skipWeightCheck && !isLoggableWeight(value?.weight, isBodyweight)) {
    // A distance exercise keeps its distance in the weight field, so its
    // refusal names the distance, never a weight (audit D11).
    if (exerciseType === 'distance') {
      return {
        ok: false,
        title: 'Distance needed',
        message: `Add the distance you covered before ${weightAction}.`,
      };
    }
    return {
      ok: false,
      title: 'Weight needed',
      message: `Add the weight you used (in ${unitLabel(units)}) before ${weightAction}.`,
    };
  }

  return {
    ok: true,
    actualReps,
    weight: parseFloat(value?.weight) || 0,
    exerciseType,
    isTimed,
    isWeightReps,
  };
}

// Format an integer number of seconds as mm:ss for the duration / distance
// schemas (a logged set stores its seconds in the reps column).
export function formatSeconds(total) {
  const n = typeof total === 'number' ? total : (parseInt(total, 10) || 0);
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/**
 * The display string + Est-1RM eligibility for one already-logged set, made
 * exercise_type aware. distance reuses the `weight` column for its value
 * (metres/yards) and the reps column for seconds; duration reuses reps for
 * seconds; reps_only carries no load. Without this, a logged run printed
 * "400kg × 90" with a bogus "Est. max ≈…kg" (the weight column held metres).
 * weight_reps / weighted_bodyweight (and any unknown type, for safety) keep the
 * one set grammar (kgByReps: "72.5 kg × 8") with the 1RM estimate shown.
 *
 * @param {object} set            logged set ({ weight, actualReps|reps })
 * @param {string} units          the unit the person reads gym weights in ('kg' | 'lbs'); the set's weight is stored kg
 * @param {string} exerciseType   the parent exercise's type
 * @returns {{ text: string, showE1RM: boolean }}
 */
export function formatLoggedSet(set, units, exerciseType = 'weight_reps') {
  const type = exerciseType || 'weight_reps';
  const reps = set.actualReps ?? set.actual_reps ?? set.reps ?? 0;
  if (type === 'reps_only') {
    return { text: `${reps} reps`, showE1RM: false };
  }
  if (type === 'duration') {
    return { text: formatSeconds(reps), showE1RM: false };
  }
  if (type === 'distance') {
    // Distance unit mirrors SetEntry: metric users get metres, others yards.
    // Distance is stored in metres whatever unit gym weights are read in.
    const distUnit = 'm';
    const dist = set.weight ?? 0;
    return { text: `${dist}${distUnit} · ${formatSeconds(reps)}`, showE1RM: false };
  }
  return { text: kgByReps(set.weight, reps, { units }), showE1RM: true };
}

// ─── Entry provenance (D219 learner data path) ───────────────────────────────
//
// `workout_sets.entry_typed` (local INTEGER, cloud boolean; cloud counterpart
// supabase/migrate_189_workout_sets_entry_typed.sql) is ONE extra fact about a
// logged set, kept beside it and never in place of anything in it. Register
// D219, "Founder answers on the learner design, 2026-10-05"; evidence
// docs/audit/plan-builder-science-2026-10-04/05-LEARNER-RECON.md candidate C.
//
//   1     the person typed or changed the weight or the reps
//   0     the weight and the reps are exactly what the screen filled in
//   NULL  unknown: every set logged before the column existed, and every set
//         logged by a path that cannot compare an entry with a fill (a watch
//         event, an import, a row pulled from a copy that lacks the fact).
//         Unknown is never guessed into 0 or 1.
//
// The recovery learner reads it to tell a logged number that is a measurement
// (typed) from one the screen supplied and the person accepted (kept). It
// describes how a number was entered, nothing about the person or their body,
// and it never changes how a set's weight, reps or completion are saved or
// shown.

/**
 * One stored or incoming flag as 1, 0 or null. Accepts the local integers and
 * the cloud booleans; anything else (undefined, null, a string, 2, NaN) is
 * null, so a malformed value reads as unknown rather than as a claim.
 *
 * @param {*} value
 * @returns {1|0|null}
 */
export function normaliseEntryTyped(value) {
  if (value === 1 || value === true) return 1;
  if (value === 0 || value === false) return 0;
  return null;
}

// An entry is blank (nothing in the box) or a number, whether it was kept as a
// number or typed and held as text.
const _blankEntry = (v) => v == null || v === '';
const _sameReps = (a, b) => {
  if (_blankEntry(a) || _blankEntry(b)) return _blankEntry(a) && _blankEntry(b);
  return Number(a) === Number(b);
};

/**
 * Whether the entry being logged was typed (or changed) by the person, or kept
 * exactly as the screen filled it in. It is the comparison the logger already
 * makes to decide whether an entry holds unsaved work
 * (ActiveWorkoutScreen.hasInProgressSetEntry: the weight read as text, the reps
 * against the seed), applied at the moment a set is logged. `seed` is what the
 * screen last filled in by itself (the prescription's weight and reps, the
 * carry-forward after a logged set, the first working set after a warm-up).
 *
 * `loggedReps` is the reps number that will be STORED. It differs from the
 * entry's own reps only on a path that builds the number from more than the
 * box: a cluster set (myo-reps, rest-pause) stores the sum of the mini-sets the
 * person typed, so a cluster that added a mini-set is typed whatever the box
 * said.
 *
 * Unknown is null: no entry, or no seed to compare it with.
 *
 * @param {{ entry: ?{weight: *, reps: *}, seed: ?{weight: *, reps: *}, loggedReps?: ?number }} input
 * @returns {1|0|null}
 */
export function deriveEntryTyped({ entry, seed, loggedReps = null } = {}) {
  if (!entry || typeof entry !== 'object' || !seed || typeof seed !== 'object') return null;
  const sameWeight = String(entry.weight ?? '') === String(seed.weight ?? '');
  const sameReps = _sameReps(entry.reps, seed.reps)
    && (loggedReps == null || _sameReps(loggedReps, entry.reps));
  return sameWeight && sameReps ? 0 : 1;
}

/**
 * Whether the entry holds numbers the lifter put there. `seeds` are the figures the screen filled in itself: the
 * one in force when the entry was drawn and the one in force now. A re-seed writes the new seed at once and the entry
 * a render later, so an entry equal to EITHER is untouched; one seed alone called it an unlogged set in that gap
 * (24 Dec 2026: Finish with a logged set still open for editing).
 *
 * @param {{weight: *, reps: *}} entry
 * @param {Array<?{weight: *, reps: *}>} seeds
 * @returns {boolean}
 */
export function entryDiffersFromSeeds(entry, seeds) {
  return !(seeds || []).some((seed) => (
    String(entry?.weight ?? '') === String(seed?.weight ?? '') && entry?.reps === seed?.reps
  ));
}

/**
 * Whether the numbers in the entry are the lifter's own (LOC-860, F-180): the
 * one answer behind both the confirming tap (`suggestionNeedsConfirmation`)
 * and the set draft (a draft is only ever lifter input, audit D1a). They are
 * the lifter's when they differ from `seed` (what the screen filled in, the
 * record `deriveEntryTyped` reads), or when the lifter confirmed or typed
 * exactly these numbers (`confirmed`). The `isGhost` flag alone never makes
 * numbers the lifter's: a seed written with the flag false is still a seed.
 * No seed to compare with counts as the lifter's, as `deriveEntryTyped`'s
 * unknown does.
 *
 * @param {{entry: ?{weight: *, reps: *, isGhost?: boolean}, seed?: ?{weight: *, reps: *},
 *   confirmed?: ?{weight: *, reps: *}}} input
 * @returns {boolean}
 */
export function entryIsLifterInput({ entry, seed = null, confirmed = null } = {}) {
  if (!entry) return false;
  if (confirmed
    && String(confirmed.weight ?? '') === String(entry.weight ?? '')
    && _sameReps(confirmed.reps, entry.reps)) return true;
  if (entry.isGhost) return false;
  return deriveEntryTyped({ entry, seed }) !== 0;
}

/**
 * Whether the tick on the entry must first ask the lifter to confirm it
 * (LOC-860, F-180). An entry is a suggestion when it is still exactly what the
 * screen filled in: the same weight and reps as `seed`, the record the screen
 * writes at every programmatic fill (`seededEntryRef`, which `deriveEntryTyped`
 * reads for `entry_typed`). Nothing here depends on how a seed site chose to
 * flag its entry, so a new way of filling the entry cannot reopen the hole: a
 * suggestion carried from a warm-up, a circuit station's weight with the
 * prescribed reps, a swap's carried weight and the plan's own numbers all
 * count. The `isGhost` flag still counts as well.
 *
 * Not asked to confirm:
 *  - a warm-up entry: the lifter picked that row from the ramp;
 *  - an entry the lifter typed, stepped or chose from history (it no longer
 *    equals the seed);
 *  - an exact repeat of the lifter's own last working set (ruling A of
 *    LOC-860: the tick is the input, so repeated sets stay one tap);
 *  - numbers the lifter already confirmed (`confirmed`, the same weight and
 *    reps as the first tap), so the second tap logs.
 *
 * @param {{entry: ?{weight: *, reps: *, setType?: string, isGhost?: boolean},
 *   seed?: ?{weight: *, reps: *}, lastWorking?: ?{weight: *, actualReps?: *, reps?: *},
 *   confirmed?: ?{weight: *, reps: *}}} input
 * @returns {boolean}
 */
export function suggestionNeedsConfirmation({
  entry, seed = null, lastWorking = null, confirmed = null,
} = {}) {
  if (!entry || (entry.setType ?? 'straight') === 'warmup') return false;
  if (entryIsLifterInput({ entry, seed, confirmed })) return false;
  if (!lastWorking) return true;
  const lastReps = lastWorking.actualReps ?? lastWorking.reps ?? null;
  const sameWeight = Number(entry.weight) === Number(lastWorking.weight) && !_blankEntry(entry.weight);
  return !(sameWeight && _sameReps(entry.reps, lastReps));
}

/**
 * The numbers an untouched (ghost) next entry shows. The engine's prescription
 * wins where it has numbers to give (prefill). Where it has none (an excluded
 * set type, no starting load), the new set inherits the preceding working
 * set's weight and reps, never the prescription's minimum rep placeholder.
 * Only a working set counts as "preceding" (a warm-up never seeds it), and
 * nothing of the logged set but weight and reps is carried.
 *
 * @param {{prefill?:boolean, weight?:(number|string|null), repsTarget?:(number|null)}} live
 * @param {{weight?:any, actualReps?:any, reps?:any}|null} lastWorking
 * @returns {{weight:any, reps:any, isGhost:boolean}}
 */
export function nextEntrySeed({ live, lastWorking = null, swapCarriedWeight = null, defaultReps }) {
  const carriedWeight = lastWorking && lastWorking.weight != null && lastWorking.weight !== '' ? lastWorking.weight : swapCarriedWeight;
  const carriedReps = lastWorking ? (lastWorking.actualReps ?? lastWorking.reps ?? null) : null;
  const weight = live.prefill ? (live.weight ?? carriedWeight ?? '') : (carriedWeight ?? '');
  const reps = live.prefill && live.repsTarget != null
    ? live.repsTarget
    : (carriedReps ?? live.repsTarget ?? defaultReps);
  return { weight, reps, isGhost: !!live.prefill && live.weight != null };
}

/**
 * An exercise's target once the lifter's own Add set / Remove set adjustment is applied: the base count
 * plus the adjustment, never below one set. The one count the exercise list, the segment bar and the
 * logger table all read.
 *
 * @param {number} base        the plan's (or session's) set count for the exercise
 * @param {number} [adjustment] the net Add set (+1) and Remove set (-1) taps on it
 */
export function effectiveTargetSets(base, adjustment = 0) {
  const b = Number.isFinite(base) ? base : 0;
  const a = Number.isFinite(adjustment) ? adjustment : 0;
  return Math.max(1, b + a);
}

/** Whether any set is logged in the workout, on an exercise since swapped out included. */
export function workoutHasSets(list) {
  return (list || []).some((e) => (e?.sets?.length || 0) > 0 || (e?.swappedOutSets || []).some((g) => (g?.sets?.length || 0) > 0));
}
