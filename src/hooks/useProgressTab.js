/**
 * useProgressTab - everything the redesigned Progress tab reads, from one load
 * (LOC-742 Step 6).
 *
 * One `useProgressData` read feeds all of it, so the tab never loads the
 * history twice. On top of the shared data it adds the three things the tab
 * draws and the old Coach rows did not:
 *   - the strength pass (`computeStrengthLifts`), the same pass the Lifts
 *     screen lists "Getting stronger" from, so the headline count and the
 *     list are one result (review items 48 and 55);
 *   - the plan-week summary and the volume strip, built by the same two pure
 *     builders Train reads (`buildPlanWeekSummary`, `buildVolumeStrip`), from
 *     the same plan context (programme position, plan landmarks, roles);
 *   - nothing else is derived here: Bodyweight, Progress photos and Recovery
 *     keep their own hooks in the component, so every safety withhold stays in
 *     the hook that owns it.
 */
import { useState, useMemo, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import useProgressData from './useProgressData';
import { getPlanLandmarks, getPlanRoles } from '../lib/effectiveLandmarks';
import { resolveProgrammePosition } from '../lib/programmePosition';
import { planTrainedMuscles } from '../lib/volumeLogged';
import { logError } from '../lib/errorLog';
import { buildPlanWeekSummary } from '../lib/progress/planWeek';
import { weeklyWorkoutCount } from '../lib/progress/weeklyWorkoutCount';
import { buildVolumeStrip, isStripRecoveryWeek } from '../lib/progress/volumeStrip';
import { computeStrengthLifts } from '../lib/progress/pillars';

// The plan context a signed-out or unreadable account reads as: no plan, nothing
// plan-trained, every muscle on the standard bands (useTrainWeek's own default).
const NO_PLAN_CONTEXT = Object.freeze({ position: null, planTrained: new Set(), roles: Object.freeze({}) });

export default function useProgressTab() {
  const user = useAppStore(s => s.user);
  const userProfile = useAppStore(s => s.userProfile);
  const data = useProgressData();
  const {
    loading, loadError, allSets, exerciseMap, exerciseLookup, calValues, currentMesoWeek, calendarWeekCount, handleRefresh,
  } = data;

  const [planContext, setPlanContext] = useState(undefined);
  const planRequestRef = useRef(0);
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const loadPlanContext = useCallback(async () => {
    const requestId = planRequestRef.current + 1;
    planRequestRef.current = requestId;
    if (!user?.id) { setPlanContext(NO_PLAN_CONTEXT); return; }
    try {
      const [position, planLayer, roles] = await Promise.all([
        resolveProgrammePosition(user.id).catch(() => null),
        getPlanLandmarks(user.id, { userProfile: userProfileRef.current }).catch((e) => {
          logError('useProgressTab.readPlanLandmarks', e, { userId: user.id });
          return null;
        }),
        getPlanRoles(user.id),
      ]);
      if (planRequestRef.current !== requestId) return;
      setPlanContext({ position: position ?? null, planTrained: planTrainedMuscles(planLayer), roles: roles ?? {} });
    } catch (e) {
      // Never an unread slot forever: whatever failed, the tab reads as no plan.
      logError('useProgressTab.loadPlanContext', e, { userId: user.id });
      if (planRequestRef.current === requestId) setPlanContext(NO_PLAN_CONTEXT);
    }
  }, [user?.id]);
  useFocusEffect(useCallback(() => { loadPlanContext(); }, [loadPlanContext]));

  // D218: the shared lookup names and types a set whose id this install does not hold.
  const exercisesForSets = exerciseLookup ?? exerciseMap;
  const strength = useMemo(
    () => computeStrengthLifts(allSets, exercisesForSets, { windowDays: 30 }),
    [allSets, exercisesForSets],
  );

  const completedDays = useMemo(() => (calValues || []).map((v) => v.date), [calValues]);
  const planWeek = useMemo(
    () => (planContext
      ? buildPlanWeekSummary({ position: planContext.position, sets: allSets, completedDays, finished: !!currentMesoWeek?.awaitingDecision, calendarCount: calendarWeekCount })
      : null),
    [planContext, allSets, completedDays, currentMesoWeek, calendarWeekCount],
  );
  // The week's workout count is the one shared producer's (weeklyWorkoutCount.js), the same one Today reads.
  const weekWorkouts = useMemo(
    () => weeklyWorkoutCount({
      position: planContext?.position ?? null,
      finished: !!currentMesoWeek?.awaitingDecision,
      calendarCount: calendarWeekCount ?? 0,
    }),
    [planContext, currentMesoWeek, calendarWeekCount],
  );
  const recoveryWeek = useMemo(
    () => isStripRecoveryWeek({ position: planContext?.position ?? null, currentMesoWeek }),
    [planContext, currentMesoWeek],
  );
  const strip = useMemo(() => buildVolumeStrip({
    allSets,
    exerciseMap: exercisesForSets,
    nowMs: Date.now(),
    roles: planContext?.roles ?? null,
    planTrained: planContext?.planTrained ?? null,
    recoveryWeek,
  }), [allSets, exercisesForSets, planContext, recoveryWeek]);

  const refresh = useCallback(() => { loadPlanContext(); return handleRefresh(); }, [loadPlanContext, handleRefresh]);
  // A week card built from nothing would claim "0 workouts": nothing until both reads have landed, nothing after a failed load.
  const showWeek = !loadError && !loading && planContext !== undefined && !!planWeek;

  return { ...data, exercisesForSets, strength, planWeek, weekWorkouts, strip, showWeek, refresh };
}
