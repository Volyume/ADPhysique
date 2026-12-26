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
import { createWorkout, getCurrentMesocycleWeek } from './database';
import { resolveProgrammePosition } from './programmePosition';
import { SESSION_STATE } from './blockProgression';
import { logError } from './errorLog';
import { todayLocalKey } from './dayKey';
import { markSnapshotStarted } from './routineVersionSnapshot';
import { computeAndLogSessionAdjustments, getSessionWeeklyAllocation } from './sessionAdjustments';
import { primeLoggerHistory } from './loggerHistory';
import { applyShortOption, shortOptions, slotsOf } from './shortOnTime';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { openWorkoutTitle, exerciseNamesOf, rememberedOpenWorkoutName } from './openWorkout';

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

/** The readiness question is asked once a day: today's answer, kept per account. */
export const TODAYS_READINESS_KEY_FOR = (userId) => `@volyume_readiness_today_${userId}`;

/** Called when the sheet is answered or passed over (a pass stores nothing to carry, but is not asked again). */
export async function rememberTodaysReadiness(userId, intent, readiness) {
  try {
    await AsyncStorage.setItem(TODAYS_READINESS_KEY_FOR(userId), JSON.stringify({ day: todayLocalKey(), intent, readiness }));
  } catch (_) { /* best effort: the question is asked again at worst */ }
}

/** `{ intent, readiness }` when already asked today, else null (ask). */
export async function todaysReadiness(userId) {
  try {
    const saved = JSON.parse(await AsyncStorage.getItem(TODAYS_READINESS_KEY_FOR(userId)));
    if (saved?.day !== todayLocalKey()) return null;
    return { intent: saved.intent ?? null, readiness: { ...NO_READINESS, ...saved.readiness } };
  } catch (_) {
    return null;
  }
}

/**
 * LOC-1118: the plan week a started routine counts towards, decided in ONE place for every door.
 *
 * `createWorkout` attributes a start with no week to the CALENDAR week. When the programme week lags the calendar
 * (a session is still owed from an earlier week), a door that did not pass the programme's week (Plan detail, the
 * Plans template start, Routine detail, Repeat) filed the lifter's Lower B under the calendar week, so the
 * resolver never matched it to the Lower B the plan owed and the Progress card called it "not one of the plan's
 * sessions". A routine the programme is waiting for now counts in the week that owes it, whichever door started
 * it. A routine the plan is not waiting for (a repeat of one already counted, a routine outside the plan, a blank
 * workout) keeps the calendar attribution: it is an extra, and the card says so. An unreadable position is not
 * evidence, so it also keeps the calendar attribution. Returns a week id, or undefined for "no authoritative week".
 */
export async function owedWeekIdForRoutine(userId, routineId) {
  if (!userId || !routineId) return undefined;
  try {
    const position = await resolveProgrammePosition(userId);
    const owed = (position?.sessions ?? []).some(
      (s) => s.routineId === routineId && s.state === SESSION_STATE.OUTSTANDING,
    );
    return owed ? (position.activeWeekId ?? undefined) : undefined;
  } catch (e) {
    logError('sessionStart.owedWeekIdForRoutine', e, { userId, routineId });
    return undefined;
  }
}

/**
 * "Short on time": the shorter versions of a prepared start, sized from the sets the week serves (the logger's own
 * resolver) and the plan's focus muscles. None outside a training block, where the choice could not be recorded and the
 * sets left out would read as missed; none while a temporary injury or limitation is changing the workout, because the
 * lifts are only settled once it opens. A failed read offers nothing. Never throws.
 */
export async function loadShortOptions({ userId, pending }) {
  const none = { fullMinutes: 0, options: [] };
  try {
    if (!userId || !pending?.routineId || pending.starter || !(pending.initialExercises?.length > 1)) return none;
    const weekId = pending.mesocycleWeekId ?? await owedWeekIdForRoutine(userId, pending.routineId)
      ?? (await getCurrentMesocycleWeek(userId))?.id;
    if (!weekId) return none;
    // eslint-disable-next-line global-require
    const { loadCapabilityResolveState, capabilityKnown } = require('./capability/resolve');
    const capability = await loadCapabilityResolveState(userId, {});
    if (!capabilityKnown(capability)) return none; // limitations that could not be read may still change the workout
    // One on hold is changing nothing: the same exclusion as capability/injuryLines.
    if ((capability.restrictions ?? []).some((r) => r.role === 'episode' && r.effectiveChoice === 'applied' && r.adaptationMode !== 'hold')) return none;
    const { allocation, planContext } = await getSessionWeeklyAllocation({
      workout: { mesocycleWeekId: weekId, routineId: pending.routineId }, exercises: pending.initialExercises,
    });
    const facts = planContext?.facts;
    const muscleOf = (e) => facts?.slots?.[pending.routineId]?.[e?.exercise?.id]?.muscle ?? e?.exercise?.primaryMuscle;
    return shortOptions(slotsOf(pending.initialExercises, {
      served: (e) => allocation?.[e?.exercise?.id],
      isFocus: (e) => facts?.roles?.[muscleOf(e)] === 'focus',
    }));
  } catch (e) {
    logError('sessionStart.loadShortOptions', e, { userId, routineId: pending?.routineId });
    return none;
  }
}

