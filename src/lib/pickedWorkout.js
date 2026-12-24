import { localDayKey } from './dayKey';

/** A workout the person chose on Today, stamped with when they chose it. */
export const pickWorkout = (pick, nowMs = Date.now()) => (pick ? { ...pick, pickedAt: nowMs } : null);

/**
 * The person's choice after Today reads its data again. It stands until it is
 * used or no longer applies: a workout finished since, a new day, or a plan
 * that no longer holds that session. The routine is taken fresh from the plan.
 */
export function keepPickedWorkout(pick, { routines, workouts, nowMs = Date.now() }) {
  if (!pick?.routine?.id || !(pick.pickedAt > 0)) return null;
  if (localDayKey(pick.pickedAt) !== localDayKey(nowMs)) return null;
  const idx = (routines ?? []).findIndex((r) => r.id === pick.routine.id);
  if (idx < 0) return null;
  const trainedSince = (workouts ?? []).some(
    (w) => w.isCompleted && Number(w.endedAt ?? w.startedAt) > pick.pickedAt,
  );
  if (trainedSince) return null;
  return { ...pick, routine: routines[idx], total: routines.length, idx };
}
