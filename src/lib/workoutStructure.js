/**
 * workoutStructure.js - brief section 6: did a finished workout change the
 * STRUCTURE of the routine it started from, and what would saving that
 * structure write?
 *
 * Pure: no I/O, no store. The logger reads the routine rows and the session
 * and passes plain data in; src/lib/routineStructureSave.js runs the writes.
 *
 * Structure means the exercises, their order, the working-set count of each,
 * and (where the routine stores them) the warm-up and set-classification
 * layout. Weights and reps the lifter achieved are NOT structure: nine reps
 * against 8 to 12 never changes anything here, and no write built from this
 * module carries an achieved weight or rep count.
 *
 * Entry shape, for both sides of a comparison, in workout order:
 *   { rowId, exerciseId, sets, warmupSets?, setTypes? }
 * `rowId` is the routine_exercises row (null for an exercise added in the
 * workout). `warmupSets` and `setTypes` are optional: a routine that does not
 * store them has no baseline, so the comparison leaves them out rather than
 * flag every session that has a warm-up.
 */
import { hasShortMark, shortCap } from './shortOnTime';
import { addedSetCount } from './addedLift';

/** Rep range used for an exercise added to a routine, as the routine screen does. */
const FALLBACK_REPS_MIN = 6;
const FALLBACK_REPS_MAX = 12;

/** The rep range of an exercise with no plan row: its own. The logger works in it and a saved routine is given it, so the two agree. */
export function addedRepRange(exercise) {
  return {
    repsMin: exercise?.defaultRepMin || exercise?.default_rep_min || FALLBACK_REPS_MIN,
    repsMax: exercise?.defaultRepMax || exercise?.default_rep_max || FALLBACK_REPS_MAX,
  };
}

/**
 * The routine's own structure, from getRoutineExercisesWithDetails rows.
 * Rows named in `ignoreRowIds` (served around a limitation, or swapped for
 * today because of one) are left out: they are not the lifter's edit to make.
 *
 * @param {Array<{routineExercise: object, exercise?: object}>} rows
 * @param {{ignoreRowIds?: Iterable<string>}} [opts]
 */
export function routineBaseline(rows, { ignoreRowIds = [] } = {}) {
  const skip = new Set(ignoreRowIds);
  return (Array.isArray(rows) ? rows : [])
    .map((r) => r?.routineExercise)
    .filter((re) => re && re.id != null && !skip.has(re.id))
    .map((re) => ({
      rowId: re.id,
      exerciseId: re.exerciseId,
      sets: Math.max(1, Number(re.recommendedSets) || 3),
      groupId: re.supersetGroupId ?? null,
    }));
}

/**
 * How many sets the app served on each routine row, before the lifter's own Add
 * set or Remove set: the count the logger opens an exercise with (the week's
 * allocation, else the routine's; a session adjustment; the readiness trim, the
 * lower of the two). The logger's `adjustedSetCount` is the same sum for the
 * exercise on screen. A swap made part-way (`_ownSets`) carries its own counts,
 * so its row was served what its joined slots hold together.
 *
 * @param {object} input
 * @param {Array} input.slots the workout's slots, one per routine row (joinSwappedSlots output)
 * @param {Array} [input.liveSlots] the slots before that join
 * @param {?Record<string, number>} [input.allocation] this week's sets, by exercise id
 * @param {?Array} [input.sessionAdjustments]
 * @param {?function(number): number} [input.ease] the readiness trim in force (null when none, or dismissed)
 * @returns {Record<string, number>} by routine row id; a row with no known count is left out
 */
