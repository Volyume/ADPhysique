/**
 * lastAndBest.js: one line saying what the person last did on a lift and their best on it, from the one records builder
 * (exerciseHistory.js), so it cannot disagree with the logger's Best cell or the Records tab.
 */
import { buildExerciseHistory } from '../exerciseHistory';
import { exerciseKindOf } from '../exerciseDetailModel';
import { loadExerciseRecordSources, recordSetsOf } from '../exerciseRecordSources';
import { joinSep } from '../displayFormat';
import { gymUnitFor, showSet } from '../gymLoad';
import { formatSeconds } from '../workoutHelpers';
import { loadSemanticsOf } from './lookup';

/** "Last 60 kg × 8 · Best 62.5 kg × 8", or null with no completed set to speak of. Pure. */
export function lastAndBestLine({ sets, exercise, floorMs = 0, gymUnits = null }) {
  const kind = exerciseKindOf(exercise);
  if (kind === 'distance') return null;
  const built = buildExerciseHistory({ sets, units: 'kg', kind, loadSemantics: loadSemanticsOf(exercise), floorMs });
  const text = (set) => {
    if (!set) return null;
    if (kind === 'reps_only') return `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`;
    if (kind === 'duration') return formatSeconds(set.reps);
    return showSet(set.weight, set.reps, gymUnitFor(gymUnits), { noLoad: null }) || null;
  };
  const lastSets = built.history?.[0]?.sets ?? [];
  const last = text(lastSets.find((s) => s.isBest) ?? lastSets[0]);
  const best = kind === 'weight_reps' ? text(built.records?.lifetime?.bestEstimatedMax) : null;
  return joinSep(last ? `Last ${last}` : null, best ? `Best ${best}` : null) || null;
}

export async function loadLastAndBest({ exercise, userId = null, activeWorkoutId = null, gymUnits = null }) {
  if (!exercise?.id) return null;
  const src = await loadExerciseRecordSources({ exerciseId: exercise.id, userId, activeWorkoutId });
  return lastAndBestLine({ sets: recordSetsOf({ ...src, activeWorkoutId }), exercise, floorMs: src.floorMs, gymUnits });
}
