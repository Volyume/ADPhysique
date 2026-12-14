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
import { recordsFloor } from './recordsResets';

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