export function servedSetCounts({
  slots, liveSlots = slots, allocation = null, sessionAdjustments = null, ease = null,
}) {
  const live = Array.isArray(liveSlots) ? liveSlots : [];
  const out = {};
  for (const slot of Array.isArray(slots) ? slots : []) {
    const rowId = slot?.routineExercise?.id ?? null;
    const exerciseId = slot?.exercise?.id;
    if (rowId == null || exerciseId == null) continue;
    let count = null;
    if (slot._ownSets) {
      if (slot._swappedFrom != null) {
        count = Number(slot.routineExercise.recommendedSets) || 0;
        const seen = new Set();
        for (let from = slot._swappedFrom; from != null && !seen.has(from);) {
          seen.add(from);
          const id = from;
          const prev = live.find((e) => e?.routineExercise?.id === id);
          count += Number(prev?.routineExercise?.recommendedSets) || 0;
          from = prev?._swappedFrom ?? null;
        }
      }
    } else {
      const planned = allocation?.[exerciseId] ?? slot.routineExercise.recommendedSets;
      const adj = (sessionAdjustments ?? []).find((a) => a.exerciseId === exerciseId && !a.reverted);
      count = adj && adj.setDelta !== 0 ? adj.adjustedSets : planned;
      const eased = ease ? ease(planned) : null;
      if (Number.isFinite(eased)) count = Number.isFinite(count) ? Math.min(count, eased) : eased;
    }
    count = shortCap(count, slot); // "Short on time": fewer sets served, never a change to the plan
    if (Number.isFinite(count) && count > 0) out[rowId] = count;
  }
  return out;
}

/**
 * The routine's count after the lifter's own change. Only what moved the count
 * AWAY from the routine is theirs: where the app served fewer sets, an added set
 * first gives those back, and where it served more, a removed set first takes
 * those off.
 */
function ownCountAfter(own, delta, servedCount) {
  const shown = (servedCount ?? own) + delta;
  if (servedCount < own && delta > 0) return Math.max(own, shown);
  if (servedCount > own && delta < 0) return Math.max(1, Math.min(own, shown));
  return Math.max(1, own + delta);
}

/**
 * The finished workout's structure.
 *
 * Set count is the routine's own count plus what the lifter did to it: Add set
 * and Remove set (`adjustments`, by exercise id), and working sets logged past
 * both the result and what was on screen. The served target (readiness, deload and weekly allocation move
 * it on their own) is never a change by itself: it only tells how much of an
 * Add set or Remove set put the routine's own count back (ownCountAfter).
 * Logging fewer sets than planned is not a change. A lift shortened for time keeps the routine's own count whatever was
 * added, removed or logged on it, and sets logged before "Full workout" (`_shortDone`) never raise it. An exercise added in the workout takes the working sets logged on it,
 * or the count the logger showed (last workout's, else the default) when none were.
 *
 * @param {object} input
 * @param {Array<{exercise: {id: *}, routineExercise?: ?{id?: *}, _capabilityTemp?: ?{fromId: *}, _userAdded?: boolean}>} input.slots workout order
 * @param {Array<{rowId: *, exerciseId: *, sets: number}>} input.baseline routineBaseline output (to find a slot's own count)
 * @param {Record<string, number>} [input.workingLogged] working sets logged, by exercise id
 * @param {Record<string, number>} [input.adjustments] Add set / Remove set, by exercise id
 * @param {Record<string, number>} [input.servedSets] sets the app served, by routine row id (servedSetCounts); absent = the routine's own
 * @param {Record<string, {warmupSets: number, setTypes: string[]}>} [input.layout] by exercise id
 * @param {Iterable<string>} [input.ignoreRowIds]
 * @param {number} [input.defaultSets]
 */
export function finishedStructure({
  slots, baseline = [], workingLogged = {}, adjustments = {}, servedSets = {}, layout = null, ignoreRowIds = [], defaultSets = 3,
}) {
  const skip = new Set(ignoreRowIds);
  const baseByRow = new Map(baseline.map((b) => [b.rowId, b]));
  const out = [];
  for (const slot of Array.isArray(slots) ? slots : []) {
    const rowId = slot?.routineExercise?.id ?? null;
    if (rowId != null && skip.has(rowId)) continue;
    // A substitute the app served around a limitation is the original's slot.
    const served = slot?._capabilityTemp && !slot?._userAdded ? slot._capabilityTemp.fromId : null;
    const exerciseId = served ?? slot?.exercise?.id ?? slot?.routineExercise?.exerciseId;
    if (exerciseId == null) continue;
    const logged = Number(workingLogged[exerciseId]) || 0;
    const own = rowId != null ? baseByRow.get(rowId) : null;
    const shortened = !!own && hasShortMark(slot);
    const delta = shortened ? 0 : Number(adjustments[exerciseId]) || 0;
    let sets;
    if (own) sets = ownCountAfter(own.sets, delta, servedSets[rowId]);
    else sets = logged > 0 ? logged : Math.max(1, (addedSetCount(slot) ?? defaultSets) + delta);
    // Sets the app served beyond the routine are not the lifter's: only logging past what was on screen counts.
    const onScreen = own ? (servedSets[rowId] ?? own.sets) + delta : 0;
    if (own && !shortened && logged > Math.max(sets, onScreen) && !(logged <= slot._shortDone)) sets = logged;
    const entry = { rowId: own ? rowId : null, exerciseId, sets };
    if (layout && layout[exerciseId]) {
      entry.warmupSets = layout[exerciseId].warmupSets;
      entry.setTypes = layout[exerciseId].setTypes;
    }
    out.push(entry);
  }
  return out;
}