/** The longest a start waits for the first exercise's past sets before opening the logger without them. */
const FIRST_HISTORY_WAIT_MS = 300;

/**
 * Create the workout, make it the live one, open the logger and compute the
 * session adjustments in the background (never delaying the session opening).
 * `pending` is { routineId, initialExercises, starter?, routineName?,
 * mesocycleWeekId?, afterStart? }. Returns the created workout.
 */
export async function commitSessionStart({
  userId, pending, intent, readiness, startWorkout, setSessionAdjustments, navigation, short = null,
}) {
  // "Short on time": the shorter version chosen on the readiness sheet, marked on this workout's entries only.
  const initialExercises = short ? applyShortOption(pending.initialExercises, short) : pending.initialExercises;
  // The first exercise's past sets are read beside the writes below, so its weights are there when the logger is.
  const firstId = initialExercises?.[0]?.exercise?.id;
  const firstHistory = firstId ? primeLoggerHistory({ userId, exerciseId: firstId, routineId: pending.routineId }) : null;
  // A door that already holds the programme's week (Today, Train's next workout) passes it; every other door
  // leaves it undefined and the producer decides here, so no door can file a session under the wrong week.
  const mesocycleWeekId = pending.mesocycleWeekId !== undefined
    ? pending.mesocycleWeekId
    : await owedWeekIdForRoutine(userId, pending.routineId);
  const workout = await createWorkout(userId, pending.routineId, {
    intent,
    ...readiness,
    mesocycleWeekId,
  });
  // They are normally in by now. Given a moment if not, and never more: a slow read shows its weights when it lands.
  if (firstHistory) await Promise.race([firstHistory, new Promise((done) => { setTimeout(done, FIRST_HISTORY_WAIT_MS); })]);
  startWorkout(workout, initialExercises);
  // The routine has now been started since any update that kept a previous
  // version: Train's "Updated last time" line goes. Never blocks or fails a start.
  markSnapshotStarted(userId, pending.routineId).catch(() => { /* best effort */ });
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
  computeAndLogSessionAdjustments({ userId, workout, exercises: initialExercises })
    .then(setSessionAdjustments)
    .catch(() => { /* best effort: a failed adjustment never fails the start */ });
  return workout;
}

/**
 * The blank start every door shares (Today's no-programme card, Train's "Start a blank workout"): a workout with no
 * routine and no exercises, no readiness ask, made the live one, then the logger opened by `openLogger` (the caller
 * knows which stack's copy to open). Returns the created workout.
 */
export async function commitBlankStart({ userId, startWorkout, openLogger }) {
  const workout = await createWorkout(userId, null, { intent: null });
  startWorkout(workout, []);
  openLogger(workout);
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
export function refuseStartWhileLive({ activeWorkout, alert, openLive, workoutName }) {
  if (!activeWorkout) return false;
  // B1 (e): the message names the open workout (the caller's name, else the one Today resolved for this
  // routine, else the open session's exercises) and "Return to workout" is the one primary action.
  let title = null;
  try {
    // eslint-disable-next-line global-require
    const st = require('../store/useAppStore').default.getState();
    title = openWorkoutTitle({
      routineName: workoutName || rememberedOpenWorkoutName(activeWorkout.routineId),
      exerciseNames: exerciseNamesOf(st?.workoutExercises),
    });
  } catch (_) { title = openWorkoutTitle({ routineName: workoutName || rememberedOpenWorkoutName(activeWorkout.routineId) }); }
  alert(
    title === 'Workout' ? 'Your workout is still open' : `${title} is still open`,
    'Return to it to finish or discard it before you start another workout.',
    [
      { text: 'Return to workout', onPress: openLive },
      { text: 'Not now', style: 'cancel' },
    ],
  );
  return true;
}
