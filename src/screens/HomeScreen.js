import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Platform, AppState,
} from 'react-native';
import Text from '../components/Text';
import useGlyphScale from '../hooks/useGlyphScale';
import { hitSlopFor } from '../components/Press';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';

import { colors, fontSize, fontWeight, spacing, radius, withAlpha, alpha, type, circle, iconSize, fontFamily } from '../styles/theme';
import { tabRootContentStyle } from '../components/Page';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import HomeCommunityIntroCard from '../components/HomeCommunityIntroCard';
import HomeCommunityTodayRow from '../components/HomeCommunityTodayRow';
import { readCachedMe, hasProfile } from '../lib/community/profile';
import { inviteMessage } from '../lib/community/earlyDays';
import { shareCommunityMessage } from '../lib/community/links';
import {
  readCachedHomeFriendsRow, writeCachedHomeFriendsRow, shouldRefreshHomeFriendsRow,
} from '../lib/community/homeFriendsRow';
import { fetchFriendsTrainedToday } from '../lib/widgets/friends';
import { parseIntroDismissal, nextIntroDismissal, isIntroDismissedNow } from '../lib/community/introReoffer';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PressableCard from '../components/PressableCard';
import SectionLabel from '../components/SectionLabel';
import WhatsNewSheet from '../components/WhatsNewSheet';
import { SkeletonCard } from '../components/Skeleton';
import TodayStrip from '../components/TodayStrip';
import RecoveryStateCard from '../components/RecoveryStateCard';
import { appAlert } from '../components/AppAlert';
import { resolveProgrammePosition, isWeekComplete } from '../lib/programmePosition';
import { keepPickedWorkout, pickWorkout, restorePickedWorkout, savePickedWorkout } from '../lib/pickedWorkout';
import { readCalendarWeekWorkouts } from '../lib/progress/calendarWeekWorkouts';
import { subscribeWorkoutSaved } from '../lib/workoutSaved';
import {
  reEntryCheckDue, reEntryPrompt, reEntryOutcome, RE_ENTRY_ANSWER,
} from '../lib/reEntryCheck';
import {
  setPendingReEntryEase, clearPendingReEntryEaseIfMatches,
} from '../lib/reEntryEaseState';
import { recoveryFollows, sessionDisplayName, skipConfirmation } from '../lib/blockProgression';
import { nextWorkoutRecoveryLabel, isLighterTrainingState, RECOVERY_STATE } from '../lib/recoveryState';
import { useToast } from '../components/Toast';
// Campaign 22 Phase 2 Stage 2 (HOME-TODAY-UX-SPEC.md §17 R3, hero merge):
// CoachBriefCard's card-in-card render is retired -- the hero now renders
// its content as one quiet line inline. buildBriefIconColor is still the
// shared tone-colour source for the readiness chip below and stays imported.
import { buildBriefIconColor } from '../components/CoachBriefCard';
import HomeHowYouTrainOfferCard from '../components/HomeHowYouTrainOfferCard';
// D219 lane C1b: a plan the new planner did not build is rebuilt once at the first
// open (before anything below reads it), with a one-time note of what changed.
// D231 (app layout rework, batch 1): the note and the "Your plan can be
// updated" choice are occupants of the Today line now, not cards in the scroll;
// the note opens in PlanRebuildNoteSheet.
import PlanRebuildNoteSheet from '../components/home/PlanRebuildNoteSheet';
import { ensureActivePlanRebuilt } from '../lib/planRebuild';
import {
  getPlanRebuildNote, dismissPlanRebuildNote, getPlanRebuildChoice, dismissPlanRebuildChoice,
} from '../lib/planRebuild';
import HomeBlockShapeSheet from '../components/HomeBlockShapeSheet';
import HomeChangeWorkoutSheet from '../components/HomeChangeWorkoutSheet';
import BottomSheet from '../components/BottomSheet';
import SessionIntentSheet from '../components/SessionIntentSheet';
import useSessionStart from '../hooks/useSessionStart';
import * as haptics from '../lib/haptics';
import { buildCoachBrief } from '../lib/homeCoachBrief';
import { isCompletedCoachDecision } from '../lib/coachDecision';
import { resolveHasUnseenCoachChange, COACH_OUTPUT_VIEWED_KEY_FOR, COACH_OFFERED_APPLY_KEY_FOR, readOfferedApplyKeys } from '../lib/home/unseenCoachChange';
import { decisionChangeState } from '../lib/coachOutput/applyAll';
// D214 addendum 4 (Body metrics, lane 7): the quick weigh-in shares the Body
// metrics form's 20 kg floor (it had none) and its plausibility rule.
import { BODY_WEIGHT_MIN_KG, BODY_WEIGHT_MAX_KG, BODY_WEIGHT_RANGE_MESSAGE } from '../lib/bodyMetricValidate';
import { commitBlankStart } from '../lib/sessionStart';
import {
  openWorkoutTitle, exerciseNamesOf, countLoggedSets, setsLoggedLine, startedLine,
  rememberOpenWorkoutName,
} from '../lib/openWorkout';
import {
  getAllWorkouts, getWorkoutSetsSince, getActivePlan, getRoutinesForPlan,
  recordSessionResolution,
  getAllRoutineExerciseCounts, getRoutineExercisesWithDetails,
  getExerciseById, getRoutineById,
  getCurrentMesocycleWeek, getPlannedMuscleVolume, getExerciseLookup, getWorkoutSetsForWorkoutIds,
  getMorningWeightToday, getMorningWeights, logMorningWeight,
  getLatestCoachOutput,
  getMorningWeightsLast14Days, getOpenEdPatternFlag,
  getLatestCheckin,
  getAllWeeklyCheckinsForUser,
} from '../lib/database';
import { rollKeepBuilding } from '../lib/keepBuilding';
import {
  FIRST_CHECKIN_MIN_DAYS,
  MIN_WEIGH_INS,
} from '../lib/trialActivation';
// D224 (founder order 2026-10-11: "Remove the recovery data from today. I
// don't want it there full stop."): Today reads no recovery estimate, no
// soreness, sleep, energy or fatigue reading and no recovery-driven
// adjustment; recovery lives on the Recovery screen. The block's planned
// recovery week stays (the plan's own calendar, not a reading).
import { heroPlanLabel, weekCompleteLine } from '../lib/planDisplay';
import { resolveActivationNudge, activationBannerLine, NUDGE_STAGE, NUDGE_WINDOW_GRACE_MS } from '../lib/activationNudge';
import { navigateCrossTab, openLiveWorkout } from '../navigation/navigateCrossTab';
import { localWeekStartMs, localDayKey, todayLocalKey } from '../lib/dayKey';
import useLocalDayChange from '../hooks/useLocalDayChange';
import { shouldReloadHomeOnResume } from '../lib/home/homeReload';
import { nutritionPhaseLabel } from '../lib/nutritionEngine';
import { pregnancyIn } from '../lib/bodyAnswers';
import useWeightReadOff from '../hooks/useWeightReadOff';
import { goalNamed, readDeficitHold } from '../lib/deficitHold';
import { readRemainingToday, raiseRemaining } from '../lib/food/remainingToday';
import useHeldWhileCovered from '../hooks/useHeldWhileCovered';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { raiseReviewFacts } from '../lib/home/raiseReviewFacts';
import { WELLBEING_KEY } from '../lib/wellbeing';
// Campaign 22 Phase 2 Stage 1 (HOME-TODAY-UX-SPEC.md §13/§17 region R2):
// the single unified P1 "Today line" and its pure priority arbiter.
import TodayLine from '../components/home/TodayLine';
// LOC-742 Step 4: the redesigned Today, drawn only while the redesign flag is on (t.redesign).
import TodayRedesign from '../components/home/TodayRedesign';
import { resolveTodayLine } from '../lib/home/todayLineArbiter';
// D231 (app layout rework, batch 1): one offer at a time under the main card.
import { resolveOfferSlot } from '../lib/home/offerSlot';
// D231: keeps the Community tab's dot published now Today's header button is gone.
import CommunityUnseenSync from '../components/home/CommunityUnseenSync';
import CommunityHeaderButton from '../components/home/CommunityHeaderButton';
import { REDESIGN_ENABLED } from '../lib/redesign';
// Final pass D-P2-2 (certification 2026-09-05): a circuit day names itself
// on Today instead of reading as a generic "N exercises".
import { summariseCircuitGroups, formatCircuitPreviewLine } from '../lib/circuitRound';
// Campaign 26 (founder device order 2026-08-17): the C22 FirstReviewLine
// link is replaced by the restored since-check-in evidence pane - one
// quiet region carrying the check-in countdown, the weigh-in and session
// evidence, and the logged morning weight as a quiet folded-in line. Same
// component/pure-resolver split as TodayLine.
import EvidencePanel from '../components/home/EvidencePanel';
import { resolveEvidencePanel } from '../lib/home/evidencePanel';
import { formatBodyWeight } from '../lib/units';
import { getRecentIntakeSummary, getRollupsForRange, subscribeDiaryChanges } from '../lib/food/db';
import { coachingIntake } from '../lib/food/fullDays';
// D139: the no-plan "Start with a plan" action previews before it commits.
// prepareStartWithPlan owns the capability pre-flight (CC27 section 9.6 red-team
// finding 1: every generation surface runs it first, never a silent fail-open)
// and the READ-ONLY dry run; commitStartWithPlan is the real generation, run
// only after the athlete confirms in PlanPreviewSheet.
import { prepareStartWithPlan, commitStartWithPlan } from '../lib/startWithPlan';
import { prepareStartWithPlanOption, saveChosenProfile } from '../lib/startWithPlan';
import { saidHistoryIsArriving } from '../lib/planSwitch';
import PlanPreviewSheet from '../components/PlanPreviewSheet';
import { logError, logWarn } from '../lib/errorLog';
import { sessionSummaryParams } from '../lib/sessionReport';
import { calculateWeeklyVolume } from '../lib/algorithms';
import { blockWeekSpan, buildBlockProgressRows } from '../lib/blockWeekProgress';
import { selectPlateauForBanner, plateauBannerLine } from '../lib/plateauSurfacing';
import { buildReadinessSummary } from '../lib/readinessSummary';
import { BLOCK_START_SENTENCE } from '../lib/blockExplain';
import { seedRoutinesIfNeeded } from '../lib/seedRoutines';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { deriveSafetyState, withholdsWeightFigures } from '../lib/safetyState';
import { readWeightJumpLine, firstJumpSaid, JUMP_TOAST_KEY, JUMP_TOAST_MS } from '../lib/weightJumpFacts';
import useCoachingSetUp, { openCoachingSetup } from '../hooks/useCoachingSetUp';
import useCoachingPause from '../hooks/useCoachingPause';
import useScreenReady from '../lib/telemetry/useScreenReady';
import useHideNumbers from '../hooks/useHideNumbers';
import { numbersHiddenIn, shown } from '../lib/hideNumbers';
// Campaign 22 Phase 2 Stage 1 copy contract item 5: the check-in nudge's
// optional scan subline is retired from Home (it moves to the check-in
// screen it belongs to), so the photo-suppression hook this line fed is no
// longer read here. usePhotoSuppression itself is untouched.

// Soft targets used only to size the weekly progress bars, not enforced

// The time-of-day greeting subtitle ("Afternoon, Alex.") was removed on the
// founder device order of 2026-08-17: it pushed the content down and added
// nothing the header's title does not already say. Do not re-add a greeting
// line without a founder order.

// D112 R5 (closes audit T1-12): after a successful generation, the count of
// slots the capability lane blocked (PlanUpdateScreen's dry-run preview is
// the model this mirrors - see its capabilityBlockedCount usage). Pure,
// calm, one line; never conflated with the equipment/preference shortfall
// copy (planShortfallNote), a different reason class entirely.
function capabilityBlockedNote(n) {
  return n === 1
    ? "1 movement clashed with an injury or limitation you have set, so your plan works without it."
    : `${n} movements clashed with your injuries or limitations, so your plan works without them.`;
}

// As the Diary's own debounce on the same feed.
const DIARY_CHANGE_DEBOUNCE_MS = 250;

