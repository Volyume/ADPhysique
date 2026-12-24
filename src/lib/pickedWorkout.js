import AsyncStorage from '@react-native-async-storage/async-storage';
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

// The choice, kept across a restart. Per user, so another person on this phone
// never sees it; only the id and the time are stored, and keepPickedWorkout
// decides on reading whether it still applies. Best-effort: a failure costs the
// choice after a restart, nothing else.
const storageKey = (userId) => `@volyume_picked_workout_${userId}`;

/** Store the choice, or remove it when there is none. */
export async function savePickedWorkout(userId, pick) {
  if (!userId) return;
  try {
    if (pick?.routine?.id && pick.pickedAt > 0) {
      await AsyncStorage.setItem(storageKey(userId), JSON.stringify({ routineId: pick.routine.id, pickedAt: pick.pickedAt }));
    } else {
      await AsyncStorage.removeItem(storageKey(userId));
    }
  } catch (_) { /* best-effort */ }
}

/** The stored choice if it still stands (keepPickedWorkout's rules); one that is over is removed. */
export async function restorePickedWorkout(userId, context) {
  if (!userId) return null;
  try {
    const stored = JSON.parse(await AsyncStorage.getItem(storageKey(userId)));
    if (!stored) return null;
    const kept = keepPickedWorkout({ routine: { id: stored.routineId }, pickedAt: stored.pickedAt }, context);
    if (!kept) await AsyncStorage.removeItem(storageKey(userId));
    return kept;
  } catch (_) {
    return null;
  }
}
