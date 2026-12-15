/**
 * useTrainWeek - the data Train's week section reads: the plan-week card's
 * view-model and the recent sessions (D231, app layout rework, batch 2). Both were AnalyticsScreen's (Progress) own, built there
 * under D214; the spec moves them to Train, so the loading and the derivations
 * moved here unchanged and Progress no longer carries them.
 *
 * What it assembles, as the Progress screen did:
 *   - D214 (plan 7.1 item 2, PR-10, PR-14, PR-16): the plan context the plan-week
 *     card reads, re-read on EVERY focus and on pull-to-refresh so it agrees with
 *     a session just logged: the programme position (resolveProgrammePosition:
 *     null on a read failure or with no block, which reads as no plan).
 *     `planContext` is undefined until the first read settles; every read is best
 *     effort, so a failure degrades to the no-plan reading and is logged.
 *   - "Your plan week", the one session count: ONE view-model shared with
 *     Consistency (src/lib/progress/planWeek.js): the plan week's completed-over-
 *     required count named as the plan week, the Monday-anchored seven cells and
 *     the next session, or the calendar count ("2 sessions so far this week")
 *     with no plan. D214 addendum 9 (census 6.13): the seven cells light on the
 *     days a completed workout STARTED, the twelve-week grid's own days
 *     (calValues).
 *   - the recent sessions (the newest three) and what the Workout Summary needs to
 *     open them (the set rows and the shared exercise lookup).
 *
 * `showPlanWeek` is false after a failed load (a card built from nothing would
 * claim "0 sessions") and until both the progress data and the plan context have
 * been read.
 */
import { useRef, useState, useMemo, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import useProgressData from './useProgressData';
import { resolveProgrammePosition } from '../lib/programmePosition';
import { logError } from '../lib/errorLog';
import { buildPlanWeekSummary } from '../lib/progress/planWeek';

// What the hook holds for the plan context when there is no signed-in account
// (no programme position).
const NO_PLAN_CONTEXT = Object.freeze({ position: null });

export default function useTrainWeek() {
  const user = useAppStore(s => s.user);
  const {
    loading, refreshing, loadError,
    recentSessions, allSets, exerciseLookup, calValues, currentMesoWeek, calendarWeekCount,
    hasData,
    handleRefresh,
  } = useProgressData();

  const [planContext, setPlanContext] = useState(undefined);
  const planRequestRef = useRef(0);
  const loadPlanContext = useCallback(async () => {
    const requestId = planRequestRef.current + 1;
    planRequestRef.current = requestId;
    if (!user?.id) { setPlanContext(NO_PLAN_CONTEXT); return; }
    try {
      const position = await resolveProgrammePosition(user.id).catch(() => null);
      if (planRequestRef.current !== requestId) return;
      setPlanContext({ position: position ?? null });
    } catch (e) {
      // Never an unread plan slot forever: whatever failed, the hook reads as no
      // plan and the failure is logged.
      logError('useTrainWeek.loadPlanContext', e, { userId: user.id });
      if (planRequestRef.current === requestId) setPlanContext(NO_PLAN_CONTEXT);
    }
  }, [user?.id]);
  useFocusEffect(
    useCallback(() => { loadPlanContext(); }, [loadPlanContext]),
  );

  const completedDays = useMemo(() => calValues.map((v) => v.date), [calValues]);
  const planWeekSummary = useMemo(
    () => (planContext
      ? buildPlanWeekSummary({ position: planContext.position, sets: allSets, completedDays, finished: !!currentMesoWeek?.awaitingDecision, calendarCount: calendarWeekCount })
      : null),
    [planContext, allSets, completedDays, currentMesoWeek, calendarWeekCount],
  );

  // Pull to refresh re-reads the plan context beside the progress data.
  const refresh = useCallback(() => { loadPlanContext(); return handleRefresh(); }, [loadPlanContext, handleRefresh]);

  // The plan-week slot: nothing at all after a failed load (a card built from
  // nothing would claim "0 sessions"), and nothing until both the progress data
  // and the plan context have been read.
  const showPlanWeek = !loadError && !loading && planContext !== undefined && !!planWeekSummary;

  return {
    loading, refreshing, loadError,
    planWeekSummary, showPlanWeek,
    // LOC-864: the programme position itself (this week's required workouts, in order, and which is next), the
    // one read the sequence list on Train draws; null with no plan or an unread position.
    position: planContext?.position ?? null,
    hasData,
    recentSessions, allSets, exerciseLookup,
    refresh,
  };
}
