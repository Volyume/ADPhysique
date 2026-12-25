import { bestPRPerExercise, detectSetRecords } from './algorithms';
import { withSetRecords } from '../components/workout/session/recordFeedback';
import { countProgressSets } from './workoutHelpers';
import { setsSince } from './recordsResets';

const isWorkingSetRow = (s) => (s?.setType ?? s?.set_type ?? 'straight') !== 'warmup';

/**
 * The record one exercise's sets hold in this session, worked out again from
 * the sets that are left. The logger keeps one record per exercise, so when the
 * set holding it is deleted, edited down or made a warm-up, the earlier record
 * it had replaced has to be found again. Each set is judged as it was when
 * logged: against past sessions and the sets before it today.
 * @returns {Array<object>} none or one record, shaped as the logger stores it
 */
export function sessionRecordsFor({ sets, history, exercise, units, displayUnits = null, floorMs = 0 }) {
  const bar = (history ?? []).filter(isWorkingSetRow);
  const found = [];
  (sets ?? []).forEach((set, i) => {
    if (!isWorkingSetRow(set)) return;
    const before = setsSince(bar, floorMs);
    if (before.length > 0) {
      const prs = detectSetRecords({
        weight: set.weight,
        actualReps: set.actualReps ?? set.reps,
        setType: set.setType ?? set.set_type ?? 'straight',
        evidenceClass: set.evidenceClass ?? set.evidence_class ?? null,
        // The set's own workout, so a best is never measured against another set of the same workout.
        workoutId: set.workoutId ?? set.workout_id ?? null,
      }, before, exercise, units, { floorMs, celebratedOnly: true });
      const setNumber = countProgressSets(sets.slice(0, i)) + 1;
      const earned = withSetRecords(prs, { units, displayUnits, setId: set.id, setNumber });
      if (earned) {
        found.push(...prs.map((r) => ({
          ...r, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: set.id, setNumber, records: earned.records,
        })));
      }
    }
    bar.push(set);
  });
  return bestPRPerExercise(found);
}
