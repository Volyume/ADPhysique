/**
 * Saving the one-off session the builder is making as a saved workout (LOC-1024, register F-400).
 *
 * BuildWorkoutScreen starts a session with no routine behind it, so nothing about it was saved: reuse
 * depended on the "Save this workout to reuse" prompt at the foot of the summary. The builder now offers
 * the same save before the session starts. These are the two pure pieces it needs: the rows
 * `createWorkoutTemplateFromWorkout` reads (exercise, planned sets and rep range; no weights, no logged sets),
 * and the name the sheet opens with (the first two exercise names, as the summary's save does).
 * Pure: no I/O.
 */

/** @param {Array<{exercise: {id: string, name: string}, sets: number, repsMin: number, repsMax: number}>} exercises */
export function builderTemplateRows(exercises) {
  return (exercises ?? [])
    .filter((e) => e?.exercise?.id)
    .map(({ exercise, sets, repsMin, repsMax }) => ({
      exerciseId: exercise.id,
      name: exercise.name,
      recommendedSets: sets,
      repsMin,
      repsMax,
    }));
}

export function builderTemplateName(exercises) {
  return (exercises ?? []).slice(0, 2).map((e) => e?.exercise?.name).filter(Boolean).join(' & ') || 'My Workout';
}
