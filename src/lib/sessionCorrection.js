/**
 * sessionCorrection.js: correct a finished session (F-228) and log a workout
 * after the fact (F-172), through the paths the logger and the finish flow
 * already use.
 *
 * A finished session used to be fixed only by deleting it whole, so a mis-keyed
 * 100 kg for 80 kg wrote a false record and false volume for good. Here a
 * session's date, note, sets (weight, reps or time, type), added sets and
 * removed sets are changed together:
 *  - sets are written with updateWorkoutSet / createWorkoutSet /
 *    deleteWorkoutSet and renumbered with renumberWorkoutSets, the logger's own
 *    writers, so entry_typed, bounds and updated_at behave exactly as in the
 *    logger;
 *  - the stored totals (set_count, total_volume) are recomputed from the stored
 *    rows with buildSessionReport, the report the finish flow stores from, so
 *    a warm-up never counts and a per-hand or assisted load counts as it does
 *    there;
 *  - records are NOT stored: pastWorkoutPRs works them out from the rows each
 *    time a session is opened, so correcting the rows corrects the record. The
 *    set times move with the session date (shiftWorkoutSetTimes) because that
 *    function, and every window the coach reads, orders by a set's own time;
 *  - the cloud copy goes through syncWorkout (workout and every set, queued for
 *    retry by its own fallback) and deleteWorkoutSetFromCloud (queued as a
 *    'workout_set_delete' op on failure), the paths a finish and a set delete
 *    already take.
 *
 * The planner is pure. The apply functions do the writes and nothing else:
 * no engine, schema or sync change, no safety code.
 */
import {
  createCompletedWorkout, createWorkoutSet, updateWorkoutSet, deleteWorkoutSet, renumberWorkoutSets,
  updateWorkout, shiftWorkoutSetTimes, getWorkoutSetsForWorkout, getExerciseLookup, deleteWorkoutAndSets,
  runWorkoutSetsTransaction,
} from './database';
import { buildSessionReport } from './sessionReport';
import { shareSessionName } from './sessionShareData';
import { validateSetEntryValue } from './workoutHelpers';
import { WEIGHT_RULES, LB_RULES, REPS_RULES } from './keypadEntry';
import { kgToLb } from './gymLoad';
import { enqueueSyncOp } from './syncQueue';
import { logError } from './errorLog';
import { SET_TYPE_VALUES } from './setTypes';
import { carryToFailure, isToFailure, toFailureFields } from './toFailure';
import { parseCorrectedMinutes } from './durationGap';

// The logger's own list (lib/setTypes.js), never a second hand-written one.
export const SESSION_SET_TYPES = SET_TYPE_VALUES;

const typeOfRow = (s) => s?.setType ?? s?.set_type ?? 'straight';

/**
 * A draft row as the screen holds it. `id` is the stored set's id, or null for
 * a set that does not exist yet.
 * @typedef {{ id: string|null, key: string, exerciseId: string, exerciseName: string|null,
 *   setType: string, weight: string|number, actualReps: string|number }} DraftSet
 */

/**
 * Turn stored set rows into the editable draft the screen starts from.
 * @param {Array<object>} rows
 * @returns {DraftSet[]}
 */
export function draftFromRows(rows) {
  return (Array.isArray(rows) ? rows : []).filter(Boolean).map((s) => ({
    id: s.id,
    key: s.id,
    exerciseId: s.exerciseId ?? s.exercise_id,
    exerciseName: s.exerciseName ?? s.exercise_name ?? null,
    setType: typeOfRow(s),
    weight: s.weight == null ? '' : String(s.weight),
    actualReps: s.actualReps ?? s.actual_reps ?? '',
    ...carryToFailure(s),
  }));
}

/**
 * Take every set of one exercise out of a draft (H2). Stored sets in it are then
 * deleted by the same plan that deletes a single removed set; a set that was
 * only added in this edit simply disappears. Pure.
 * @param {DraftSet[]} sets
 * @param {string} exerciseId
 * @returns {DraftSet[]}
 */
