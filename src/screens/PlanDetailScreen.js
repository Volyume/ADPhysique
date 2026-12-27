import { useState, useCallback, useMemo, useRef } from 'react';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import Text from '../components/Text';
import ClampedName from '../components/ClampedName';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import Press from '../components/Press';
import ExerciseThumb from '../components/ExerciseThumb';
import Type from '../components/Type';
import { Divider, PageHeader } from '../components/Page';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, spacing, radius, type, circle } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import AnimatedEntrance from '../components/AnimatedEntrance';
import {
  getProgrammeById, getRoutinesForPlan, getAllRoutineExerciseCounts,
  activatePlanWithBlock, archivePlan, isAuthoredBlockRunning,
  getRoutineExercisesWithDetails, getActivePlan, getAllRoutineSetCounts,
  updateRoutinePosition, getProgrammePlanFacts, getCurrentMesocycleWeek, getPlannedMuscleVolumeForBlock, getActiveBlock,
  getExerciseLookup,
} from '../lib/database';
import { blockWeekFacts, readPosition, weekByWorkouts } from '../lib/blockWeek';
import { blockProgress } from '../lib/trainDisplay';
import { planTrainingStyleLabel } from '../lib/trainingArchetypes';
import { styleLockFromTags } from '../lib/exercise/styleLock';
import { BLOCK_DEFINITION } from '../lib/blockExplain';
import InfoTooltip from '../components/InfoTooltip';
import SectionHeader from '../components/SectionHeader';
import { NavRow, NavGroup } from '../components/NavRow';
import { SegmentBar } from '../components/WorkoutMarks';
import { PLAN_WHYTHIS_KEY } from '../lib/planAutoGen';
import { explainPlan, sessionsFromRoutines } from '../lib/plan/explain';
import PlanExplainLines from '../components/PlanExplainLines';
// D219 lane C1b: the first open of an active plan the new planner did not build rebuilds
// it, and the person sees a one-time note of what changed.
import PlanRebuildNote from '../components/PlanRebuildNote';
import { ensureActivePlanRebuilt } from '../lib/planRebuild';
import { explainLinesForKind } from '../lib/planRebuildNote';
import { STRUCTURE_ENGINE } from '../lib/structure/release';
import { isStructureFacts } from '../lib/structure/serve';
import { fixedPlanNote } from '../lib/structure/messages';
import { planHeadingName, planEquipmentLabel } from '../lib/planDisplay';
import { blockWeekLines, routineMinutes } from '../lib/planSchedule';
import { PHASE_WORD } from '../components/BlockShapeCard';
import { getPlanDays } from '../lib/onboarding/freeStarter';
import {
  BLOCK_START_SENTENCE, AUTHORED_BLOCK_START_SENTENCE, isAuthoredPlanTags,
} from '../lib/blockExplain';
import Button from '../components/Button';
import useAddLibraryPlan from '../hooks/useAddLibraryPlan';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import BackHeader from '../components/BackHeader';
import EmptyState from '../components/EmptyState';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import { getPlanServeContextForRoutine, getCurrentWeekPlanSets } from '../lib/sessionAdjustments';
import { useToast } from '../components/Toast';
import SessionIntentSheet from '../components/SessionIntentSheet';
import useSessionStart from '../hooks/useSessionStart';
import { confirmPlanSwitchMidBlock } from '../lib/planSwitch';
import { scheduleSessionDelete, cancelSessionDelete } from '../lib/pendingSessionDelete';
import { getSplitRationale } from '../lib/whyThisTemplates';
import { summariseCircuitGroups, formatCircuitPreviewLine } from '../lib/circuitRound';
import { track } from '../lib/telemetry';
import Card from '../components/Card';
import BottomSheet from '../components/BottomSheet';
import SectionLabel from '../components/SectionLabel';
import DragReorderList from '../components/DragReorderList';
import { useDragAutoScrollBridge } from '../components/DragReorderList';
import * as haptics from '../lib/haptics';
import { formatRange, formatSetsByReps, plural } from '../lib/displayFormat';

// Same reading order the enrollment reveal uses: how the week is structured,
// then why the volume and progression, then exercise selection and the
// recovery / nutrition adjustments that shaped it.
const WHY_ORDER = ['schedule', 'goal', 'experience', 'progression', 'equipment', 'recovery', 'nutrition', 'weakPoints'];