const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * What changed structurally between the routine and the finished workout.
 *
 * @param {Array} original routineBaseline output (may carry warmupSets/setTypes if the routine stores them)
 * @param {Array} finished finishedStructure output
 * @returns {{changed: boolean, kinds: {added: boolean, removed: boolean, swapped: boolean,
 *   reordered: boolean, setCount: boolean, warmups: boolean, classifications: boolean},
 *   changes: Array<object>}}
 */
export function compareWorkoutStructure(original, finished) {
  const orig = Array.isArray(original) ? original : [];
  const fin = Array.isArray(finished) ? finished : [];
  const kinds = { added: false, removed: false, swapped: false, reordered: false, setCount: false, warmups: false, classifications: false };
  const changes = [];
  const finByRow = new Map(fin.filter((f) => f.rowId != null).map((f) => [f.rowId, f]));
  const origByRow = new Map(orig.map((o) => [o.rowId, o]));

  for (const f of fin) {
    if (f.rowId == null || !origByRow.has(f.rowId)) {
      kinds.added = true;
      changes.push({ kind: 'added', exerciseId: f.exerciseId, sets: f.sets });
    }
  }
  for (const o of orig) {
    const f = finByRow.get(o.rowId);
    if (!f) {
      kinds.removed = true;
      changes.push({ kind: 'removed', rowId: o.rowId, exerciseId: o.exerciseId });
      continue;
    }
    if (f.exerciseId !== o.exerciseId) {
      kinds.swapped = true;
      changes.push({ kind: 'swapped', rowId: o.rowId, fromExerciseId: o.exerciseId, toExerciseId: f.exerciseId });
    }
    if (f.sets !== o.sets) {
      kinds.setCount = true;
      changes.push({ kind: 'setCount', rowId: o.rowId, from: o.sets, to: f.sets });
    }
    if (o.warmupSets !== undefined && f.warmupSets !== undefined && o.warmupSets !== f.warmupSets) {
      kinds.warmups = true;
      changes.push({ kind: 'warmups', rowId: o.rowId, from: o.warmupSets, to: f.warmupSets });
    }
    if (Array.isArray(o.setTypes) && Array.isArray(f.setTypes) && !sameList(o.setTypes, f.setTypes)) {
      kinds.classifications = true;
      changes.push({ kind: 'classifications', rowId: o.rowId });
    }
  }
  // Reordered: the exercises that are in both, in a different relative order.
  const common = fin.filter((f) => f.rowId != null && origByRow.has(f.rowId)).map((f) => f.rowId);
  const commonOrig = orig.filter((o) => finByRow.has(o.rowId)).map((o) => o.rowId);
  if (!sameList(common, commonOrig)) {
    kinds.reordered = true;
    changes.push({ kind: 'reordered' });
  }
  return { changed: changes.length > 0, kinds, changes };
}

/**
 * Whether "Update existing routine" can be offered, and why not.
 *
 * - No routine (a blank workout): nothing to update.
 * - A library or sample routine, or one the lifter does not own: never.
 * - Every other routine, coached (programme) or not, for every structural
 *   change: added, removed, swapped, reordered, a changed set count. A
 *   programme routine's changes run through the same functions the plan
 *   screens use for each edit (src/lib/routineStructureSave.js), so the
 *   plan's facts and planned volume follow. The lifter's choice at finish is
 *   the consent those screens ask for one change at a time.
 * - Removing an exercise that sits in a superset or circuit would leave a
 *   partial group, so it is not offered.
 *
 * @param {{routine: ?{programmeId?: *, isLibrary?: *, isSample?: *, userId?: *}, userId: *,
 *   comparison: ReturnType<typeof compareWorkoutStructure>, original: Array}} input
 * @returns {{canUpdate: boolean, reason: ?string}}
 */
