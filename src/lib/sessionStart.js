/**
 * sessionStart (F-296, LOC-855 piece 20c-1): the one start-a-session path.
 *
 * Today's Start and every Train door (the plan's next workout, a saved
 * workout, a plan day, a routine, Repeat) used to build their own start: Today
 * asked the readiness question and ran the session adjustments, Train created
 * the workout and went straight in, so the coaching input depended on which
 * door was used. Every door now hands its prepared routine to this module and
 * gets the same sequence: readiness ask (unless the person turned it off),
 * createWorkout with the readiness, startWorkout, open ActiveWorkout, and
 * compute and log this session's adjustments. The React side is
 * src/hooks/useSessionStart.js; this file holds the parts with no state so they
 * can be tested without a screen.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createWorkout } from './database';
import { computeAndLogSessionAdjustments } from './sessionAdjustments';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';

export const INTENT_PROMPT_OFF_KEY = '@volyume_intent_prompt_off';

// Option A (founder decision 2026-07-03): a person who opted out of the
// readiness ask starts at once with NO readiness signal, the exact Skip path.
// Coaching input is never fabricated; with nothing stated, session adjustments
// simply do not fire (READINESS_RULES has no null key).
export const NO_READINESS = Object.freeze({ soreness24hBefore: null, sleepQuality: null, energyScore: null });

/** Re-read on every start so flipping the Settings toggle applies at once. */
export async function isReadinessAskOff() {
  const v = await AsyncStorage.getItem(INTENT_PROMPT_OFF_KEY).catch(() => null);
  return v === 'true';
}

/**
 * Create the workout, make it the live one, open the logger and compute the
 * session adjustments in the background (never delaying the session opening).
 * `pending` is { routineId, initialExercises, starter?, routineName?,
 * mesocycleWeekId?, afterStart? }. Returns the created workout.
 */
export async function commitSessionStart({
  userId, pending, intent, readiness, startWorkout, setSessionAdjustments, navigation,
}) {
  const workout = await createWorkout(userId, pending.routineId, {
    intent,
    ...readiness,
    mesocycleWeekId: pending.mesocycleWeekId,
  });
  startWorkout(workout, pending.initialExercises);
  // Always pass starterSession explicitly so a normal start can never inherit
  // a stale starterSession:true param on a reused ActiveWorkout instance.
  // ActiveWorkout is registered in the Today and Train stacks (F-295), so this
  // opens it in the stack the person started from.
  // A door whose stack holds no ActiveWorkout (a history or summary screen
  // registered in another tab's stack) falls back to Today's, never a dropped tap.
  navigateInStackOrCrossTab(navigation, 'HomeTab', 'ActiveWorkout', {
    starterSession: !!pending.starter,
    starterRoutineName: pending.routineName,
  });
  // A door's own follow-up (RoutineDetail logs its one-off swaps), best effort.
  try { pending.afterStart?.(workout); } catch (_) { /* a follow-up never fails the start */ }
  computeAndLogSessionAdjustments({ userId, workout, exercises: pending.initialExercises })
    .then(setSessionAdjustments)
    .catch(() => { /* best effort: a failed adjustment never fails the start */ });
  return workout;
}

/**
 * One live logger at a time (LOC-1025 review). ActiveWorkout is registered in
 * the Today and Train stacks, so a second start while a session runs would
 * mount a second logger on the same store and orphan the first workout. Every
 * door goes through begin(), which asks this first: when a session is running it
 * says so and offers to return to it. Returns true when the start is refused.
 * `alert` and `openLive` are passed in so the rule is testable without a screen.
 */
export function refuseStartWhileLive({ activeWorkout, alert, openLive }) {
  if (!activeWorkout) return false;
  alert(
    'A workout is already running',
    'Finish it, or go back to it, before you start another.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Return to workout', onPress: openLive },
    ],
  );
  return true;
}