export function removeExerciseFromDraft(sets, exerciseId) {
  return (Array.isArray(sets) ? sets : []).filter((s) => s.exerciseId !== exerciseId);
}

// The logger's own ceilings (lib/keypadEntry.js): the live screen refuses the keystroke, this refuses the save. A
// figure the stored set already held is left alone, so an old or imported set never blocks an unrelated correction.
// Timed sets keep seconds in the reps column and distance sets keep metres in the weight column, so neither is capped.
function overLimit(entry, was, entryUnit) {
  const heldReps = was?.actualReps ?? was?.actual_reps;
  if (!entry.isTimed && entry.actualReps > REPS_RULES.max && entry.actualReps !== heldReps) {
    return { ok: false, title: 'Check the reps', message: `Enter ${REPS_RULES.max} reps or fewer before saving this set.` };
  }
  if (['reps_only', 'duration', 'distance'].includes(entry.exerciseType) || entry.weight === was?.weight) return null;
  const pounds = entryUnit === 'lbs';
  const max = pounds ? LB_RULES.max : WEIGHT_RULES.max;
  if ((pounds ? kgToLb(entry.weight) : entry.weight) <= max) return null;
  return { ok: false, title: 'Check the weight', message: `Enter a weight of ${max} ${pounds ? 'lb' : 'kg'} or less before saving this set.` };
}

/**
 * Check a draft before anything is written. One message, first problem first,
 * in the logger's own words for a bad weight or reps.
 * @param {{ sets: DraftSet[], startedAt: number }} draft
 * @param {{ lookup?: object, units?: 'kg'|'lbs', entryUnit?: 'kg'|'lbs', originalRows?: Array<object>, now?: number }} [ctx]
 *   units is the unit of the draft's weights; entryUnit is the unit the person types in, for the weight ceiling
 * @returns {{ ok: true } | { ok: false, title: string, message: string }}
 */
export function validateSessionDraft(draft, {
  lookup = null, units = 'kg', entryUnit = units, originalRows = [], now = Date.now(),
} = {}) {
  const sets = Array.isArray(draft?.sets) ? draft.sets : [];
  if (!Number.isFinite(draft?.startedAt) || draft.startedAt > now) {
    return { ok: false, title: 'Date needed', message: 'Pick the day the workout happened. It cannot be in the future.' };
  }
  if (sets.length === 0) {
    return { ok: false, title: 'No sets', message: 'A workout needs at least one set. To remove the whole workout, delete it from its options.' };
  }
  const typedDuration = draft?.durationMinutes;
  if (typedDuration != null && String(typedDuration).trim() !== '' && parseCorrectedMinutes(typedDuration) == null) {
    return { ok: false, title: 'Duration needed', message: 'Enter the workout length as a whole number of minutes, or leave it blank.' };
  }
  const stored = new Map((originalRows || []).filter(Boolean).map((r) => [r.id, r]));
  for (const s of sets) {
    if (!SESSION_SET_TYPES.includes(s.setType)) {
      return { ok: false, title: 'Set type needed', message: 'Choose what kind of set each one was.' };
    }
    const exercise = (lookup && typeof lookup.resolve === 'function'
      ? lookup.resolve({ exerciseId: s.exerciseId, exerciseName: s.exerciseName }) : null)
      || { id: s.exerciseId, exerciseType: s.exerciseType || 'weight_reps' };
    const v = validateSetEntryValue({
      value: { weight: s.weight, reps: s.actualReps },
      exercise,
      units,
      weightAction: 'saving this set',
    });
    if (!v.ok) return v;
    const over = overLimit(v, s.id ? stored.get(s.id) : undefined, entryUnit);
    if (over) return over;
  }
  return { ok: true };
}

