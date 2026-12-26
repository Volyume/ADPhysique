/**
 * addedLift.js: what an exercise the person adds to a workout opens with when they have done it before.
 *
 * It has no plan row, so nothing says how many sets it is worth: last workout's own sets do. They come back as suggestions
 * (count, weight and reps) that one tick each accepts. This is history, never a prescription: a planned exercise is not
 * touched, and where the coach means today to be lighter its own numbers stay, on last workout's number of sets. Pure: no
 * I/O, no clock.
 */
import { isClusterType } from './clusterSet';

// The coach lowering a load on purpose: a break or a finished block, and two misses running.
const EASED_BY_COACH = new Set(['SENIOR_RECOVERY_HOLD', 'LOAD_DROP_CONSECUTIVE_MISS']);

/** The set count an added exercise took from last workout, or null. A slot swapped to another exercise has none. */
export function addedSetCount(entry) {
  const last = entry?._lastSets;
  return last && last.exerciseId === entry.exercise?.id && last.count > 0 ? last.count : null;
}

/**
 * @param {{ entry: any, lastSets: Array<any>, position: number, coach?: any, eased?: boolean, layoffDays?: ?number, assisted?: boolean, most?: ?number }} args
 *   lastSets: the last workout's working sets, in order. position: the set about to be entered, from 1.
 *   coach: the engine's prescription for that set. eased: a recovery, reduction, below-par or ease-back day.
 *   most: the most sets the day allows (a recovery week's own count).
 * @returns {null | { count: number, follow: boolean, set: any }}
 *   count: the rows to draw. follow: whether last workout's weights and reps are offered, or only the count.
 */
export function lastSessionPlan({ entry, lastSets, position, coach = null, eased = false, layoffDays = null, assisted = false, most = null }) {
  if (!entry?._userAdded || entry.routineExercise?.recommendedSets) return null;
  const sets = Array.isArray(lastSets) ? lastSets : [];
  // A myo-reps or rest-pause row holds the sum of its reps, so it is no plain set to repeat.
  if (sets.length === 0 || sets.some((s) => isClusterType(s?.setType ?? s?.set_type ?? 'straight'))) return null;
  const set = sets[position - 1] ?? null;
  const from = Number(set?.weight);
  const to = Number(coach?.weight);
  // The coach asking for less than last time (a long break, a sore joint, an off day) is never talked over. A lower weight
  // for more reps is the same work in another rep range, so it is no easing unless the coach says it is one.
  const less = coach?.weight != null && Number.isFinite(from) && Number.isFinite(to) && (assisted ? to > from : to < from);
  const moreReps = Number(coach?.repsTarget) > Number(set?.actualReps ?? set?.actual_reps ?? set?.reps);
  const lighter = less && (!moreReps || EASED_BY_COACH.has(coach?.provenance));
  return { count: most > 0 ? Math.min(sets.length, most) : sets.length, follow: !eased && !lighter && !(layoffDays > 14), set };
}