/** The words of one workout row: its number (a figure, not a colour), name, exercise count and circuit lines. */
function WorkoutRowBody({ routine, index, exerciseCounts, circuitGroups, open = null, minutes = null }) {
  const n = exerciseCounts[routine.id];
  return (
    <>
      <Type role="valueSmall" tone="muted" style={styles.workoutNumber}>{index + 1}</Type>
      <View style={styles.workoutInfo}>
        <Type role="label">{routine.name}</Type>
        <Type role="detail" tone="muted">{n ? `${n} exercise${n !== 1 ? 's' : ''}${minutes ? ` · about ${minutes} min` : ''}` : 'No exercises yet'}</Type>
        {/* F-17 (evidence A10): a day that runs a circuit says so here, with its stations, rounds and round rest. */}
        {(circuitGroups[routine.id] ?? []).map(group => (
          <Type key={group.groupId} role="detail" tone="muted">{formatCircuitPreviewLine(group)}</Type>
        ))}
      </View>
      {open == null ? null : <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" />}
    </>
  );
}

export default function PlanDetailScreen({ navigation, route }) {
  const { planId, isLibrary = false } = route.params || {};
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  // FOUNDER DECISION (fully free, no tier split): `tier` is no longer read
  // here -- the Duplicate action it used to gate is retired.
  const { user, startWorkout, setSessionAdjustments, sessionLengthMinutes } = useAppStore(useShallow(s => ({
    user: s.user,
    startWorkout: s.startWorkout,
    setSessionAdjustments: s.setSessionAdjustments,
    sessionLengthMinutes: s.userProfile?.sessionLengthMinutes ?? null,
  })));
  const toast = useToast();
  // F-296: the plan day's Start runs the one start path Today uses.
  const sessionStart = useSessionStart({
    navigation, userId: user?.id, startWorkout, setSessionAdjustments, toast,
  });
  // C6 P9-04 (D97): the one activation entry point RB-3 missed - the
  // same synchronous guard as PlansScreen/PlanLibrary/ManualBuilder.
  const activatingRef = useRef(false);
  const { requestAdd, addElement } = useAddLibraryPlan({ navigation, userId: user?.id });
  const [plan, setPlan] = useState(null);
  // D255: what the placeholder stands for while there is no plan to draw. 'failed' is a read that threw,
  // 'missing' a plan that is not on this phone.
  const [loadState, setLoadState] = useState('loading');
  const [workouts, setWorkouts] = useState([]);
  const [exerciseCounts, setExerciseCounts] = useState({});
  const [setCounts, setSetCounts] = useState({});
  // D219 (design 4.9, one number everywhere): this week's served sets per
  // routine, for the ACTIVE plan when the new planner built it. Empty for every
  // other plan, which keeps the stored counts above.
  const [servedSetCounts, setServedSetCounts] = useState({});
  // F-17 (docs/final-certification-2026-09-05/07-FINDINGS.md, evidence
  // A10): the preview named neither circuits nor rounds, so the only
  // signal before someone committed to a circuit plan was the free-text
  // description. Keyed by routine id, one entry per circuit group.
  const [circuitGroups, setCircuitGroups] = useState({});
  // A library plan is read before it is added: each workout opens in place on its exercises, sets and reps.
  const [workoutLines, setWorkoutLines] = useState({});
  const [openWorkout, setOpenWorkout] = useState(null);
  // And what it asks before it is added: each workout's estimated time and the weeks of the block it starts.
  const [minutesByRoutine, setMinutesByRoutine] = useState({});
  const [weekLines, setWeekLines] = useState([]);
  const [activePlan, setActivePlanData] = useState(null);
  const [whyThis, setWhyThis] = useState(null);
  // Owner ruling (LOC-1117 Q9): "Why this plan" is one row that opens its text.
  const [whyOpen, setWhyOpen] = useState(false);
  // D219 lane B5 (design section 6): for a plan the new planner built, the lines
  // that say what the plan did and why, computed from its own facts, each with
  // its source on tap. Null for every other plan: "Why this plan" is as before.
  const [explainLines, setExplainLines] = useState(null);
  // D222 phase 7 (R79): one calm note on a library, kit or hand-built plan
  // that goes beyond the checks for any plan; never a change. Switch-gated.
  const [fixedNote, setFixedNote] = useState(null);
  // D139 (finding: "the library's 'N to swap' fact vanished on the deciding
  // screen"): the same capability-computed compatibility verdict the
  // library grid shows, recomputed for this plan's own exercises so the
  // fact survives onto the preview it is deciding from.
  const [compatibility, setCompatibility] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  // The active plan's block week words and its training style, for the open header (the approved Plan).
  const [blockInfo, setBlockInfo] = useState(null);
  const [styleLabel, setStyleLabel] = useState(null);
  // D35: edge auto-scroll for the workouts drag-reorder list below -- this
  // page's own ScrollView is the drag's scroll container. Harmless when not
  // reordering: the bridge only does anything once a DragReorderList drag
  // actually picks up, and that list only mounts in reorder mode.
  const { scrollRef, scrollOffset, onScroll, onContentSizeChange } = useDragAutoScrollBridge();
  // The authoritative day order, advanced synchronously by every reorder so a
  // second tap builds on the first even before React has re-rendered, plus a
  // promise chain that keeps the position writes in tap order. See
  // handleMoveDay for the corruption these two exist to stop.
  const orderRef = useRef(workouts);
  const reorderChain = useRef(Promise.resolve());
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  useFocusEffect(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCallback(() => { loadData(); }, [planId]),
  );

  // D139 item 9 (funnel telemetry: library preview, counts and enums only).
  // Fire-and-forget: a telemetry failure must never affect the preview.
  useFocusEffect(
    useCallback(() => {
      if (isLibrary && user?.id) track(user.id, 'library_plan_previewed', {}).catch(() => {});
    // planId is deliberately a dependency (a new plan previewed is a new
    // event) even though the body doesn't read it directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLibrary, planId, user?.id]),
  );

  async function loadData() {
    if (!planId) return;
    try {
      // D219 lane C1b (founder Q1 = A): once per plan, never throws, a failure leaves
      // the plan exactly as it was; a no-op on every later open.
      if (user?.id) await ensureActivePlanRebuilt(user.id);
      const [p, routines, counts, sets, active] = await Promise.all([
        getProgrammeById(planId),
        getRoutinesForPlan(planId),
        getAllRoutineExerciseCounts(),
        getAllRoutineSetCounts(),
        user?.id ? getActivePlan(user.id) : Promise.resolve(null),
      ]);
      setPlan(p);
      setLoadState(p ? 'ready' : 'missing');
      // A reload is the new truth: reseat the reorder baseline with it, or a
      // later chevron tap would swap against the pre-reload order.
      orderRef.current = routines;
      setWorkouts(routines);
      setExerciseCounts(counts);
      setSetCounts(sets);
      setActivePlanData(active);
      // F-17 (evidence A10): the day rows need the routines' own exercise
      // rows, which the compatibility pass below already reads. Fetched once
      // here and shared, so naming the circuit costs no extra query.
      // Best-effort per routine: a read failure just leaves that day with the
      // plain exercise count it had before.
      const detailsByRoutine = {};
      for (const routine of (routines ?? [])) {
        // eslint-disable-next-line no-await-in-loop
        detailsByRoutine[routine.id] = (await getRoutineExercisesWithDetails(routine.id).catch(() => [])) ?? [];
      }
      const circuits = {};
      for (const routine of (routines ?? [])) {
        const groups = summariseCircuitGroups(
          detailsByRoutine[routine.id].map(row => row?.routineExercise).filter(Boolean),
        );
        if (groups.length) circuits[routine.id] = groups;
      }
      setCircuitGroups(circuits);
      setWorkoutLines(Object.fromEntries(Object.entries(detailsByRoutine).map(([id, rows]) => [id, rows
        .filter((row) => row?.exercise?.name)
        .map(({ exercise, routineExercise: re }) => ({
          key: re?.id ?? exercise.id,
          name: exercise.name,
          exercise,
          sets: re?.recommendedSets && re.recommendedRepsMin && re.recommendedRepsMax ? formatSetsByReps(re.recommendedSets, formatRange(re.recommendedRepsMin, re.recommendedRepsMax)) : null,
        }))])));
      if (isLibrary) {
        setMinutesByRoutine(Object.fromEntries(Object.entries(detailsByRoutine).map(([id, rows]) => [id, routineMinutes(rows)])));
        // A failed read draws no weeks rather than another plan's ladder.
        try { setWeekLines(blockWeekLines(await getProgrammePlanFacts(planId), PHASE_WORD)); } catch (e) {
          logError('PlanDetailScreen.weeks', e, { planId });
          setWeekLines([]);
        }
      }
      // D219: the same per-week sets the logger serves (sessionAdjustments),
      // only for the active plan and only when the new planner built it.
      // Best-effort: any failure leaves the stored counts, as before.
      const servedByRoutine = {};
      if (user?.id && active?.id === planId && (routines ?? []).length) {
        try {
          const planContext = await getPlanServeContextForRoutine(routines[0].id);
          if (planContext) {
            for (const routine of routines) {
              const rows = detailsByRoutine[routine.id] ?? [];
              // eslint-disable-next-line no-await-in-loop
              const bySlot = await getCurrentWeekPlanSets({ userId: user.id, routineId: routine.id, rows, planContext });
              if (!bySlot) continue;
              servedByRoutine[routine.id] = rows.reduce((sum, row) => {
                const stored = Number(row?.routineExercise?.recommendedSets);
                return sum + (bySlot[row?.routineExercise?.id] ?? (Number.isFinite(stored) ? stored : 3));
              }, 0);
            }
          }
        } catch (e) { logError('PlanDetailScreen.servedSets', e, { planId }); }
      }
      setServedSetCounts(servedByRoutine);
      // D219 lane B5 (design section 6): the plan's own explanation. Only a plan
      // with version 2 facts has one; every other plan keeps "Why this plan" as
      // it was. "Now" is the active plan's current week with the sets the block
      // holds today (planned_muscle_volume, which check-ins change); a plan that
      // is not the active one reads week 1 from its own facts. Best-effort: any
      // failure leaves the screen as it was.
      let explained = null;
      try {
        const facts = await getProgrammePlanFacts(planId);
        if (facts?.version === 2) {
          let week = 1;
          let targetsByWeek = null;
          if (user?.id && active?.id === planId) {
            try {
              const current = await getCurrentMesocycleWeek(user.id);
              if (current?.mesocycleId && Number.isFinite(Number(current.weekIndex))) {
                week = Number(current.weekIndex);
                targetsByWeek = {};
                for (const row of (await getPlannedMuscleVolumeForBlock(current.mesocycleId)) ?? []) {
                  const w = Number(row?.week_index);
                  const sets = Number(row?.planned_sets);
                  if (!Number.isFinite(w) || !Number.isFinite(sets) || typeof row?.muscle !== 'string') continue;
                  targetsByWeek[w] = targetsByWeek[w] || {};
                  targetsByWeek[w][row.muscle] = sets;
                }
              }
            } catch (e) {
              week = 1;
              targetsByWeek = null;
              logError('PlanDetailScreen.explainWeek', e, { planId });
            }
          }
          const sessions = sessionsFromRoutines(
            facts,
            (routines ?? []).map(routine => ({ routine, rows: detailsByRoutine[routine.id] ?? [] })),
          );
          // D219 lane C1b: a library, kit or manual plan is version 2 once rebuilt, and its
          // explanation leaves out what only a plan the planner structured can say.
          explained = explainLinesForKind(
            explainPlan({ facts, sessions, week, sessionLengthMinutes, targetsByWeek })?.lines ?? null,
            facts.kind,
          );
        }
      } catch (e) { logError('PlanDetailScreen.explain', e, { planId }); }
      setExplainLines(explained?.length ? explained : null);
      // The block week and the training style the Train header used to carry: best-effort, a failure leaves
      // the header without them.
      try {
        if (user?.id && active?.id === planId) {
          const block = await getActiveBlock(user.id);
          setBlockInfo(block?.startDate ? blockProgress(weekByWorkouts(blockWeekFacts(block), await readPosition(user.id), block.id)) : null);
          const styleFacts = await getProgrammePlanFacts(planId).catch(() => null);
          setStyleLabel(planTrainingStyleLabel(styleFacts, { styleLocked: !!styleLockFromTags(p?.tags) }));
        } else {
          setBlockInfo(null);
          setStyleLabel(null);
        }
      } catch (e) { logError('PlanDetailScreen.blockWeek', e, { planId }); }
      // D222 phase 7 (R79): with the structure engine on, a fixed programme
      // (any plan the engine did not build) is checked with the checks for
      // any plan; a hard failure is said once, calmly, and nothing changes.
      let noteFixed = null;
      if (STRUCTURE_ENGINE) {
        try {
          const factsNow = await getProgrammePlanFacts(planId);
          if (!isStructureFacts(factsNow)) {
            // D222 phase 8 (R95): once per plan version (the plan as stored); an
            // authored plan (D227) is skipped.
            // eslint-disable-next-line global-require
            const { checkFixedPlanOnce } = require('../lib/structure/existing');
            noteFixed = fixedPlanNote(checkFixedPlanOnce(planId, factsNow, (routines ?? []).map((routine) => ({
              key: routine.id, name: routine.name, rows: detailsByRoutine[routine.id] ?? [],
            }))));
          }
        } catch (e) { logError('PlanDetailScreen.fixedPlanCheck', e, { planId }); }
      }
      setFixedNote(noteFixed);
      // The rationale cache is per-user and always tracks the active
      // auto-generated plan (every reroll archives the others), so it's
      // only meaningful here when this plan is the active one. Loading it
      // is cheap; the render gates on isActive.
      if (user?.id) {
        try {
          const raw = await AsyncStorage.getItem(PLAN_WHYTHIS_KEY(user.id));
          const parsed = raw ? JSON.parse(raw) : null;
          setWhyThis(parsed && typeof parsed === 'object' ? parsed : null);
        } catch (_) { setWhyThis(null); }
      }
      // D139: the same capability compatibility computation
      // PlanLibraryScreen runs for the whole grid (CC28, section 9.2.5),
      // here for just this plan's own exercises. Best-effort -- without it
      // the preview renders exactly as before, no badge, no swap line.
      if (user?.id) {
        try {
          // eslint-disable-next-line global-require
          const { loadCapabilityResolveState } = require('../lib/capability/resolve');
          // eslint-disable-next-line global-require
          const { computePlanCompatibility } = require('../lib/capability/planCompat');
          const capState = await loadCapabilityResolveState(user.id, {});
          if (capState && !capState.empty && !capState.unavailable) {
            // The routine rows carry no demand columns, so judged on them every lift read as unknown and was
            // counted "to swap". Judged on the full library row, as RoutineDetail does.
            const lookup = await getExerciseLookup();
            const exerciseRows = [];
            for (const routine of (routines ?? [])) {
              for (const row of (detailsByRoutine[routine.id] ?? [])) {
                const full = row?.exercise ? lookup.get(row.exercise.id) : null;
                if (full) exerciseRows.push(full);
              }
            }
            setCompatibility(computePlanCompatibility(capState, exerciseRows));
          } else {
            setCompatibility(null);
          }
        } catch (_) { setCompatibility(null); }
      } else {
        setCompatibility(null);
      }
    } catch (e) {
      logError('PlanDetailScreen.loadData', e, { planId, userId: user?.id });
      setLoadState('failed');
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // F-147, F-148: the one commit path for a library plan (src/hooks/useAddLibraryPlan.js). The card opens this
  // preview and the add is decided here, with the week and the plan it replaces in view.
  function handleAddToMyPlans() {
    requestAdd(plan, {
      currentPlanName: activePlan?.name ?? null,
      workouts: workouts.map((w) => ({
        name: w.name,
        detail: exerciseCounts[w.id] ? `${exerciseCounts[w.id]} ${plural(exerciseCounts[w.id], 'exercise')}` : '',
      })),
    });
  }

  async function handleSetActive() {
    if (activatingRef.current) return; // C6 P9-04 (D97)
    activatingRef.current = true;
    try {
      // Register D227 lane B (H7): this plan's own running block is kept.
      if (await isAuthoredBlockRunning(user.id, planId)) {
        toast.show('This plan is already active and its block carries on.', { variant: 'info' });
        return;
      }
      const ok = await confirmPlanSwitchMidBlock(user.id, { newPlanName: plan?.name, blockSentence: (isAuthoredPlanTags(plan?.tags) ? AUTHORED_BLOCK_START_SENTENCE : BLOCK_START_SENTENCE) });
      if (!ok) return;
      await activatePlanWithBlock(user.id, planId, plan?.name ?? 'Training Plan');
      await loadData();
      toast.show(`"${plan?.name}" is now your active plan`, { variant: 'success' });
    } catch (e) {
      logError('PlanDetailScreen.handleSetActive', e, { userId: user?.id, planId });
      toast.show("Could not activate your plan. Please try again.", { variant: 'error' });
    } finally {
      activatingRef.current = false;
    }
  }

  async function handleStartWorkout(routine) {
    try {
      const withExercises = await getRoutineExercisesWithDetails(routine.id);
      const initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
        exercise, routineExercise, sets: [],
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      await sessionStart.begin({ routineId: routine.id, initialExercises, routineName: routine.name });
    } catch (e) {
      logError('PlanDetailScreen.handleStartWorkout', e, { userId: user?.id, routineId: routine?.id });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  // The active plan's one primary action: the workout the programme says is next, the authority Train reads.
  async function handleStartNextWorkout() {
    try {
      // eslint-disable-next-line global-require
      const { resolveProgrammePosition } = require('../lib/programmePosition');
      const position = await resolveProgrammePosition(user?.id).catch(() => null);
      const next = position?.nextSession ?? null;
      const routine = (next && workouts.find((r) => r.id === next.routineId)) || workouts[0];
      if (!routine) { toast.show('This plan has no workouts yet', { variant: 'warning' }); return; }
      await handleStartWorkout(routine);
    } catch (e) {
      logError('PlanDetailScreen.handleStartNextWorkout', e, { userId: user?.id, planId });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  // Day-level plan reorder (old founder-GO item, verified unbuilt): reuses
  // the same swap-adjacent-positions pattern already shipped for exercises
  // within a day (RoutineDetailScreen.handleMoveExercise), one level up the
  // hierarchy. No drag library, no new dependency.
  async function handleMoveDay(routineId, direction) {
    // Founder report 2026-08-26: "swapping workout days repeatedly". Tapping
    // the chevrons faster than a write completes used to corrupt the order,
    // because this read `workouts` from the render closure and awaited two
    // writes with nothing serialising them:
    //
    //   - tap N+1 could start before tap N's re-render committed, so it built
    //     its swap from an array that was already one swap out of date;
    //   - the two awaits could interleave across taps, so tap N's second write
    //     could land AFTER tap N+1's writes and stamp a dead position;
    //   - the failure path did `setWorkouts(workouts)`, reverting to the same
    //     stale closure array and discarding every later tap.
    //
    // orderRef carries the authoritative order forward synchronously, so each
    // tap always builds on the last one, and reorderChain serialises the
    // writes so they land in the order the taps happened. Every tap is still
    // honoured: nothing is dropped, which matters because the chevrons are the
    // ACCESSIBLE move path (D32) and a silently ignored tap is worse there
    // than anywhere else.
    const current = orderRef.current;
    const index = current.findIndex(w => w.id === routineId);
    if (index === -1) return;
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= current.length) return;
    haptics.selection();

    // Optimistic update.
    const updated = [...current];
    updated[index] = current[swapIndex];
    updated[swapIndex] = current[index];
    orderRef.current = updated;
    setWorkouts(updated);

    // Persist both swapped items using their new positions, strictly after any
    // write already in flight.
    reorderChain.current = reorderChain.current.then(async () => {
      try {
        await updateRoutinePosition(updated[index].id, index);
        await updateRoutinePosition(updated[swapIndex].id, swapIndex);
      } catch (e) {
        logError('PlanDetailScreen.handleMoveDay', e, { planId, routineId });
        // Revert to what the user can actually see now, not to a stale array.
        orderRef.current = current;
        setWorkouts(current);
        toast.show("Could not change the order. Please try again.", { variant: 'error' });
      }
    });
    await reorderChain.current;
  }

  // D32 (2026-07-10, campaign item 20): true long-press drag, additive to
  // the chevron swap above (handleMoveDay stays untouched). DragReorderList
  // already fires the pickup/drop haptics, so this handler doesn't repeat
  // one. Persists every day whose position actually moved, via the SAME
  // updateRoutinePosition call and the same optimistic-revert-and-toast
  // failure shape handleMoveDay uses -- generalised from exactly two writes
  // to however many days a single drag actually moved.
  async function handleReorderWorkouts(nextWorkouts) {
    // Shares handleMoveDay's baseline and write chain: a drag and a chevron
    // tap move the same list, so they must not race each other either.
    const previous = orderRef.current;
    orderRef.current = nextWorkouts;
    setWorkouts(nextWorkouts);
    reorderChain.current = reorderChain.current.then(async () => {
      try {
        for (let i = 0; i < nextWorkouts.length; i++) {
          if (previous[i]?.id !== nextWorkouts[i].id) {
            // eslint-disable-next-line no-await-in-loop
            await updateRoutinePosition(nextWorkouts[i].id, i);
          }
        }
      } catch (e) {
        logError('PlanDetailScreen.handleReorderWorkouts', e, { planId });
        orderRef.current = previous;
        setWorkouts(previous);
        toast.show("Could not change the order. Please try again.", { variant: 'error' });
      }
    });
    await reorderChain.current;
  }

  async function archiveNow() {
    try {
      await archivePlan(planId);
    } catch (e) {
      logError('PlanDetailScreen.handleArchive', e, { planId });
      toast.show("Could not archive your plan. Please try again.", { variant: 'error' });
      return false;
    }
    return true;
  }

  async function handleArchive() {
    // Only an archive that ends the running block asks first. Any other is reversible: Undo, and nothing is written
    // until the Undo window closes.
    if (!isActive) {
      scheduleSessionDelete(planId, archiveNow, 8000);
      toast.show('Plan archived. Workout history stays intact.', {
        variant: 'undo',
        duration: 8000,
        action: { label: 'Undo', onPress: () => cancelSessionDelete(planId) },
      });
      navigation.goBack();
      return;
    }
    appAlert(
      'Archive plan?',
      'Train will then have no plan and your current block ends. Workout history remains intact.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            if (await archiveNow()) navigation.goBack();
          },
        },
      ],
    );
  }

  // FOUNDER DECISION (fully free, no tier split): handleDuplicate is retired
  // with the Duplicate row below (it was the Free-only action).

  // S5: opens the manual builder directly on this plan's days/exercises
  // (route param only, ManualBuilderScreen owns the load + save). Additive:
  // the per-workout pencil (RoutineDetail) is unchanged, this is the one
  // place a user can add or remove a superset on a plan they already saved.
  function handleEditPlan() {
    navigation.navigate('ManualBuilder', { planId });
  }

  const isActive = activePlan?.id === planId;
  // The approved Plan screen is the active programme's open header: eyebrow, name, week line, segment bar.
  const activeOwn = isActive && !isLibrary;
  // Sum the actual prescribed sets per workout (falling back to 3 per exercise
  // only if a routine has no set-count data), so the estimate reflects the real
  // programme rather than assuming a flat 3 sets per exercise.
  const totalWorkingSets = workouts.reduce(
    (sum, w) => sum + (servedSetCounts[w.id] || setCounts[w.id] || (exerciseCounts[w.id] || 0) * 3),
    0,
  );
  // C5-P10-02 (D96): days a week, read from the plan's existing days:N tag.
  const planDays = getPlanDays(plan);
  const weeklyWorkouts = planDays ?? (workouts.length || null);
  // D139 (finding: "every preview carries a rationale line"): the split
  // rationale, for library, saved and manual plans alike -- copyPlanFromLibrary
  // and the manual/auto-gen createProgramme calls never carry a split type
  // onto the PROGRAMME row (it stays null there), but duplicateRoutine does
  // carry it onto each ROUTINE row, so this reads the routine, not the plan.
  const splitRationale = workouts[0]?.splitType ? getSplitRationale(workouts[0].splitType) : null;

  const hasWhy = !!explainLines
    || !!(isActive && !isLibrary && whyThis && WHY_ORDER.some(k => whyThis[k]))
    || !!splitRationale;

  if (!plan && (loadState === 'failed' || loadState === 'missing')) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Plan" /></PageHeader>
        <View style={[styles.content, live.content]}>
          {loadState === 'missing' ? (
            <Type role="body">That plan is not on this phone any more.</Type>
          ) : (
            <EmptyState
              title="Could not load this plan"
              text="Your plans are safe on this phone."
              actionLabel="Try again"
              onAction={() => { setLoadState('loading'); loadData(); }}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (!plan) {
    // Mirror the loaded layout (header block, primary button, workout rows)
    // so the swap to real content is seamless, rather than a blank flash.
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Plan" /></PageHeader>
        <View style={[styles.content, live.content]}>
          <Skeleton width={'55%'} height={28} />
          <Skeleton width={'80%'} height={14} />
          <SkeletonCard height={48} />
          <View style={styles.section}>
            <SkeletonCard height={72} />
            <SkeletonCard height={72} />
            <SkeletonCard height={72} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Plan" /></PageHeader>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, live.content]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />}
      >
        {/* D219 lane C1b: the one-time note of what changed after the plan was
            rebuilt. Renders nothing when there is none or once dismissed. */}
        <PlanRebuildNote userId={user?.id} reloadKey={activePlan?.id ?? null} />

        {/* Plan header */}
        <AnimatedEntrance index={0}>
        {activeOwn ? (
          <View style={styles.activeHeader}>
            <SectionLabel>Active plan</SectionLabel>
            <ClampedName testID="plan-detail-name" name={planHeadingName(plan.name)} role="subject" />
            {/* The frame draws one sub line, "Week 3 of 8 · 4 workouts per week"; a plan with no days tag
                counts its own workouts. */}
            <View style={styles.weekRow}>
              <Type role="sub" tone="muted" testID="plan-block-week">
                {[blockInfo?.label, weeklyWorkouts ? `${weeklyWorkouts} workout${weeklyWorkouts !== 1 ? 's' : ''} per week` : null].filter(Boolean).join(' · ')}
              </Type>
              {blockInfo ? <InfoTooltip text={BLOCK_DEFINITION} size={13} /> : null}
            </View>
            {styleLabel ? <Type role="sub" tone="muted" testID="active-plan-style">{`Training style: ${styleLabel}`}</Type> : null}
            {blockInfo && blockInfo.total > 0 ? <SegmentBar total={blockInfo.total} done={blockInfo.done} current={blockInfo.current} /> : null}
          </View>
        ) : (
        <View style={styles.planHeader}>
          <View style={styles.planHeaderBadgeRow}>
            {isLibrary && (
              <View style={[styles.libraryBadge, live.libraryBadge]}>
                <Type role="detailSmall" tone="muted">Library</Type>
              </View>
            )}
            {isActive && (
              <View style={[styles.activeBadge, live.activeBadge]}>
                <Type role="detailSmall">Active plan</Type>
              </View>
            )}
            {plan.tags && plan.tags.includes('featured') && (
              <View style={[styles.featuredBadge, live.featuredBadge]}>
                <Icon name="star" role="inline" color={t.colors.onPrimary} />
                <Type role="detailSmall" tone="onInk">Featured</Type>
              </View>
            )}
            {/* C5-P10-04 (D96): equipment was never rendered on this screen
                either, so "what do I need to run this?" could not be
                answered before adding the plan. Same derivation as the
                library card, from the tags the plans already carry. */}
            <View style={[styles.libraryBadge, live.libraryBadge]}>
              <Type role="detailSmall" tone="muted">{planEquipmentLabel(plan)}</Type>
            </View>
            {/* D139 (finding: "the library's 'N to swap' fact vanished on
                the deciding screen"): the same computed-never-tagged badge
                the library grid shows (PlanLibraryScreen's PlanBadge),
                carried onto the preview that actually decides. */}
            {compatibility?.fullyCompatible === true && (
              <View style={[styles.libraryBadge, live.libraryBadge]}>
                <Type role="detailSmall" tone="muted">Fits your limitations</Type>
              </View>
            )}
            {compatibility && compatibility.fullyCompatible === false && (
              <View style={[styles.libraryBadge, live.libraryBadge]}>
                <Type role="detailSmall" tone="muted">
                  {compatibility.conflicts.length + compatibility.unknowns.length} to swap
                </Type>
              </View>
            )}
          </View>
          {t.redesign ? (
            // LOC-742 Step 5 (review items 11, 43, 47): the same clamped heading as Train.
            <ClampedName testID="plan-detail-name" name={planHeadingName(plan.name)} role="subject" />
          ) : (
            <Type role="subject" style={styles.planName}>{planHeadingName(plan.name)}</Type>
          )}
          {plan.description ? (
            <Text style={[styles.planDesc, live.planDesc]}>{plan.description}</Text>
          ) : null}
          {/* The conflicting exercises themselves, named -- the badge above
              says how many, this says which. Named directly up to two;
              beyond that the rest are counted rather than listed, so a
              heavily constrained plan does not turn the header into a
              wall of names. */}
          {compatibility && compatibility.fullyCompatible === false && (() => {
            const names = [...compatibility.conflicts, ...compatibility.unknowns]
              .map((c) => c.row?.name)
              .filter(Boolean);
            if (!names.length) return null;
            let list;
            if (names.length === 1) list = names[0];
            else if (names.length === 2) list = `${names[0]} and ${names[1]}`;
            else list = `${names[0]}, ${names[1]}, and ${names.length - 2} more`;
            return (
              <Text style={[styles.planDesc, live.planDesc]}>Would be swapped: {list}.</Text>
            );
          })()}
          <View style={styles.planStats}>
            {/* C5-P10-02 (D96): days per week, from the plan's own days:N
                tag via the existing getPlanDays() helper. The library used
                to state a workout COUNT and never a frequency, and the
                heading strips the "3×/Week" the seed name carries. */}
            {planDays != null && (
              <View style={styles.planStat}>
                <Type role="value">{planDays}</Type>
                <Type role="detail" tone="muted">Days a week</Type>
              </View>
            )}
            <View style={styles.planStat}>
              <Type role="value">{workouts.length}</Type>
              <Type role="detail" tone="muted">Workouts</Type>
            </View>
            {totalWorkingSets > 0 && (
              <View style={styles.planStat}>
                <Type role="value">{totalWorkingSets}</Type>
                <Type role="detail" tone="muted">Sets a week, estimated</Type>
              </View>
            )}
            {plan.difficulty != null && (
              <View style={styles.planStat}>
                <Type role="value">
                  {['Beginner', 'Intermediate', 'Advanced'][plan.difficulty] ?? 'Intermediate'}
                </Type>
                <Type role="detail" tone="muted">Level</Type>
              </View>
            )}
          </View>
        </View>
        )}
        </AnimatedEntrance>

        {/* Primary action */}
        {isLibrary ? (
          <Button title="Add to my plans" icon="copy-outline" size="lg" onPress={handleAddToMyPlans} />
        ) : !isActive ? (
          // sweep-allow competing-primary: this and "Add to my plans" above are the two arms of one ternary (library plan or own plan), never on screen together; each arm's single button is the screen's one main action.
          <Button variant="emphatic" title="Set active" icon="checkmark-circle" size="lg" onPress={handleSetActive} />
        ) : null}

        {/* Workouts list */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <SectionHeader title="Workouts" />
          </View>
          {workouts.length === 0 ? (
            <Card padding="xl" style={styles.emptyCard}>
              <Text style={[styles.emptyCardText, live.emptyCardText]}>
                {isLibrary ? 'No workouts in this plan.' : 'No workouts yet. Edit the plan to add workouts.'}
              </Text>
            </Card>
          ) : !isLibrary && isReordering ? (
            // D32 (2026-07-10): true long-press drag, additive to the
            // chevrons below (which stay the accessible move path -- the
            // drag handle is hidden from screen readers, see
            // DragReorderList's own header comment). No blocks at the
            // day level, so this degrades to a plain single-item reorder.
            <Card padding="none" style={styles.workoutPanel} testID="plan-detail-workout-panel">
              <DragReorderList
                items={workouts}
                keyExtractor={(w) => w.id}
                onReorder={handleReorderWorkouts}
                handleAccessibilityLabel={(w) => `Drag to reorder ${w.name}`}
                gap={0}
                scrollRef={scrollRef}
                scrollOffset={scrollOffset}
                renderRow={({ item: routine, index: i }) => (
                  <View>
                    {i > 0 ? <Divider /> : null}
                    <View style={styles.workoutRow}>
                      <WorkoutRowBody routine={routine} index={i} exerciseCounts={exerciseCounts} circuitGroups={circuitGroups} />
                      <View style={styles.reorderActions}>
                        <Press
                          onPress={() => handleMoveDay(routine.id, 'up')}
                          style={[styles.reorderStep, i === 0 && styles.reorderStepDisabled]}
                          disabled={i === 0}
                          visual={24}
                          accessibilityState={{ disabled: i === 0 }}
                          label={`Move ${routine.name} up`}
                        >
                          <Icon name="chevron-up" role="inline" color={i === 0 ? t.colors.border : t.colors.textMuted} />
                        </Press>
                        <Press
                          onPress={() => handleMoveDay(routine.id, 'down')}
                          style={[styles.reorderStep, i === workouts.length - 1 && styles.reorderStepDisabled]}
                          disabled={i === workouts.length - 1}
                          visual={24}
                          accessibilityState={{ disabled: i === workouts.length - 1 }}
                          label={`Move ${routine.name} down`}
                        >
                          <Icon name="chevron-down" role="inline" color={i === workouts.length - 1 ? t.colors.border : t.colors.textMuted} />
                        </Press>
                      </View>
                    </View>
                  </View>
                )}
              />
            </Card>
          ) : (
            // Design pass 2026-12-19 (item 4): the numbered rows sit in one filled panel, split by in-panel hairlines
            // (supersedes the LOC-1117 Q9 "plain rows, no panel" ruling). No per-row Start link. A library plan's row
            // is read-only; the user's own plan opens the workout on the row, which has Start.
            <Card padding="none" style={styles.workoutPanel} testID="plan-detail-workout-panel">
              {workouts.map((routine, i) => (
                <View key={routine.id}>
                  {i > 0 ? <Divider /> : null}
                  <View style={styles.workoutRow}>
                    {isLibrary ? (
                      <Press
                        style={styles.workoutBody}
                        onPress={() => setOpenWorkout((id) => (id === routine.id ? null : routine.id))}
                        disabled={!workoutLines[routine.id]?.length}
                        accessibilityState={{ expanded: openWorkout === routine.id }}
                        label={[routine.name, `Workout ${i + 1} of ${workouts.length}`, exerciseCounts[routine.id] ? `${exerciseCounts[routine.id]} ${plural(exerciseCounts[routine.id], 'exercise')}` : 'No exercises yet', minutesByRoutine[routine.id] ? `about ${minutesByRoutine[routine.id]} minutes` : null].filter(Boolean).join('. ')}
                        testID={`plan-detail-library-workout-${i}`}
                      >
                        <WorkoutRowBody routine={routine} index={i} exerciseCounts={exerciseCounts} circuitGroups={circuitGroups} open={workoutLines[routine.id]?.length ? openWorkout === routine.id : null} minutes={minutesByRoutine[routine.id]} />
                      </Press>
                    ) : (
                      <>
                        <Press
                          style={styles.workoutBody}
                          onPress={() => navigation.navigate('RoutineDetail', { routineId: routine.id })}
                          // The row is one stop, so its name carries the day's place and what is in it.
                          label={[`Edit ${routine.name}`, `Workout ${i + 1} of ${workouts.length}`, exerciseCounts[routine.id] ? `${exerciseCounts[routine.id]} ${exerciseCounts[routine.id] === 1 ? 'exercise' : 'exercises'}` : 'No exercises yet', ...(circuitGroups[routine.id] ?? []).map((group) => formatCircuitPreviewLine(group))].join('. ')}
                        >
                          <WorkoutRowBody routine={routine} index={i} exerciseCounts={exerciseCounts} circuitGroups={circuitGroups} />
                        </Press>
                      </>
                    )}
                  </View>
                  {isLibrary && openWorkout === routine.id ? (
                    <View style={styles.workoutLines}>
                      {workoutLines[routine.id].map((line) => (
                        <View key={line.key} style={styles.workoutLine}>
                          <ExerciseThumb exercise={line.exercise} size="small" />
                          <Type role="sub" style={styles.workoutLineName}>{line.name}</Type>
                          {line.sets ? <Type role="sub" tone="muted">{line.sets}</Type> : null}
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </Card>
          )}
        </View>

        {isLibrary && workouts.length > 0 && weekLines.length > 0 ? (
          <View style={styles.section} testID="plan-detail-weeks">
            <SectionHeader title="Week by week" />
            <Card padding="none" style={styles.workoutPanel}>
              {weekLines.map((w, i) => (
                <View key={w.week}>
                  {i > 0 ? <Divider /> : null}
                  <View style={styles.weekLine} accessible accessibilityLabel={`Week ${w.week}, ${w.word}. ${w.detail}`}>
                    <Type role="label">{`Week ${w.week} · ${w.word}`}</Type>
                    <Type role="detail" tone="muted">{w.detail}</Type>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        ) : null}

        {activeOwn && workouts.length > 0 ? (
          <Button variant="primary" icon="play" title="Start workout" onPress={handleStartNextWorkout} accessibilityLabel="Start workout" />
        ) : null}

        {/* Design audit r8 V-014: the "kept as it was written" paragraph is not a block floating between the button and the
            rows; it is the first row of the panel that carries "Why this plan, for you" (alone in a panel when there is
            no rationale row). "Why this plan, for you" shows only on the active auto-generated plan, mirroring the
            enrollment reveal so the rationale is here any time, not just right after setup. */}
        {fixedNote || hasWhy ? (
          <View style={styles.section}>
            <NavGroup>
              {fixedNote ? (
                <View style={styles.noteInPanel}>
                  <Type role="sub" tone="muted">{fixedNote}</Type>
                </View>
              ) : null}
              {hasWhy ? <NavRow first={!fixedNote} label="Why this plan, for you" onPress={() => setWhyOpen(true)} /> : null}
            </NavGroup>
          </View>
        ) : null}
        <BottomSheet visible={whyOpen} onClose={() => setWhyOpen(false)} accessibilityLabel="Why this plan, for you" scroll>
          <View style={styles.whyLines}>
            <Type role="sheetTitle" accessibilityRole="header">Why this plan, for you</Type>
            {explainLines ? (
              // D219 lane B5: a plan the new planner built explains itself from its own facts (lib/plan/explain.js);
              // the static notes are for every other plan.
              <PlanExplainLines lines={explainLines} />
            ) : isActive && !isLibrary && whyThis && WHY_ORDER.some(k => whyThis[k]) ? (
              WHY_ORDER.filter(k => whyThis[k]).map((k) => (
                <Type key={k} role="sub" tone="muted">{whyThis[k]}</Type>
              ))
            ) : splitRationale ? (
              // D139: a library plan, a saved copy or a manual build carried no rationale; the split's own template
              // line (whyThisTemplates.js) fills that gap for every plan that has a split type.
              <Type role="sub" tone="muted">{splitRationale}</Type>
            ) : null}
          </View>
        </BottomSheet>

        {/* RC-1 (D96, Review C): Edit and Archive show to every account (the
            builder is a free feature). FOUNDER DECISION (fully free, no
            tier split): Duplicate is now retired entirely -- every account
            runs one always-active plan, the rationale that used to keep
            Duplicate Pro-only. */}
        {!isLibrary && (
          <View style={styles.section}>
            <SectionHeader title="Plan" />
            <NavGroup>
              {/* Design round 2 (2026-12-19, V-012): the sub line says what this door is, since "Adjust training plan" on Train is a different tool. */}
              <NavRow first label="Edit plan" sub="Change exercises, sets and reps by hand" onPress={handleEditPlan} />
              {workouts.length > 1 ? (
                <NavRow
                  label={isReordering ? 'Done reordering workouts' : 'Reorder workouts'}
                  onPress={() => { haptics.selection(); setIsReordering(prev => !prev); }}
                />
              ) : null}
            </NavGroup>
            {/* Design round 2 (2026-12-19, R3): Archive is not an additive door; it sits last, apart, in the error ink. */}
            <NavGroup style={styles.destructiveGroup}>
              <NavRow first destructive label="Archive plan" onPress={handleArchive} />
            </NavGroup>
          </View>
        )}
      </ScrollView>
      {addElement}
      <SessionIntentSheet {...sessionStart.sheetProps} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  planHeader: { gap: spacing.md },
  activeHeader: { gap: spacing.sm },
  weekRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xs },
  destructiveGroup: { marginTop: spacing.lg },
  noteInPanel: { paddingVertical: spacing.md },
  whyLines: { gap: spacing.sm },
  planHeaderBadgeRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  // The tags are borderless rounded-rectangle panels; the active one is told apart by its tinted fill and its words.
  libraryBadge: {
    alignSelf: 'flex-start', backgroundColor: colors.surface2, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
  },
  activeBadge: {
    alignSelf: 'flex-start', backgroundColor: colors.primaryBg, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
  },
  featuredBadge: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xxs,
    alignSelf: 'flex-start', backgroundColor: colors.primaryFill, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
  },
  planName: { color: colors.textPrimary },
  planDesc: { ...type.bodySm, color: colors.textSecondary },
  // Two even columns (F-132: the stats sat at 16, 90 and 190 dp, off any grid).
  planStats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.md },
  // LOC-742 Step 5: the four figures wrap to a second row at large text instead of running past the page.
  planStat: { gap: spacing.xxs, flexBasis: '45%', flexGrow: 1 },
  section: { gap: spacing.md },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reorderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  reorderStep: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderStepDisabled: { opacity: 0.3 },
  // Card owns background/radius/padding/border here.
  emptyCard: {
    alignItems: 'center',
  },
  emptyCardText: { ...type.bodySm, color: colors.textMuted, textAlign: 'center' },
  panel: { paddingHorizontal: spacing.lg },
  workoutPanel: { paddingHorizontal: spacing.lg },
  workoutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  workoutBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  workoutNumber: { width: 28 },
  weekLine: { paddingVertical: spacing.md, gap: spacing.xxs },
  // Under the workout's name, in line with it (the number's width and the row's gap).
  workoutLines: { paddingLeft: 28 + spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  workoutLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  workoutLineName: { flex: 1, minWidth: 0 },
  workoutInfo: { flex: 1, minWidth: 0, gap: spacing.xxs },
  workoutStart: { minHeight: 48, justifyContent: 'center', alignItems: 'flex-end', paddingLeft: spacing.sm },
  // Card owns background/radius/border here; overflow clips row dividers to
  // the rounded corner.
  manageCard: {
    overflow: 'hidden',
  },
  manageRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle,
  },
  manageRowLast: { borderBottomWidth: 0 },
  manageRowText: { flex: 1, ...type.body, color: colors.textPrimary },
  // Card owns background/radius/padding/border here.
  whyCard: {
    gap: spacing.sm,
  },
  whyItem: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  whyItemGap: { marginBottom: spacing.xs },
  whyBullet: { width: 6, height: 6, borderRadius: circle(6), backgroundColor: colors.primary, marginTop: spacing.xs2 },
  whyText: { ...type.bodySm, flex: 1, color: colors.textSecondary },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/width/height/overflow, no token) are correctly
// omitted -- there is nothing to unfreeze for them. Same pattern as
// AddCustomFoodScreen.js's buildLiveStyles (batch D).
function buildLiveStyles(t) {
  return {
    content: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    libraryBadge: { backgroundColor: t.colors.surface2 },
    activeBadge: { backgroundColor: t.colors.primaryBg },
    featuredBadge: { backgroundColor: t.colors.primaryFill },
    planDesc: { ...t.type.bodySm, color: t.colors.textSecondary },
    emptyCardText: { ...t.type.bodySm, color: t.colors.textMuted },
    manageRow: { borderBottomColor: t.colors.borderSubtle },
    manageRowText: { ...t.type.body, color: t.colors.textPrimary },
    whyBullet: { backgroundColor: t.colors.primary },
    whyText: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