/**
 * The evidence class the logger would stamp on a working set of this exercise
 * (ActiveWorkoutScreen currentEvidenceClass). A circuit is a property of the
 * routine, so it is read from the session's own stored working sets of that
 * exercise, which the logger stamped; with none, a ballistic exercise is
 * 'ballistic' and anything else is NULL. A warm-up never carries one.
 * @param {string} exerciseId
 * @param {Array<object>} storedRows
 * @param {object|null} lookup
 * @returns {string|null}
 */
export function evidenceClassFor(exerciseId, storedRows, lookup) {
  const sibling = (storedRows || []).find((r) => r && (r.exerciseId ?? r.exercise_id) === exerciseId
    && typeOfRow(r) !== 'warmup' && (r.evidenceClass ?? r.evidence_class));
  if (sibling) return sibling.evidenceClass ?? sibling.evidence_class;
  const ex = lookup && typeof lookup.resolve === 'function' ? lookup.resolve({ exerciseId }) : null;
  const character = ex?.loadCharacter ?? ex?.load_character ?? null;
  return character === 'ballistic' ? 'ballistic' : null;
}

/**
 * What changes between the stored rows and the draft. Pure.
 * @param {Array<object>} originalRows  the stored set rows
 * @param {{ sets: DraftSet[] }} draft
 * @param {{ lookup?: object }} [ctx]  the exercise lookup, for the evidence class of a new working set
 * @returns {{ updates: Array<{id: string, fields: object}>, creates: DraftSet[],
 *   deletes: Array<object>, exerciseIds: string[] }}
 */
export function planSetChanges(originalRows, draft, { lookup = null } = {}) {
  const original = new Map((originalRows || []).filter(Boolean).map((r) => [r.id, r]));
  const sets = Array.isArray(draft?.sets) ? draft.sets : [];
  const keep = new Set(sets.map((s) => s.id).filter(Boolean));
  const updates = [];
  const creates = [];
  for (const s of sets) {
    const weight = parseFloat(s.weight) || 0;
    const actualReps = typeof s.actualReps === 'number' ? s.actualReps : parseInt(s.actualReps, 10);
    if (!s.id) {
      creates.push({
        ...s, weight, actualReps,
        evidenceClass: s.setType === 'warmup' ? null : evidenceClassFor(s.exerciseId, originalRows, lookup),
      });
      continue;
    }
    const was = original.get(s.id);
    if (!was) continue;
    const fields = {};
    if ((was.weight ?? 0) !== weight) fields.weight = weight;
    if ((was.actualReps ?? 0) !== actualReps) fields.actualReps = actualReps;
    if (typeOfRow(was) !== s.setType) {
      fields.setType = s.setType;
      // As the logger writes a retyped set (handleChangeLoggedSetType): a
      // warm-up carries none, any other type carries the exercise's class.
      fields.evidenceClass = s.setType === 'warmup' ? null : evidenceClassFor(s.exerciseId ?? was.exerciseId, originalRows, lookup);
    }
    // The to-failure mark, put on, taken off, or gone with a change of type.
    if (isToFailure(was) !== isToFailure(s)) Object.assign(fields, toFailureFields(isToFailure(s)));
    if (Object.keys(fields).length) updates.push({ id: s.id, fields });
  }
  const deletes = [...original.values()].filter((r) => !keep.has(r.id));
  const exerciseIds = [...new Set([
    ...updates.map((u) => original.get(u.id)?.exerciseId),
    ...creates.map((c) => c.exerciseId),
    ...deletes.map((d) => d.exerciseId),
  ].filter(Boolean))];
  return { updates, creates, deletes, exerciseIds };
}

// The cloud half of a set delete, with the queue as the fallback, exactly as
// the logger's committed delete does it.
async function removeSetFromCloud(supabaseUserId, setId) {
  if (!supabaseUserId) return;
  try {
    // eslint-disable-next-line global-require
    const { deleteWorkoutSetFromCloud } = require('./sync');
    const ok = await deleteWorkoutSetFromCloud(supabaseUserId, setId);
    if (!ok) await enqueueSyncOp('workout_set_delete', setId, supabaseUserId);
  } catch (_) {
    await enqueueSyncOp('workout_set_delete', setId, supabaseUserId).catch(() => {});
  }
}

