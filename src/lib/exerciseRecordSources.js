/**
 * The ONE per-exercise records loader (LOC-855 piece 20c-4, F-237 review fix).
 *
 * The exercise detail's Records tab and the all-time records list both need the
 * same three inputs for an exercise: every earlier completed set, the sets of
 * the workout that is running now (the records include them, whether or not the
 * logger is mounted), and the records-reset floor. Reading them in one place
 * means the two screens cannot drift apart: a set logged in a live workout moves
 * the list and the Records tab together.
 */
import {
  getAllCompletedSetsForExercise, getWorkoutSetsForWorkout, getRecordsResets, exerciseIdsFor,
} from './database';
import { recordsFloor, setsSince } from './recordsResets';
import { detectSetRecords } from './algorithms';
import { withSetRecords } from '../components/workout/session/recordFeedback';

/**
 * @param {object} args
 * @param {string} args.exerciseId
 * @param {string|null} [args.userId]
 * @param {string|null} [args.activeWorkoutId] the running workout, if any
 * @param {object} [args.resets] an already-read records-reset object (the list reads it once for every exercise)
 * @returns {Promise<{ priorSets: Array<object>, todaySets: Array<object>, floorMs: number }>}
 */
export async function loadExerciseRecordSources({ exerciseId, userId = null, activeWorkoutId = null, resets } = {}) {
  const [prior, resetState, today] = await Promise.all([
    getAllCompletedSetsForExercise(exerciseId, activeWorkoutId ?? '', userId),
    resets ? Promise.resolve(resets) : getRecordsResets(userId),
    activeWorkoutId ? getWorkoutSetsForWorkout(activeWorkoutId) : Promise.resolve([]),
  ]);
  const ids = exerciseIdsFor(exerciseId);
  return {
    priorSets: prior || [],
    todaySets: (today || []).filter((s) => ids.includes(s.exerciseId ?? s.exercise_id)),
    floorMs: recordsFloor(resetState, ids),
  };
}

/** Today's sets (stamped with the running workout) first, then every earlier set: the sets the records read. */
export function recordSetsOf({ priorSets, todaySets, activeWorkoutId = null }) {
  return [
    ...(todaySets || []).map((x) => ({ ...x, workoutId: x.workoutId ?? activeWorkoutId })),
    ...(priorSets || []),
  ];
}

/**
 * The record focus Records opens with when no route handed one in (LOC-1167, CEO ruling B): the records the LATEST
 * working set of the running workout broke, celebrated by the logger or not. The logger only links a celebrated set
 * ("Personal best" row), so a set that moves the Heaviest lift card or a rep row without a detectPR record would be
 * marked nowhere; this reads the same producer (detectSetRecords, no `celebratedOnly`) against the same history the
 * logger judges by (working sets since the reset floor, the set itself out of its own bar).
 * Returns null when there is no such set or it broke nothing.
 * @returns {object|null} a record as withSetRecords builds it, or null
 */
export function sessionRecordFocus({ todaySets, priorSets, loadSemantics = 'total', units = 'kg', displayUnits = null, floorMs = 0 } = {}) {
  const isWorking = (s) => (s?.setType ?? s?.set_type ?? 'straight') !== 'warmup';
  const failed = (s) => { const f = s?.failed ?? s?.isFailed ?? s?.is_failed; return f === true || Number(f) === 1; };
  const today = Array.isArray(todaySets) ? todaySets : [];
  let latest = null;
  for (const s of today) if (isWorking(s) && !failed(s) && s.weight > 0 && (s.actualReps ?? s.actual_reps) > 0) latest = s;
  if (!latest) return null;
  const bar = [...today.filter((s) => s !== latest), ...(Array.isArray(priorSets) ? priorSets : [])]
    .filter(isWorking)
    .filter((row) => setsSince([row], floorMs).length > 0);
  if (bar.length === 0) return null;
  const set = { ...latest, actualReps: latest.actualReps ?? latest.actual_reps };
  const prs = detectSetRecords(set, bar, { loadSemantics }, units, { floorMs });
  return withSetRecords(prs, { units, displayUnits, setId: latest.id ?? null });
}
