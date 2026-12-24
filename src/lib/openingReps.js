/**
 * openingReps.js: the reps (or, for a timed exercise, the seconds) a set opens with when the coach gives no number.
 *
 * A timed set is stored in the reps column, so the stock 8 to 12 reps of an exercise added mid-workout opened a side
 * plank at 0:08. A hold or a carry now opens at the time done last time, else the plan's own time, else the exercise's
 * own (Side Plank 20 to 60 s, Suitcase Carry 20 to 40 s), else 30 s.
 *
 * Pure: no I/O.
 */
export const DEFAULT_REPS = 8;
export const DEFAULT_SECONDS = 30;
// A plan's range that ends below this is a count of reps (the stock 8 to 12 of an added exercise, or the band kept from
// the lift that was swapped out), never a time.
const SHORTEST_RANGE_SECONDS = 15;

const positive = (v) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null; };

/** A hold or a carry: the reps column holds seconds. */
export function isTimedExercise(exercise) {
  const kind = exercise?.exerciseType ?? exercise?.exercise_type;
  return kind === 'duration' || kind === 'distance';
}

/**
 * @param {{ exercise?: object|null, plan?: object|null, last?: object|null }} args `plan` is the routine exercise row;
 *   `last` the working set done last time at this position (or the nearest one)
 * @returns {number}
 */
export function openingReps({ exercise = null, plan = null, last = null } = {}) {
  const planned = positive(plan?.recommendedRepsMin);
  if (!isTimedExercise(exercise)) return planned ?? DEFAULT_REPS;
  const done = positive(last?.actualReps ?? last?.actual_reps ?? last?.reps);
  if (done != null) return done;
  // Only a hold's own range is a time: a distance exercise's says nothing about how long it takes.
  const own = (exercise.exerciseType ?? exercise.exercise_type) === 'duration' ? positive(exercise.defaultRepMin ?? exercise.default_rep_min) : null;
  const plannedEnd = positive(plan?.recommendedRepsMax) ?? planned;
  if (planned != null && plannedEnd >= Math.max(own ?? 0, SHORTEST_RANGE_SECONDS)) return planned;
  return own ?? DEFAULT_SECONDS;
}