export default function HomeScreen({ navigation, route }) {
  const toast = useToast();
  // Coaching-first onboarding (founder brief 2026-10-19): a quick-start
  // person has given no baseline, so Home never asks for a daily weigh-in
  // or counts down to a check-in they cannot do; the setup card stands in.
  const coachingSetUp = useCoachingSetUp();
  // Lane F6 (N-027): while coaching is paused Today offers no check-in, decision banner, plan-change or block
  // advice, and shows no check-in countdown. Logging, targets, the plan and the diary figures are untouched. The
  // pause stands down for an open flag or a fast weight fall (coachingPause.js), so a safety nudge is never muted.
  const coachingPaused = useCoachingPause().paused;
  // R9 (D70): insets and reduceMotion left with the raw intent Modal -
  // the shared BottomSheet owns both now.
  // FOUNDER DECISION (fully free, no tier split): `tier` is no longer read
  // here -- every branch that used to fork on it now runs the single
  // full-access behaviour for everyone (see proGate.js FULL_ACCESS_FOR_ALL).
  const { user, userProfile, startWorkout, activeWorkout, bodyWeightUnits, restoreActiveWorkout, migrateFoodDayKeysOnce, setSessionAdjustments, workoutStartTime } = useAppStore(
    useShallow(s => ({ user: s.user, userProfile: s.userProfile, startWorkout: s.startWorkout, activeWorkout: s.activeWorkout, bodyWeightUnits: s.bodyWeightUnits, restoreActiveWorkout: s.restoreActiveWorkout, migrateFoodDayKeysOnce: s.migrateFoodDayKeysOnce, setSessionAdjustments: s.setSessionAdjustments, workoutStartTime: s.workoutStartTime }))
  );
  const workoutExercises = useHeldWhileCovered(navigation, (s) => s.workoutExercises);
  // B1 (d): true from first render until the kill-recovery read has settled, so Today never draws
  // "Start workout" for a few frames over a session that is about to come back.
  const [restoreSettledFor, setRestoreSettledFor] = useState(null);
  const savedWorkoutUnread = useAppStore((s) => s.savedWorkoutUnread);
  const restorePending = !!user?.id && !activeWorkout && restoreSettledFor !== user.id;
  // B1 (b): the open workout's routine name (the workout row holds only the routine id).
  const [openRoutineName, setOpenRoutineName] = useState(null);
  const openRoutineId = activeWorkout?.routineId ?? null;
  useEffect(() => {
    let cancelled = false;
    if (!openRoutineId) { setOpenRoutineName(null); return undefined; }
    getRoutineById(openRoutineId)
      .then((r) => {
        if (cancelled) return;
        setOpenRoutineName(r?.name ?? null);
        rememberOpenWorkoutName(openRoutineId, r?.name);
      })
      .catch(() => { /* best effort: no routine name falls back to the exercises */ });
    return () => { cancelled = true; };
  }, [openRoutineId]);

  // CP-10 stage 3 (theming batch 2): live theme (src/hooks/useTheme.js).
  // `styles` below stays frozen (byte-identical StyleSheet.create, matching
  // batch 1's pattern); `live` carries every colour/fontSize/type-bearing
  // key from that frozen block, appended AFTER the frozen base in each style
  // array so a theme change re-renders this screen with no restart, at
  // identical rest values. Keys with no colour/fontSize token (pure layout:
  // flex/gap/padding/width/etc.) are omitted -- there is nothing to unfreeze.
  const t = useTheme();
  const glyphScale = useGlyphScale();
  // Round 7 (Q-005, LQ6-007): the Ionicons cross inks about 70 percent of its box, so at large text the box is drawn 1.35 times the scaled 16 to leave 28 to 32 px of cross (16 at normal text, unchanged).
  const dismissGlyph = glyphScale > 1 ? Math.round(16 * glyphScale * 1.35) : 16;
  const live = {
    safe: { backgroundColor: t.colors.background },
    continueCard: { backgroundColor: t.colors.success },
    continueIcon: { backgroundColor: withAlpha(t.colors.background, alpha.soft) },
    continueTitle: { ...t.type.bodyStrong, color: t.colors.onPrimary },
    continueSub: { ...t.type.caption, color: withAlpha(t.colors.onPrimary, alpha.half) },
    workoutName: { fontSize: t.fontSize.xxl, color: t.colors.textPrimary },
    workoutMeta: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    heroBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    mesoBriefChip: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    mesoBriefText: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    workoutOptionsText: { color: t.colors.textSecondary },
    // Campaign 22 Phase 2 Stage 2 (§7/§17 R5): the "Progress at a glance"
    // card is removed (3-way duplication fix); its live styles go with it.
    coachingNudge: { backgroundColor: t.colors.surface, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    coachingNudgeLeft: { backgroundColor: t.colors.primaryBg },
    coachingNudgeTitle: { ...t.type.label, color: t.colors.textPrimary },
    coachingNudgeBody: { ...t.type.captionTight, color: t.colors.textSecondary },
    coachingNudgeScanSubline: { ...t.type.captionTight, color: t.colors.textMuted },
    coachBanner: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.mid) },
    coachBannerTitle: { fontSize: t.fontSize.sm, color: t.colors.primary },
    coachBannerBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    deloadBanner: { backgroundColor: withAlpha(t.colors.primary, alpha.tint), borderColor: withAlpha(t.colors.primary, alpha.mid) },
    deloadBannerTitle: { fontSize: t.fontSize.sm, color: t.colors.primary },
    deloadBannerBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    plateauBanner: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    plateauBannerText: { ...t.type.bodySm, color: t.colors.textPrimary },
    activationBanner: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    activationBannerTitle: { ...t.type.bodySm, color: t.colors.textPrimary },
    activationBannerBody: { ...t.type.bodySm, color: t.colors.textMuted },
    phaseBanner: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    phaseBannerText: { ...t.type.captionTight, color: t.colors.textSecondary },
    quickStartCard: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    quickStartIcon: { backgroundColor: t.colors.surface2 },
    quickStartTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    quickStartSub: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
  // S15#7 readiness chip's tone colours, built live so it stays in the same
  // theme generation as CoachBriefCard (buildBriefIconColor, imported above).
  const BRIEF_ICON_COLOR = buildBriefIconColor(t.colors);

  // WK-1: recover an in-progress workout after an app kill/crash. The store
  // holds the session in memory only, so a kill stranded the logged sets
  // under an is_completed=0 row. Rehydrating here makes the "Session in
  // Progress" card reappear so the user can resume and finish it. No-ops when
  // a session is already live or no snapshot matches this user.
  // TZ-1 phase 2: also runs the one-shot food-entry day-key re-key (guarded
  // per user) so historical food lands on the local calendar day.
  useEffect(() => {
    if (user?.id && !activeWorkout) {
      // Growth telemetry: a workout restored here was left open (workout_abandoned).
      const restoringFor = user.id;
      Promise.resolve(restoreActiveWorkout(user.id)).then((restored) => {
        setRestoreSettledFor(restoringFor);
        if (!restored) return;
        // eslint-disable-next-line global-require
        require('../lib/telemetry/workoutAbandoned').trackWorkoutAbandonedIfOpen(useAppStore.getState(), user.id);
      }).catch(() => { setRestoreSettledFor(restoringFor); /* telemetry never blocks recovery */ });
    }
    if (user?.id) {
      migrateFoodDayKeysOnce(user.id);
      // D229 addendum 15: clear the workout videos past the person's keep
      // window (default 7 days; kept and PR videos never). Housekeeping,
      // off the critical path, once per session.
      // eslint-disable-next-line global-require
      require('../lib/clips/store').sweepExpiredClips(user.id).catch(() => {
        // Best-effort: the next session sweeps again.
      });
    }
    // Only on user change: re-running on every activeWorkout change is
    // unnecessary (the guard already prevents clobbering a live session).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // The keep window also runs when the app comes back to the foreground: a
  // phone left open for days never restarts the session, so the once-per-
  // session sweep above would not run again. The sweep's own 6 hour throttle
  // keeps this cheap; kept and PR videos never go.
  useEffect(() => {
    if (!user?.id) return undefined;
    const uid = user.id;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // eslint-disable-next-line global-require
      require('../lib/clips/store').sweepExpiredClips(uid).catch(() => {
        // Best-effort: the next foreground sweeps again.
      });
    });
    return () => { sub?.remove?.(); };
  }, [user?.id]);

  // Cloud-sync version bumps when pullFromCloud finishes; HomeScreen
  // re-runs loadData so the empty state swaps for real data without
  // the user navigating away and back.
  const cloudSyncVersion = useAppStore(s => s.cloudSyncVersion);
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const units = useAppStore((s) => s.units);
  // Bumped by the sync runner after a pull finishes (a weigh-in made on another
  // phone, say). Not cloudSyncVersion: that one drives the restore banner.
  const dataPulledVersion = useAppStore(s => s.dataPulledVersion);
  // Newest loadData / loader request wins: an older run that finishes late must
  // not overwrite what a newer one (or a fresh weigh-in) already painted.
  const loadReqRef = useRef(0);
  // Set for the length of one load: its loaders share a single read of the whole workout history.
  const sharedWorkoutsRef = useRef(null);
  const readWorkouts = () => (sharedWorkoutsRef.current ? sharedWorkoutsRef.current() : getAllWorkouts(user.id));
  // The local day and time the data on screen was loaded for (null until the
  // first load completes); the resume check below compares against them.
  const loadedDayKeyRef = useRef(null);
  const lastLoadAtRef = useRef(null);
  // Always the latest loadData, so listeners registered once never call a
  // closure from an old render.
  const loadDataRef = useRef(null);

  // Coming back to the foreground on the same screen fires no focus event, so a
  // phone left overnight would keep yesterday's data and never ask for today's
  // weigh-in. Reload when the local day has changed since the last load, or the
  // data is more than five minutes old. Midnight passing with the app open is
  // useLocalDayChange's job, below.
  useEffect(() => {
    if (!user?.id) return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (shouldReloadHomeOnResume({
        loadedDayKey: loadedDayKeyRef.current,
        lastLoadAt: lastLoadAtRef.current,
        todayKey: todayLocalKey(),
        now: Date.now(),
      })) {
        loadDataRef.current?.().catch(() => { /* best-effort: the next focus reloads */ });
      }
    });
    return () => { sub?.remove?.(); };
  }, [user?.id]);
  useLocalDayChange(() => {
    if (user?.id) loadDataRef.current?.().catch(() => { /* best-effort: the next focus reloads */ });
  });
  // A workout saved on this phone: the week card reads its two figures again at once. Only these two local reads,
  // so it waits on no sync and on nothing else loadData does first.
  useEffect(() => {
    if (!user?.id) return undefined;
    return subscribeWorkoutSaved(() => {
      readCalendarWeekWorkouts(user.id).then(setCalendarWeekCount).catch(() => { /* logged inside */ });
      resolveProgrammePosition(user.id)
        .then((position) => { if (position) setProgrammePosition(position); })
        .catch(() => { /* best-effort: the next focus reloads */ });
    });
  }, [user?.id]);
  const bwu = bodyWeightUnits || 'st';
  // Pregnant, after birth, or that answer not read yet: Today asks for no weigh-in. Body metrics still logs one.
  const weightReadOff = useWeightReadOff();

  const [activePlan, setActivePlanData] = useState(null);
  const [nextWorkout, setNextWorkout] = useState(null);
  // B-2 (F-18): an ACTIVE plan that holds no sessions. Kept as its own
  // fact rather than inferred from `planAllWorkouts.length === 0`, so a
  // failed read (which also leaves that array empty) can never render the
  // "no sessions yet" state for a plan that has them.
  const [planHasNoSessions, setPlanHasNoSessions] = useState(false);
  const [exerciseCounts, setExerciseCounts] = useState({});
  // D112 R2 (closes audit T1-17): the effective (served) row count for the
  // DISPLAYED session only - null until resolved, so the raw exerciseCounts
  // figure (already loaded) shows first rather than nothing flashing.
  const [effectiveSessionCount, setEffectiveSessionCount] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [seeded, setSeeded] = useState(false);
  const [planAllWorkouts, setPlanAllWorkouts] = useState([]);
  const [selectedWorkoutOverride, setSelectedWorkoutOverride] = useState(null);
  // Whose stored choice this screen already holds: it is read back once, after a launch.
  const pickHeldForRef = useRef(null);
  const [showChangeWorkout, setShowChangeWorkout] = useState(false);
  const [lastSession, setLastSession] = useState(null);
  // The WorkoutSummary params for that session, from the shared producer and the shared
  // exercise lookup (the same ones Train and History open the summary with), so the
  // Last workout row's total and its door cannot disagree with the summary (LOC-869).
  const [lastSessionParams, setLastSessionParams] = useState(null);
  const [blockProgress, setBlockProgress] = useState([]);
  const [currentMesoWeek, setCurrentMesoWeek] = useState(null);
  // Stage 8: block-start seed lines for the block sheet (written-plan truth).
  const [blockSeedLines, setBlockSeedLines] = useState([]);
  const [showBlockShape, setShowBlockShape] = useState(false); // COMP-010 meso chip tap-through
  const [latestCoachOutput, setLatestCoachOutput] = useState(null);
  // PM-06: is that output a real, check-in-backed decision (see coachDecision).
  const [latestCoachDecisionComplete, setLatestCoachDecisionComplete] = useState(false);
  // Campaign 22 Phase 2 Stage 2 (FOUNDER-RULINGS-PHASE2 R3, complete): the
  // everyday trial value card (S0-S3), its loader, its notification side
  // effect and its dismissal key have REHOMED to YouScreen.js in full. Home
  // carries no trial-banner state at all any more.
  // Campaign 22 Phase 2 Stage 2 (§9/§17 R4; FOUNDER-RULINGS-PHASE2 R2): the
  // raw facts the self-retiring first-review readiness line needs, gathered
  // by loadFirstReviewFacts. Null until loaded, so the line never flashes
  // before real data is read.
  const [loadedReviewFacts, setFirstReviewFacts] = useState(null);
  // Item 42 (founder 24 Dec 2026): the loaders below run in the render the focus effect was made in, so the score they
  // pass is the one from then: a Wellbeing check answered since was not seen until the app restarted. What has been
  // raised is therefore read live and added here, on every render. It only withholds; the loaded verdict still stands
  // on its own, so a lowered score waits exactly as long as it did.
  const raised = useRaisedSafety(user?.id);
  const firstReviewFacts = useMemo(() => raiseReviewFacts(loadedReviewFacts, raised), [loadedReviewFacts, raised]);
  // Today's own withhold on the weigh-in row (no facts is a withhold), for a save that finishes after this render.
  const weighInWithheldRef = useRef(true);
  const weighInWithheld = firstReviewFacts?.edFlagOpen !== false;
  weighInWithheldRef.current = weighInWithheld;
  // The saved-weight message that explains a jump goes as soon as the row's figure is withheld, and as Today is left.
  const toastRef = useRef(toast);
  toastRef.current = toast;
  useEffect(() => { if (weighInWithheld) toastRef.current.hide?.(JUMP_TOAST_KEY); }, [weighInWithheld]);
  useFocusEffect(useCallback(() => () => toastRef.current.hide?.(JUMP_TOAST_KEY), []));
  // First-load flag, flipped false in loadData. While true, the
  // home screen renders skeleton cards in place of the main cards so
  // the user sees structure instantly on cold launch rather than a
  // blank screen until SQLite reads complete.
  const [initialLoading, setInitialLoading] = useState(true);
  // F-301: Today's core loaders (the plan and next workout, the week, today's
  // weight, the weekly facts, the coach output) used to catch their own failure,
  // log it or not, and leave their sections missing with no word said. Each now
  // records its failure here, and one calm row with a retry says so.
  const loadFailuresRef = useRef(new Set());
  const [loadFailed, setLoadFailed] = useState(false);
  // The plan read itself failed: Today must not offer "Choose your plan" as if there were none (D255).
  const [planReadFailed, setPlanReadFailed] = useState(false);
  // Today's remaining calories (lib/food/remainingToday.js), for the Nutrition row.
  const [loadedRemaining, setRemainingToday] = useState(null);
  const remainingToday = useMemo(() => raiseRemaining(loadedRemaining, raised), [loadedRemaining, raised]);
  const remainingReqRef = useRef(0);
  const loadRemainingRef = useRef(null);
  useScreenReady('Home', !initialLoading);
  const [coachBannerDismissed, setCoachBannerDismissed] = useState(false);
  const hideNumbers = useHideNumbers();
  const [todayWeight, setTodayWeight] = useState(null);       // logged weight for today
  const [recentWeights, setRecentWeights] = useState([]);     // last 14 entries for sparkline
  const [savingWeight, setSavingWeight] = useState(false);
  // The old welcome-card flag. D231 (app layout rework, batch 1): the Welcome
  // card is gone (the main card already says "Start your first workout"), but
  // the stored flag is still read, because the injuries question keeps its
  // timing: it waits until the first session is logged, or the old
  // welcome-dismissed flag is set (an existing user who retired the card).
  // Defaults to true so the question never flashes before the flag is read.
  const [welcomeDismissed, setWelcomeDismissed] = useState(true);
  // D134 (founder 2026-09-03): the one-time Injuries and limitations offer. Defaults
  // dismissed so it never flashes before the stored flag is read; shown only
  // for a person with NOTHING set up (no rows at all, history included).
  const [hytOfferDismissed, setHytOfferDismissed] = useState(true);
  // Blueprint section 14: the one-time Community introduction. Defaults
  // dismissed so it never flashes before the stored flag and the cached
  // profile are read; never shown to someone who already has a profile.
  const [communityIntroDismissed, setCommunityIntroDismissed] = useState(true);
  // D231 (app layout rework, batch 1): the plan-rebuild facts the Today line
  // reads. planChoiceProgrammeId is the active plan's id while the structure
  // engine needs a choice from the person to rebuild it (and they have not set
  // it aside), else null; planRebuildNote is the one-time "what changed" note
  // the rebuild wrote, else null; showPlanRebuildNote is the sheet that opens it.
  const [planChoiceProgrammeId, setPlanChoiceProgrammeId] = useState(null);
  const [planRebuildNote, setPlanRebuildNote] = useState(null);
  const [showPlanRebuildNote, setShowPlanRebuildNote] = useState(false);
  // Founder order 2026-09-22 item 2 x 4a: the Today live Community row.
  // Defaults hidden (never a flash of the wrong state) until the loader
  // below confirms membership from the CACHED profile and the ED/calm
  // gate. communityInviteProfile carries only what the Invite action
  // needs (handle, gymLabel), same fields the Hub's own invite reads.
  const [communityRowAllowed, setCommunityRowVisible] = useState(false);
  const communityRowVisible = communityRowAllowed && !raised.edFlag;
  const [communityFriendsCount, setCommunityFriendsCount] = useState(null);
  // L10 (D221): true only when the cached own profile says following 0.
  const [communityInviteProfile, setCommunityInviteProfile] = useState(null);
  const [hytNothingSetUp, setHytNothingSetUp] = useState(false);
  const [showCoachingNudgeStored, setShowCoachingNudge] = useState(false);
  // Lane F6 (N-027): a paused coach offers no check-in nudge.
  const showCoachingNudge = showCoachingNudgeStored && !coachingPaused;
  const [totalSessions, setTotalSessions] = useState(0);
  // R2-1: single-flight guard across every start surface (the start button
  // here; Repeat starts from Train since D231). Synchronous ref, so a
  // double-tap or a second surface can never queue a second intent-sheet open
  // that would resolve after the workout has already begun.
  // The merged "Start with a plan" action (D137) generates the whole plan
  // from the empty state; a second tap while the first run is still awaiting
  // preflight or the generator would start a second generation.
  const startWithPlanRef = useRef(false);
  // D139: the staged first-plan preview, { preview, otherPlansCount }. Set by
  // the empty state's prepare step, cleared on confirm or "Not yet". Nothing
  // is written while it is open.
  const [planPreview, setPlanPreview] = useState(null);
  const [startingPlan, setStartingPlan] = useState(false);
  // Item 3 (D141): true from the EmptyState tap until prepareStartWithPlan
  // resolves (sheet set) or the attempt fails, so the button can show it is
  // doing real work (a DB-backed capability preflight plus a full engine dry
  // run) instead of sitting inert. Reset in `finally` alongside the ref
  // guard, which stays for the same-render double-entry protection this
  // state cannot provide by itself.
  const [preparingPlan, setPreparingPlan] = useState(false);
  // COMP-008: the three "walked-in-with" readiness facts are captured by the
  // pre-workout prompt (SessionIntentSheet, D231: shared with Train's Repeat),
  // which hands them to confirmStart with the intent.
  // C18 recovery visibility. NOT a dismissal: the card only collapses once the
  // athlete has opened the explanation, and it never disappears while the
  // state is true. Keyed by block AND state, so a later adaptive reduction, or
  // the recovery week of the next block, opens expanded again rather than
  // hiding behind a tap from a fortnight ago.
  const [recoveryRead, setRecoveryRead] = useState(false);
  // C18: the authoritative programme position, so Home never re-derives it.
  const [programmePosition, setProgrammePosition] = useState(null);
  // The calendar week's finished workouts: the no-plan figure of the shared weekly count (weeklyWorkoutCount.js).
  const [calendarWeekCount, setCalendarWeekCount] = useState(null);
  // C18 long-gap re-entry: asked once per return, never on every screen.
  const [reEntryAsked, setReEntryAsked] = useState(false);
  // Campaign 22 Phase 2 Stage 1 (spec §13 rank 6): the re-entry question's
  // ENTRY is now the Today line, not an auto-firing alert. reEntryDue gates
  // whether the arbiter's re-entry occupant is eligible; the bound facts the
  // tap needs (which session the answer binds to) live on a ref, not state,
  // because they are read exactly once, at tap time, never rendered.
  const [reEntryDue, setReEntryDue] = useState(false);
  const reEntryPendingRef = useRef(null);
  // Campaign 22 Phase 2 Stage 1 (spec §17 R2 "opens the existing expanded
  // detail"): RecoveryStateCard no longer free-stacks above the hero. It
  // stays the exact same component with the exact same props; the Today
  // line's recovery occupant opens it in a sheet instead of rendering it
  // inline every time the state is live.
  const [showRecoveryDetail, setShowRecoveryDetail] = useState(false);

  // B3: lift plateau banner. { exerciseId, line } | null. Defaults dismissed
  // so it never flashes before the stored dismissal has been read (the
  // free-coach-line pattern); loadPlateauBanner reveals it.
  const [plateauBanner, setPlateauBanner] = useState(null);
  const [plateauBannerDismissed, setPlateauBannerDismissed] = useState(true);

  // S6: the in-app half of the activation lever, for a still-present but stalled
  // brand-new user (the push reaches the gone-quiet one). Tier-blind.
  const [loadedNudge, setActivationNudge] = useState(null);
  const activationNudge = raised.edFlag ? null : loadedNudge;
  const [activationNudgeDismissed, setActivationNudgeDismissed] = useState(true);

  // Pre-workout coaching brief
  const [briefDismissed, setBriefDismissed] = useState(false);

  // Phase sync banner
  const [phaseMismatch, setPhaseMismatch] = useState(null); // { currentPhase, targetPhase } | null
  const [phaseBannerDismissed, setPhaseBannerDismissed] = useState(false);

  // Fatigue trend mini-graph

  // F-296: Today's Start and every Train door run this one start path (readiness
  // ask, createWorkout, session adjustments); see src/lib/sessionStart.js.
  const sessionStart = useSessionStart({
    navigation, userId: user?.id, startWorkout, setSessionAdjustments, toast,
  });
  const isStartingWorkout = sessionStart.starting;

  const scrollRef = useRef(null);
  useScrollToTop(scrollRef);

  useEffect(() => {
    return navigation.getParent()?.addListener('tabPress', () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [navigation]);

  function dismissCoachingNudge() {
    setShowCoachingNudge(false);
    AsyncStorage.setItem('@volyume_seen_coaching_nudge', 'true').catch(() => {});
  }

  // A5 refs (see the dataPulledVersion effect below).
  const pulledFirstRunRef = useRef(true);
  const homeFocusedRef = useRef(false);
  const pulledWhileAwayRef = useRef(false);
  // A saved workout left unread, or waiting behind one that has since ended, is looked for again on return to Today.
  useFocusEffect(
    useCallback(() => {
      const { savedWorkoutUnread: unread, savedWorkoutWaiting: waiting, activeWorkout: live } = useAppStore.getState();
      if (user?.id && !live && (unread || waiting)) restoreActiveWorkout(user.id);
    }, [user?.id, restoreActiveWorkout]),
  );

  useFocusEffect(
    useCallback(() => {
      // Reset starting flag when screen regains focus (prevents "Session in Progress"
      // flashing during the navigation transition away to ActiveWorkout)
      sessionStart.resetStarting();
      if (user?.id) {
        if (!seeded) {
          seedRoutinesIfNeeded(user.id).catch((e) => logWarn('HomeScreen.seedRoutines', e?.message));
          setSeeded(true);
        }
        // This focus reload also covers any pull that landed while Home was away.
        pulledWhileAwayRef.current = false;
        loadData();
      }
      homeFocusedRef.current = true;
      return () => { homeFocusedRef.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]),
  );

  // Re-fetch when a cloud pull lands so the empty state replaces itself
  // with the restored plan / history without the user needing to
  // navigate away and back.
  useEffect(() => {
    if (cloudSyncVersion > 0 && user?.id) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSyncVersion]);

  // A background or foreground sync pull finished: re-read what it may have
  // written (a weigh-in from another phone) without the user leaving Home.
  // A5: the first run (mount, with a version already above zero) is skipped,
  // the focus reload above already loads; and while Home is unfocused the pull
  // is only marked, so the next focus reload covers it instead of loading in
  // the background.
  useEffect(() => {
    if (pulledFirstRunRef.current) { pulledFirstRunRef.current = false; return; }
    if (!(dataPulledVersion > 0 && user?.id)) return;
    if (!homeFocusedRef.current) { pulledWhileAwayRef.current = true; return; }
    loadDataRef.current?.().catch(() => { /* best-effort */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataPulledVersion]);

  // Safety-net delayed refreshes after sign-in. The cloudSyncVersion
  // effect above usually fires fast enough, but pull payloads can be
  // large (450+ exercises, 100+ routines, hundreds of sets) and the
  // version flips only after the WHOLE pull completes. Re-loading at
  // +3s + +10s catches the case where some inserts land after the
  // first effect ran. Cheap; only runs once per session per user.
  useEffect(() => {
    if (!user?.id) return;
    const t1 = setTimeout(() => loadData().catch(() => {}), 3000);
    const t2 = setTimeout(() => loadData().catch(() => {}), 10000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // D231 (app layout rework, batch 1): the two plan-rebuild facts the Today line
  // reads, from the same local records the two cards they replace read
  // (planRebuild.js: getPlanRebuildChoice, getPlanRebuildNote). Run inside
  // loadData's Promise.all, which starts after ensureActivePlanRebuilt has
  // settled, so a note written by a rebuild during this load is read. Both
  // reads are local and never throw; a failure shows nothing (the safe answer).
  async function loadPlanRebuildFacts() {
    try {
      if (!user?.id) { setPlanChoiceProgrammeId(null); setPlanRebuildNote(null); return; }
      const plan = await getActivePlan(user.id).catch(() => null);
      const [choiceDue, note] = await Promise.all([
        plan?.id ? getPlanRebuildChoice(user.id, plan.id) : false,
        getPlanRebuildNote(user.id),
      ]);
      setPlanChoiceProgrammeId(choiceDue === true ? plan.id : null);
      setPlanRebuildNote(note ?? null);
    } catch (e) {
      logWarn('HomeScreen.loadPlanRebuildFacts', e?.message);
      setPlanChoiceProgrammeId(null);
      setPlanRebuildNote(null);
    }
  }

  // "Not now" on the plan update choice: the same stored dismissal the card's
  // "Not now" wrote, so the plan is untouched and the line is not shown again.
  function dismissPlanChoice() {
    const programmeId = planChoiceProgrammeId;
    setPlanChoiceProgrammeId(null);
    dismissPlanRebuildChoice(user?.id, programmeId).catch(() => {
      // best-effort: hidden for this view either way
    });
  }

  // "Got it" on the plan-rebuilt note: retires it exactly as the card's "Got it"
  // did (the note is kept, marked dismissed, so it is never written again).
  function dismissPlanNote() {
    setShowPlanRebuildNote(false);
    setPlanRebuildNote(null);
    dismissPlanRebuildNote(user?.id).catch(() => {
      // best-effort: the note is gone for this view either way
    });
  }

  /** A core loader failed: say so in the log and remember it for the load-error row. */
  function noteLoadFailure(name, e) {
    logWarn(`HomeScreen.load.${name}`, e?.message);
    loadFailuresRef.current.add(name);
  }

  async function loadRemainingToday() {
    if (!user?.id) { setRemainingToday(null); return; }
    const req = ++remainingReqRef.current;
    const read = await readRemainingToday({
      userId: user.id,
      dayKey: todayLocalKey(),
      sex: userProfile?.sex ?? null,
      calorieBank: userProfile?.calorieBank ?? null,
      scoffScore: userProfile?.scoffScore,
      coachingSetUp,
    });
    // The newest read wins: an older one finishing late must not put an earlier total back.
    if (req === remainingReqRef.current) setRemainingToday(read);
  }
  loadRemainingRef.current = loadRemainingToday;

  // Food written while Today is on screen (a tracker sync on coming back to the app, a sync pull) reaches the Nutrition
  // row as it reaches the Diary, through the food lane's change feed; a burst of writes reads once.
  useEffect(() => {
    if (!user?.id || typeof subscribeDiaryChanges !== 'function') return undefined;
    let timer = null;
    const unsubscribe = subscribeDiaryChanges((event) => {
      if (event?.userId && event.userId !== user.id) return;
      if (Array.isArray(event?.dates) && !event.dates.includes(todayLocalKey())) return;
      // A5, as for a sync pull: no loads while Home is unfocused; the next focus reload covers it.
      if (!homeFocusedRef.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        loadRemainingRef.current?.().catch(() => { /* best-effort: the next focus reloads */ });
      }, DIARY_CHANGE_DEBOUNCE_MS);
    });
    return () => {
      if (timer) clearTimeout(timer);
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.id]);

  async function loadData() {
    // HP-7: clear the loading spinner in a finally so a single rejected
    // loader can't leave Home spinning forever. The loaders each guard
    // their own errors, but Promise.all rejects on the first unhandled
    // throw and would otherwise skip setInitialLoading(false).
    const reqId = ++loadReqRef.current;
    const loadedForDay = todayLocalKey();
    loadFailuresRef.current = new Set();
    try {
      // D219 lane C1b (founder Q1 = A): the first open of an active plan whose facts
      // are not version 2 rebuilds it by its kind, so every loader below reads the
      // plan that is there. Once per plan, never throws, a failure leaves the plan
      // exactly as it was; a no-op on every later open.
      if (user?.id) await ensureActivePlanRebuilt(user.id);
      // One read of the whole workout history per load, shared by the loaders that need it.
      let shared = null;
      sharedWorkoutsRef.current = () => { shared = shared ?? getAllWorkouts(user.id); return shared; };
      await Promise.all([
        loadWeekStats(),
        loadNextWorkout(),
        loadExerciseCounts(),
        loadBlockProgress(),
        loadPhaseBanner(),
        loadPlateauBanner(),
        loadBriefDismissal(),
        loadWelcome(),
        loadHytOffer(),
        loadCommunityIntro(),
        loadCommunityFriendsRow(),
        loadActivationNudge(), // S6: tier-blind, computes from workouts + account age + ED flag
        loadPlanRebuildFacts(), // D231: the plan update choice and the plan-rebuilt note
        loadTodayWeight(reqId),
        loadLatestCoachOutput(),
        loadFirstReviewFacts(reqId),
        loadRemainingToday(),
      ]);
      sharedWorkoutsRef.current = null;
      // Recorded even when a newer request superseded this one's weight
      // results: the worst case is one extra reload on the next resume.
      loadedDayKeyRef.current = loadedForDay;
      lastLoadAtRef.current = Date.now();
      // FOUNDER DECISION (fully free, no tier split): activation-funnel
      // marker for a signed-in user's first successful Home render.
      // Fire-and-forget, no payload; trackFirst is durably once-per-user.
      if (user?.id) {
        try {
          // eslint-disable-next-line global-require
          const { trackFirst } = require('../lib/telemetry/firsts');
          trackFirst(user.id, 'first_home_landed').catch(() => {});
        } catch (_) { /* best-effort telemetry */ }
      }
    } finally {
      setLoadFailed(loadFailuresRef.current.size > 0);
      setInitialLoading(false);
    }
  }
  loadDataRef.current = loadData;

  async function loadLatestCoachOutput() {
    try {
      const out = await getLatestCoachOutput(user.id);
      setLatestCoachOutput(out);
      // PM-06 (D96): Home advertised "this week's decision" on hasEnoughData
      // plus a freshness window alone, while the Coach tab applied the
      // stricter completed-decision predicate. The two surfaces could
      // disagree, and the one saying yes was the one that could be wrong.
      try {
        const outCheckin = out?.weekStart
          ? await getLatestCheckin(user.id, out.weekStart)
          : null;
        setLatestCoachDecisionComplete(isCompletedCoachDecision(out, outCheckin));
      } catch (_) { setLatestCoachDecisionComplete(false); }
      const dismissedKey = out ? `@volyume_coach_banner_dismissed_${out.weekStart}` : null;
      if (dismissedKey) {
        const v = await AsyncStorage.getItem(dismissedKey);
        setCoachBannerDismissed(v === 'true');
      } else {
        setCoachBannerDismissed(false);
      }
    } catch (e) {
      noteLoadFailure('coachOutput', e);
    }
  }

  // Campaign 22 Phase 2 Stage 2 (HOME-TODAY-UX-SPEC.md §9/§17 region R4;
  // FOUNDER-RULINGS-PHASE2 R2): raw facts for the self-retiring first-review
  // readiness line. Gathers the SAME Monday-anchored weigh-in window and
  // coach-ledger inputs the You tab's own coachReadiness effect computes
  // (screens/YouScreen.js); the actual gate/threshold judgement happens once,
  // in the coach-ledger builder (src/lib/coachLedger.js) via
  // src/lib/home/firstReviewLine.js, never re-derived here. This loader
  // only reads the inputs.
  async function loadFirstReviewFacts(reqId = ++loadReqRef.current) {
    try {
      if (!user?.id) { setFirstReviewFacts(null); return; }
      const [workouts, weights, edFlag, prefsRaw, wellbeing, checkinRows, intakeSummary, weekRollups] = await Promise.all([
        readWorkouts().catch(() => []),
        getMorningWeightsLast14Days(user.id).catch(() => []),
        // ED-safety, fail CLOSED: a transient flag read maps to the truthy
        // 'read_failed' sentinel, matching every sibling loader on this
        // screen -- evidencePanel.js treats any truthy edFlagOpen as
        // drop-to-neutral.
        getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
        AsyncStorage.getItem('@volyume_notification_prefs').catch(() => null),
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
        getAllWeeklyCheckinsForUser(user.id).catch(() => []),
        // Founder order 2026-08-17: the evidence pane's food-adherence row -
        // day count only, from the same trailing-7-day summary the engine
        // reads. Best-effort; zero simply omits the row.
        getRecentIntakeSummary(user.id).catch(() => null),
        // Track-only Today's "Days logged": the Monday-start week's days with any food (the same rollup rows the
        // trailing-7-day summary above reads; a count of days, never a figure).
        getRollupsForRange(user.id, localDayKey(localWeekStartMs()), todayLocalKey()).catch(() => []),
      ]);
      let checkinDay = 0;
      try {
        if (prefsRaw) {
          const d = Number(JSON.parse(prefsRaw)?.checkinDay);
          if (Number.isInteger(d) && d >= 0 && d <= 6) checkinDay = d;
        }
      } catch (e) { logWarn('HomeScreen.loadFirstReviewFacts.checkinDay', e?.message); }
      const completedWorkouts = workouts.filter((w) => w.isCompleted);
      const completedSessions = completedWorkouts.length;
      // Campaign 26 correction (founder device report 2026-08-17): "ever
      // checked in" is derived from REAL check-in HISTORY - any
      // weekly_checkins row carrying an energy score, the same realness
      // signal isCompletedCoachDecision uses. It is deliberately NOT
      // latestCoachDecisionComplete: that predicate is about the CURRENT
      // week's decision and goes false mid-cycle whenever the engine saves
      // a held output before the week's check-in, which regressed a
      // four-week veteran's device to first-review framing.
      const realCheckins = (checkinRows || []).filter((c) => c?.energyScore != null);
      const everCheckedIn = realCheckins.length > 0;
      // Sessions since the last real check-in HAPPENED (its createdAt; the
      // week_start is the fallback for legacy rows without one).
      const lastCheckinAt = everCheckedIn
        ? Math.max(...realCheckins.map((c) => Number(c.createdAt ?? c.weekStart) || 0))
        : null;
      const sessionsSinceCheckin = lastCheckinAt != null
        ? completedWorkouts.filter((w) => Number(w.startedAt) >= lastCheckinAt).length
        : null;
      // X5/X11 (cross-surface consistency audit 2026-07-30): Monday-anchored,
      // never a rolling window, matching every other "this week" count on
      // this screen and the You tab's own coachReadiness read.
      const weekStartMs = localWeekStartMs();
      const weighIns7d = new Set(
        weights
          .filter((w) => Number.isFinite(Number(w.loggedAt)) && Number(w.loggedAt) >= weekStartMs)
          .map((w) => localDayKey(Number(w.loggedAt))),
      ).size;
      const firstWeightAt = weights.length
        ? Math.min(...weights.map((w) => w.loggedAt ?? Infinity))
        : null;
      // ED-safety parity with the You tab's identical ledger read
      // (YouScreen.js `edSuppressed`): this line prompts for weigh-ins, so
      // it must stay silent in every state where the You tab's readiness
      // ledger goes neutral -- open ED flag, elevated SCOFF, a failed
      // wellbeing read (fail closed), or calm mode. Same formula, so the
      // two surfaces can never disagree about when counting is allowed.
      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      const safety = deriveSafetyState({ mode: wellbeing, edFlag, scoffScore: userProfile?.scoffScore });
      const edSuppressed = safety.suppressed || safety.scoffPositive;
      // A newer load started while this one was reading: drop these results.
      if (reqId !== loadReqRef.current) return;
      setFirstReviewFacts({
        weighIns7d,
        firstWeightAt: Number.isFinite(firstWeightAt) ? firstWeightAt : null,
        checkinDay,
        edFlagOpen: edSuppressed,
        // D228 item 2, tier c: the weight FIGURES (here, the last weight the
        // weigh-in box would carry in) are withheld under an open flag, a
        // failed read or the unknown state; calm alone leaves them, as the
        // calm promise about numbers requires. Narrower than edFlagOpen above.
        weightFiguresWithheld: withholdsWeightFigures(safety),
        // Pregnant or postnatal (bodyAnswers.js): no weigh-in is asked for, counted or carried in, as under an open flag.
        ...(pregnancyIn(useAppStore.getState()) ? { edFlagOpen: true, weightFiguresWithheld: true } : {}),
        completedSessions,
        everCheckedIn,
        checkedInThisWeek: realCheckins.some((c) => Number(c.weekStart) === weekStartMs),
        sessionsSinceCheckin,
        foodDays7: Number(coachingIntake(intakeSummary)?.daysLogged) || 0,
        foodDaysWeek: (weekRollups || []).filter((r) => Number(r.entries_count) > 0).length,
      });
    } catch (e) {
      noteLoadFailure('weeklyFacts', e);
      setFirstReviewFacts(null);
    }
  }

  async function loadBriefDismissal() {
    try {
      const stored = await AsyncStorage.getItem('@volyume_brief_dismissed_date');
      if (!stored) { setBriefDismissed(false); return; }
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
      setBriefDismissed(stored === todayStr);
    } catch (_) {
      setBriefDismissed(false);
    }
  }

  async function dismissBrief() {
    setBriefDismissed(true);
    try {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
      await AsyncStorage.setItem('@volyume_brief_dismissed_date', todayStr);
    } catch (_) {}
  }

  const welcomeKey = user?.id ? `@volyume_home_welcome_${user.id}` : null;
  const hytOfferKey = user?.id ? `@volyume_hyt_offer_${user.id}` : null;
  const communityIntroKey = user?.id ? `@volyume_community_intro_${user.id}` : null;

  // Founder order 2026-09-22 item 2 (audit A-04): a dismissal used to
  // retire this card for good. It now retires it only FOR NOW -- offered
  // once more after five further completed sessions to someone who still
  // has no Community profile, then never again. The session count is
  // read fresh here (getAllWorkouts), not from the totalSessions state
  // variable: this loader runs via the focus-effect callback captured at
  // mount (see loadData's useCallback deps, [user?.id] only), so a
  // closed-over totalSessions would stay frozen at its initial value
  // across later focuses. A fresh read matches loadWeekStats' own
  // completed-session definition exactly.
  async function loadCommunityIntro() {
    if (!communityIntroKey || !user?.id) return;
    try {
      const [raw, me, workouts] = await Promise.all([
        AsyncStorage.getItem(communityIntroKey),
        readCachedMe(user.id),
        readWorkouts().catch(() => []),
      ]);
      if (hasProfile(me)) { setCommunityIntroDismissed(true); return; }
      const completedSessions = workouts.filter((w) => w.isCompleted).length;
      setCommunityIntroDismissed(isIntroDismissedNow(parseIntroDismissal(raw), completedSessions));
    } catch (_) {
      setCommunityIntroDismissed(true);
    }
  }

  // Founder order 2026-09-22 item 2 x 4a (audit A-03/Q1/Q5): the Today
  // live Community row. Membership is the CACHED profile only, never a
  // network read on first paint (same readCachedMe/hasProfile pair
  // loadCommunityIntro uses). The ED/calm gate mirrors loadActivationNudge's
  // formula exactly, fail CLOSED, so the two surfaces can never disagree.
  // The count reads the row's own 15-minute cache first and only calls
  // fetchFriendsTrainedToday (src/lib/widgets/friends.js, the same reader
  // the Android widget uses) when that cache is missing, stale, or from a
  // different local day -- never on every render, only via this loader,
  // which loadData() already runs on focus.
  async function loadCommunityFriendsRow() {
    if (!user?.id) { setCommunityRowVisible(false); return; }
    try {
      const me = await readCachedMe(user.id);
      if (!hasProfile(me)) { setCommunityRowVisible(false); return; }
      const [edFlag, wellbeing] = await Promise.all([
        getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
      ]);
      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      if (deriveSafetyState({ mode: wellbeing, edFlag }).suppressed) { setCommunityRowVisible(false); return; }

      setCommunityInviteProfile({ handle: me?.profile?.handle ?? null, gymLabel: me?.profile?.gym_label ?? null });

      // F1 fix (fresh-eyes review, founder order 2026-09-22 item 2): the
      // row's visibility now depends on having a SAME-DAY count, cached
      // or fresh. Painting a cache stamped with yesterday's dayKey under
      // "today" was the bug; HomeCommunityTodayRow renders a null count
      // as an honest zero line with Invite, so the row must stay hidden
      // rather than show that until a same-day count actually exists.
      const today = todayLocalKey();
      const cached = await readCachedHomeFriendsRow(user.id);
      if (cached && cached.dayKey === today) {
        setCommunityFriendsCount(cached.count);
        setCommunityRowVisible(true);
      }
      if (shouldRefreshHomeFriendsRow(cached, today)) {
        // F2 fix (fresh-eyes review, founder order 2026-09-22 item 2):
        // fetchFriendsTrainedToday is a live RPC with no client timeout.
        // This loader is awaited inside loadData's Promise.all, so
        // awaiting the network here would gate Home's initialLoading and
        // every banner behind a slow or offline connection. Only the
        // cache read above (local, fast) is awaited; the refresh itself
        // runs in the background and, once it resolves, is what reveals
        // the row for a reader with no same-day cache yet.
        fetchFriendsTrainedToday(user.id).then((fresh) => {
          if (!fresh) return;
          setCommunityFriendsCount(fresh.count);
          setCommunityRowVisible(true);
          writeCachedHomeFriendsRow(user.id, fresh.count, today);
        }).catch(() => {
          // best-effort: a failed/offline fetch leaves the cached value
          // (or null) exactly as it was -- never an error the user sees.
        });
      }
    } catch (_e) {
      setCommunityRowVisible(false);
    }
  }

  const dismissCommunityIntro = useCallback(async () => {
    setCommunityIntroDismissed(true);
    if (!communityIntroKey) return;
    try {
      const raw = await AsyncStorage.getItem(communityIntroKey);
      const next = nextIntroDismissal(parseIntroDismissal(raw), totalSessions);
      await AsyncStorage.setItem(communityIntroKey, JSON.stringify(next));
    } catch (_) { /* best effort: worst case the card is offered again next launch */ }
  }, [communityIntroKey, totalSessions]);

  async function loadHytOffer() {
    if (!hytOfferKey) return;
    try {
      const v = await AsyncStorage.getItem(hytOfferKey);
      setHytOfferDismissed(v === 'true');
    } catch (_) {
      setHytOfferDismissed(true);
    }
  }

  const dismissHytOffer = useCallback(() => {
    setHytOfferDismissed(true);
    if (hytOfferKey) AsyncStorage.setItem(hytOfferKey, 'true').catch(() => {});
  }, [hytOfferKey]);

  async function loadWelcome() {
    if (!welcomeKey) return;
    try {
      const v = await AsyncStorage.getItem(welcomeKey);
      // Absent flag (a brand-new user) -> not dismissed; 'true' -> an existing
      // user already retired the old welcome card.
      setWelcomeDismissed(v === 'true');
    } catch (_) {
      setWelcomeDismissed(true);
    }
  }

  async function loadPhaseBanner() {
    try {
      if (!user?.id || !userProfile?.trainingPhase) return;
      const currentPhase = userProfile.trainingPhase; // e.g. 'bulk', 'cut', 'maintain'

      // Check whether the user has already dismissed the banner for this phase pair
      const dismissedRaw = await AsyncStorage.getItem('@volyume_phase_banner_dismissed_v1');
      const dismissedPhase = dismissedRaw ?? null;
      if (dismissedPhase === currentPhase) {
        setPhaseBannerDismissed(true);
        setPhaseMismatch(null);
        return;
      }
      // If the phase has changed, clear any stale dismissal
      if (dismissedPhase && dismissedPhase !== currentPhase) {
        await AsyncStorage.removeItem('@volyume_phase_banner_dismissed_v1');
      }
      setPhaseBannerDismissed(false);

      // Load saved nutrition targets (global key used by ProGoalSetupScreen)
      const raw = await AsyncStorage.getItem('@volyume_nutrition_targets');
      if (!raw) { setPhaseMismatch(null); return; }
      const targets = JSON.parse(raw);
      // targets.goal is the nutrition key (e.g. 'build', 'mild_cut', 'maintain', 'recomp')
      // We compare against the nutrition key for the current training phase
      const { TRAINING_PHASES } = await import('../lib/coachingGoals');
      const currentNutritionKey = TRAINING_PHASES.find(p => p.value === currentPhase)?.nutritionKey ?? null;
      const savedNutritionKey = targets.goal ?? null;

      if (currentNutritionKey && savedNutritionKey && currentNutritionKey !== savedNutritionKey) {
        // Find the human-readable label for the saved phase
        const savedPhaseEntry = TRAINING_PHASES.find(p => p.nutritionKey === savedNutritionKey);
        // F-086: a goal key with no training phase ('aggressive_cut') reads as its
        // own plain label, never the raw key; an unknown key reads as no label and
        // the line says so in general words (todayLineArbiter).
        const savedPhaseLabel = savedPhaseEntry?.label ?? nutritionPhaseLabel(savedNutritionKey);
        // Under 18 or a low BMI a deficit goal is not named, and nobody is asked to match their targets to one.
        const { reason } = await readDeficitHold(user.id, { userProfile });
        if (!goalNamed(currentNutritionKey, reason)) { setPhaseMismatch(null); return; }
        setPhaseMismatch({ currentPhase, savedPhaseLabel: goalNamed(savedNutritionKey, reason) ? savedPhaseLabel : null });
      } else {
        setPhaseMismatch(null);
      }
    } catch (_) {
      setPhaseMismatch(null);
    }
  }

  async function dismissPhaseBanner() {
    setPhaseBannerDismissed(true);
    try {
      await AsyncStorage.setItem('@volyume_phase_banner_dismissed_v1', userProfile?.trainingPhase ?? '');
    } catch (_) {}
  }

  // B3: proactive plateau-break surfacing. Detection input is training data
  // only (workout sets: load lifted and reps performed via
  // getWorkoutSetsSince); nothing weight- or food-derived feeds it, so no
  // ED-flag/calm suppression is required (COMP-004 scope is weight/food
  // content). Errors swallow to null like the other banner loaders.
  async function loadPlateauBanner() {
    try {
      if (!user?.id) { setPlateauBanner(null); return null; }
      // Register D227 lane B (spec E2): on an AUTHORED plan the banner is the
      // plan's own stall rule (3 sessions without a gain, recovery fine), with
      // its plain message and the exercise's listed substitutions only.
      // eslint-disable-next-line global-require
      const authoredIO = require('../lib/library/authoredCoachIO');
      const authoredCtx = await authoredIO.loadAuthoredContext(user.id).catch(() => null);
      if (authoredCtx) {
        const stalls = await authoredIO.loadAuthoredStalls(user.id, authoredCtx.facts);
        const stall = [...stalls.values()][0] ?? null;
        if (!stall) { setPlateauBanner(null); return null; }
        const sKey = `@volyume_plateau_banner_dismissed_${user.id}_${stall.exerciseId}_${localWeekStartMs()}`;
        const sv = await AsyncStorage.getItem(sKey).catch(() => null);
        setPlateauBannerDismissed(sv === 'true');
        setPlateauBanner({ exerciseId: stall.exerciseId, line: stall.message });
        return stall;
      }
      // Eight weeks covers detectPlateau's four-session window for a weekly
      // lift without loading every set ever logged (LB-7 pattern).
      const eightWeeksAgo = Date.now() - 8 * 7 * 24 * 60 * 60 * 1000;
      const recentSets = await getWorkoutSetsSince(user.id, eightWeeksAgo);
      // CC30 (section 7 matrix): sessions trained under an episode
      // conflict leave the plateau window - a stall under restriction is
      // not a stall. No-episode users pass straight through.
      // eslint-disable-next-line global-require
      const { filterCapabilityEligibleSetRows } = require('../lib/database');
      const eligibleSets = await filterCapabilityEligibleSetRows(user.id, recentSets);
      // N-05: assisted exercises are judged by less assistance, so the banner needs each exercise's semantics.
      let loadSemanticsById = null;
      try {
        loadSemanticsById = (await getExerciseLookup())?.loadSemanticsById ?? null;
      } catch (_) { loadSemanticsById = null; }
      const picked = selectPlateauForBanner(eligibleSets, { loadSemanticsById });
      if (!picked) { setPlateauBanner(null); return null; }
      const ex = await getExerciseById(picked.exerciseId);
      if (!ex?.name) { setPlateauBanner(null); return picked; }
      // Dismissible per detected plateau: keyed by exercise + local week.
      // Read the dismissal BEFORE revealing the banner so a banner the user
      // already dismissed can't flash for a frame (trial-banner pattern).
      const dKey = `@volyume_plateau_banner_dismissed_${user.id}_${picked.exerciseId}_${localWeekStartMs()}`;
      const dv = await AsyncStorage.getItem(dKey).catch(() => null);
      setPlateauBannerDismissed(dv === 'true');
      setPlateauBanner({
        exerciseId: picked.exerciseId,
        // RD6-4 (D97-25): the line carries the run's session count so
        // the claim states its own density.
        // C12: session count and span both come from the canonical verdict;
        // selectedFrom adds the "longest current stall" clause only when Home
        // actually chose between several qualifying plateaus.
        line: plateauBannerLine(ex.name, picked.weeks, picked.sessions, picked.selectedFrom),
      });
      return picked;
    } catch (_) {
      setPlateauBanner(null);
      return null;
    }
  }

  function dismissPlateauBanner() {
    setPlateauBannerDismissed(true);
    if (user?.id && plateauBanner) {
      AsyncStorage.setItem(
        `@volyume_plateau_banner_dismissed_${user.id}_${plateauBanner.exerciseId}_${localWeekStartMs()}`,
        'true',
      ).catch(() => {});
    }
  }

  // S6: resolve the activation-nudge stage for the in-app banner. Same pure
  // resolver as the push scheduler, so the two never disagree. Tier-blind.
  async function loadActivationNudge() {
    try {
      if (!user?.id) { setActivationNudge(null); return; }
      // ED-safety, fail CLOSED: a training-encouragement surface must never show
      // over an open ED flag, calm mode, or a FAILED flag/wellbeing read.
      const [edFlag, wellbeing] = await Promise.all([
        getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
      ]);
      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      if (deriveSafetyState({ mode: wellbeing, edFlag }).suppressed) { setActivationNudge(null); return; }
      // Account-creation date (install proxy) from the live session.
      const createdIso = useAppStore.getState().session?.user?.created_at ?? null;
      const accountCreatedAtMs = createdIso ? new Date(createdIso).getTime() : null;
      if (!Number.isFinite(accountCreatedAtMs)) { setActivationNudge(null); return; }
      // Cheap early-out for established users (past window + grace): skip the
      // full workout read entirely, matching the scheduler. This loader runs on
      // every Home load, so the early-out matters for the whole established base.
      if (Date.now() - accountCreatedAtMs > NUDGE_WINDOW_GRACE_MS) { setActivationNudge(null); return; }
      // Fail safe on a read error (never surface a wrong-stage banner).
      let workouts;
      try {
        workouts = await readWorkouts();
      } catch (_) {
        setActivationNudge(null);
        return;
      }
      const completedStartedAtMs = workouts.filter((w) => w.isCompleted).map((w) => w.startedAt ?? 0);
      const nudge = resolveActivationNudge({ accountCreatedAtMs, completedStartedAtMs, nowMs: Date.now() });
      if (!nudge) { setActivationNudge(null); return; }
      // Per-stage dismissal, read BEFORE reveal so a dismissed banner can't flash.
      const dKey = `@volyume_home_activation_nudge_dismissed_${user.id}_${nudge.stage}`;
      const dv = await AsyncStorage.getItem(dKey).catch(() => null);
      setActivationNudgeDismissed(dv === 'true');
      setActivationNudge(nudge);
    } catch (_) {
      setActivationNudge(null);
    }
  }

  function dismissActivationNudge() {
    setActivationNudgeDismissed(true);
    if (user?.id && activationNudge?.stage) {
      AsyncStorage.setItem(
        `@volyume_home_activation_nudge_dismissed_${user.id}_${activationNudge.stage}`,
        'true',
      ).catch(() => {});
    }
  }

  async function loadTodayWeight(reqId = ++loadReqRef.current) {
    try {
      const entry = await getMorningWeightToday(user.id);
      // A newer load started while this one was reading: drop these results.
      if (reqId !== loadReqRef.current) return;
      // D153 (founder device verdict 2026-09-06, reversing the display half
      // of C5-P22-01): the body weight typed during setup IS today's morning
      // weight on Today. Hiding it left day 0 with an empty weigh-in strip
      // under a dead-looking Log button, and the founder read that as the
      // weight "not populating". The enrolment marker stays on the row, so
      // the weekly check-in's own "weighed today" claim and the strip's
      // first-use sentence still treat it as a typed figure, and the
      // check-in gate is unchanged. A real weigh-in or a Health import
      // overwrites the row as before.
      setTodayWeight(entry?.weightKg ?? null);
      // Recent weights feed the "last known weight" prefill when today's
      // weight is not logged yet.
      try {
        const recent14 = await getMorningWeights(user.id, 14);
        if (reqId !== loadReqRef.current) return;
        setRecentWeights(recent14.map(w => w.weightKg).filter(Number.isFinite));
      } catch (e) {
        logWarn('HomeScreen.loadTodayWeight.recentWeights', e?.message);
      }
    } catch (e) {
      noteLoadFailure('todayWeight', e);
    }
  }

  // The one calm line for a weigh-in that jumps up (lib/weightJumpFacts.js, which reads the safety state after the
  // save and fails closed). Null for every other weigh-in, and on a failed read: the plain message then shows.
  async function weightJumpFor(loggedAt) {
    const weighIns = await getMorningWeights(user.id, 90).catch(() => []);
    const jump = await readWeightJumpLine({
      userId: user.id, weighIns, dayKey: localDayKey(loggedAt), bwu, userProfile,
    });
    // Never said while the row itself keeps the figure back, once Today has been left, or twice for one weigh-in.
    if (!jump || weighInWithheldRef.current || !homeFocusedRef.current || numbersHiddenIn(useAppStore.getState())) return null;
    return firstJumpSaid(user.id, localDayKey(loggedAt)) ? jump : null;
  }

  // COMP-027 Part B: TodayStrip owns the draft input + parsing and hands a kg
  // value here. HomeScreen stays the weight-data owner (it reloads on focus and
  // feeds the coach) and does the optimistic write.
  async function handleLogWeight(weightKg, opts = {}) {
    // F3-1 (2026-12-20): the weigh-in sheet's "Yesterday" writes the same row for the previous local day
    // (midday, so the day bucket is unambiguous) and leaves today's own reading alone.
    const forYesterday = opts?.dayOffset === -1;
    const loggedAt = forYesterday
      ? (() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1, 12).getTime(); })()
      : Date.now();
    // D214 addendum 4: the form's own floor (BODY_WEIGHT_MIN_KG), not just "above zero".
    if (!weightKg || isNaN(weightKg) || weightKg < BODY_WEIGHT_MIN_KG || weightKg > BODY_WEIGHT_MAX_KG) {
      // Said, never swallowed: the same words TodayStrip uses for its range.
      appAlert('Is that weight right?', BODY_WEIGHT_RANGE_MESSAGE);
      return;
    }
    // Optimistic: show the logged weight immediately. SQLite write happens in
    // the background. On failure, revert.
    const previousTodayWeight = todayWeight;
    if (!forYesterday) setTodayWeight(weightKg);
    setSavingWeight(true);
    toast.hide?.(JUMP_TOAST_KEY); // it was about the figure this one replaces
    try {
      await logMorningWeight(user.id, { weightKg, loggedAt });
      // Every figure that depends on the weight re-reads now (the strip's
      // recent weights, "ever weighed in", this week's weigh-in count), and the
      // fresh request id drops any slower load still in flight from before.
      // A4: ONE request id for both reads. Each call bumping loadReqRef on its
      // own made the second invalidate the first's results mid-flight.
      const weighReqId = ++loadReqRef.current;
      await loadTodayWeight(weighReqId);
      await loadFirstReviewFacts(weighReqId);
      const jump = await weightJumpFor(loggedAt);
      if (jump) {
        toast.show(`Weight saved. ${jump.line}`, { variant: 'success', duration: JUMP_TOAST_MS, key: JUMP_TOAST_KEY, announce: true });
      } else toast.show('Weight saved.', { variant: 'success' });
      // Activation funnel: a deliberate weigh-in from Today, once per user,
      // count only, never the value (same event BodyMetricsScreen emits on
      // its own form; the onboarding auto-seed is deliberately excluded).
      try {
        // eslint-disable-next-line global-require
        const { trackFirst } = require('../lib/telemetry/firsts');
        trackFirst(user.id, 'first_weigh_in').catch(() => {});
      } catch (_) { /* best-effort telemetry */ }
    } catch (e) {
      // Revert the optimistic update and surface the failure.
      setTodayWeight(previousTodayWeight);
      logError('HomeScreen.handleLogWeight', e, { userId: user?.id, weightKg });
      toast.show('Could not save your weight. Please try again.', { variant: 'error' });
    }
    setSavingWeight(false);
  }

  async function loadWeekStats() {
    try {
      // The workout list is rows, not sets: the session count and the newest
      // finished session are all this reads (the last-session row and its
      // totals moved to Train, D231).
      const allWorkouts = await readWorkouts();
      const completed = allWorkouts.filter(w => w.isCompleted).sort((a, b) => b.startedAt - a.startedAt);
      setLastSession(completed[0] || null);
      setTotalSessions(completed.length);
      setCalendarWeekCount(await readCalendarWeekWorkouts(user.id));
      setLastSessionParams(null);
      if (completed[0]) {
        try {
          const [lastSets, lookup] = await Promise.all([getWorkoutSetsForWorkoutIds([completed[0].id]), getExerciseLookup()]);
          setLastSessionParams(sessionSummaryParams(completed[0], lastSets, lookup));
        } catch (e) {
          // best-effort: the row then shows minutes and sets, and its door builds the summary on tap
          logWarn('HomeScreen.loadLastSessionSummary', e?.message);
        }
      }

      // Only show the check-in nudge when the check-in screen would actually
      // let the user in. Day-of-week alone is not enough (founder repro,
      // 2026-07-12): a user inside the 5-day baseline window saw "Your weekly
      // check-in is ready", tapped through, and hit the too_soon gate telling
      // them to wait 5 more days. Mirror the WeeklyCheckIn gate exactly:
      // scheduled day AND >= FIRST_CHECKIN_MIN_DAYS since the earliest
      // morning weight AND >= MIN_WEIGH_INS weigh-ins in the trailing week
      // (the same last-14-days query the gate reads).
      // And only until it is done: a check-in saved for this week (energy answered; a row holding sleep alone is not
      // one) takes the line away, as the Coach home already shows it.
      if (completed.length >= 3) {
        try {
          let checkinReady = false;
          const seen = await AsyncStorage.getItem('@volyume_seen_coaching_nudge');
          if (seen !== 'true') {
            const raw = await AsyncStorage.getItem('@volyume_notification_prefs');
            let checkinDay = 0;
            if (raw) {
              const d = Number(JSON.parse(raw)?.checkinDay);
              if (Number.isInteger(d) && d >= 0 && d <= 6) checkinDay = d;
            }
            if (new Date().getDay() === checkinDay) {
              const weights = await getMorningWeightsLast14Days(user.id).catch(() => []);
              const firstAt = weights.length
                ? Math.min(...weights.map(w => w.loggedAt ?? Infinity).filter(Number.isFinite))
                : null;
              const daysOfData = firstAt != null
                ? Math.floor((Date.now() - firstAt) / 86400000)
                : 0;
              const weekAgo = Date.now() - 7 * 86400000;
              // C5-P22-02 (D96): DISTINCT mornings, matching the gate this
              // nudge mirrors and the D93 ledger 500 lines above. Raw rows
              // let two devices' copies of one morning read as two.
              const weighIns7d = new Set(
                weights
                  .filter(w => Number.isFinite(Number(w.loggedAt)) && Number(w.loggedAt) >= weekAgo)
                  .map(w => localDayKey(Number(w.loggedAt)))
              ).size;
              if (daysOfData >= FIRST_CHECKIN_MIN_DAYS && weighIns7d >= MIN_WEIGH_INS) {
                const made = await getLatestCheckin(user.id, localWeekStartMs()).catch(() => null);
                checkinReady = made?.energyScore == null;
              }
            }
          }
          setShowCoachingNudge(checkinReady);
        } catch (_) {}
      }



      // D231 (app layout rework, batch 2): the last-session row left Today for
      // Train, and with it the "kg lifted" total it computed here.

      // D224: Today runs no deload check; the fatigue-based recovery-week
      // suggestion is a recovery reading and lives on Progress.
    } catch (e) { noteLoadFailure('week', e); }
  }

  async function loadExerciseCounts() {
    try {
      const counts = await getAllRoutineExerciseCounts();
      setExerciseCounts(counts);
    } catch (e) { noteLoadFailure('exerciseCounts', e); }
  }

  // Keyed by block AND state so each new coaching state gets its own reading.
  const recoveryReadKey = (userId, mesocycleId, state) =>
    `@volyume_recovery_read_${userId}_${mesocycleId}_${state}`;

  async function toggleRecoveryRead() {
    const state = currentMesoWeek?.recoveryState?.state;
    if (!state || !user?.id || !currentMesoWeek?.mesocycleId) return;
    const next = !recoveryRead;
    setRecoveryRead(next);
    const key = recoveryReadKey(user.id, currentMesoWeek.mesocycleId, state);
    try {
      if (next) await AsyncStorage.setItem(key, '1');
      else await AsyncStorage.removeItem(key);
    } catch (_) { /* the card still renders correctly this session */ }
  }

  async function loadBlockProgress() {
    if (!user?.id) return;
    try {
      await rollKeepBuilding(user.id);
      const week = await getCurrentMesocycleWeek(user.id);
      setCurrentMesoWeek(week);
      if (!week) return;

      // C18 recovery visibility: has this athlete already read THIS state on
      // THIS block? Best-effort - a read failure shows the card expanded,
      // which is the direction that keeps a consequential coaching state
      // visible rather than hiding it.
      const gated = (await resolveProgrammePosition(user.id).catch(() => null))?.recoveryState
        ?? week.recoveryState;
      if (isLighterTrainingState(gated)) {
        const key = recoveryReadKey(user.id, week.mesocycleId, gated.state);
        const seen = await AsyncStorage.getItem(key).catch(() => null);
        setRecoveryRead(!!seen);
      } else {
        setRecoveryRead(false);
      }
      // C18: the recovery-week push was REMOVED (founder ruling). It could
      // only ever run from here, which means it could not tell the athlete
      // anything before they opened Home - and once Home is open the recovery
      // card already says it. A local push scheduled while the user is looking
      // at the card is redundant, and a background scheduler for one
      // notification is not worth building. Home, the next-workout label,
      // Train and the review carry the state.

      // Stage 8 (§3.6): the block-start explanation, derived from the
      // WRITTEN plan rows so it can never claim a personalisation the
      // plan does not contain. Personalised sources only; [] renders
      // nothing. Best-effort: the sheet must open even if this fails.
      // Review #12: a FINISHED block awaiting the user's decision is not
      // a live plan; narrating it in the present tense ("starts at 11
      // sets, building to 17") contradicts the sheet's own finished
      // state. The sheet already renders the finished copy instead.
      if (week.awaitingDecision) {
        setBlockSeedLines([]);
      } else {
        try {
          // eslint-disable-next-line global-require
          const { getPlannedMuscleVolumeForBlock } = require('../lib/database');
          // eslint-disable-next-line global-require
          const { summariseSeededPlan, buildBlockStartLines } = require('../lib/blockExplain');
          const blockRows = await getPlannedMuscleVolumeForBlock(week.mesocycleId);
          const summary = summariseSeededPlan(blockRows, week.plannedWeeks);
          // FB-27/FB-28 (D96): what the PREVIOUS block actually ran, so the
          // lines can be ordered by what moved (sorting by peak buried the
          // one muscle whose peak came down, because a reduction sorts last
          // by construction), retention reads as a decision rather than an
          // absence, and the muscles the three-line cap drops are counted.
          // Only fetched when this block carries a personalised seed, so a
          // first block (the first-use case) pays nothing for it, and only
          // best-effort: without it the lines render exactly as before.
          let previous = null;
          const personalisedSeed = Object.values(summary)
            .some((v) => typeof v?.source === 'string' && v.source.startsWith('seed_')
              && v.source !== 'seed_profile' && v.source !== 'seed_research');
          if (personalisedSeed) {
            try {
              // eslint-disable-next-line global-require
              const { getAllMesocyclesForUser } = require('../lib/database');
              const all = await getAllMesocyclesForUser(user.id);
              const prior = all
                .filter((m) => m.id !== week.mesocycleId && m.blockLedger)
                .sort((a, b) => String(b.startDate ?? '').localeCompare(String(a.startDate ?? '')))[0];
              const record = prior?.blockLedger ? JSON.parse(prior.blockLedger) : null;
              const entries = Array.isArray(record?.entries) ? record.entries : [];
              if (entries.length > 0) {
                previous = {};
                for (const e of entries) {
                  if (!e?.muscle || !e.observed) continue;
                  previous[e.muscle] = {
                    startSets: e.observed.startSets ?? null,
                    peakSets: e.observed.plannedPeak ?? null,
                  };
                }
              }
            } catch (_e) { previous = null; }
          }
          // C6 P9-06 (D97): does this user have ANY prior block history?
          // A template-seeded block after a plan switch must not tell a
          // block-eight user "not enough personal history yet".
          // C6 P-5 (D97-20): "history" means blocks TRAINED, not blocks
          // judged - ledgers only exist where a decision surface computed
          // one, so a mature Free upgrader (or anyone who switched plans
          // past the decision card) had real ended blocks and zero
          // ledgers, and was handed beginner copy. An ended prior block
          // now counts alongside a stored ledger.
          let hadPriorBlocks = false;
          try {
            // eslint-disable-next-line global-require
            const { getAllMesocyclesForUser } = require('../lib/database');
            const all = await getAllMesocyclesForUser(user.id);
            const endedMs = (m) => {
              const t = m.endDate == null ? NaN
                : (typeof m.endDate === 'number' ? m.endDate : new Date(m.endDate).getTime());
              return Number.isFinite(t) ? t : null;
            };
            hadPriorBlocks = all.some((m) => m.id !== week.mesocycleId
              && (m.blockLedger || (endedMs(m) != null && endedMs(m) <= Date.now())));
          } catch (_e) { hadPriorBlocks = false; }
          setBlockSeedLines(buildBlockStartLines({ summary, previous, hadPriorBlocks }));
        } catch (_e) { setBlockSeedLines([]); }
      }

      // F2 (progress-tab-audit-2026-09-24, D199): "actual" must count the
      // sets logged inside THIS BLOCK WEEK's own seven days, not a rolling
      // seven days from now -- a rolling window credits a session to the
      // wrong block week whenever the block did not start on a Monday.
      // blockWeekSpan derives that span from the block's own start date and
      // week index; if it cannot (an unparseable stored start date), fall
      // back to the previous rolling-7-day window rather than fetching
      // nothing.
      const span = blockWeekSpan(week.blockStartMs, week.weekIndex)
        ?? { startMs: Date.now() - 7 * 24 * 60 * 60 * 1000, endMs: Infinity };
      // LB-7: fetch only the sets on/after the span's start rather than the
      // whole history, then bound the upper edge in JS (getWorkoutSetsSince
      // takes only a lower bound).
      const [planned, spanSets, lookup] = await Promise.all([
        getPlannedMuscleVolume(week.id),
        getWorkoutSetsSince(user.id, span.startMs),
        // D218 (audit F-3, P19): the shared lookup (unfiltered, survivor-aware,
        // name-snapshot fallback), so a soft-deleted custom exercise's sets
        // count towards the block week as they do on Consistency and in
        // Recovery. A failed read is this loader's own caught failure (the
        // rows are left as they were), never a block week credited with zero.
        getExerciseLookup(),
      ]);
      const recentSets = spanSets.filter((s) => (s.createdAt ?? s.created_at ?? 0) < span.endMs);

      const actual = calculateWeeklyVolume(recentSets, lookup);

      // P1 (D199): Home stays the glance surface (top 8 by planned sets);
      // Consistency (useProgressData's loadBlockState) shows every planned
      // muscle. Same mapper either way, so the two cards can never disagree
      // about what "planned"/"actual"/"label" mean for a shared muscle.
      setBlockProgress(buildBlockProgressRows(planned, actual, { limit: 8 }));
      // D231 (app layout rework, batch 2): the reintroduction line that was read
      // off this week's planned rows here moved to Train with the rest of the
      // Injuries and limitations lines (src/lib/capability/injuryLines.js).
    } catch (_e) {}
  }

  async function loadNextWorkout() {
    try {
      const plan = await getActivePlan(user.id);
      setActivePlanData(plan || null);
      setPlanReadFailed(false);
      if (!plan) {
        setNextWorkout(null);
        setPlanAllWorkouts([]);
        setSelectedWorkoutOverride(null);
        savePickedWorkout(user.id, null);
        setPlanHasNoSessions(false);
        setProgrammePosition(null);
        return;
      }
      const routines = await getRoutinesForPlan(plan.id);
      setPlanAllWorkouts(routines);
      // B-2 (F-18): a plan with no sessions is its own hero state. It used to
      // fall through to "No active plan yet", which was false for someone who
      // owned a plan, and whose offered fix would have replaced it.
      setPlanHasNoSessions(routines.length === 0);
      if (routines.length === 0) {
        setNextWorkout(null); setProgrammePosition(null); setSelectedWorkoutOverride(null);
        savePickedWorkout(user.id, null);
        return;
      }
      // C18 BLOCK PROGRESSION. This used to read
      // `(plan.nextWorkoutIndex || 0) % routines.length` - a single integer
      // advanced blindly on any completion, so training out of order moved it
      // past an unperformed required session and Home then offered the wrong
      // workout every session until the athlete corrected it by hand.
      //
      // The next workout is now the first OUTSTANDING required session in
      // programme order, from the same resolver Plans and Train read, so the
      // three cannot disagree. A read failure falls back to the plan's first
      // routine rather than the retired pointer.
      const position = await resolveProgrammePosition(user.id).catch(() => null);
      setProgrammePosition(position);
      // C18 re-entry race fix: reEntryCheckDue needs the authoritative
      // last-completed-workout timestamp from THIS load, not the
      // `lastSession` React state - that state is written by the parallel
      // loadWeekStats loader in the same loadData() Promise.all batch, and
      // Promise.all gives no ordering guarantee between concurrently
      // dispatched loaders, so reading lastSession here raced: it could see
      // the previous render's value (or null on first load) instead of what
      // this run actually found. A self-contained read removes the race
      // outright with no delay - it is one more bounded query already
      // running inside the same parallel batch, not a new blocking step.
      const allWorkoutsForReEntry = await readWorkouts().catch(() => []);
      // Today reads itself again on focus, after a pull and twice after
      // sign-in: the person's own choice of workout outlives all of those.
      const storedPick = await restorePickedWorkout(user.id, { routines, workouts: allWorkoutsForReEntry });
      if (pickHeldForRef.current !== user.id) {
        pickHeldForRef.current = user.id;
        if (storedPick) setSelectedWorkoutOverride((pick) => pick ?? storedPick);
      }
      setSelectedWorkoutOverride((pick) => keepPickedWorkout(pick, { routines, workouts: allWorkoutsForReEntry }));
      const lastCompletedAtMs = allWorkoutsForReEntry.reduce(
        (max, w) => (w.isCompleted && Number(w.startedAt) > max ? Number(w.startedAt) : max),
        0,
      ) || null;
      maybeAskReEntry(position, lastCompletedAtMs);
      const next = position?.nextSession ?? null;
      // B-1 (F-18). THE WEEK-COMPLETE FACT, not a fallback. With every
      // required session at this position resolved there is no next workout,
      // and `idx = 0` below used to hand back the plan's FIRST routine - so
      // Today re-offered session 1 under the eyebrow "Day 1 of N" with
      // nothing saying the week's work was done. The hero renders the
      // week-complete state instead; an extra session stays available as a
      // deliberate choice through the workout-options sheet.
      if (!next && isWeekComplete(position)) { setNextWorkout(null); return; }
      const idx = next
        ? Math.max(0, routines.findIndex((r) => r.id === next.routineId))
        : 0;
      setNextWorkout({ routine: routines[idx], total: routines.length, idx });
    } catch (e) {
      noteLoadFailure('plan', e);
      setPlanReadFailed(true);
      setNextWorkout(null);
      setPlanAllWorkouts([]);
      setSelectedWorkoutOverride(null);
      setPlanHasNoSessions(false);
    }
  }

  // ── C18 ONE-TIME SKIP ────────────────────────────────────────────────────
  //
  // Instance-scoped intent, and nothing more. It resolves THIS occurrence of
  // THIS required session so the programme stops bringing it back. It does not
  // remove the workout, change the split, exclude any exercise, reduce future
  // frequency, infer dislike or injury, or count as training. No reason is
  // asked for, and none is inferred: an unstated reason is UNKNOWN.
  async function handleSkipThisWorkout() {
    const position = programmePosition;
    const session = position?.nextSession;
    if (!user?.id || !session || !position?.activeWeekId) return;
    // Only warn about the recovery week when resolving THIS session genuinely
    // finishes the pre-recovery work, so the sentence is never a guess.
    const recoveryNext = recoveryFollows(position, { routineId: session.routineId });
    const copy = skipConfirmation(session, position.sessions, { recoveryNext });
    if (!copy) return;
    appAlert(copy.title, copy.body, [
      { text: copy.cancel, style: 'cancel' },
      {
        text: copy.confirm,
        onPress: async () => {
          try {
            await recordSessionResolution(user.id, {
              mesocycleWeekId: position.activeWeekId,
              routineId: session.routineId,
              mesocycleId: position.blockId,
              resolution: 'skipped_by_user',
            });
            // C18 re-entry amendment: skipping the bound session resolves
            // it without ever starting a workout, so nothing in
            // ActiveWorkoutScreen would retire a pending ease decision for
            // it - do that here instead. A decision bound to some other
            // session is untouched.
            await clearPendingReEntryEaseIfMatches(user.id, {
              mesocycleWeekId: position.activeWeekId,
              routineId: session.routineId,
            });
            setSelectedWorkoutOverride(null);
            await savePickedWorkout(user.id, null);
            await loadNextWorkout();
            await loadBlockProgress();
          } catch (e) {
            logError('HomeScreen.handleSkipThisWorkout', e, { userId: user?.id });
            toast.show('Could not skip that workout. Please try again.', { variant: 'error' });
          }
        },
      },
    ]);
  }

  // ── C18 LONG-GAP RE-ENTRY ────────────────────────────────────────────────
  //
  // TIME MAY QUESTION THE PRESCRIPTION. TIME MAY NOT CHANGE THE NEXT WORKOUT.
  // The outstanding session is untouched by this: Legs is still Legs after
  // twenty days. All this does is ask, once, before the same peak targets are
  // handed back, and record what the athlete said.
  // Campaign 22 Phase 2 Stage 1 (HOME-TODAY-UX-SPEC.md §13 rank 6): this used
  // to open the prompt itself, the moment the due state was detected. It now
  // only DETECTS the due state and remembers the exact bound session facts
  // for the tap handler below -- the Today line's re-entry occupant is the
  // entry point now, and the prompt/record flow it opens on tap is
  // byte-identical to what used to fire automatically.
  async function maybeAskReEntry(position, lastWorkoutAtMs) {
    if (!user?.id || reEntryAsked) return;
    try {
      const key = `@volyume_reentry_answered_${user.id}`;
      const answeredFor = await AsyncStorage.getItem(key).catch(() => null);
      const check = reEntryCheckDue({
        lastWorkoutAtMs: lastWorkoutAtMs ?? null,
        nowMs: Date.now(),
        sessionsPerWeek: position?.sessions?.length ?? null,
        answeredFor,
      });
      if (!check) return;
      setReEntryAsked(true);
      // The exact outstanding required session at the moment the question
      // became due - the one and only session an easeReturn answer may bind
      // to. Captured now (not at tap time) so a later loadData() refresh
      // (e.g. the athlete switching workouts before answering) cannot change
      // what the eventual answer binds to.
      reEntryPendingRef.current = {
        check,
        boundWeekId: position?.activeWeekId ?? null,
        boundRoutineId: position?.nextSession?.routineId ?? null,
      };
      setReEntryDue(true);
    } catch (e) {
      logError('HomeScreen.maybeAskReEntry', e, { userId: user?.id });
    }
  }

  // The tap handler: opens the exact same prompt/record flow that used to
  // fire automatically. Outcomes, the AsyncStorage answered-key and the
  // pending-ease bind are unchanged.
  function handleReEntryPress() {
    const pending = reEntryPendingRef.current;
    if (!user?.id || !pending) return;
    setReEntryDue(false);
    const { check, boundWeekId, boundRoutineId } = pending;
    const key = `@volyume_reentry_answered_${user.id}`;
    const prompt = reEntryPrompt(check);
    const record = async (answer) => {
      const outcome = reEntryOutcome(answer, { sessionBound: !!(boundWeekId && boundRoutineId) });
      try { await AsyncStorage.setItem(key, check.key); } catch (_) { /* asked again next open */ }
      // C18 re-entry amendment: persist the actionable ease decision, not
      // just the "asked" marker. Only when there IS an outstanding
      // required session to bind it to - with nothing outstanding there
      // is no next session for "a little easier" to mean anything about.
      if (outcome.easeReturn && boundWeekId && boundRoutineId) {
        await setPendingReEntryEase(user.id, { mesocycleWeekId: boundWeekId, routineId: boundRoutineId });
      }
      if (outcome.note) toast.show(outcome.note, { variant: 'info' });
    };
    appAlert(prompt.title, prompt.body, [
      { text: prompt.options[0].label, onPress: () => record(RE_ENTRY_ANSWER.TRAINED_ELSEWHERE) },
      { text: prompt.options[1].label, onPress: () => record(RE_ENTRY_ANSWER.DID_NOT_TRAIN) },
      { text: prompt.options[2].label, style: 'cancel', onPress: () => record(RE_ENTRY_ANSWER.CONTINUE) },
    ]);
  }

  // ── D139: "Start with a plan", in two steps. ────────────────────────────
  // Step 1 previews: the capability pre-flight and the READ-ONLY dry run,
  // then the sheet. Nothing is generated, saved or activated here.
  async function handleStartWithPlanPress() {
    if (startWithPlanRef.current) return;
    startWithPlanRef.current = true;
    setPreparingPlan(true);
    try {
      const prep = await prepareStartWithPlan(user.id, userProfile, { mode: 'first' });
      if (!prep.ok) {
        // B-J2-3: no training goal (a quick-start person): a retry cannot work,
        // so the button leads to the setup that asks for it.
        if (prep.reason === 'profile_incomplete') {
          openCoachingSetup(navigation, { reason: 'start_with_plan' });
          return;
        }
        // A hold at the pre-flight leaves the empty state in place to try
        // again, and says nothing extra: the choice was the athlete's.
        if (prep.reason === 'dry_run_failed') {
          logError('HomeScreen.startWithPlanPreview', new Error(prep.error ?? 'plan_generation_failed'), { userId: user?.id });
          toast.show('Could not start your plan. Please try again.', { variant: 'error', duration: 5000 });
        }
        return;
      }
      setPlanPreview({ preview: prep.preview, otherPlansCount: prep.otherPlansCount });
    } finally {
      startWithPlanRef.current = false;
      setPreparingPlan(false);
    }
  }

  // D222 phase 7 (R83): one of the structure engine's choices (more days, a
  // longer session, without a focus pick): the plan is prepared again from
  // the changed profile, read only, and the sheet shows it. Nothing is saved
  // until the person confirms.
  async function handleChoosePlanOption(option) {
    if (startWithPlanRef.current || startingPlan || !planPreview) return;
    startWithPlanRef.current = true;
    setPreparingPlan(true);
    try {
      const prep = await prepareStartWithPlanOption(user.id, planPreview.chosenProfile ?? userProfile, option, { mode: 'first' });
      if (!prep.ok) {
        logError('HomeScreen.planOption', new Error(prep.error ?? prep.reason ?? 'plan_generation_failed'), { userId: user?.id });
        toast.show('Could not start your plan. Please try again.', { variant: 'error', duration: 5000 });
        return;
      }
      setPlanPreview({ preview: prep.preview, otherPlansCount: prep.otherPlansCount, chosenProfile: prep.profile });
    } finally {
      startWithPlanRef.current = false;
      setPreparingPlan(false);
    }
  }

  // Step 2 commits, only from the sheet's confirm button.
  async function handleConfirmStartWithPlan() {
    if (startingPlan) return;
    setStartingPlan(true);
    let result = { ok: false, error: 'not attempted' };
    try {
      // D222 phase 7 (R83): where the person took one of the engine's
      // choices, the plan is built from the profile that choice made.
      const chosenProfile = planPreview?.chosenProfile ?? null;
      if (chosenProfile) result = await commitStartWithPlan(user.id, chosenProfile);
      else result = await commitStartWithPlan(user.id, userProfile);
    } catch (e) {
      result = { ok: false, error: e?.message ?? 'unknown' };
    }
    setStartingPlan(false);
    if (result.ok) {
      // D222 phase 7 (R83): a choice the person took is their profile now.
      await saveChosenProfile(user.id, planPreview?.chosenProfile ?? null, userProfile)
        .catch((e) => logError('HomeScreen.saveChosenProfile', e, { userId: user?.id }));
      setPlanPreview(null);
      await loadData();
      // D112 R5 (closes audit T1-12): every generation entry
      // reveals capability effects, not just PlanUpdateScreen.
      if (result.capabilityBlockedCount > 0) {
        toast.show(capabilityBlockedNote(result.capabilityBlockedCount), { variant: 'info', duration: 5000 });
      }
    } else if (!(await saidHistoryIsArriving(user.id))) {
      logError('HomeScreen.startWithPlan', new Error(result.error ?? 'plan_generation_failed'), { userId: user?.id });
      toast.show('Could not start your plan. Please try again.', { variant: 'error', duration: 5000 });
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    // If there's an active cloud session, fire pullFromCloud first so a
    // returning user on a fresh device can manually retry the restore
    // by pulling down. Status surfaces via the banner; local re-load
    // happens regardless so any new data already in SQLite shows.
    try {
      const sessionUser = useAppStore.getState().session?.user;
      if (sessionUser?.id) {
        const store = useAppStore.getState();
        store.markCloudSyncing();
        // eslint-disable-next-line global-require
        const { pullFromCloud } = require('../lib/sync');
        pullFromCloud(sessionUser.id)
          .then(() => useAppStore.getState().markCloudSyncComplete())
          .catch((err) => useAppStore.getState().markCloudSyncError(err?.message));
      }
    } catch (_) {}
    await loadData();
    setRefreshing(false);
  }

  async function handleStartNextWorkout(starter = false) {
    // D219: Start is the person's own pick from the options sheet, else the
    // plan's own next session. Nothing recovered, ranked or suggested sits
    // between the two.
    const target = selectedWorkoutOverride || nextWorkout;
    if (!target?.routine) return;
    // R2-1 (founder defect, build 2684): one start flow at a time. The shared
    // start path refuses a second trigger while the routine is still loading,
    // the sheet is up or a start is committing.
    try {
      const routine = target.routine;
      const withExercises = await getRoutineExercisesWithDetails(routine.id);
      const initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
        exercise, routineExercise, sets: [],
        // Hydrate plan-time superset pairings onto the workout entry so
        // ActiveWorkoutScreen renders them as paired from the start.
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      await sessionStart.begin({
        routineId: routine.id,
        initialExercises,
        starter,
        routineName: routine.name,
        // Position, not the wall clock, owns the required-session instance.
        // This remains the same for a temporary out-of-order selection: that
        // choice may resolve another routine in this week but cannot move the
        // workout into the calendar's later week.
        mesocycleWeekId: programmePosition?.activeWeekId,
      });
    } catch (e) {
      logError('HomeScreen.handleStartNextWorkout', e, { userId: user?.id, routineId: target?.routine?.id });
      toast.show('Could not load that workout. Please try again.', { variant: 'error' });
    }
  }

  // Blank session: no plan, no routine, no preloaded exercises. The
  // previous flow just did navigation.navigate('ActiveWorkout', {
  // blank: true }), but ActiveWorkoutScreen never read that param, so
  // the screen rendered with workoutStartTime=null and the timer was
  // frozen at 0:00 with non-responsive buttons. This helper does the
  // same prep the planned-session flow does: create the workout row,
  // mark it active in the store, then navigate. Used by both quick-
  // start surfaces below.
  async function startBlankSession() {
    if (!user?.id) return;
    try {
      await commitBlankStart({
        userId: user.id,
        startWorkout,
        openLogger: () => navigation.navigate('ActiveWorkout', { pickFirst: true }),
      });
    } catch (e) {
      logError('HomeScreen.startBlankSession', e, { userId: user?.id });
      toast.show('Could not start that workout. Please try again.', { variant: 'error' });
    }
  }

  // D231 (app layout rework, batch 2): "Repeat" left the Today last-session row
  // for the newest card in Train's Recent sessions. What it assembles lives in
  // src/lib/repeatSession.js; the readiness ask is SessionIntentSheet, shared.

  const hasActiveWorkout = !!activeWorkout && !isStartingWorkout;
  // D219: the session the hero shows and starts is the person's own pick from
  // the options sheet (selectedWorkoutOverride), else the plan's own next
  // session (nextWorkout). The D201 recovery override that used to sit between
  // the two is gone: the plan's order is fixed when the plan is built, so no
  // surface recommends another session.
  const displayWorkout = selectedWorkoutOverride || nextWorkout;
  // D-P2-2: the displayed session's circuit line ("Circuit · 3 stations · 3
  // rounds · 90s between rounds"), or '' when the session has no circuit.
  // Read once per displayed routine; a failed read leaves the count line.
  const [circuitLine, setCircuitLine] = useState('');
  const displayRoutineIdForCircuit = displayWorkout?.routine?.id ?? null;
  useEffect(() => {
    let alive = true;
    setCircuitLine('');
    if (!displayRoutineIdForCircuit) return undefined;
    getRoutineExercisesWithDetails(displayRoutineIdForCircuit)
      .then((rows) => {
        if (!alive) return;
        const groups = summariseCircuitGroups((rows ?? []).map((r) => r.routineExercise));
        setCircuitLine(groups.length ? groups.map(formatCircuitPreviewLine).filter(Boolean).join(' · ') : '');
      })
      .catch(() => { /* best effort: the count line stands */ });
    return () => { alive = false; };
  }, [displayRoutineIdForCircuit]);
  // ── HERO PRECEDENCE (F-18; evidence B-1, B-2, B-3). Stated once, here,
  // because three regions of this screen used to answer "what is today?"
  // independently and could contradict one another (the Today line said
  // "Block complete" while the hero below it offered "Start workout" on
  // session 1). Exactly one branch of the hero renders, in this order:
  //
  //   1. active workout           - resume it; nothing outranks a live session
  //   2. block awaiting decision  - the hero IS the decision (B-3)
  //   3. week complete            - every required session resolved (B-1)
  //   4. next session             - the normal training-day hero
  //   5. empty states             - active plan with no sessions (B-2), then
  //                                 no plan at all
  //
  // Picking a workout from the options sheet (selectedWorkoutOverride) is a
  // deliberate choice to train anyway, so it drops states 2 and 3 to state 4
  // and the athlete gets the ordinary Start action for what they chose.
  const blockAwaitingDecision = !!currentMesoWeek?.awaitingDecision && !selectedWorkoutOverride;
  // D231 (dedupe): true while the main card reads "Block complete" (the resume
  // card outranks it, and the arbiter is silent under a live workout anyway).
  const mainCardShowsBlockComplete = !hasActiveWorkout && blockAwaitingDecision;
  const weekComplete = !blockAwaitingDecision
    && isWeekComplete(programmePosition) && !selectedWorkoutOverride;
  // Founder device order 2026-09-08: the eyebrow overflowed even at two
  // lines with a generated name's full goal/phase/split plus a day
  // descriptor, when the session card title just below already names the
  // specific workout ("Upper A" already says "Upper"). heroPlanLabel is
  // Home-hero-only (see planDisplay.js) - every other surface still reads
  // the raw stored name or activePlanLine's full plan + day reference.
  const planProgress = displayWorkout ? heroPlanLabel(activePlan?.name) : null;
  // C18 ONE-TIME SKIP gate, unchanged: shown only when there is genuinely an
  // outstanding required session to skip, never on a resolved week or when
  // the user is browsing another workout. Founder device order 2026-09-08:
  // moved from a standalone text link under the hero's buttons into the
  // Options sheet (HomeChangeWorkoutSheet) as one more workout option.
  const canSkipThisWorkout = !!(programmePosition?.nextSession
    && programmePosition.nextSession.routineId === displayWorkout?.routine?.id);
  // C18 recovery visibility: the NEXT-WORKOUT surface names the state too, so
  // the session the athlete is about to start says what it is before they open
  // it. Straight from the block's resolved state - never re-derived here, and
  // never the word "week" on an adaptive reduction, which would claim the hard
  // part of the block had finished when it has not.
  // C18: the GATED state. programmePosition re-resolves recovery knowing
  // whether any required accumulation session is still outstanding, so the
  // planned recovery week cannot appear while the athlete still owes work.
  // The calendar-side reading is the fallback only when position is unreadable.
  const gatedRecoveryState = programmePosition?.recoveryState
    ?? currentMesoWeek?.recoveryState ?? null;
  // D224: Today shows the block's planned recovery week only; the adaptive
  // adjustment is a recovery reading (the workout screen explains it when
  // the session opens).
  const todayRecoveryState = gatedRecoveryState?.state === RECOVERY_STATE.PLANNED_BLOCK_RECOVERY ? gatedRecoveryState : null;
  const recoveryLabel = nextWorkoutRecoveryLabel(todayRecoveryState);

  // Derive how many days since last completed workout (null = no history)
  const lastWorkoutDaysAgo = lastSession
    ? Math.floor((Date.now() - lastSession.startedAt) / (24 * 60 * 60 * 1000))
    : null;

  // Compute pre-workout coaching brief (shown only when plan active + not trained today + not dismissed)
  const showCoachBrief = !!activePlan && !hasActiveWorkout && lastWorkoutDaysAgo !== 0 && !briefDismissed;

  // D231 (app layout rework, batch 2): the works-around line, the reintroduction
  // line and the could-not-check line moved to Train (src/lib/capability/
  // injuryLines.js, read by useInjuryLines). What this read still feeds is the
  // Today line's limitation decision and the injuries question's offer.
  // D112 R5 (closes audit T1-15/T2-24): the one episode group (if any)
  // sitting in AWAITING_CONFIRMATION -- past its planned end, still
  // applying (fail-safe), not yet answered. null when none is awaiting.
  const [awaitingConstraint, setAwaitingConstraint] = useState(null);
  // CC33 adversarial review (E1): a rule that ARRIVED undecided - synced
  // from another device, or left unanswered across a relaunch - was
  // invisible here, so the only surface that could offer the decision was
  // HowYouTrain itself. The Today line's limitation decision closes that;
  // tapping through lands on the screen whose own focus detector (T1-06)
  // proposes immediately.
  const [undecidedConstraint, setUndecidedConstraint] = useState(false);
  // T2-30 (D112 R6, verified at W4 build 2026-08-28): this read only ever
  // re-ran on [user?.id], so a rule that arrived by sync while Home sat in
  // the background (or a rule ended/changed on another screen) never
  // updated this line until the app relaunched. useFocusEffect is this
  // screen's own established pattern for "re-read when the user comes
  // back" (loadData() above uses the same shape) - nothing about the read
  // itself changes, it just runs on focus too now.
  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return undefined;
      // Round 10 (B4): the cancellation guard the effect's setters never
      // had - two overlapping focus cycles resolving out of order (a
      // slow failing read landing after a fast good one) could leave any
      // of the flags describing the older read. Blur cancels the
      // in-flight application; only the current focus's read writes.
      let cancelled = false;
      (async () => {
        try {
          // eslint-disable-next-line global-require
          const { loadCapabilityResolveState } = require('../lib/capability/resolve');
          const state = await loadCapabilityResolveState(user.id, {});
          if (cancelled) return;
          // D134: the offer card retires by itself the moment anything is
          // set up; "nothing" means no rows at all, history included, so a
          // person who set something up and ended it is never re-offered.
          try {
            // eslint-disable-next-line global-require
            const { loadCapabilityState } = require('../lib/capability/store');
            const full = await loadCapabilityState(user.id);
            if (!cancelled) setHytNothingSetUp(!full.unavailable && !full.baseline.length && !full.episodes.length && !full.history.length);
          } catch (_) { if (!cancelled) setHytNothingSetUp(false); }
          // T1-15/T2-24: grouped the same way the settings store groups
          // episodes (capability/store.js's loadCapabilityState), from the
          // rows this effect already has in hand -- no second DB read.
          try {
            // eslint-disable-next-line global-require
            const { episodeStatus } = require('../lib/capability/model');
            // eslint-disable-next-line global-require
            const { subjectPhrase } = require('../lib/capability/phrase');
            const groups = new Map();
            for (const r of (state?.restrictions ?? [])) {
              if (r.role !== 'episode' || !r.episodeGroupId) continue;
              if (!groups.has(r.episodeGroupId)) groups.set(r.episodeGroupId, []);
              groups.get(r.episodeGroupId).push(r);
            }
            // D231: the Today line names the one pending prompt only when
            // exactly one is waiting, so every awaiting group is counted
            // (the subject is the first group's; see limitationDecisionText).
            let awaiting = null;
            for (const rows of groups.values()) {
              if (episodeStatus(rows, Date.now()) === 'awaiting_confirmation') {
                if (awaiting) awaiting.count += 1;
                else awaiting = { subject: subjectPhrase(rows, {}), count: 1 };
              }
            }
            setAwaitingConstraint(awaiting);
          } catch (_) { setAwaitingConstraint(null); }
          // E1: undecided-and-not-held episode rules, from the same rows
          // (allow rows never appear - the resolver's restrictions
          // exclude them). Fails to false: the row simply stays hidden.
          setUndecidedConstraint((state?.restrictions ?? []).some(
            (r) => r.role === 'episode' && r.effectiveChoice == null && r.adaptationMode !== 'hold',
          ));
        } catch (_) {
          if (cancelled) return;
          setAwaitingConstraint(null);
          setUndecidedConstraint(false);
        }
      })();
      return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]),
  );

  // D112 R2 (closes audit T1-17): the DISPLAYED session's effective (served)
  // row count. One call per focus (re-fires whenever the displayed routine
  // changes, which includes each loadData() reload on focus). Fail-safe:
  // countEffectiveSessionRows returns the base count on any error after
  // the routine read, and null when it could not read the routine at all
  // (round 6, B9) - null falls through the ?? below to the raw
  // exerciseCounts figure, exactly as while the read is in flight.
  useEffect(() => {
    const routineId = displayWorkout?.routine?.id;
    if (!user?.id || !routineId) { setEffectiveSessionCount(null); return undefined; }
    let cancelled = false;
    setEffectiveSessionCount(null);
    (async () => {
      try {
        // eslint-disable-next-line global-require
        const { countEffectiveSessionRows } = require('../lib/sessionEffective');
        const n = await countEffectiveSessionRows(user.id, routineId);
        if (!cancelled) setEffectiveSessionCount(n);
      } catch (_) {
        if (!cancelled) setEffectiveSessionCount(null);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, displayWorkout?.routine?.id]);

  const rawCoachBrief = showCoachBrief
    ? buildCoachBrief({
        // D224: no fatigue or deload reading feeds the brief on Today.
        lastWorkoutDaysAgo,
        blockProgress,
        // D112 R5 (closes audit T1-14/T2-31): the constraint line is no
        // longer fed into the brief -- it renders as its own standalone
        // row (below) independent of which headline fires or whether the
        // brief is dismissed, so it must never also ride the brief's own
        // text. activeConstraint/constraintSubject keep their default
        // (false/null) here on purpose; buildCoachBrief's own CC31 branch
        // is untouched for any other caller.
      })
    : null;
  // Suppress the default "Ready when you are" filler (founder 2026-06-30: it
  // rendered the same line as headline AND body, a content-free card under the
  // hero). Only show the brief when it carries a real coaching signal.
  const coachBrief = rawCoachBrief && rawCoachBrief.headline !== 'Ready when you are'
    ? rawCoachBrief
    : null;

  // S15#7: one calm line for the block chip. D224: block facts only (the
  // planned recovery week, a first session, the default block line); no
  // recovery reading.
  // Stage 1 (2026-08-09, blueprint-adaptive-mesocycle §3.5): a block past
  // its recovery week is finished and awaiting the user's next-block
  // decision. That state outranks every readiness read, because the week
  // resolver clamps to the final (deload) row and the composer would
  // otherwise claim a live "Deload week" that has already passed. Honest
  // maintenance language instead: targets hold at recovery-week volume
  // until the user chooses.
  // B-1 (F-18): on a resolved week the default read below ("On track for
  // this block.") spoke as though a session were still pending. The
  // week-complete state gets its own honest line.
  // D231 (app layout rework, batch 1, dedupe): the block-finished chip keeps
  // only its NEW part. "Block finished." was said by the main card ("Block
  // complete") and by the Today line already; what the chip alone says is that
  // sets stay light until the person chooses what comes next.
  const readinessSummary = currentMesoWeek?.awaitingDecision
    ? { tone: 'go', line: BLOCK_FINISHED_CHIP_LINE }
    : weekComplete
    ? { tone: 'go', line: WEEK_COMPLETE_CHIP_LINE }
    : buildReadinessSummary({
      currentMesoWeek,
      // Campaign 22 Phase 2 Stage 1 (spec §8, the measured copy
      // contradiction fix): the SAME resolved state RecoveryStateCard and
      // the hero eyebrow read, so this chip can never disagree with them
      // (D224: the planned recovery week only).
      gatedRecoveryState: todayRecoveryState,
      lastSession,
      // A withheld state (calm mode, an open flag, a failed read, a positive
      // screening score) makes no "on track" claim: Home's own formula.
      neutral: firstReviewFacts?.edFlagOpen !== false,
    });

  // Banner priority (D14, DECISIONS-2026-07-09.md, Home banner cap ruling
  // delegated to the lead): keep the primary "Start" action prominent by
  // showing AT MOST ONE attention banner at a time, chosen by this fixed
  // priority order; every other eligible banner simply waits its turn, and
  // the next-highest-priority one appears on the next render once the shown
  // banner is dismissed or resolves. This supersedes the earlier D7 "top two
  // + collapsed overflow" model (AC-6/CP-1, design-usability-audit-2026-07-09)
  // as the strongest match to the one-hero Materials Policy. A fresh weekly
  // coach review outranks a trial/paywall countdown, which outranks a
  // suggested recovery week, which outranks the nutrition-phase nudge, then
  // a lift plateau, then the activation nudge, then the free-tier/
  // differential upsell line (see the ranked list below for the full order
  // and rationale). Nothing here is an ED-safety, wellbeing or calm-mode
  // banner (each already fails closed under an open ED flag/calm mode inside
  // its own loader, unchanged by this), so none needs always-show/exempt
  // treatment; this is a pure attention-priority call. Dismissal semantics
  // are untouched per banner: the cap only decides who gets the one visible
  // slot, it never marks an unshown banner as seen/dismissed.
  // Only surface the "this week's review" banner when the coach actually has a
  // review, i.e. it had enough data to assess the week. During the baseline
  // weeks the output is hasEnoughData:false ("Building your baseline,
  // adjustments start after week 2"), and advertising it as a ready review with
  // "what changed and why" was telling users coaching was live when it wasn't
  // (founder 2026-06-21).
  // PM-06 (D96): the completed-decision predicate, shared with the Coach tab,
  // replaces the bare hasEnoughData test. hasEnoughData is still required (it
  // is inside the predicate), so the founder's 2026-06-21 rule that the
  // baseline weeks never advertise a ready review is unchanged.
  const showCoachBanner = !!latestCoachOutput && latestCoachDecisionComplete
    && !coachBannerDismissed
    && (Date.now() - (latestCoachOutput.weekStart ?? 0) < 7 * 86400000);
  // ITEM 6 (D141, superseding T2 world-class-audit-2026-07-03/05-cohesion.md
  // #4): the badge used to mirror showCoachBanner exactly, so it expired on
  // the same 7-day window AND cleared on the banner's own dismiss button --
  // neither of those means the review was actually READ. The badge is now
  // driven by a durable, per-user "last viewed" marker instead: no time
  // expiry, and dismissing the Home banner's close X (which only retires its
  // time-relevant TEXT) leaves the badge exactly as it was. The banner itself
  // is UNCHANGED above -- still 7-day windowed, still dismissible.
  //
  // The marker is written by CoachOutputScreen (COACH_OUTPUT_VIEWED_KEY_FOR,
  // src/lib/home/unseenCoachChange.js) the moment a real review is shown, and
  // read here once per user id. coachViewedMarkerLoaded stays false until
  // that read settles, so the effect below intentionally does nothing while
  // loading rather than defaulting to "unread" and flashing the badge before
  // the real answer (possibly "already read") is known.
  const [coachViewedMarkerLoaded, setCoachViewedMarkerLoaded] = useState(false);
  const [coachViewedWeekStart, setCoachViewedWeekStart] = useState(null);
  // F-071: the decision screen's offer record (the changes it drew an Apply
  // for), re-read with the marker on every focus.
  const [coachOfferedRaw, setCoachOfferedRaw] = useState(null);
  // Lead review (D141 item 6): loadData() re-runs on EVERY focus and sets a
  // fresh latestCoachOutput object, which re-fires the store write below.
  // Read once per mount, the marker would be stale the moment the user came
  // back from the review, and the badge they had just cleared would
  // reappear. So the marker is re-read on every focus, ahead of that write.
  const readCoachViewedMarker = useCallback(async () => {
    let weekStart = null;
    try {
      const offeredRaw = await AsyncStorage.getItem(COACH_OFFERED_APPLY_KEY_FOR(user?.id)).catch(() => null);
      setCoachOfferedRaw(offeredRaw);
      const raw = await AsyncStorage.getItem(COACH_OUTPUT_VIEWED_KEY_FOR(user?.id));
      weekStart = raw ? JSON.parse(raw)?.weekStart ?? null : null;
    } catch (_) {
      weekStart = null; // corrupt/missing marker reads as "never viewed"
    }
    return weekStart;
  }, [user?.id]);
  useEffect(() => {
    let cancelled = false;
    setCoachViewedMarkerLoaded(false);
    readCoachViewedMarker().then((weekStart) => {
      if (cancelled) return;
      setCoachViewedWeekStart(weekStart);
      setCoachViewedMarkerLoaded(true);
    });
    return () => { cancelled = true; };
  }, [readCoachViewedMarker]);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      readCoachViewedMarker().then((weekStart) => {
        if (!cancelled) setCoachViewedWeekStart(weekStart);
      });
      return () => { cancelled = true; };
    }, [readCoachViewedMarker]),
  );

  useEffect(() => {
    if (!coachViewedMarkerLoaded) return; // guard: keep the store's previous value while loading
    useAppStore.getState().setHasUnseenCoachChange(resolveHasUnseenCoachChange({
      latestOutput: latestCoachOutput,
      latestDecisionComplete: latestCoachDecisionComplete,
      viewedWeekStart: coachViewedWeekStart,
      markerLoaded: coachViewedMarkerLoaded,
      // F-071: a change the decision screen offers an Apply for keeps the badge lit after viewing,
      // only while the safety state is known to be clear (the You line withholds it otherwise).
      pendingApply: decisionChangeState(latestCoachOutput, {
        autonomy: userProfile?.coachAutonomy ?? 'collaborative',
        liveWeekStartMs: localWeekStartMs(),
        offered: readOfferedApplyKeys(coachOfferedRaw, latestCoachOutput?.weekStart),
      }).pending.length > 0,
      safetyClear: !!firstReviewFacts && firstReviewFacts.edFlagOpen === false,
    }));
  }, [latestCoachOutput, latestCoachDecisionComplete, coachViewedWeekStart, coachViewedMarkerLoaded, userProfile?.coachAutonomy, coachOfferedRaw, firstReviewFacts]);
  // Stage 2: the everyday trial value card's own eligibility calc
  // (trialBannerEligible, "suppressed by the day-of coaching nudge so two
  // voices never say the same thing") is retired with the card -- it no
  // longer renders on Home at all (FOUNDER-RULINGS-PHASE2 R3). Only the
  // trial-ENDING fact below (rank 8) may occupy the Today line now.
  const phaseBannerEligible = !!phaseMismatch && !phaseBannerDismissed;
  // B3 lift plateau banner: below deload and phase, recovery and targets
  // outrank a single lift's stall, dismissible per exercise + week.
  const plateauBannerEligible = !!plateauBanner && !plateauBannerDismissed;
  // S6 activation nudge (the getting-started nudge). Tier-blind. The
  // cold-start stage is deliberately NOT shown here, the main card ("Start
  // your first workout") already owns the 0-session in-app moment; only the two
  // stall stages render a banner. Per-stage dismissible. D231 (app layout
  // rework, batch 1): it is the last of the four offers that compete for the
  // one offer slot under the main card (resolveOfferSlot, below); it no longer
  // shares a banner slot with the plateau note.
  const activationBannerEligible = !!activationNudge && activationNudge.stage !== NUDGE_STAGE.COLD_START
    && !activationNudgeDismissed;

  // Campaign 22 Phase 2 Stage 1: coach/trial/deload/phase moved OUT of the old
  // banner cap onto the Today line (arbiter ranks, below).
  // FOUNDER DECISION (fully free, no tier split): the free-tier weekly line
  // and the differential paywall badge are retired.
  // D231 (app layout rework, batch 1): the activation banner left the shared
  // banner slot for the offer slot under the main card, so the plateau note is
  // the only thing left in the old slot: it stays at the bottom of Today on its
  // own, and no longer holds the injuries question or the Community
  // introduction back.
  const showPlateauBanner = plateauBannerEligible;

  // D231 (app layout rework, batch 1): the ONE offer under the main card, at
  // most one shown, in this priority: the full "Set up coaching" card (its
  // once-a-day rule is coachingSetup.js's; the quiet one-line row is not an
  // offer and keeps its own place below), the injuries question, "See who is
  // training", the getting-started nudge. Each offer's own conditions and
  // safety gate are unchanged and evaluated right here; only the choice of
  // which one shows is new (src/lib/home/offerSlot.js).
  const shownOfferKey = resolveOfferSlot({
    // D134: nothing set up under Injuries and limitations, not dismissed. It
    // waits for the first logged session (or the old welcome-dismissed flag,
    // for an existing user), the moment the Welcome card used to retire.
    howYouTrain: !initialLoading && hytNothingSetUp && !hytOfferDismissed
      && (totalSessions > 0 || welcomeDismissed),
    // Blueprint section 14: after a completed session, no Community profile in
    // the cache, not dismissed (the re-offer rule is introReoffer.js's).
    communityIntro: !initialLoading && !!user?.id && totalSessions > 0 && !communityIntroDismissed,
    // S6: a stall stage, not dismissed; the loader's ED/calm fail-closed gate
    // (loadActivationNudge) has already nulled the nudge where it applies.
    activation: activationBannerEligible,
  });

  // ── Campaign 22 Phase 2 Stage 1: the single P1 occupant (spec §13) ──────
  // Facts only: every occupant's action/dismissal below reuses the exact
  // existing handler for that fact (same navigation targets, same
  // AsyncStorage dismissal keys, same trial/recovery logic read, never
  // re-derived). The arbiter is a pure function; it only decides which one,
  // if any, wins the one slot.
  // FOUNDER DECISION (fully free, no trial, no expiry): the trial-ENDING
  // occupant (spec §14 rank 8) is retired along with the trial itself.
  // ── Campaign 26 (founder device order 2026-08-17): the evidence pane
  // view-model - the RECURRING weekly evidence read, every week, never
  // framed as a first review (founder correction, same day). The C22
  // conflict-day rank-4.5 arbiter feed is retired with the old line - the
  // two rows can no longer compete because there is only one region. Null
  // until loadFirstReviewFacts resolves so it never flashes on cold load.
  // everCheckedIn/sessionsSinceCheckin come from real check-in HISTORY in
  // the loader, never from the current week's decision predicate.
  const evidencePanelItem = firstReviewFacts
    ? resolveEvidencePanel({
        hasCheckedInEver: firstReviewFacts.everCheckedIn,
        weighIns7d: firstReviewFacts.weighIns7d,
        firstWeightAt: firstReviewFacts.firstWeightAt,
        checkinDay: firstReviewFacts.checkinDay,
        edFlagOpen: firstReviewFacts.edFlagOpen,
        completedSessions: firstReviewFacts.completedSessions,
        sessionsSinceCheckin: firstReviewFacts.sessionsSinceCheckin,
        checkedInThisWeek: firstReviewFacts.checkedInThisWeek,
        foodDays7: firstReviewFacts.foodDays7,
        // The folded-in weight line: only on a day it is actually logged,
        // and never under the fail-closed suppression chain (the resolver
        // drops it with every other count under the neutral variant).
        todayWeightLabel: todayWeight != null ? shown(hideNumbers, formatBodyWeight(todayWeight, bwu), 'logged today') : null,
      })
    : null;
  const openFirstReviewSurface = useCallback(() => {
    haptics.selection();
    navigateCrossTab(navigation, 'ProfileTab', 'You');
  }, [navigation]);
  const todayLineItem = resolveTodayLine({
    // Rank 1 is reserved: no positive Home safety banner exists to feed it
    // yet (today ED/calm suppression only SUPPRESSES other content, inside
    // each fact's own loader below) -- see todayLineArbiter.js's header.
    safety: null,
    blockComplete: {
      // D231 (dedupe): while the main card says "Block complete" the line does
      // not say "Block finished" again. It still speaks when the block is
      // finished but the person has picked another session from the options
      // sheet, so the main card is the training hero and says nothing of it.
      eligible: !!currentMesoWeek?.awaitingDecision && !mainCardShowsBlockComplete && !coachingPaused,
      onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'Plans'); },
    },
    // D231: the old "Your plan can be updated" card. Same condition (the
    // structure engine needs a choice and the person has not set it aside),
    // same tap (the Plan update flow), same dismissal ("Not now").
    planChoice: {
      eligible: planChoiceProgrammeId != null && !coachingPaused,
      onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanUpdate'); },
      onDismiss: dismissPlanChoice,
    },
    coachDecision: {
      eligible: showCoachBanner && !coachingPaused, // Lane F6 (N-027): a paused coach announces no decision
      caloriesKcal: latestCoachOutput?.adjustments?.calories?.applied && !hideNumbers
        ? latestCoachOutput.adjustments.calories.newKcal
        : null,
      onPress: () => {
        haptics.selection();
        navigateCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: latestCoachOutput.weekStart, returnToTab: 'HomeTab' });
      },
      onDismiss: () => {
        AsyncStorage.setItem(`@volyume_coach_banner_dismissed_${latestCoachOutput.weekStart}`, 'true').catch(() => {});
        setCoachBannerDismissed(true);
      },
    },
    checkIn: {
      eligible: showCoachingNudge,
      onPress: () => {
        dismissCoachingNudge();
        navigation.navigate('ProfileTab', { screen: 'WeeklyCheckIn', initial: false });
      },
      onDismiss: dismissCoachingNudge,
    },
    // The C22 rank-4.5 conflict-day firstReview fact is retired (Campaign
    // 26): the evidence pane below the hero is the readiness home on every
    // day now, logged or not, so there is no conflict day left to resolve.
    // resolveFirstReview in the arbiter handles the absent fact as null.
    // D231: the two "Still need it?" and "waiting for your decision" rows that
    // were in the Injuries and limitations group. Same facts, same tap (opens
    // Injuries and limitations); the sentence is todayLineArbiter's. No safety
    // check existed for them and none is added: they report the person's own
    // limitation rules.
    limitation: {
      awaitingCount: awaitingConstraint?.count ?? 0,
      awaitingSubject: awaitingConstraint?.subject ?? null,
      undecided: undecidedConstraint,
      onPress: () => { haptics.selection(); navigation.navigate('HowYouTrain'); },
    },
    // D224: the planned recovery week only; the fatigue-based recovery-week
    // suggestion is a recovery reading and stays on Progress.
    recovery: {
      state: todayRecoveryState,
      onOpenDetail: () => { haptics.selection(); setShowRecoveryDetail(true); },
    },
    reEntry: {
      eligible: reEntryDue,
      onPress: () => { haptics.selection(); handleReEntryPress(); },
    },
    // D231: the old plan-rebuilt note card. Tap opens its lines in a sheet;
    // its "Got it" retires it.
    planNote: {
      eligible: planRebuildNote != null,
      onPress: () => { haptics.selection(); setShowPlanRebuildNote(true); },
    },
    phaseMismatch: {
      eligible: phaseBannerEligible,
      savedPhaseLabel: phaseMismatch?.savedPhaseLabel,
      onPress: () => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets', { returnToTab: 'HomeTab' }); },
      onDismiss: dismissPhaseBanner,
    },
    hasActiveWorkout,
  });

  // Stable handler identities for the memoised (React.memo) extracted
  // components below, so passing them as props doesn't defeat the memo.
  // (openFirstReviewSurface lives above the arbiter call with the line it
  // serves.)
  // The readiness chip, composed once: the hero renders it on the training
  // day, on a complete week and on a finished block (F-18 hero precedence),
  // and all three must read the same one calm line and open the same
  // block-shape sheet.
  const readinessChipEl = readinessSummary ? (
    <TouchableOpacity
      style={[styles.mesoBriefChip, live.mesoBriefChip]}
      onPress={() => { haptics.selection(); setShowBlockShape(true); }}
      accessibilityRole="button"
      /* C5-P34-04 (D96): the chip is where "stop 2 short of
         failure" is defined, but its label named only the block,
         so a screen-reader user heard an offer to explain
         something else entirely and had no reason to open the one
         sheet that answers the phrase they just heard. The
         definition stays exactly one tap away. */
      accessibilityLabel="See the shape of your training block and what the effort target means"
    >
      <Ionicons
        name={READINESS_ICON[readinessSummary.tone] ?? READINESS_ICON.go}
        size={12}
        color={BRIEF_ICON_COLOR[readinessSummary.tone] ?? BRIEF_ICON_COLOR.go}
      />
      <Text style={[styles.mesoBriefText, live.mesoBriefText]}>{readinessSummary.line}</Text>
      <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
    </TouchableOpacity>
  ) : null;

  const closeBlockShape = useCallback(() => setShowBlockShape(false), []);
  const closeChangeWorkout = useCallback(() => setShowChangeWorkout(false), []);

  // LOC-742 Step 4: with the redesign flag on, Today is drawn by TodayRedesign
  // from the same facts, gates and handlers; the legacy render below is
  // untouched and is what renders while the flag is off.
  const redesignContent = t.redesign ? (
    <TodayRedesign
      v={{
        latestCoachOutput,
        latestCoachDecisionComplete,
        navigation,
        route,
        displayWorkout,
        pickedAnother: !!selectedWorkoutOverride,
        programmePosition,
        calendarWeekCount,
        effectiveSessionCount,
        exerciseCounts,
        readinessSummary,
        setShowBlockShape,
        setShowChangeWorkout,
        hasActiveWorkout,
        restorePending,
        savedWorkoutUnread,
        retrySavedWorkout: () => { haptics.selection(); restoreActiveWorkout(user.id); },
        openWorkout: hasActiveWorkout ? {
          title: openWorkoutTitle({ routineName: openRoutineName, exerciseNames: exerciseNamesOf(workoutExercises) }),
          started: startedLine(workoutStartTime ?? activeWorkout?.startedAt),
          setsLine: setsLoggedLine(countLoggedSets(workoutExercises)),
        } : null,
        blockAwaitingDecision,
        currentMesoWeek,
        weekComplete,
        planAllWorkouts,
        activePlan,
        recoveryLabel,
        circuitLine,
        isStartingWorkout,
        handleStartNextWorkout,
        coachBrief,
        dismissBrief,
        planHasNoSessions,
        planReadFailed,
        initialLoading,
        startBlankSession,
        user,
        coachingSetUp,
        coachingPaused,
        todayWeight,
        weightReadOff,
        bwu,
        recentWeights,
        userProfile,
        firstReviewFacts,
        savingWeight,
        handleLogWeight,
        shownOfferKey,
        dismissHytOffer,
        dismissCommunityIntro,
        activationNudge,
        dismissActivationNudge,
        evidencePanelItem,
        openFirstReviewSurface,
        communityRowVisible,
        communityFriendsCount,
        communityInviteProfile,
        showPlateauBanner,
        plateauBanner,
        dismissPlateauBanner,
        todayLineItem,
        lastSession,
        lastSessionParams,
        units,
        remainingToday,
        energyUnit,
        loadFailed,
        retryLoad: () => { haptics.selection(); loadDataRef.current?.().catch(() => { /* best-effort: the row stays and can be tried again */ }); },
      }}
    />
  ) : null;

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }, tabRootContentStyle(t)]}
        // 'interactive' on iOS: iOS fires 'on-drag' for the PROGRAMMATIC
        // auto-scroll that keeps the focused input visible, so the keyboard
        // dropped after one keystroke (founder device report 2026-07-13).
        // 'none' on Android (input-focus fix, pre-gym build defect pass):
        // the same class of bug reaches Android too - see the identical fix
        // and full root-cause note on ActiveWorkoutScreen.js's own
        // ScrollView, the screen where it was device-reproduced. Android has
        // no 'interactive' equivalent, so 'none' is the deterministic
        // policy; the daily weigh-in field on this screen is the reachable
        // numeric-entry surface this protects.
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        // A2 (pre-release sweep 2026-07-27, LANE A): without this, a tap on
        // a button while the daily weigh-in field is focused only dismisses
        // the keyboard -- the user has to tap twice.
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />}
      >
        {t.redesign ? redesignContent : (<>
        {/* ── Branded header ── */}
        {/* D231 (app layout rework, batch 1): the Community pill that used to
            replace the brand mark here is gone (the Community tab has its own
            dot); Today's header carries the default brand mark like Train. */}
        {/* D232 (LOC-742 Step 3): with the redesign flag on, Community is off the
            tab bar and opens from this people icon (and from a row on Coach). */}
        <ScreenHeader
          title="Today"
          right={REDESIGN_ENABLED ? <CommunityHeaderButton navigation={navigation} /> : undefined}
        />
        {/* Renders nothing: keeps the Community tab's dot published (see the
            component's header). */}
        <CommunityUnseenSync />

        {/* ── The weigh-in strip. Founder device order 2026-09-26, with a
            Today screenshot: "Can we have the logging of weight box that
            disappears after you enter it, just under the community 'nobody
            you follow....' box? At the moment it's further down and looks
            out of place. Keep the other things where they are (the since
            you last checked in bit etc)". It moved here from below the hero
            and nothing else moved. D231 (app layout rework, batch 1): it is
            the first thing on Today now; the Community row moved below the
            main card. It still renders ONLY while today's
            weight is an ACTION (not yet logged); once logged it is gone and
            the weight is one quiet line in the since-check-in pane below.
            Held until the first load settles: at the top of the screen a
            strip drawn before today's weight is read would flash up and
            vanish for someone who has already weighed in. The check-in's
            "Log my weight first" link still opens its input, because
            TodayStrip reads that signal when it mounts. ── */}
        {!initialLoading && user?.id && coachingSetUp && todayWeight == null && !weightReadOff && (
          <TodayStrip
            bwu={bwu}
            todayWeight={todayWeight}
            lastWeightKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : (userProfile?.weightKg ?? null)}
            // D214 addendum 4: the plausibility prompt reads the last REAL
            // weigh-in only, never the profile's setup weight.
            lastWeighInKg={recentWeights.length ? recentWeights[recentWeights.length - 1] : null}
            // Under Home's own ED withhold (an open flag, a SCOFF score of 2
            // or more, a failed read or calm mode) the prompt names no figure;
            // with no facts at all (the loader threw) it fails closed too.
            withholdFigures={firstReviewFacts?.edFlagOpen !== false}
            // D228 item 2, tier c: the flag tier (an open flag, a failed read,
            // the unknown state; never calm alone), fail closed (no facts is
            // not "clear"): under it the weigh-in box opens empty instead of
            // carrying the last weight in.
            prefillLastWeight={firstReviewFacts?.weightFiguresWithheld === false}
            savingWeight={savingWeight}
            onLogWeight={handleLogWeight}
            // OB-8: the weekly check-in's "Log my weight first" CTA deep-links
            // here with a fresh timestamp; the strip opens its weight input.
            openWeightSignal={route?.params?.openWeightLog ?? null}
            onOpenTrend={() => navigateCrossTab(navigation, 'ProfileTab', 'You', { focusWeightTrend: true })}
          />
        )}

        {/* ── Campaign 22 Phase 2 Stage 1: the unified Today line (P1 slot,
            HOME-TODAY-UX-SPEC.md §17 region R2). One quiet row, one occupant,
            chosen by todayLineArbiter from the facts above. Absorbs: the
            coach decision banner, the deload/recovery-state announcement,
            the nutrition-phase banner, the bottom check-in nudge, the
            block-complete decision entry, the re-entry question entry and
            trial-ENDING (never the everyday trial card). D231 (app layout
            rework, batch 1): it also takes over the plan update choice, the
            plan-rebuilt note and a limitation waiting for a decision. ── */}
        <TodayLine item={todayLineItem} testID="today-line" />

        {/* The training-schedule context line was REMOVED on founder ruling
            2026-08-03: the product has no scheduled training days. The
            schedule key is a habit inference (D17), sanctioned only for the
            soft reminder copy in trainingReminders.js, never for schedule
            assertions on screen. See
            docs/audit/cross-surface-consistency-audit-2026-07-30.md. */}

        {/* ── Compact top start CTA (above-the-fold) ── */}
        {/* The single start surface is the hero card below. The old top
            "Start workout + Start empty workout" row duplicated it one-for-one,
            so it's gone (founder 2026-06-30). */}

        {/* Cloud restore banner removed, the typical pull completes
            in under a second on a healthy connection so the banner
            flashed and vanished. Pull-to-refresh on Home still shows
            the standard RefreshControl spinner if the user wants to
            force a sync. */}

        {/* Stage 2: the coach decision banner, the trial value card (S0-S3)
            and the deload/nutrition-phase banners are RETIRED from this
            render location -- their content, tap-through and dismissal now
            live in the arbiter facts above and render through the single
            <TodayLine> row (coach = rank 3, deload/recovery = rank 5, phase
            = rank 7, trial-ending = rank 8). The everyday trial card itself
            has rehomed to YouScreen.js in full (Stage 2, FOUNDER-RULINGS-
            PHASE2 R3). */}

        {/* Campaign 22 Phase 2 Stage 2 (HOME-TODAY-UX-SPEC.md §17 region R5,
            context footer): the plateau banner re-sites to the footer, never
            above the hero. D231 (app layout rework, batch 1): the activation
            nudge left the old shared banner slot for the one offer slot under
            the main card (shownOfferKey); the plateau note stays at the bottom
            on its own. See the blocks after the main card. */}

        {/* Skeleton placeholders shown during initial cold-load. As
            soon as loadData completes, this block disappears and the
            real content (which is largely below) renders. Without it,
            the user sees a blank screen for the ~100-300ms it takes
            SQLite reads to complete on a fresh app start. */}
        {initialLoading && (
          <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
            {/* COMP-027 Part B: the skeleton teaches the hierarchy. Founder
                order 2026-09-26: the weigh-in strip sits above the hero now,
                so its shape comes first. */}
            <SkeletonCard height={64} />
            <SkeletonCard height={160} />
          </View>
        )}


        {/* COMP-013: the standalone first-run cue row retired here, its job
            folds into the hero first-run variant below (a net minus-one-card on
            Home, the direction COMP-027 demands: hero first, fewer stacked
            utilities). The dismissal key and gating are reused there. */}

        {/* Campaign 22 Phase 2 Stage 2 (HOME-TODAY-UX-SPEC.md §11 region R4,
            FOUNDER-RULINGS-PHASE2 R1): TodayStrip moves BELOW the hero -- the
            session is the reason the athlete opened the app; the weigh-in is
            a ten-second favour they do the coach afterwards. One-tap logging,
            the OB-8 deep-link and the alignment fix are all untouched, just
            re-slotted; see the Evidence Row block after the hero/no-plan
            section below. */}

        {/* D231 (app layout rework, batch 1): the Welcome card is gone (the main
            card already says "Start your first workout"), and the plan-rebuilt
            note and the "Your plan can be updated" choice are no longer cards
            here: they are occupants of the Today line above (todayLineArbiter
            ranks), the note opening in the sheet at the end of this screen. */}

        {/* ── Primary workout area ── */}
        {hasActiveWorkout ? (
          <PressableCard
            style={[styles.continueCard, live.continueCard]}
            onPress={() => openLiveWorkout(navigation)}
            accessibilityLabel="Continue active workout"
          >
            <View style={styles.continueInner}>
              <View style={[styles.continueIcon, live.continueIcon]}>
                <Ionicons name="play" size={20} color={t.colors.onPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.continueTitle, live.continueTitle]}>Workout in progress</Text>
                <Text style={[styles.continueSub, live.continueSub]}>Tap to return to your workout</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSize.md} color={withAlpha(t.colors.onPrimary, alpha.half)} />
            </View>
          </PressableCard>
        ) : blockAwaitingDecision ? (
          /* B-3 (F-18): the block is finished and waiting on the athlete's
             next-block decision. The hero IS that decision. It used to offer
             "Start workout" on session 1 under a "Day 1 of N" eyebrow while
             the Today line and the readiness chip both said the block was
             complete - three regions, two truths. Training during the wait is
             still allowed, so it stays available as the quiet secondary, never
             the primary. */
          <Card surface="surfaceElevated" style={styles.heroCard}>
            <SectionLabel tone="muted" style={styles.heroEyebrow} numberOfLines={1}>
              Block complete
            </SectionLabel>
            <Text style={[styles.workoutName, live.workoutName]} numberOfLines={3}>
              Every week of this block is done
            </Text>
            {readinessChipEl}
            <View style={styles.startWorkoutRow}>
              <View style={styles.startBtnSplit}>
                <Button
                  title="Choose what comes next"
                  onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'Plans'); }}
                  accessibilityLabel="Choose what comes after this block"
                  style={[styles.primaryBtn, { marginTop: 0 }]}
                />
              </View>
            </View>
            <View style={styles.skipSessionRow}>
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                trailingIcon="chevron-forward"
                title="Do another workout"
                onPress={() => { haptics.selection(); setShowChangeWorkout(true); }}
                accessibilityLabel="Do another workout from your plan"
              />
            </View>
            {/* Community entry point 8 (social-discovery blueprint section
                1): a finished block is the one thing worth telling people
                about that is not a single session. Tertiary, so it never
                competes with the block decision above it. */}
            {currentMesoWeek?.mesocycleId ? (
              <Button
                title="Share this block"
                variant="tertiary"
                size="sm"
                icon="people-outline"
                onPress={() => {
                  haptics.selection();
                  navigation.navigate('CommunityCompose', {
                    kind: 'block', mesocycleId: currentMesoWeek.mesocycleId,
                  });
                }}
                accessibilityLabel="Post this finished block to Community"
              />
            ) : null}
          </Card>
        ) : weekComplete ? (
          /* B-1 (F-18): every required session at this position is resolved.
             There is no primary action, because nothing is owed: the week's
             work is done and the next one starts on Monday. An extra session
             is a deliberate choice, so it opens the same workout-options
             sheet the training hero uses rather than starting session 1. */
          <Card surface="surfaceElevated" style={styles.heroCard}>
            <SectionLabel tone="muted" style={styles.heroEyebrow} numberOfLines={1}>
              Week complete
            </SectionLabel>
            <Text style={[styles.workoutName, live.workoutName]} numberOfLines={3}>
              Every workout done this week
            </Text>
            <Text style={[styles.heroBody, live.heroBody]}>
              {weekCompleteLine(planAllWorkouts[0]?.name)}
            </Text>
            {/* D231 (dedupe): the chip's line on a complete week is "Every
                session done for this week.", which repeats this card's own
                title, so it is not shown here. */}
            {readinessSummary?.line !== WEEK_COMPLETE_CHIP_LINE ? readinessChipEl : null}
            <View style={styles.skipSessionRow}>
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                trailingIcon="chevron-forward"
                title="Do another workout"
                onPress={() => { haptics.selection(); setShowChangeWorkout(true); }}
                accessibilityLabel="Do another workout from your plan"
              />
            </View>
          </Card>
        ) : activePlan && displayWorkout ? (
          /* Founder device report 2026-10-17 (2.20.0): gated on the session
             this hero SHOWS and STARTS (displayWorkout: the options-sheet
             pick, else the plan's next), never on nextWorkout alone. On a
             resolved week nextWorkout is null by design (B-1), so a day
             picked through "Do another session" used to fall past this
             state to "No active plan yet" with nothing to start. */
          <Card surface="surfaceElevated" style={styles.heroCard}>
            {/* Founder device report 2026-09-07: planProgress bakes in the
                plan's own name (goal, phase and split can all be present),
                so a single clamped line ellipsised mid-word on longer
                names/larger text scales. Raised to 2 lines, the same fix
                already applied to workoutName below for the same reason. */}
            <SectionLabel tone="muted" style={styles.heroEyebrow} numberOfLines={2}>
              {recoveryLabel ? `${recoveryLabel} · ${planProgress}` : planProgress}
            </SectionLabel>
            {/* Campaign 27 Pillar A (D104): workoutName is a session NAME, an
                identifier, so a clamp stays honest - but two lines truncated
                real names at large text scale, so it's raised to three. */}
            <Text style={[styles.workoutName, live.workoutName]} numberOfLines={3}>
              {/* C18: where a display name repeats inside one programme week
                  (the bikini Glute Focus split lists "Glutes" twice) the
                  session is qualified by its programme position, so the
                  athlete can tell which occurrence this is. A unique name is
                  left alone. */}
              {sessionDisplayName(
                programmePosition?.nextSession && programmePosition.nextSession.routineId === displayWorkout?.routine?.id
                  ? programmePosition.nextSession
                  : { name: displayWorkout?.routine?.name ?? '', order: 0 },
                programmePosition?.sessions ?? [],
              ) || displayWorkout?.routine?.name}
            </Text>
            {/* D112 R2 (closes audit T1-17): the served count, not the base
                routine's raw row count. effectiveSessionCount is null until
                resolved (or on a read failure), so the raw exerciseCounts
                figure (already loaded) shows first rather than nothing. */}
            {circuitLine ? (
              <Text style={[styles.workoutMeta, live.workoutMeta]}>{circuitLine}</Text>
            ) : (effectiveSessionCount ?? exerciseCounts[displayWorkout?.routine?.id]) ? (
              <Text style={[styles.workoutMeta, live.workoutMeta]}>
                {effectiveSessionCount ?? exerciseCounts[displayWorkout.routine.id]} exercises
              </Text>
            ) : null}
            {/* S15#7: where the person is in the training block, one calm
                line composed by buildReadinessSummary. D224: it reads no
                recovery signal (no soreness, sleep, energy or fatigue). */}
            {readinessChipEl}
            {/* The full planned session is the primary action for everyone
                (founder 2026-06-30: the old first-run variant highlighted a
                cut-down "short session" with the full one demoted below, which
                read as the wrong default, start the actual session). */}
            <View style={styles.startWorkoutRow}>
              <View style={styles.startBtnSplit}>
                <Button
                  title={isStartingWorkout ? 'Starting...' : 'Start workout'}
                  icon="play"
                  onPress={() => handleStartNextWorkout(false)}
                  disabled={isStartingWorkout}
                  accessibilityLabel={isStartingWorkout ? 'Starting workout' : `Start ${displayWorkout?.routine?.name || 'workout'}`}
                  style={[styles.primaryBtn, { marginTop: 0 }]}
                />
              </View>
              <Button
                variant="secondary"
                title="Options"
                icon="ellipsis-horizontal"
                onPress={() => setShowChangeWorkout(true)}
                accessibilityLabel="Workout options"
                fullWidth={false}
                style={styles.workoutOptionsBtn}
                textStyle={[styles.workoutOptionsText, live.workoutOptionsText]}
              />
            </View>
            {/* C18 ONE-TIME SKIP moved into the Options sheet (Founder device
                order 2026-09-08: the standalone text link read badly on its
                own) - see canSkipThisWorkout and the HomeChangeWorkoutSheet
                call site below. */}
            {/* Founder ruling (Today truth repair): the S2 consistency echo
                ("N weeks running" / "Your run carries on") is REMOVED. The
                weekly run/streak construct is rejected product-wide - it was
                noise, not trusted as accurate, and unwanted streak framing.
                Nothing replaces it here; no content beats low-value filler. */}
          </Card>
        ) : activePlan && planHasNoSessions ? (
          /* B-2 (F-18): the plan is real, it simply holds no sessions. This
             used to fall through to "No active plan yet", which was false for
             someone who owned a plan - and whose offered fix ("Start with a
             plan") would have replaced the plan they already had. */
          <EmptyState
            icon="barbell-outline"
            title="Your plan has no workouts yet"
            text="Open your plan to add a workout, or pick a different plan to follow."
            actionLabel="Open your plan"
            onAction={() => {
              haptics.selection();
              navigateCrossTab(navigation, 'PlansTab', 'PlanDetail', { planId: activePlan.id, isLibrary: false });
            }}
            actionAccessibilityLabel="Open your plan to add a workout"
            secondaryLabel="Choose a different plan"
            secondaryKind="door"
            onSecondary={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); }}
            secondaryAccessibilityLabel="Choose a different plan from the library"
          />
        ) : (
          <View style={styles.noPlanSection}>
            {/* FOUNDER DECISION (fully free, no tier split): the free
                no-plan branch (FreeStarter quiz) is retired -- the full-tier
                EmptyState below is the only no-plan state now, via the
                shared EmptyState primitive (D1 sweep, DD40). */}
            <EmptyState
              icon="barbell-outline"
              title="No active plan yet"
              /* C5-P10-01 (D96): the "Start with a plan" action creates a
                 training block too, so it says so first. */
              /* D141 item 10a: unified with PlansScreen's own no-plan copy.
                 Voice rule applied: COACHING_VOICE_SYNTHESIS_LOCKED.md
                 addendum "actor-naming rule (two registers)" (line ~836) --
                 "Volyume" names the app only (saving, syncing, reminders),
                 never the coaching decider; building the plan is Precision
                 Coaching's call, so the actor here is "your coach", the
                 locked informal actor for running prose (line ~829-830),
                 not "Volyume" and not collaborative "we". Noun unified to
                 "setup" (was "setup" here already, "profile" on Plans).
                 Home's own extra clause (the cloud-arrival note) is kept. */
              text={`Start with a plan and your coach builds one from your setup. If you just signed in on this phone, your existing plan may still be arriving. ${BLOCK_START_SENTENCE}`}
              actionLabel="Start with a plan"
              onAction={handleStartWithPlanPress}
              busy={preparingPlan}
              secondaryLabel="Browse plans"
              secondaryKind="door"
              onSecondary={() => { haptics.selection(); navigateCrossTab(navigation, 'PlansTab', 'PlanLibrary'); }}
            />

            {/* Campaign 22 Phase 2 Stage 2 (HOME-TODAY-UX-SPEC.md §7/§17 R5,
                the 3-way duplication fix): "Progress at a glance" is
                REMOVED. It restated last-session facts the slim
                HomeLastSessionCard row already shows below (both rendered
                whenever lastSession existed, even in this exact no-plan
                branch) -- the last-session row absorbs its job; nothing
                here replaces the dropped "sessions this week" figure, which
                the Progress tab still carries. */}

            {/* FOUNDER DECISION (fully free, no tier split): everyone keeps
                the quick-start escape hatch while cloud restore lands; the
                Free-only text-link variant is retired. */}
            <PressableCard
              style={[styles.quickStartCard, live.quickStartCard]}
              onPress={() => startBlankSession()}
              accessibilityLabel="Start your first workout"
            >
              <View style={[styles.quickStartIcon, live.quickStartIcon]}>
                <Ionicons name="barbell-outline" size={28} color={t.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.quickStartTitle, live.quickStartTitle]}>Start your first workout</Text>
                <Text style={[styles.quickStartSub, live.quickStartSub]}>Log your sets as you go. You do not need a plan to start, and next time Volyume will start you at the weights you log today.</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
            </PressableCard>
          </View>
        )}

        {/* ── D231 (app layout rework, batch 1): the ONE offer slot, directly
            under the main card. At most one of the four shows, chosen by
            resolveOfferSlot (shownOfferKey, above) in this order: the full
            "Set up coaching" card, the injuries question, "See who is
            training", the getting-started nudge. Each keeps the conditions and
            safety gate it always had (they are evaluated in shownOfferKey's
            facts and the loaders); the ones that wait are not marked as seen. ── */}
        {/* D134 (founder 2026-09-03): one calm, one-time offer for a person
            with nothing set up. An offer in the person's words, never a
            question about the person. Either button dismisses it forever; it
            also retires by itself the moment anything is set up. D231: it
            keeps its timing (it waits for the first logged session, or the old
            welcome-dismissed flag for an existing user) now the Welcome card
            is gone. */}
        {/* Design round 4 (2026-12-20, Z-015): one nudge at a time. While the Today line has an occupant (the plan update, a
            coach decision) the injuries question waits; it is not marked seen or dismissed, so it shows the moment the line clears. */}
        {shownOfferKey === 'howYouTrain' && !todayLineItem ? (
          <HomeHowYouTrainOfferCard
            onSetUp={() => { haptics.selection(); dismissHytOffer(); navigation.navigate('HowYouTrainAdd'); }}
            onDismiss={() => { haptics.selection(); dismissHytOffer(); }}
          />
        ) : null}

        {/* ── Blueprint section 14: the one-time Community introduction. Shown
            once a person has completed a session, has no Community profile in
            the cache and has not dismissed it. Either action retires it. ── */}
        {shownOfferKey === 'communityIntro' ? (
          <HomeCommunityIntroCard
            onOpen={() => { haptics.selection(); dismissCommunityIntro(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
            onDismiss={() => { haptics.selection(); dismissCommunityIntro(); }}
          />
        ) : null}

        {/* ── S6 activation nudge banner (the getting-started nudge; stall
            stages only, cold-start is the main card's). Taps through to start
            the next session. ── */}
        {shownOfferKey === 'activation' && (
          <TouchableOpacity
            style={[styles.activationBanner, live.activationBanner]}
            onPress={() => { haptics.selection(); handleStartNextWorkout(false); }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={activationBannerLine(activationNudge.stage)?.title}
          >
            <View style={styles.activationBannerLeft}>
              <Ionicons name="barbell-outline" size={18} color={t.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.activationBannerTitle, live.activationBannerTitle]} numberOfLines={1}>
                  {activationBannerLine(activationNudge.stage)?.title}
                </Text>
                {/* Campaign 27 Pillar A (D104): body is sentence-length copy,
                    so it wraps in full rather than carrying a line clamp. */}
                <Text style={[styles.activationBannerBody, live.activationBannerBody]}>
                  {activationBannerLine(activationNudge.stage)?.body}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={dismissActivationNudge}
              hitSlop={hitSlopFor(dismissGlyph)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
            >
              <Ionicons name="close" size={dismissGlyph} color={t.colors.textMuted} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        {/* ── Campaign 26 (founder device order 2026-08-17): the post-hero
            evidence region. The pane restores the since-check-in runway the
            C22 FirstReviewLine link had flattened: title, days to the next
            check-in, weigh-in and session evidence - honouring the Today
            truth-repair ruling with real counts (progress "N of 3" only
            while short, the ACTUAL count once met, never a clamp). Once
            today's weight is logged it is one quiet line in this pane.
            D231: the quiet one-line "Coaching isn't set up yet" row is NOT an
            offer (the full card is, above), so it stays here where the card
            sat, and takes the pane's place while coaching is not set up. ── */}
        {user?.id && coachingSetUp && evidencePanelItem && !coachingPaused && (
          <EvidencePanel
            panel={evidencePanelItem}
            onPress={openFirstReviewSurface}
            testID="evidence-panel"
          />
        )}

        {/* D231 (app layout rework, batch 2): the last-session slim row (and its
            Repeat) moved to Train: the newest card in Recent sessions. */}

        {/* Founder order 2026-09-22 item 2 x 4a (audit A-03/A-04/Q1/Q5):
            the one live Community row on Today, members only. Membership
            + the ED/calm gate are decided in loadCommunityFriendsRow; a
            non-member or a gated reader gets nothing here, never an
            empty placeholder. D231 (app layout rework, batch 1): it sits
            below the main card, the offer and the since-check-in pane now
            (it was the first thing on Today); its gate is unchanged. The
            gym challenge row that sat under the last session is gone
            (Community is its home). */}
        {!initialLoading && communityRowVisible && (
          <HomeCommunityTodayRow
            count={communityFriendsCount}
            gymLabel={communityInviteProfile?.gymLabel}
            onOpen={() => { haptics.selection(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
            onInvite={() => {
              haptics.selection();
              shareCommunityMessage(inviteMessage({
                handle: communityInviteProfile?.handle,
                gymLabel: communityInviteProfile?.gymLabel,
              }));
            }}
          />
        )}

        {/* ── B3 lift plateau banner. Training-only content; taps through to
            the existing plateau protocol on ExerciseDetail. ExerciseDetail is
            registered in the Coach stack (D231: the Progress tab is gone), not
            this one, so route via the parent tab navigator (F4 / NAV-1 bug
            class). D231: it stays at the bottom on its own. ── */}
        {showPlateauBanner && (
          <TouchableOpacity
            style={[styles.plateauBanner, live.plateauBanner]}
            onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: plateauBanner.exerciseId, returnToTab: 'HomeTab' }); }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={plateauBanner.line}
          >
            <View style={styles.plateauBannerLeft}>
              <Ionicons name="analytics-outline" size={18} color={t.colors.primary} />
              {/* Campaign 27 Pillar A (D104): sentence-length copy never carries
                  a line clamp - it wraps, and the row grows. */}
              <Text style={[styles.plateauBannerText, live.plateauBannerText]}>{plateauBanner.line}</Text>
              <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.primary} />
            </View>
            <TouchableOpacity
              onPress={dismissPlateauBanner}
              hitSlop={hitSlopFor(dismissGlyph)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss plateau banner"
            >
              <Ionicons name="close" size={dismissGlyph} color={t.colors.textMuted} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        {/* FOUNDER DECISION (fully free, no tier split): the "worth your
            attention" card (free-tier weekly line / differential paywall
            badge, AttentionCard) is retired entirely -- there is no upsell
            left to show. */}

        {/* D14 (Home banner cap): no "reveal the rest" affordance. Exactly
            one attention banner shows at a time (whichever above won the
            slot); the others wait their turn and appear on a later render
            once the shown one is dismissed or resolves. ── */}

        {/* "This week's plan" (block progress) moved to Progress tab. */}

        {/* Campaign 22 Phase 2 Stage 1: the bottom check-in nudge card is
            RETIRED from this render location -- rank 4 of the Today line
            above absorbs it (arbiter's `checkIn` fact: eligible on
            showCoachingNudge, same dismissCoachingNudge handler, same
            WeeklyCheckIn navigation target), one sentence, no scan subline
            (copy contract item 5 -- that invitation now lives on the
            check-in screen it belongs to). This closes the exact rank error
            spec §2 named: the day's most consequential Pro action no longer
            renders at the very bottom, below the last-session row. */}

        {/* History / Lifts / Volume quick links removed from Train (founder
            2026-06-03): they are Progress items and live on the Progress tab. */}

        {/* D231 (app layout rework, batch 2): the "Injuries and limitations" group
            that was the last thing on Today is gone. Its works-around line, its
            reintroduction line and its could-not-check line are on Train, under
            the Injuries and limitations row; its two decision rows have been
            Today-line occupants since batch 1. */}

        </>)}
      </ScrollView>

      {/* Change Workout Sheet */}
      {/* COMP-010: the shape of the current training block, opened from the
          meso chip. Makes periodisation visible and the recovery week a
          destination rather than a dip. */}
      {/* D36a (item 17 modal tails, 2026-07-10): both sheets now migrated
          onto the shared BottomSheet chrome, which owns insets and
          reduce-motion itself -- insetsBottom/reduceMotion no longer
          threaded in as props. */}
      <HomeBlockShapeSheet
        visible={showBlockShape}
        onClose={closeBlockShape}
        currentMesoWeek={currentMesoWeek}
        seedLines={blockSeedLines}
        onChooseNext={() => navigateCrossTab(navigation, 'PlansTab', 'Plans')}
      />

      <HomeChangeWorkoutSheet
        visible={showChangeWorkout}
        onClose={closeChangeWorkout}
        activePlan={activePlan}
        displayWorkout={displayWorkout}
        planAllWorkouts={planAllWorkouts}
        nextWorkout={nextWorkout}
        exerciseCounts={exerciseCounts}
        selectedWorkoutOverride={selectedWorkoutOverride}
        onSelectOverride={(pick) => {
          pickHeldForRef.current = user?.id ?? null;
          setSelectedWorkoutOverride(pickWorkout(pick));
          savePickedWorkout(user?.id, pickWorkout(pick));
          // B3: the pick is confirmed in words, so Start stays one tap on the hero.
          const pickedName = pick?.routine?.name ?? nextWorkout?.routine?.name;
          if (pickedName) toast.show(`Today's workout is now ${pickedName}.`, { variant: 'success' });
        }}
        navigation={navigation}
        onSkip={canSkipThisWorkout ? () => { haptics.selection(); handleSkipThisWorkout(); } : null}
        skipAccessibilityLabel={
          canSkipThisWorkout
            ? `Skip ${sessionDisplayName(programmePosition.nextSession, programmePosition.sessions)} this time`
            : undefined
        }
      />

      {/* ── C18 RECOVERY STATE detail (recovery-visibility amendment),
          Campaign 22 Phase 2 Stage 1 re-slot: the card no longer free-stacks
          above the hero -- its announcement duty is the Today line's rank-5
          recovery occupant (spec §17 R2), and tapping it opens exactly this
          same component, unchanged, as the "why" detail. Renders nothing
          during normal accumulation and nothing once the block finishes,
          because the resolver returns nothing - the state ends with the
          lifecycle, never with a tap. ── */}
      <BottomSheet
        visible={showRecoveryDetail}
        onClose={() => setShowRecoveryDetail(false)}
        accessibilityLabel="Recovery detail"
      >
        <RecoveryStateCard
          recoveryState={todayRecoveryState}
          expanded={!recoveryRead}
          onToggle={toggleRecoveryRead}
        />
      </BottomSheet>

      {/* D231 (app layout rework, batch 1): the plan-rebuilt note's lines, opened
          from the Today line. "Got it" retires the note for good; closing the
          sheet any other way leaves it for next time. */}
      <PlanRebuildNoteSheet
        visible={showPlanRebuildNote}
        note={planRebuildNote}
        onClose={() => setShowPlanRebuildNote(false)}
        onGotIt={dismissPlanNote}
      />

      {/* ── Pre-workout intent prompt ── */}
      {/* D231 (app layout rework, batch 2): the sheet itself (readiness rows,
          the three answers, Skip, the standing opt-out; R9/D70 BottomSheet,
          EP-06/UI-01 `scroll`) moved verbatim to SessionIntentSheet so Train's
          Repeat asks the same question the same way. What a choice does stays
          here: confirmStart. */}
      <SessionIntentSheet {...sessionStart.sheetProps} />
      {/* Sharpener: one dismissible what's-new sheet per update. */}
      {/* D139: the first plan is previewed before it is built. The sheet
          shows the prospective week, what a block is, and what happens to
          the plans already on the device; the generator runs on confirm. */}
      <PlanPreviewSheet
        userId={user?.id ?? null}
        source="home"
        visible={!!planPreview}
        preview={planPreview?.preview ?? null}
        currentPlanName={planPreview?.preview?.currentPlanName ?? null}
        otherPlansCount={planPreview?.otherPlansCount ?? 0}
        confirmLabel="Start this plan"
        onConfirm={handleConfirmStartWithPlan}
        onChooseOption={handleChoosePlanOption}
        onChooseEquipment={() => { setPlanPreview(null); navigateCrossTab(navigation, 'PlansTab', 'PlanUpdate'); }}
        onChooseAvoided={() => { setPlanPreview(null); navigation.navigate('AvoidedMovements'); }}
        onChooseManual={() => { setPlanPreview(null); navigateCrossTab(navigation, 'PlansTab', 'ManualBuilder'); }}
        onClose={() => { if (!startingPlan) setPlanPreview(null); }}
        busy={startingPlan}
      />

      <WhatsNewSheet />
    </SafeAreaView>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
// buildCoachBrief moved to src/lib/homeCoachBrief.js (behaviour-preserving
// decomposition); imported at the top of this file, unchanged.

// ── Sub-components ────────────────────────────────────────────────────────────
// CoachBriefCard moved to src/components/CoachBriefCard.js (behaviour-
// preserving decomposition), imported at the top of this file. BRIEF_ICON_COLOR
// is re-exported from there since the readiness-summary chip below reuses its
// tone colours.

// S15#7 readiness aggregate chip: its own icon set (kept distinct from
// CoachBriefCard's BRIEF_ICON card-sized icons) but the SAME tone colours
// (BRIEF_ICON_COLOR, imported above) so the chip and the coaching brief card
// read as one family.
const READINESS_ICON = { go: 'trending-up-outline', caution: 'alert-circle-outline', recover: 'bed-outline' };

// D231 (app layout rework, batch 1, dedupe): the two fixed readiness-chip lines.
// The block-finished chip drops its "Block finished." opening (the main card and
// the Today line say it); the week-complete chip is not shown on the "Week
// complete" main card at all, because its text repeats that card's own title.
const BLOCK_FINISHED_CHIP_LINE = 'Sets stay as light as a recovery week until you choose what comes next.';
const WEEK_COMPLETE_CHIP_LINE = 'Every workout done for this week.';

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // C18 one-time skip: quiet by design. A secondary text action, never a
  // button competing with Start workout.
  skipSessionRow: { alignSelf: 'center', paddingVertical: spacing.xs },
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },

  // (Morning-weight card styles retired with COMP-027 Part B, the weight cell
  //  now lives in TodayStrip.)

  // Continue card
  continueCard: {
    backgroundColor: colors.success,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  continueInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  continueIcon: {
    width: 40, height: 40, borderRadius: radius.xl,
    backgroundColor: withAlpha(colors.background, alpha.soft),
    alignItems: 'center', justifyContent: 'center',
  },
  continueTitle: { ...type.bodyStrong, color: colors.onPrimary },
  continueSub: { ...type.caption, color: withAlpha(colors.onPrimary, alpha.half), marginTop: spacing.xxs },

  // Hero plan card. Restrained: one primary CTA, two discreet text links
  // underneath. Stat goes in the eyebrow line so we don't waste a row on a
  // coloured pill that fights the workout name for attention.
  // D3 (design audit 03): the hero is the screen's ONLY elevated object,
  // surfaceElevated ranks it above every flat surface card in the stack.
  heroCard: {
    gap: spacing.sm,
  },
  // B-5: typography now comes from SectionLabel (tone="muted"); only
  // structural overrides remain local.
  heroEyebrow: {},
  workoutName: {
    fontSize: fontSize.xxl,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    color: colors.textPrimary,
    lineHeight: 30,
  },
  workoutMeta: { fontSize: fontSize.sm, color: colors.textSecondary },
  // F-18: the hero's one body sentence (week-complete state). A
  // sentence, so no line clamp - it wraps and the card grows.
  heroBody: { ...type.bodySm, color: colors.textSecondary },
  mesoBriefChip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs2,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
    borderWidth: 1, borderColor: colors.border,
  },
  mesoBriefText: { fontSize: fontSize.xs, color: colors.textSecondary, fontFamily: fontFamily.medium, fontWeight: fontWeight.medium },
  // B-5/Button adoption: box, fill, radius, padding and label typography now
  // come from the shared <Button> primitive; only the local margin survives.
  primaryBtn: {
    marginTop: spacing.xs,
  },
  // One primary action plus one secondary options door. View, change workout
  // and blank session live in the sheet so the hero keeps a single dominant CTA.
  startWorkoutRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  startBtnSplit: { flex: 1, marginTop: 0 },
  // Button adoption: box/fill/radius/padding now come from <Button
  // variant="secondary">; only the label colour override survives (the
  // shared secondary variant's default fg is textPrimary, this stays the
  // slightly quieter textSecondary it always was).
  workoutOptionsBtn: {},
  workoutOptionsText: { color: colors.textSecondary },

  // No plan, plan-first section
  noPlanSection: { gap: spacing.md },

  // Campaign 22 Phase 2 Stage 2 (§7/§17 R5): "Progress at a glance" removed,
  // absorbed into the last-session row (3-way duplication fix).

  // Campaign 22 Phase 2 Stage 2 (§16/§17 R3, hero merge): CoachBriefCard's
  // card-in-card render becomes one quiet line inline in the hero, no
  // border, no nested surface -- the "card-in-card is eliminated" container
  // target.
  // Block progress card
  // Pro coaching discovery nudge
  coachingNudge: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.edge),
  },
  coachingNudgeLeft: {
    width: 36, height: 36, borderRadius: radius.sm,
    backgroundColor: colors.primaryBg,
    alignItems: 'center', justifyContent: 'center',
  },
  coachingNudgeTitle: {
    ...type.label, color: colors.textPrimary,
  },
  coachingNudgeBody: {
    ...type.captionTight, color: colors.textSecondary,
  },
  coachingNudgeScanSubline: {
    ...type.captionTight, color: colors.textMuted,
  },
  // R9/D70: box/label now come from the shared <Button variant="tertiary">;
  // only the layout margin survives.
  coachingNudgeBtn: {
    marginTop: spacing.xs,
  },

  // Fresh coach review banner. D3 (design audit 03): banners are one slim
  // line above the hero, not card-sized siblings, tighter padding, no
  // extra bottom margin (the content gap carries the rhythm).
  coachBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.primaryBg, borderRadius: radius.md,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.mid),
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.md,
  },
  // COMP-023 trial value banner, grown into the A3 coach ledger card,
  // headline row plus the live threshold rows; matches the banner system.
  // D3: the trial-banner and free-coach-line styles moved to AttentionCard
  // with their JSX (one card class, internal priority recorded there).
  coachBannerLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 },
  coachBannerTitle: { fontSize: fontSize.sm, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.primary, marginBottom: spacing.xxs },
  coachBannerBody: { ...type.bodySm, color: colors.textSecondary },
  deloadBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: withAlpha(colors.primary, alpha.tint), borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.mid),
  },
  deloadBannerLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 },
  deloadBannerTitle: { fontSize: fontSize.sm, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.primary, marginBottom: spacing.xxs },
  deloadBannerBody: { ...type.bodySm, color: colors.textSecondary },

  // B3 lift plateau banner; one line plus tap-through, matches the banner
  // system's tokens (trial-banner top row shape).
  plateauBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.primaryBg, borderRadius: radius.md,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.edge),
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  plateauBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  plateauBannerText: {
    ...type.bodySm,
    flex: 1, fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },

  // S6 activation nudge banner (shares the plateau banner's card shape)
  activationBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.primaryBg, borderRadius: radius.md,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.edge),
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  activationBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  activationBannerTitle: {
    ...type.bodySm, fontWeight: fontWeight.semibold, color: colors.textPrimary,
  },
  activationBannerBody: {
    ...type.bodySm, color: colors.textMuted, marginTop: 2,
  },

  // Nutrition phase sync banner
  phaseBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, alpha.edge),
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  phaseBannerText: {
    ...type.captionTight,
    flex: 1,
    color: colors.textSecondary,
  },
  phaseBannerArrow: {
    paddingLeft: spacing.xs,
  },

  // Quick-start card (empty state fast path)
  quickStartCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.lg,
    borderWidth: 1,
    // D3: tinted edge, not a solid amber border (amber-inflation rule),
    // "Start with a plan" above is the no-plan state's one amber fill.
    borderColor: withAlpha(colors.primary, alpha.edge),
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  quickStartIcon: {
    width: 48,
    height: 48,
    borderRadius: circle(48),
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStartTitle: {
    ...type.bodyStrong,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  quickStartSub: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
});