function pushSession(supabaseUserId, workoutId) {
  if (!supabaseUserId) return;
  try {
    // eslint-disable-next-line global-require
    const { syncWorkout } = require('./sync');
    // syncWorkout enqueues its own retry when the push fails.
    syncWorkout(supabaseUserId, workoutId).catch(() => {});
  } catch (_) { /* best-effort: the queue and the next bulk cycle carry it */ }
}

function refreshWidget(userId) {
  try {
    // eslint-disable-next-line global-require
    require('./widgets/writer').writeWidgetSnapshot(userId).catch(() => {});
  } catch (_) { /* best-effort, never blocks the save */ }
}

// Append each new set after the session's last one, in the order the person
// added them, numbered per exercise. No entryTyped fact is passed: this path never
// compared the entry with a fill, so the set is stored NULL = unknown (D219), the
// rule entryTyped.logging.test.js pins for every caller but the live screen.
async function writeNewSets({ userId, workoutId, creates, fromTime, startNumbers }, inTx = []) {
  const perExercise = new Map(startNumbers);
  let t = fromTime;
  for (const c of creates) {
    t += 1;
    const next = (perExercise.get(c.exerciseId) || 0) + 1;
    perExercise.set(c.exerciseId, next);
    await createWorkoutSet({
      userId, workoutId, exerciseId: c.exerciseId, exerciseName: c.exerciseName ?? undefined,
      setNumber: next, setType: c.setType, actualReps: c.actualReps, weight: c.weight,
      evidenceClass: c.evidenceClass ?? null,
      ...carryToFailure(c),
      createdAt: t,
    }, ...inTx);
  }
}

async function lookupOrNull() {
  try { return await getExerciseLookup(); } catch (_) { return null; }
}

async function reportFor(workoutId) {
  const rows = await getWorkoutSetsForWorkout(workoutId);
  let lookup = null;
  try { lookup = await getExerciseLookup(); } catch (_) { /* named from the rows' own snapshots */ }
  return buildSessionReport(rows, lookup);
}

/**
 * Save a corrected finished session.
 * @param {object} args
 * @param {string} args.userId
 * @param {string|null} args.supabaseUserId
 * @param {object} args.workout  the stored workouts row (camelCase)
 * @param {Array<object>} args.originalRows  the stored set rows when the screen opened
 * @param {{ startedAt: number, notes: string, durationMinutes?: string|number|null, sets: DraftSet[] }} args.draft
 * @returns {Promise<{ setCount: number, totalVolume: number }>}
 */