export function updateAvailability({ routine, userId, comparison, original = [] }) {
  if (!routine) return { canUpdate: false, reason: 'no-routine' };
  if (routine.isLibrary || routine.isSample) return { canUpdate: false, reason: 'library' };
  if (routine.userId != null && userId != null && routine.userId !== userId) return { canUpdate: false, reason: 'not-owner' };
  const k = comparison?.kinds ?? {};
  if (k.removed) {
    const groupOf = new Map(original.map((o) => [o.rowId, o.groupId ?? null]));
    const hitsGroup = (comparison.changes ?? []).some((c) => c.kind === 'removed' && groupOf.get(c.rowId));
    if (hitsGroup) return { canUpdate: false, reason: 'group' };
  }
  return { canUpdate: true, reason: null };
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * The structural changes in plain words, for the finish sheet and the
 * "Updated after your workout" notice. Built from compareWorkoutStructure's
 * changes; warm-up and classification layout are not routine structure, so
 * they are not listed.
 *
 * @param {ReturnType<typeof compareWorkoutStructure>} comparison
 * @param {{finished?: Array, nameOf?: (exerciseId: *) => string}} [opts]
 * @returns {string[]}
 */
export function describeStructureChanges(comparison, opts = {}) {
  return describeStructureChangeItems(comparison, opts).map((i) => i.line);
}

/**
 * The same lines, each with the comparison change it describes, so a caller can
 * check one change at a time (the finish sheet's pre-check of the plan's rules).
 * @returns {Array<{line: string, change: object}>}
 */
export function describeStructureChangeItems(comparison, { finished = [], nameOf = (id) => String(id) } = {}) {
  const finByRow = new Map((Array.isArray(finished) ? finished : []).filter((f) => f.rowId != null).map((f) => [f.rowId, f]));
  const nm = (id) => nameOf(id) || 'exercise';
  const items = [];
  for (const c of comparison?.changes ?? []) {
    if (c.kind === 'added') items.push({ line: `Added ${nm(c.exerciseId)}`, change: c });
    else if (c.kind === 'removed') items.push({ line: `Removed ${nm(c.exerciseId)}`, change: c });
    else if (c.kind === 'swapped') items.push({ line: `Swapped ${nm(c.fromExerciseId)} for ${nm(c.toExerciseId)}`, change: c });
    else if (c.kind === 'setCount') {
      const f = finByRow.get(c.rowId);
      items.push({ line: `${nm(f?.exerciseId)}: ${plural(c.from, 'set', 'sets')} to ${c.to}`, change: c });
    } else if (c.kind === 'reordered') items.push({ line: 'New exercise order', change: c });
  }
  return items;
}

/**
 * The finished structure with some changes left out, as if the lifter had not
 * made them: a removed exercise stays (at its place), a set count goes back,
 * an added exercise is dropped. Used for the changes the plan's rules block, so
 * the update carries only what can be applied. Pure.
 * @param {Array} original routineBaseline output
 * @param {Array} finished finishedStructure output
 * @param {Array<object>} changes compareWorkoutStructure changes to leave out
 */
export function excludeChanges(original, finished, changes = []) {
  let out = (Array.isArray(finished) ? finished : []).map((f) => ({ ...f }));
  const orig = Array.isArray(original) ? original : [];
  const origIds = new Set(orig.map((o) => o.rowId));
  for (const c of changes) {
    if (c.kind === 'setCount') {
      const o = orig.find((x) => x.rowId === c.rowId);
      out = out.map((f) => (f.rowId === c.rowId && o ? { ...f, sets: o.sets } : f));
    } else if (c.kind === 'removed') {
      const o = orig.find((x) => x.rowId === c.rowId);
      if (o && !out.some((f) => f.rowId === o.rowId)) {
        out.splice(Math.min(orig.indexOf(o), out.length), 0, { ...o });
      }
    } else if (c.kind === 'added') {
      const i = out.findIndex((f) => f.exerciseId === c.exerciseId && (f.rowId == null || !origIds.has(f.rowId)));
      if (i >= 0) out.splice(i, 1);
    }
  }
  return out;
}

/**
 * The writes that make a routine match the finished workout's structure.
 * Only structure: exercise, order, working-set count. Every other field of an
 * existing row (rep range, notes, rest, starting weight, group) is left
 * untouched, so the routine's prescription survives. A swap goes through the
 * plan-level swap path, which carries sets and reps and clears the load.
 *
 * @param {Array} original routineBaseline output
 * @param {Array} finished finishedStructure output
 * @param {{exerciseDefaults?: Record<string, {defaultRepMin?: number, defaultRepMax?: number}>}} [opts]
 * @returns {Array<{op: 'swap'|'remove'|'add'|'sets'|'order', [k: string]: *}>}
 */
export function buildRoutineUpdate(original, finished, { exerciseDefaults = {} } = {}) {
  const ops = [];
  const cmp = compareWorkoutStructure(original, finished);
  const finByRow = new Map(finished.filter((f) => f.rowId != null).map((f) => [f.rowId, f]));
  for (const o of original) {
    const f = finByRow.get(o.rowId);
    if (!f) { ops.push({ op: 'remove', rowId: o.rowId }); continue; }
    if (f.exerciseId !== o.exerciseId) ops.push({ op: 'swap', rowId: o.rowId, fromExerciseId: o.exerciseId, toExerciseId: f.exerciseId });
    if (f.sets !== o.sets) ops.push({ op: 'sets', rowId: o.rowId, sets: f.sets });
  }
  const origIds = new Set(original.map((o) => o.rowId));
  finished.forEach((f, i) => {
    if (f.rowId != null && origIds.has(f.rowId)) return;
    const add = {
      op: 'add',
      exerciseId: f.exerciseId,
      sets: f.sets,
      ...addedRepRange(exerciseDefaults[f.exerciseId]),
      key: i,
    };
    // A restore re-adds a row from its saved copy, prescription and all.
    if (f.row) add.row = f.row;
    ops.push(add);
  });
  if (cmp.kinds.reordered || cmp.kinds.added || cmp.kinds.removed) {
    // The final order: an existing row by id, an added one by its key.
    ops.push({
      op: 'order',
      sequence: finished.map((f, i) => (f.rowId != null && origIds.has(f.rowId) ? { rowId: f.rowId } : { addKey: i })),
    });
  }
  return ops;
}

/**
 * A new, independent routine from the finished workout. Exercises that came
 * from the routine keep its prescription (rep range, notes, rest, starting
 * weight, group), with the finished set count; a swapped exercise keeps the
 * slot's rep range and sets but not the previous exercise's starting weight;
 * an added exercise takes its own default rep range. Nothing links it to the
 * original: no source routine, no programme, fresh group ids.
 *
 * @param {Array<{routineExercise: object}>} originalRows getRoutineExercisesWithDetails rows (empty for a blank workout)
 * @param {Array} finished finishedStructure output
 * @param {{name: string, exerciseDefaults?: Record<string, object>, newGroupId?: () => string}} opts
 * @returns {{name: string, entries: Array<object>}}
 */
export function buildNewRoutine(originalRows, finished, { name, exerciseDefaults = {}, newGroupId = () => `g${Math.random().toString(36).slice(2, 10)}` }) {
  const byRow = new Map((Array.isArray(originalRows) ? originalRows : []).map((r) => [r.routineExercise?.id, r.routineExercise]));
  const groupMap = new Map();
  const mapGroup = (g) => {
    if (!g) return null;
    if (!groupMap.has(g)) groupMap.set(g, newGroupId());
    return groupMap.get(g);
  };
  const entries = finished.map((f) => {
    const re = f.rowId != null ? byRow.get(f.rowId) : null;
    if (!re) {
      return {
        exerciseId: f.exerciseId, sets: f.sets,
        ...addedRepRange(exerciseDefaults[f.exerciseId]),
        notes: null, startingWeight: null, restSeconds: null, supersetGroupId: null, groupKind: null, roundRestSeconds: null,
      };
    }
    const swapped = f.exerciseId !== re.exerciseId;
    return {
      exerciseId: f.exerciseId,
      sets: f.sets,
      repsMin: re.recommendedRepsMin,
      repsMax: re.recommendedRepsMax,
      notes: re.notes ?? null,
      startingWeight: swapped ? null : (re.startingWeight ?? null),
      restSeconds: re.restSeconds ?? null,
      supersetGroupId: mapGroup(re.supersetGroupId),
      groupKind: re.groupKind ?? null,
      roundRestSeconds: re.roundRestSeconds ?? null,
    };
  });
  return { name: String(name ?? '').trim(), entries };
}