export async function applySessionCorrection({ userId, supabaseUserId = null, workout, originalRows, draft }) {
  const plan = planSetChanges(originalRows, draft, { lookup: await lookupOrNull() });
  const workoutId = workout.id;
  const oldStart = Number(workout.startedAt);
  const newStart = Number(draft.startedAt);
  const delta = Number.isFinite(oldStart) && Number.isFinite(newStart) ? newStart - oldStart : 0;
  const fields = {};
  if (delta !== 0) {
    fields.startedAt = newStart;
    fields.endedAt = Number.isFinite(Number(workout.endedAt)) && workout.endedAt != null ? Number(workout.endedAt) + delta : newStart;
  }
  // A corrected length (H1), stored as the finish stores it: duration_minutes, with the end of the session at its start
  // plus that length (as logPastWorkout / createCompletedWorkout do). Blank leaves the stored length alone.
  const minutes = parseCorrectedMinutes(draft.durationMinutes);
  if (minutes != null && minutes !== Number(workout.durationMinutes)) {
    fields.durationMinutes = minutes;
    fields.endedAt = newStart + minutes * 60000;
  }
  const notes = (draft.notes || '').trim();
  if (notes !== String(workout.notes || '').trim()) fields.notes = notes || null;

  try {
    // One transaction: a save that fails part-way changes nothing, so trying
    // again cannot add the new sets twice or move the times twice.
    const report = await runWorkoutSetsTransaction(async (tx) => {
      const inTx = tx ? [tx] : [];
      // Move the existing sets with the date first, so new sets land after them.
      if (delta !== 0) await shiftWorkoutSetTimes(workoutId, delta, ...inTx);
      const lastTime = Math.max(newStart, ...(originalRows || []).map((r) => (Number(r.createdAt) || 0) + delta));
      for (const u of plan.updates) await updateWorkoutSet(u.id, u.fields);
      const startNumbers = new Map();
      for (const row of (originalRows || [])) {
        startNumbers.set(row.exerciseId, Math.max(startNumbers.get(row.exerciseId) || 0, Number(row.setNumber) || 0));
      }
      await writeNewSets({ userId, workoutId, creates: plan.creates, fromTime: lastTime, startNumbers }, inTx);
      for (const r of plan.deletes) await deleteWorkoutSet(userId, r.id);
      for (const exId of plan.exerciseIds) await renumberWorkoutSets(workoutId, exId, ...inTx);

      const stored = await reportFor(workoutId);
      fields.setCount = stored.workingSetCount;
      fields.totalVolume = stored.tonnage;
      // A session with no routine is named by its exercises, as the finish names
      // it, so a removed or added exercise does not leave a stale name.
      if (!workout.routineId) fields.name = shareSessionName(null, stored.allExerciseNames);
      await updateWorkout(workoutId, fields);
      return stored;
    });

    for (const r of plan.deletes) await removeSetFromCloud(supabaseUserId, r.id);
    pushSession(supabaseUserId, workoutId);
    refreshWidget(userId);
    return { setCount: report.workingSetCount, totalVolume: report.tonnage };
  } catch (e) {
    logError('sessionCorrection.apply', e, { userId, workoutId });
    throw e;
  }
}

/**
 * Save a workout logged after the fact.
 * @param {object} args
 * @param {string} args.userId
 * @param {string|null} args.supabaseUserId
 * @param {{ startedAt: number, notes: string, durationMinutes?: number|null, sets: DraftSet[] }} args.draft
 * @returns {Promise<{ id: string, setCount: number, totalVolume: number }>}
 */
export async function logPastWorkout({ userId, supabaseUserId = null, draft }) {
  const start = Number(draft.startedAt);
  const plan = planSetChanges([], draft, { lookup: await lookupOrNull() });
  let workoutId = null;
  try {
    const w = await createCompletedWorkout(userId, {
      startedAt: start,
      durationMinutes: parseCorrectedMinutes(draft.durationMinutes),
      notes: (draft.notes || '').trim() || null,
    });
    workoutId = w.id;
    await writeNewSets({ userId, workoutId, creates: plan.creates, fromTime: start, startNumbers: new Map() });
    // set_number counts each kind apart, as the logger's own numbering does.
    for (const exId of plan.exerciseIds) await renumberWorkoutSets(workoutId, exId);
    const report = await reportFor(workoutId);
    await updateWorkout(workoutId, {
      name: shareSessionName(null, report.allExerciseNames),
      setCount: report.workingSetCount,
      totalVolume: report.tonnage,
    });
    pushSession(supabaseUserId, workoutId);
    refreshWidget(userId);
    return { id: workoutId, setCount: report.workingSetCount, totalVolume: report.tonnage };
  } catch (e) {
    logError('sessionCorrection.logPast', e, { userId, workoutId });
    // Never leave half a session behind: a workout row with some of its sets
    // would sit in history as a real session. Local only; nothing was pushed.
    if (workoutId) await deleteWorkoutAndSets(userId, workoutId).catch(() => {});
    throw e;
  }
}
