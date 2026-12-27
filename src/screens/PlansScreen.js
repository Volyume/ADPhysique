import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import usePendingDeleteIds from '../hooks/usePendingDeleteIds';
import { appAlert } from '../components/AppAlert';
import {
  View, StyleSheet, ScrollView, RefreshControl,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { planHeadingName } from '../lib/planDisplay';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, fontSize, spacing, radius, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import { SkeletonPage, AttentionLine } from '../components/States';
import { SkeletonCard } from '../components/Skeleton';
import Type from '../components/Type';
import { styleLockFromTags } from '../lib/exercise/styleLock';
import { designRole } from '../styles/designRole';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { usePageSide, tabRootContentStyle } from '../components/Page';
import { SegmentBar } from '../components/WorkoutMarks';
import SectionHeader, { SectionLinkFace } from '../components/SectionHeader';
import { ProgrammeOptionsRow, WorkoutSequence } from '../components/train/TrainParts';
import SectionLabel from '../components/SectionLabel';
import { localDayKey, todayLocalKey } from '../lib/dayKey';
import { plural } from '../lib/displayFormat';
import { lastWorkoutRow } from '../lib/home/lastWorkoutRow';
import BlockDecisionPanel from '../components/train/BlockDecisionPanel';
import SwipePanelRow from '../components/train/SwipePanelRow';
import useSessionOptions from '../hooks/useSessionOptions';
import { scheduleSessionDelete, cancelSessionDelete } from '../lib/pendingSessionDelete';
import { buildWorkoutSequence, blockProgress, recentSessionDetail, noPlanWeekLine } from '../lib/trainDisplay';
import { loadCurrentSnapshot, noticeState } from '../lib/routineVersionSnapshot';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import TextField from '../components/TextField';
import ClampedName from '../components/ClampedName';
// D231 (app layout rework, batch 2): the week section Train took over from
// Progress, the Your setup / Plans lists, and the Repeat on the newest session.
import { NavRow, NavGroup } from '../components/NavRow';
import InjuryLines from '../components/InjuryLines';
import SessionIntentSheet from '../components/SessionIntentSheet';
import ChoiceSheet from '../components/ChoiceSheet';
import { weekDifferentOptions, WEEK_DIFFERENT_TITLE } from '../lib/weekIsDifferent';
import { pauseRowAvailable } from '../lib/coachingPause';
import useSessionStart from '../hooks/useSessionStart';
import useRepeatSession from '../hooks/useRepeatSession';
import useTrainWeek from '../hooks/useTrainWeek';
import useCoachingPause from '../hooks/useCoachingPause';
import useInjuryLines from '../hooks/useInjuryLines';
import useReloadOnPull from '../hooks/useReloadOnPull';
import { useRestoringPlan } from '../hooks/useDeviceRestore';
import { sessionSummaryParams } from '../lib/sessionReport';
import PeekMenu from '../components/PeekMenu';
import BottomSheet from '../components/BottomSheet';
import {
  getActivePlan, getAllPlansForUser, getArchivedPlansForUser, getPlanTrainedSpans,
  getWorkoutTemplates, getPlanWorkoutCounts, getAllRoutineExerciseCounts,
  activatePlanWithBlock, getRoutinesForPlan, getRoutineExercisesWithDetails, isAuthoredBlockRunning,
  archivePlan, unarchivePlan, softDeleteRoutine, getActiveBlock,
  getPlanFolders, createPlanFolder, renamePlanFolder, deletePlanFolder, setPlanFolder, getAllExercises,
  getProgrammePlanFacts } from '../lib/database';
import { isAuthoredFacts } from '../lib/library/authored';
// D228 Q4-A: the ONE style-lock rule (PlanUpdateScreen and ProGoalSetupScreen
// read the same module), so a block boundary cannot disagree with them.
import RecoveryChoice from '../components/RecoveryChoice';
import { rollKeepBuilding } from '../lib/keepBuilding';
import { getBlockAdvice, buildNextBlockOptions, applyAdjustEvidence } from '../lib/blockAdvisor';
import { confirmPlanSwitchMidBlock, saidHistoryIsArriving } from '../lib/planSwitch';
import { archivedPlanMeta } from '../lib/archivedPlanMeta';
import { ACTIVATION_MEANING_SENTENCE, blockStartSentenceFor, buildSeedReceipt } from '../lib/blockExplain';
import { generateAndSavePlan } from '../lib/planAutoGen';
// D219 lane C1b: the first open of an active plan the new planner did not build rebuilds it.
import { ensureActivePlanRebuilt } from '../lib/planRebuild';
// CC27 (section 9.6) red-team finding 1: every generateAndSavePlan surface
// runs the capability pre-flight first - never a silent fail-open.
import { capabilityPreflight, offerCapabilityPreflightChoice } from '../lib/capability/preflight';
// D139: "Start with a plan" previews before it generates. prepareStartWithPlan
// owns the capability pre-flight and the READ-ONLY dry run; commitStartWithPlan
// is the real generation, run only after the athlete confirms in
// PlanPreviewSheet (same shared helper and sheet HomeScreen's own no-plan CTA
// uses, so the app's one first-plan route behaves identically everywhere).
import { prepareStartWithPlan, commitStartWithPlan } from '../lib/startWithPlan';
import { prepareStartWithPlanOption, saveChosenProfile } from '../lib/startWithPlan';
import { openCoachingSetup } from '../hooks/useCoachingSetUp';
import { beforeStructureBlockStart, afterStructureBlockStart } from '../lib/structurePlanChange';
import PlanPreviewSheet from '../components/PlanPreviewSheet';
import { navigateCrossTab, navigateInStackOrCrossTab, openLiveWorkout } from '../navigation/navigateCrossTab';
import { commitBlankStart, refuseStartWhileLive } from '../lib/sessionStart';
// D134 (founder 2026-09-03): the Injuries and limitations row's live line.
import { loadCapabilityState } from '../lib/capability/store';
import { howYouTrainSummary } from '../lib/capability/summary';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import { track } from '../lib/telemetry';
import { logError, logInfo } from '../lib/errorLog';
import * as haptics from '../lib/haptics';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { DOT_JOIN, NBSP, joinDot } from '../lib/format';

// Design round 6 (V6-003 / V5-016, 2026-12-20): a saved workout's auto-title ("Barbell Bench Press & Barbell Row (Bent Over)")
// wrapped to leave "Over)" alone on its last line. The bracketed qualifier, and the last two words of a title without one,
// are bound with no-break spaces so the wrap breaks BEFORE the bracket and never strands one word. The spoken name is unchanged.
function balancedTitle(name) {
  const text = String(name ?? '');
  const open = text.lastIndexOf(' (');
  if (open > 0 && text.endsWith(')')) {
    return `${text.slice(0, open)} ${text.slice(open + 1).replace(/ /g, NBSP)}`;
  }
  const last = text.lastIndexOf(' ');
  // A short name is one line and is left whole; only a long one can wrap and strand its last word.
  return last > 0 && text.length > 28 ? `${text.slice(0, last)}${NBSP}${text.slice(last + 1)}` : text;
}

// C6 F8 (D97): per-user, matching every sibling dismissal key - a second
// account on the same device must not inherit the first account's snooze.
const BLOCK_SNOOZE_KEY_FOR = (uid) => `@volyume_block_snooze_${uid ?? 'anon'}`;


// D231 (app layout rework, batch 2): the rows that used to be the "Plan tools" card
// list are two grouped lists now, "Your setup" (Adjust training plan, Injuries &
// limitations) and "Plans" (the plan library, Create your own, Past blocks). Goal
// and calorie/macro changes live in the Coach tab (Update goal and phase /
// Nutrition targets), so the Adjust training plan flow (training-only PlanUpdate)
// never touches nutrition targets.


// The house Undo time (components/Toast.js).
const DELETE_UNDO_MS = 8000;

// A plan row in Previous plans, Archived plans and a folder (LOC-864: hairline rows, the approved list grammar).
// AX-11 LAW: the options control and "Set active" are SIBLINGS of the row's pressable body, never nested in it.
// Props: plan, meta (workout-count string or null), onPress, onLongPress, onOptions, onSetActive (null for archived
// rows: restoring stays inside the archived options sheet), archived (muted name), first (drops the top hairline).
function CompactPlanRow({
  plan, meta, onPress, onLongPress, onOptions, onSetActive, archived = false, first = false,
}) {
  const t = useTheme();
  const name = planHeadingName(plan.name);
  return (
    <View style={[styles.compactRow, first ? styles.compactRowFirst : { borderTopColor: t.colors.borderSubtle }]}>
      <Press label={name} onPress={onPress} onLongPress={onLongPress} style={styles.compactRowPress}>
        <Type role="label" tone={archived ? 'muted' : 'ink'} numberOfLines={2} style={styles.compactRowName}>{name}</Type>
        {meta ? <Type role="detail" tone="muted" numberOfLines={archived ? 2 : 1}>{meta}</Type> : null}
      </Press>
      {onSetActive ? (
        <View style={styles.setActive}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            title="Set active"
            onPress={onSetActive}
            accessibilityLabel={`Set ${name} as active plan`}
          />
        </View>
      ) : null}
      <Press label={archived ? 'Archived plan options' : 'Plan options'} onPress={onOptions} visual={24} style={styles.moreControl}>
        <SectionLinkFace label="Options" />
      </Press>
    </View>
  );
}

// D112 R5 (closes audit T1-12): after a successful generation, the count of
// slots the capability lane blocked. Mirrors PlanUpdateScreen's dry-run
// preview (the model), which is the source of the exact copy this pins.
function capabilityBlockedNote(n) {
  return n === 1
    ? "1 movement clashed with an injury or limitation you have set, so your plan works without it."
    : `${n} movements clashed with your injuries or limitations, so your plan works without them.`;
}

export default function PlansScreen({ navigation, route }) {
  const { paused: coachingPaused, flagged: pauseSet } = useCoachingPause();
  const [weekSheetOpen, setWeekSheetOpen] = useState(false);
  const toast = useToast();
  // Selector-scoped subscription: only re-render when these specific
  // fields change. Without useShallow, the previous `useAppStore()` call
  // subscribed to every store mutation (rest timer ticks, PR queue
  // updates, set saves) which forced a full PlansScreen re-render every
  // second during a workout.
  // R9 (D70): reduceMotion left with the raw folder Modal - BottomSheet
  // owns it now.
  const { user, startWorkout, tier, userProfile, setSessionAdjustments, workoutLive } = useAppStore(useShallow(s => ({
    user: s.user,
    startWorkout: s.startWorkout,
    tier: s.tier,
    userProfile: s.userProfile,
    setSessionAdjustments: s.setSessionAdjustments,
    workoutLive: !!s.activeWorkout,
  })));
  // LOC-1024 (F-405): the one repeat path the whole app shares (the readiness ask, the start, the adjustments).
  const repeatSession = useRepeatSession({ navigation });
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // because this screen renders plan/folder/template lists via .map.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const pageSide = usePageSide();
  // The y of the Manage programme section, so "Switch programme" in the programme options can bring the list into view.
  const manageYRef = useRef(0);
  const [activePlan, setActivePlanData] = useState(null);
  const [myPlansRaw, setMyPlans] = useState([]);
  // A plan archived from its page leaves this list at once (its Undo window is still open) and returns on Undo.
  const pendingIds = usePendingDeleteIds();
  const myPlans = useMemo(() => myPlansRaw.filter(p => !pendingIds.has(p.id)), [myPlansRaw, pendingIds]);
  const pendingSeen = useRef(pendingIds);
  useEffect(() => {
    if (pendingSeen.current === pendingIds) return;
    pendingSeen.current = pendingIds;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIds]);
  // Plan folders (Hevy teardown R1): organise the My plans list. FREE, no Pro gate.
  const [storedFolders, setFolders] = useState([]);
  const [collapsedFolders, setCollapsedFolders] = useState({});
  // Name prompt drives both create and rename. { mode: 'create' | 'rename', folder }.
  const [folderPrompt, setFolderPrompt] = useState(null);
  const [folderName, setFolderName] = useState('');
  const [folderError, setFolderError] = useState(null);
  const [savingFolder, setSavingFolder] = useState(false);
  const [archivedPlans, setArchivedPlans] = useState([]);
  const [archivedExpanded, setArchivedExpanded] = useState(false);
  // When each archived plan was trained from, for its row's second line (archivedPlanMeta).
  const [archivedSpans, setArchivedSpans] = useState({});
  // Campaign 25 (PLANS-SCREEN-SPEC.md §3): the "Previous plans" collapsed
  // section mirrors archivedExpanded's own precedent -- session-scoped,
  // collapsed by default on every mount.
  const [previousExpanded, setPreviousExpanded] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [planWorkoutCounts, setPlanWorkoutCounts] = useState({});
  const [exerciseCounts, setExerciseCounts] = useState({});
  // Workouts whose row says "Updated last time" (routineVersionSnapshot).
  const [updatedIds, setUpdatedIds] = useState(() => new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [blockAdvice, setBlockAdvice] = useState(null);
  // B-1 (F-18): Train's next-workout row reads the SAME programme position
  // Home does, so the two cannot disagree about whether the week's required
  // work is done. False until proved: an unreadable position is not evidence
  // that anything is finished.
  const [weekComplete, setWeekComplete] = useState(false);
  // Stage 8: the finished block's ledger story for the decision card.
  const [ledgerStory, setLedgerStory] = useState(null);
  // C8 Work 1: the adjust-vs-repeat delta preview for the decision card.
  const [adjustPreview, setAdjustPreview] = useState(null);
  // FB-24 (D96): the post-transition receipt, held until the user closes it.
  const [seedReceipt, setSeedReceipt] = useState(null);
  // C16 phase C (completion pass): the next-block review, shown BEFORE the
  // adjusted block is activated. Holds the exercise decisions (with their
  // reasons), the volume changes and the programme verdict.
  const [blockReview, setBlockReview] = useState(null);
  const [preparingReview, setPreparingReview] = useState(false);
  // FB-15 (D96): the active block's id, for the decision card's summary link.
  const [activeBlockId, setActiveBlockId] = useState(null);
  const [blockSnoozed, setBlockSnoozed] = useState(false);
  // A deliberate "Choose next block" (Today, Training blocks) shows the decision over the snooze and opens the chooser.
  const [blockAskedFor, setBlockAskedFor] = useState(false);
  const [openChooser, setOpenChooser] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The training style the active plan was built with (display only); null hides the line.
  useScreenReady('Plans', loaded);
  // D231 (app layout rework, batch 2): Avoided movements is reached inside
  // Injuries and limitations ("Movements you would rather not do"), so this
  // screen no longer reads its count or carries its own row.
  // D134: the live one-line status under the Injuries and limitations row.
  const [hytSummary, setHytSummary] = useState(() => howYouTrainSummary(null));
  // EP-09/P-06 (Codex end-user-polish audit): whether the most recent
  // loadData() attempt failed. Previously the catch block swallowed the
  // exception entirely (`catch (_e) {}`), so a rejected read still landed on
  // `loaded = true` with every plan/folder state left at its initial empty
  // value, and the render below could only ever show "No active plan" -- a
  // load FAILURE painted as a real, confirmed empty account. A failure never
  // resets the plan/folder state that's already on screen (see loadData's
  // catch branch), so a refresh failure preserves whatever was showing.
  const [loadError, setLoadError] = useState(false);
  // D139: "Start with a plan" preview state -- { preview, otherPlansCount }
  // once prepareStartWithPlan resolves, null otherwise (drives the sheet's
  // `visible`). `startingPlan` is the commit's own busy flag.
  const [planPreview, setPlanPreview] = useState(null);
  const [startingPlan, setStartingPlan] = useState(false);
  // Item 3 (D141): true from the EmptyState tap until prepareStartWithPlan
  // resolves (sheet set) or the attempt fails, so the button can show it is
  // doing real work (a DB-backed capability preflight plus a full engine dry
  // run) instead of sitting inert. Reset in `finally` alongside the ref
  // guard below, which stays for the same-render double-entry protection
  // this state cannot provide by itself.
  const [preparingPlan, setPreparingPlan] = useState(false);

  const scrollRef = useRef(null);
  const peekRef = useRef(null);
  // D139: double-tap guard on the preview step (the dry run is real work;
  // the commit step has its own guard via `startingPlan`).
  const startWithPlanRef = useRef(false);
  // Stage 6: re-entry guard for the block restart (the seed build is
  // real work; a re-confirmed alert must never run two activations).
  const restartingRef = useRef(false);
  // Stage 7-8 review #21: monotonic request counter so a stale loadData
  // (two rapid focuses racing across the ledger await) cannot overwrite
  // the newest request's block-end story.
  const ledgerLoadRef = useRef(0);
  // FB-24 (D96): the finished block's ledger record itself, kept so the
  // transition can compose its receipt from the same rationales the
  // decision card showed. loadData() re-runs immediately after the write
  // and clears the story state, so a ref is what survives the reload.
  const ledgerRecordRef = useRef(null);
  useScrollToTop(scrollRef);

  // D231 (batch 2): the week section Train took over from Progress (the plan
  // week's days, the volume strip, Recent sessions) and the always-on Injuries &
  // limitations lines Train took over from Today. Both read on focus.
  const trainWeek = useTrainWeek();
  // Recent sessions' swipe: Edit session and Delete are History's own routes (the hook's confirm and five seconds of Undo).
  const sessionOptions = useSessionOptions({ navigation });
  // A session deleted inside its Undo window leaves this list at once; when the window closes the week is re-read.
  const pendingDeletes = sessionOptions.pendingDeletes;
  const hadPendingDeletes = useRef(false);
  const pendingCount = useRef(0);
  useEffect(() => {
    // A window that closed (or was undone) elsewhere, as an archive from the plan page, leaves a stale list: read it again.
    const closed = pendingDeletes.size < pendingCount.current;
    pendingCount.current = pendingDeletes.size;
    if (closed) loadData();
    if (pendingDeletes.size) { hadPendingDeletes.current = true; return; }
    if (hadPendingDeletes.current) { hadPendingDeletes.current = false; trainWeek.refresh?.(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDeletes]);
  const folders = storedFolders.filter((f) => !pendingDeletes.has(f.id));
  const recentSessions = pendingDeletes.size
    ? trainWeek.recentSessions.filter((w) => !pendingDeletes.has(w.id))
    : trainWeek.recentSessions;
  const injuryLines = useInjuryLines();
  // Repeat on the newest Recent session: the same flow Today's last-session row
  // had. The rows are assembled first (a calm toast names anything left out),
  // then the same readiness sheet asks, then the workout starts.
  // F-296: every Train start (Repeat, the plan's next workout, a saved workout)
  // runs the one start path Today uses (src/lib/sessionStart.js).
  const sessionStart = useSessionStart({
    navigation, userId: user?.id, startWorkout, setSessionAdjustments, toast,
  });

  useEffect(() => {
    return navigation.getParent()?.addListener('tabPress', () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [navigation]);


  useFocusEffect(
    useCallback(() => {
      loadData();
      loadHowYouTrainSummary();
      // Founder brief 2026-10-19 (quick start): consume the one-shot route the
      // start-choice screen left, once, then open it.
      const openRoute = useAppStore.getState().postSetupOpen;
      if (openRoute) {
        useAppStore.getState().setPostSetupOpen(null);
        navigation.navigate(openRoute);
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]),
  );

  /** D134: the Injuries and limitations line, refreshed on every focus so a change made there shows here on the way back. */
  async function loadHowYouTrainSummary() {
    if (!user?.id) { setHytSummary(howYouTrainSummary(null)); return; }
    try {
      const [state, library] = await Promise.all([loadCapabilityState(user.id), getAllExercises().catch(() => [])]);
      setHytSummary(howYouTrainSummary(state, { nameOf: (id) => library.find((e) => e.id === id)?.name ?? null }));
    } catch (_) { setHytSummary(howYouTrainSummary({ baseline: [], episodes: [], history: [], unavailable: true })); }
  }

  // Cloud restore: re-run loadData once pullFromCloud lands so a fresh
  // device sees the plan / template list populate without navigating
  // away and back.
  const cloudSyncVersion = useAppStore(s => s.cloudSyncVersion);
  // Until a new phone's restore has brought the plan, "Choose your plan" would be untrue; it shows as soon as it lands.
  const restoringPlan = useRestoringPlan();
  useReloadOnPull(() => { if (useAppStore.getState().deviceRestore === 'running') loadData(); });
  useEffect(() => {
    if (!user?.id || cloudSyncVersion === 0) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudSyncVersion]);

  // FQ-2 (D96): the block-completion decision reads the real entitlement, so
  // a tier change while this screen is open (a trial starting, an
  // entitlement lapsing mid-session) rebuilds the card rather than leaving
  // one composed for the other tier on screen. First run is the focus load
  // above, not this.
  const tierRef = useRef(tier);
  useEffect(() => {
    if (tierRef.current === tier) return;
    tierRef.current = tier;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier]);

  async function loadData() {
    if (!user?.id) return;
    const req = ++ledgerLoadRef.current;
    try {
      // D219 lane C1b (founder Q1 = A): once per plan, never throws, a failure leaves
      // the plan exactly as it was; a no-op on every later open.
      await ensureActivePlanRebuilt(user.id);
      // "Keep building": the next build week is laid before the block is read.
      await rollKeepBuilding(user.id);
      const [active, all, archived, tmpl, pwc, exc, block, folderRows] = await Promise.all([
        getActivePlan(user.id),
        getAllPlansForUser(user.id),
        getArchivedPlansForUser(user.id),
        getWorkoutTemplates(user.id),
        getPlanWorkoutCounts(),
        getAllRoutineExerciseCounts(),
        getActiveBlock(user.id),
        getPlanFolders(user.id),
      ]);
      // RB-4 (D96, Review B): the req guard used to protect only the ledger
      // story, so a stale pro-tier load resolving after the tier-lapse
      // reload (the FQ-2 effect) could repaint the Pro decision card for a
      // free user. Guard EVERY setter: only the newest request paints.
      if (req !== ledgerLoadRef.current) return;
      setActivePlanData(active || null);
      // FB-15 (D96): the finished block's id, so the decision card can offer
      // the summary that informs the decision.
      setActiveBlockId(block?.id ?? null);
      setMyPlans(all.filter(p => !active || p.id !== active.id));
      setFolders(folderRows || []);
      setArchivedPlans(archived || []);
      // Best-effort: without it an archived row says when it was made.
      Promise.resolve()
        .then(() => getPlanTrainedSpans(user.id, (archived || []).map((p) => p.id)))
        .then((spans) => { if (req === ledgerLoadRef.current) setArchivedSpans(spans || {}); })
        .catch((e) => logError('PlansScreen.archivedSpans', e, { userId: user?.id }));
      setTemplates(tmpl);
      setPlanWorkoutCounts(pwc);
      setExerciseCounts(exc);

      // B-1 (F-18): the same authority handleStartNextWorkout already reads
      // below, read here too so the ROW can say what the button would do.
      // Best-effort: an unreadable position leaves the row as it was.
      let position = null;
      if (active) {
        // eslint-disable-next-line global-require
        const { resolveProgrammePosition, isWeekComplete } = require('../lib/programmePosition');
        position = await resolveProgrammePosition(user.id).catch(() => null);
        if (req !== ledgerLoadRef.current) return;
        setWeekComplete(isWeekComplete(position));
      } else {
        setWeekComplete(false);
      }

      // Which of this screen's workouts were updated by their last session and not started since.
      const rowIds = [...new Set([...(tmpl ?? []).map((r) => r.id), ...(position?.sessions ?? []).map((s) => s.routineId)].filter(Boolean))];
      const updated = await Promise.all(rowIds.map(async (id) => (
        noticeState(await loadCurrentSnapshot(user.id, id)).startLine ? id : null
      )));
      if (req !== ledgerLoadRef.current) return;
      setUpdatedIds(new Set(updated.filter(Boolean)));

      if (block) {
        // FOUNDER DECISION (fully free, no tier split): every account gets
        // adaptive next-block coaching now, so isPro is always true.
        const advice = await getBlockAdvice(user.id, block, userProfile, { isPro: true })
          .catch(() => null);
        // RB-4: re-check after the await; the advice carries the closure's
        // tier, so a stale request must never paint it.
        if (req !== ledgerLoadRef.current) return;
        setBlockAdvice(advice);

        // Stage 8 (§3.6): the block-end story on the decision card. The
        // ledger is computed once (idempotent by version) and its
        // delta-composed rationales render verbatim, plus the
        // user-confirmed longer-recovery proposal when the ledger made
        // one. Best-effort: the card renders without it.
        //
        // Review blocker #3 (Stage 8) gated these rows on the 'adjust'
        // recommendation, because the rationales make forward claims ("the
        // next block starts 1 set higher") that only the adjust button
        // applies. FQ-2 (D96) resolves that differently and correctly: a Pro
        // user is now ALWAYS offered "Continue with adjustments" beside the
        // repeat, so the rows always sit above a button that honours them,
        // and the card states which option they describe (see the framing
        // line in the render). That kills FB-19's core defect -- a block that
        // went well was the one case where the app threw its own ledger away.
        // The rows are the coaching decision's evidence, so they are Pro;
        // the ledger itself stays tier-blind (it is workout evidence, and
        // BlockReflection remains the full reflection for any intent). The
        // longer-recovery line is a user-call proposal, honest under any
        // button, so it renders for all post_recovery cards.
        if (advice?.action === 'post_recovery') {
          try {
            // eslint-disable-next-line global-require
            const { computeAndStoreBlockLedger } = require('../lib/blockLedgerRunner');
            // eslint-disable-next-line global-require
            const { buildLedgerReflectionRows, recoveryProposalLine } = require('../lib/blockExplain');
            const ledger = await computeAndStoreBlockLedger(user.id, block.id, { userProfile, tier });
            // Review #21: this await widens the race window between two
            // rapid focuses; only the newest request may set the story.
            if (req !== ledgerLoadRef.current) return;
            // FB-24: hold the record for the transition receipt.
            ledgerRecordRef.current = ledger;
            const allRows = buildLedgerReflectionRows(ledger);
            // C8 Work 1 (RA6-8/RA6-9): the decision card must show the
            // REAL Repeat-vs-Adjust difference, and the recommendation
            // must be decided by that same evidence rather than by
            // check-in readiness alone. Build the adjust-intent seed
            // ranges the "Continue with adjustments" button would
            // actually use, diff them against what Repeat gives (the
            // block's observed numbers), and keep both the lines and
            // the evidence. FOUNDER DECISION (fully free, no tier split):
            // this IS coaching output, and it runs for everyone now.
            let preview = null;
            try {
              // eslint-disable-next-line global-require
              const { buildSeedRangesForNextBlock } = require('../lib/blockLedgerRunner');
              // eslint-disable-next-line global-require
              const { buildAdjustPreview } = require('../lib/nextBlockPreview');
              const seeded = await buildSeedRangesForNextBlock(user.id, { intent: 'adjust', userProfile, tier });
              if (req !== ledgerLoadRef.current) return;
              preview = buildAdjustPreview({ ranges: seeded?.ranges ?? null, ledger });
            } catch (_) { preview = null; }
            setAdjustPreview(preview);
            setLedgerStory({
              rows: allRows.slice(0, 4),
              // RA-2 (D96, Review A): judged on EVERY entry, not the sliced
              // four. When the whole ledger is INSUFFICIENT_DATA the two
              // options produce the same targets, and the framing line must
              // not describe a difference that does not exist.
              allUnjudged: allRows.length > 0
                && allRows.every((r) => r.classification === 'INSUFFICIENT_DATA'),
              recoveryLine: recoveryProposalLine(ledger),
            });
          } catch (_e) { setLedgerStory(null); setAdjustPreview(null); }
        } else {
          setLedgerStory(null);
          setAdjustPreview(null);
        }

        // Any non-continue advice, heads_up included, respects the 7-day
        // snooze so tapping "Got it" keeps the card dismissed across tab
        // focus instead of reappearing on every visit.
        if (advice && advice.action !== 'continue') {
          const snoozeRaw = await AsyncStorage.getItem(BLOCK_SNOOZE_KEY_FOR(user?.id)).catch(() => null);
          if (snoozeRaw) {
            setBlockSnoozed(Date.now() < parseInt(snoozeRaw, 10));
          } else {
            setBlockSnoozed(false);
          }
        } else {
          setBlockSnoozed(false);
        }
      } else {
        setBlockAdvice(null);
        setBlockSnoozed(false);
      }
      setLoadError(false);
    } catch (_e) {
      // EP-09/P-06: a rejected read here must never read as a genuine "no
      // active plan, no plans, no folders" account state. Nothing above this
      // catch has been reassigned (the whole read is one Promise.all), so
      // whatever plan/folder state was already on screen is untouched;
      // loadError alone flags the failure for the render layer.
      logError('PlansScreen.loadData', _e, { userId: user?.id });
      setLoadError(true);
    } finally {
      setLoaded(true);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([loadData(), trainWeek.refresh()]);
    setRefreshing(false);
  }

  // ── Repeat (D231; LOC-1024, F-405): one repeat path for the whole app, useRepeatSession. ──
  const handleRepeatSession = repeatSession.repeat;

  // ── D139: "Start with a plan", in two steps (same shape as HomeScreen's
  // own no-plan CTA, so the app's one route to a first plan behaves
  // identically wherever it is reached). Step 1 previews: the capability
  // pre-flight and the READ-ONLY dry run live inside prepareStartWithPlan,
  // then the sheet. Nothing is generated, saved or activated here. ──────────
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
          logError('PlansScreen.startWithPlanPreview', new Error(prep.error ?? 'plan_generation_failed'), { userId: user?.id });
          toast.show("Could not start your plan. Please try again.", { variant: 'error', duration: 5000 });
        }
        return;
      }
      setPlanPreview({ preview: prep.preview, otherPlansCount: prep.otherPlansCount });
    } finally {
      startWithPlanRef.current = false;
      setPreparingPlan(false);
    }
  }

  // Owner ruling (LOC-1117 Q1): the one main button on an empty Train opens the list of ways to a first plan.
  // It starts with the plan built from the person's own answers (the D139 preview flow, unchanged), then the library.
  function handleChooseProgramme() {
    haptics.selection();
    peekRef.current?.open({
      title: 'Choose plan',
      items: [
        { icon: 'sparkles-outline', label: 'Plan built from your answers', onPress: handleStartWithPlanPress },
        { icon: 'library-outline', label: 'Plan library', onPress: () => navigation.navigate('PlanLibrary') },
        { icon: 'create-outline', label: 'Create your own', onPress: () => navigation.navigate('ManualBuilder') },
      ],
    });
  }

  // B7: "Do another session" opens the same kind of choice on Train as on Today's secondary link: one of the plan's
  // workouts, a workout built by hand, or a blank one. Nothing is chosen for the person.
  function handleDoAnotherSession() {
    haptics.selection();
    const items = sequence.filter((it) => it.routineId).map((it) => ({
      icon: 'barbell-outline',
      label: it.name,
      onPress: () => navigation.navigate('RoutineDetail', { routineId: it.routineId }),
    }));
    items.push({ icon: 'add-circle-outline', label: 'Build a workout', onPress: () => navigation.navigate('BuildWorkout') });
    items.push({ icon: 'play-outline', label: 'Start a blank workout', onPress: handleStartBlankWorkout });
    peekRef.current?.open({ title: 'Do another workout', items });
  }

  // A3 / B8: Today's "Choose programme" lands here with `chooseProgramme` and opens this same menu, so there is one
  // door and one set of choices. A4: Training blocks' "Choose next block" lands here with `focusBlockDecision` and
  // scrolls to the block decision panel. Both are one-shot: the param is cleared once used.
  const blockYRef = useRef(0);
  const chooseProgrammeParam = route?.params?.chooseProgramme;
  const focusBlockParam = route?.params?.focusBlockDecision;
  useEffect(() => {
    if (!chooseProgrammeParam || !loaded) return;
    navigation.setParams?.({ chooseProgramme: undefined });
    if (!activePlan) handleChooseProgramme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chooseProgrammeParam, loaded]);
  useEffect(() => {
    if (!focusBlockParam || !loaded) return undefined;
    navigation.setParams?.({ focusBlockDecision: undefined });
    setBlockAskedFor(true);
    setOpenChooser(true);
    const timer = setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, blockYRef.current - spacing.md), animated: true }), 50);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusBlockParam, loaded]);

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
        logError('PlansScreen.planOption', new Error(prep.error ?? prep.reason ?? 'plan_generation_failed'), { userId: user?.id });
        toast.show("Could not start your plan. Please try again.", { variant: 'error', duration: 5000 });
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
        .catch((e) => logError('PlansScreen.saveChosenProfile', e, { userId: user?.id }));
      setPlanPreview(null);
      await loadData();
      // D112 R5 (closes audit T1-12): every generation entry reveals
      // capability effects.
      if (result.capabilityBlockedCount > 0) {
        toast.show(capabilityBlockedNote(result.capabilityBlockedCount), { variant: 'info', duration: 5000 });
      }
    } else {
      logError('PlansScreen.startWithPlan', new Error(result.error ?? 'plan_generation_failed'), { userId: user?.id });
      toast.show("Could not start your plan. Please try again.", { variant: 'error', duration: 5000 });
    }
  }

  // Stage 1 seam (2026-08-09, blueprint §3.5): `intent` is the advisor
  // recommendation the user tapped ('repeat' | 'adjust' |
  // 'consider_rebuild'). Stage 6 branches here to build the Block Ledger
  // ('repeat' = carry-over forced to true repeat, 'adjust' = full ledger)
  // and passes it through activatePlanWithBlock's { ledger } option;
  // until then ledger stays null and the intent is recorded for
  // observability so the seam is live, not decorative.
  async function handleRestartPlan(intent = null) {
    if (!activePlan) return;
    // FOUNDER DECISION (fully free, no tier split): the adjusted path's
    // second entitlement lock (FQ-2, D96) is retired -- every account can
    // reach the adaptive seed now.
    // RB-3 (D96, Review B): the guard is at the TOP, before anything is
    // shown. appAlert is a queue, so two same-frame taps on the two decision
    // buttons used to queue two confirms.
    if (restartingRef.current) return;
    restartingRef.current = true;
    // D139 item 9: funnel telemetry, the block decision by intent. Fired the
    // moment the athlete picks an option, independent of the review/confirm
    // that follows -- counts and enums only, fire-and-forget.
    if (user?.id) track(user.id, 'block_decision', { intent }).catch(() => {});
    // A new phone still being restored: the next block is sized from past ones, so it waits for them.
    if (await saidHistoryIsArriving(user?.id)) { restartingRef.current = false; return; }

    // Register D227 (spec B2): an AUTHORED plan's next block is the plan's own
    // (Growth from the level reached, then a reduction week), whichever option
    // was tapped: no generator review, nothing about its exercises changes. It
    // goes through the literal confirm below, worded for it.
    const authoredPlan = isAuthoredFacts(await getProgrammePlanFacts(activePlan.id).catch(() => null));

    // C16 phase C (completion pass): "Continue with adjustments" now REVIEWS
    // before it acts. It gathers what the next block would actually be -
    // the volume the ledger resolved AND the exercise decisions continuity
    // would make - and shows both before anything is written. The previous
    // behaviour reactivated the same programme and applied volume only, so
    // the whole longitudinal engine reached the user as a single sentence
    // on a card and no exercise it judged was ever changed.
    if (intent === 'adjust') {
      // D227: an authored plan skips the review and takes the literal confirm.
      if (!authoredPlan) {
        try {
          await openNextBlockReview();
        } catch (e) {
          logError('PlansScreen.openNextBlockReview', e, { userId: user?.id, planId: activePlan?.id });
          toast.show("Could not prepare your next block. Please try again.", { variant: 'error' });
          restartingRef.current = false;
        }
        return;
      }
    }

    // REPEAT MEANS REPEAT. Everything below is the literal path: the same
    // programme, the same workouts, the same targets. It never calls the
    // review, never runs the generator and never reaches the refine branch
    // of runBlockActivation - `refine` is hard-coded false here rather than
    // derived, so no future edit can make an elective refinement arrive
    // through a button whose alert promises the opposite.
    appAlert(
      'Run this plan again?',
      authoredPlan
        ? 'A new 8-week block starts today with the same workouts: 7 Growth weeks carrying on from the level you reached, then a recovery week.'
        : "A new training block starts today with the same workouts and the same set targets as last time.",
      [
        { text: 'Cancel', style: 'cancel', onPress: () => { restartingRef.current = false; } },
        {
          text: 'Start new block',
          onPress: async () => {
            try {
              logInfo('PlansScreen.blockRestart', `intent=${intent}`);
              await runBlockActivation({ intent, refine: false });
              // CC33 D112 R1a (closes audit T1-11): REPEAT MEANS REPEAT
              // stands - the block just started is the literal same
              // programme. But a plan whose rows now sit outside the
              // user's BASELINE rules is never re-served in silence: the
              // same rewrite proposal a new baseline rule fires is
              // OFFERED here, after activation, and declining keeps the
              // plan with its quiet markers. Best-effort: the offer can
              // never fail the restart.
              try {
                // eslint-disable-next-line global-require
                const { computeCapabilityPlanRewrite, applyCapabilityPlanRewrite } = require('../lib/sessionEffective');
                const rw = await computeCapabilityPlanRewrite(user.id, {});
                if (rw.lines.length && rw.substitutable > 0) {
                  const n = rw.lines.length;
                  const plural = n === 1 ? '' : 's';
                  appAlert(
                    'Update this plan to match your limitations?',
                    `${n} exercise${plural} in it ${n === 1 ? "clashes with an injury or limitation you have set" : 'clash with your injuries or limitations'}. Volyume can swap ${n === 1 ? 'it' : 'them'} for movements that fit. Your history is not rewritten.`,
                    [
                      // Round 8 (R8-3): the F-1 no-op wording here too -
                      // this cancel writes nothing, and in the
                      // capability lane 'Not now' is the word that
                      // DECLINES (HowYouTrainScreen's apply proposal).
                      // One phrase per meaning, on every screen.
                      { text: 'Leave it as it is', style: 'cancel' },
                      {
                        text: 'Update my plan',
                        onPress: async () => {
                          const res = await applyCapabilityPlanRewrite(user.id, rw.lines);
                          if (res.applied > 0) toast.show(`Updated. ${res.applied} exercise${res.applied === 1 ? '' : 's'} swapped to fit your limitations.`);
                        },
                      },
                    ],
                  );
                }
              } catch (_e) { /* the offer is additive; the restart already stands */ }
            } catch (e) {
              logError('PlansScreen.handleRestartPlan', e, { userId: user?.id, planId: activePlan?.id, intent });
              toast.show("Could not restart your plan. Please try again.", { variant: 'error' });
            } finally {
              restartingRef.current = false;
            }
          },
        },
      ],
    );
  }

  /**
   * Build the next-block review and open it.
   *
   * Everything shown is what the confirm would ACTUALLY do:
   *   - the volume half comes from the same `buildSeedRangesForNextBlock`
   *     the activation passes as its ledger;
   *   - the exercise half comes from a DRY RUN of the same generator the
   *     confirm runs, so the stays/changes/why list is the decision record
   *     the commit will act on rather than a parallel description of it.
   */
  async function openNextBlockReview() {
    // eslint-disable-next-line global-require
    const { buildSeedRangesForNextBlock } = require('../lib/blockLedgerRunner');
    // eslint-disable-next-line global-require
    const { generatePlanDryRun } = require('../lib/planAutoGen');
    // eslint-disable-next-line global-require
    const { buildChangeReceipt } = require('../lib/planRationale');

    // D228 Q4-A: a library style plan (kettlebell, circuit, band) keeps its
    // own workouts at the block boundary. The generator builds from gym,
    // dumbbell, home and bodyweight kit only, so a dry run here would preview
    // a different kind of plan than the one the person is on. Read the tag
    // exactly as PlanUpdateScreen does (styleLockFromTags over the active
    // plan's tags); the review then shows the set targets alone, with the
    // existing "Your workouts stay exactly as they are" line.
    const styleLock = styleLockFromTags(activePlan?.tags);

    setPreparingReview(true);
    try {
      const seedRanges = await buildSeedRangesForNextBlock(user.id, {
        intent: 'adjust', userProfile, tier,
      }).catch(() => null);
      const programmeProposal = styleLock ? null : (blockAdvice?.programmeReview ?? null);
      const dry = styleLock
        ? null
        : await generatePlanDryRun(user.id, userProfile, {
          continuityProposal: programmeProposal,
        }).catch(() => null);
      const decisions = dry?.ok ? (dry.continuity?.decisions ?? []) : [];
      const receipt = decisions.length ? buildChangeReceipt(decisions) : null;
      // Only a genuine exercise change earns a rebuilt programme. When the
      // decisions are all retentions, confirming reactivates the plan the
      // user already has: "if only volume changes are justified, do NOT
      // create needless exercise churn".
      // Round 5 (R5-1): an incumbent no longer in the rebuilt plan IS an
      // exercise change - without it in this count a drop-only rebuild
      // took the reactivation path, so the receipt's "No longer in your
      // plan" section described a drop the confirm would never make.
      const exerciseChanges = receipt
        ? receipt.changes.length + receipt.added.length + receipt.noLongerIn.length
        : 0;
      const prescriptionChanges = receipt?.prescriptionCount ?? 0;
      setBlockReview({
        seedRanges,
        programmeProposal,
        receipt,
        exerciseChanges,
        prescriptionChanges,
        volume: buildSeedReceipt({ ranges: seedRanges?.ranges, ledger: ledgerRecordRef.current }),
        verdictCopy: styleLock ? null : (blockAdvice?.programmeReview?.copy ?? null),
        dryFailed: styleLock ? false : !dry?.ok,
      });
    } finally {
      setPreparingReview(false);
    }
  }

  /**
   * The one activation path for a block boundary.
   *
   * `refine` decides whether the next block is a rebuilt programme or the
   * same one reactivated. It is passed explicitly by each caller rather
   * than inferred, so the Repeat route cannot acquire a refinement by a
   * change somewhere else in this file.
   */
  async function runBlockActivation({ intent, refine, review = null, fromStart = false }) {
    // eslint-disable-next-line global-require
    const { buildSeedRangesForNextBlock, recordSeedOutcome } = require('../lib/blockLedgerRunner');
    // FOUNDER DECISION (fully free, no tier split): only the 'adjust' option
    // applies the full ledger, now with no entitlement to check; everything
    // else is a true repeat.
    const seedIntent = intent === 'adjust' ? 'adjust' : 'repeat';
    // REPEAT MEANS REPEAT, enforced here and not only at the call site: a
    // repeat intent may never rebuild the programme, whatever it was asked
    // for. This is the assertion the epoch module's own header promised.
    // Register D227 (spec B2, F1): an AUTHORED plan is never rebuilt by the
    // generator at a block boundary: its next block is the same plan, and
    // activatePlanWithBlock starts that plan's own next block.
    const authoredPlan = isAuthoredFacts(await getProgrammePlanFacts(activePlan.id).catch(() => null));
    // D228 Q4-A: a library style plan (kettlebell, circuit, band) is never
    // rebuilt by the generator at a block boundary either. With the structure
    // engine on, generateAndSavePlan routes a style-tagged plan to the legacy
    // generator and saves it with its tags null, so the rebuilt plan loses its
    // style. The next block is the same plan, reactivated with its own
    // workouts, exactly as an authored plan's is. Defence in depth: the review
    // above never asks for a rebuild of it, so refine is false.
    const styleLock = styleLockFromTags(activePlan?.tags);
    const mayRefine = refine === true && seedIntent === 'adjust' && !authoredPlan && !styleLock;
    // fromStart: the plan's own starting targets, so no prior-block ledger.
    const seedRanges = fromStart ? null : review?.seedRanges ?? blockReview?.seedRanges ?? await buildSeedRangesForNextBlock(user.id, {
      intent: seedIntent, userProfile, tier,
    }).catch(() => null);

    if (mayRefine) {
      // The refined next programme, built by the REAL generator, so it
      // carries division intent, movement roles, equipment, session length,
      // exclusions and continuity exactly as a rebuild does. The finished
      // block's own programme is left intact and archived, so what the user
      // actually trained stays true in their history.
      // CC27 (section 9.6) red-team finding 1: the refinement is a real
      // generator run, so the capability pre-flight gates it like every
      // other generation surface. Holding falls into the literal
      // reactivation below: the user keeps their current workouts and no
      // new suggestions are generated on unknown capability state.
      const preflight = await capabilityPreflight(user.id);
      const goAhead = preflight.proceed || await new Promise((resolve) => {
        offerCapabilityPreflightChoice({
          onHold: () => resolve(false),
          onContinue: () => resolve(true),
        });
      });
      const result = !goAhead
        ? { ok: false, error: 'capability_preflight_hold' }
        : await generateAndSavePlan(user.id, userProfile, {
          ledger: seedRanges,
          allowLearnedCarry: true,
          continuityProposal: review?.programmeProposal ?? blockReview?.programmeProposal ?? null,
          telemetryTrigger: 'rebuild',
        });
      if (!result?.ok) {
        // The refinement failed (or the user held it at the pre-flight).
        // Fall back to the literal reactivation the user would otherwise
        // have had rather than leaving them with no new block at all, and
        // say so. A hold is a user choice, not an error, so it skips the
        // error log.
        if (result?.error !== 'capability_preflight_hold') {
          logError('PlansScreen.refineNextBlock', result?.error ?? 'unknown', { userId: user?.id });
        }
        // D222 phase 7 (R79): a structure plan's next block starts a fresh ladder.
        const structurePlan = await beforeStructureBlockStart(activePlan.id)
          .catch((e) => { logError('PlansScreen.structureNextBlock', e, { userId: user?.id }); return false; });
        await activatePlanWithBlock(user.id, activePlan.id, planHeadingName(activePlan.name), {
          ledger: seedRanges, allowLearnedCarry: true,
        });
        if (structurePlan) {
          await afterStructureBlockStart(activePlan.id)
            .catch((e) => logError('PlansScreen.structureNextBlockRows', e, { userId: user?.id }));
        }
        toast.show('Your next block started with your current workouts', { variant: 'warning' });
      } else if (result.capabilityBlockedCount > 0) {
        // D112 R5 (closes audit T1-12): every generation entry reveals
        // capability effects.
        toast.show(capabilityBlockedNote(result.capabilityBlockedCount), { variant: 'info', duration: 5000 });
      }
    } else {
      // Review D5: on a repeat intent the activation must never reach for
      // the learned carry if the seed build failed.
      // D222 phase 7 (R79): a structure plan's next block starts a fresh
      // ladder from each exercise's peak, and its rows follow the ladder.
      const structurePlan = await beforeStructureBlockStart(activePlan.id)
        .catch((e) => { logError('PlansScreen.structureNextBlock', e, { userId: user?.id }); return false; });
      await activatePlanWithBlock(user.id, activePlan.id, planHeadingName(activePlan.name), {
        ledger: seedRanges,
        allowLearnedCarry: seedIntent !== 'repeat',
        fromStart,
      });
      if (structurePlan) {
        await afterStructureBlockStart(activePlan.id)
          .catch((e) => logError('PlansScreen.structureNextBlockRows', e, { userId: user?.id }));
      }
      // D228 Q4-A: a rebuild was asked for but the plan's style withheld it.
      // Same words the refine fallback above uses, so the person is told the
      // plain outcome. The review never asks for one on a style plan, so this
      // is only reached by a future caller that passes refine for it.
      if (refine === true && seedIntent === 'adjust' && styleLock) {
        toast.show('Your next block started with your current workouts', { variant: 'warning' });
      }
    }

    if (seedRanges?.sourceMesocycleId) {
      recordSeedOutcome(user.id, seedRanges.sourceMesocycleId, {
        intent: seedIntent, ranges: seedRanges.ranges,
      }).catch(() => {});
    }
    const receipt = seedIntent === 'adjust'
      ? buildSeedReceipt({ ranges: seedRanges?.ranges, ledger: ledgerRecordRef.current })
      : null;
    await AsyncStorage.removeItem(BLOCK_SNOOZE_KEY_FOR(user?.id)).catch(() => {});
    await loadData();
    if (receipt && (receipt.changed.length > 0 || receipt.held > 0)) {
      setSeedReceipt(receipt);
    }
  }

  /** Confirm the reviewed next block. */
  async function confirmNextBlockReview() {
    const reviewed = blockReview;
    const refine = ((reviewed?.exerciseChanges ?? 0) + (reviewed?.prescriptionChanges ?? 0)) > 0;
    setBlockReview(null);
    try {
      logInfo('PlansScreen.blockRestart', `intent=adjust refine=${refine}`);
      await runBlockActivation({ intent: 'adjust', refine, review: reviewed });
    } catch (e) {
      logError('PlansScreen.handleRestartPlan', e, { userId: user?.id, planId: activePlan?.id, intent: 'adjust' });
      toast.show("Could not restart your plan. Please try again.", { variant: 'error' });
    } finally {
      restartingRef.current = false;
    }
  }

  async function handleSnoozeBlock() {
    const snoozeUntil = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem(BLOCK_SNOOZE_KEY_FOR(user?.id), String(snoozeUntil)).catch(() => {});
    setBlockSnoozed(true);
    setBlockAskedFor(false);
  }

  async function handleStartNextWorkout(plan) {
    try {
      const routines = await getRoutinesForPlan(plan.id);
      if (routines.length === 0) {
        toast.show('This plan has no workouts yet', { variant: 'warning' });
        return;
      }
      // C18 BLOCK PROGRESSION: the same authority Home and Train read, so
      // starting from Plans cannot open a different workout from the one Home
      // says is next. The retired `nextWorkoutIndex` is not consulted.
      // eslint-disable-next-line global-require
      const { resolveProgrammePosition } = require('../lib/programmePosition');
      const position = await resolveProgrammePosition(user.id).catch(() => null);
      const next = position?.nextSession ?? null;
      const idx = next
        ? Math.max(0, routines.findIndex((r) => r.id === next.routineId))
        : 0;
      const routine = routines[idx];
      const withExercises = await getRoutineExercisesWithDetails(routine.id);
      const initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
        exercise, routineExercise, sets: [],
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      await sessionStart.begin({
        routineId: routine.id,
        initialExercises,
        routineName: routine.name,
        mesocycleWeekId: position?.activeWeekId,
      });
    } catch (e) {
      logError('PlansScreen.handleStartNextWorkout', e, { userId: user?.id, planId: plan?.id });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  // "Start a blank workout" under Start workout: the blank session Today's no-programme card starts (no routine, no
  // readiness ask), through the same one-live-logger rule every Train start obeys (sessionStart.begin).
  const startingBlankRef = useRef(false);
  async function handleStartBlankWorkout() {
    if (!user?.id || startingBlankRef.current) return;
    if (refuseStartWhileLive({
      activeWorkout: useAppStore.getState().activeWorkout,
      alert: appAlert,
      openLive: () => openLiveWorkout(navigation),
    })) return;
    startingBlankRef.current = true;
    try {
      await commitBlankStart({
        userId: user.id,
        startWorkout,
        openLogger: () => navigateInStackOrCrossTab(navigation, 'HomeTab', 'ActiveWorkout', { pickFirst: true }),
      });
    } catch (e) {
      logError('PlansScreen.handleStartBlankWorkout', e, { userId: user?.id });
      toast.show('Could not start that workout. Please try again.', { variant: 'error' });
    } finally {
      startingBlankRef.current = false;
    }
  }

  async function handleSetActive(plan) {
    // C5-P10-01 / C5-P10-08 (D96): "Set as active" was a bare verb. It
    // creates a training block, so it says so before it runs, in the same
    // wording every other activation entry point uses, free and Pro alike.
    // Only on a FIRST activation: once a plan is active, switching already
    // has its own explanation (confirmPlanSwitchMidBlock names the block it
    // restarts), and two dialogues in a row would be the noise Campaign 5
    // is removing. In week 1 that confirm passes silently by design, which
    // is why a first-time user could never be told.
    // RB-3 (D96, Review B): this path had no entry guard at all, and once a
    // plan is active the confirm above it is skipped, so two taps ran two
    // activations back to back. Same ref as the block restart, so the two
    // activation paths also exclude each other.
    if (restartingRef.current) return;
    restartingRef.current = true;
    try {
      // Register D227 lane B (H7, review fix 5): this plan's own running block is kept.
      // Checked BEFORE the activation confirmation: when it holds, only the plain
      // message shows, never "Make this your active plan?".
      if (await isAuthoredBlockRunning(user.id, plan.id)) {
        toast.show('This plan is already active and its block carries on.', { variant: 'info' });
        return;
      }
      // D139: planSwitch now shows this same dialogue itself whenever a block
      // exists (week 1 included), so this local copy is only for the truly
      // first activation with no block at all; otherwise two identical
      // dialogues would run back to back.
      if (!activePlan && !blockAdvice?.blockStatus) {
        const confirmed = await new Promise((resolve) => {
          appAlert(
            'Make this your active plan?',
            `${blockStartSentenceFor(plan)} ${ACTIVATION_MEANING_SENTENCE}`,
            [
              { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Set as active', onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
          );
        });
        if (!confirmed) return;
      }
      const ok = await confirmPlanSwitchMidBlock(user.id, {
        newPlanName: planHeadingName(plan.name), blockSentence: blockStartSentenceFor(plan),
      });
      if (!ok) return;
      await activatePlanWithBlock(user.id, plan.id, planHeadingName(plan.name));
      await loadData();
      // C5-P10-05 (D96): the same success confirmation the other activation
      // paths give; this one used to toast on failure only.
      toast.show(`"${planHeadingName(plan.name)}" is now your active plan`, { variant: 'success' });
    } catch (e) {
      logError('PlansScreen.handleSetActive', e, { userId: user?.id, planId: plan?.id });
      toast.show("Could not set your active plan. Please try again.", { variant: 'error' });
    } finally {
      restartingRef.current = false;
    }
  }

  function toggleFolder(folderId) {
    // R9 (D70): folder expand/collapse joins the app's haptic vocabulary.
    haptics.selection();
    setCollapsedFolders(prev => ({ ...prev, [folderId]: !prev[folderId] }));
  }

  function openRenameFolder(folder) {
    setFolderName(folder.name);
    setFolderPrompt({ mode: 'rename', folder });
  }

  useEffect(() => { setFolderError(null); }, [folderPrompt]);

  async function handleSaveFolder() {
    const name = folderName.trim();
    if (!name || savingFolder) return;
    // Block a duplicate name (case-insensitive). On rename the folder may keep
    // its own name; only a *different* folder sharing the name is a clash.
    const editingId = folderPrompt?.mode === 'rename' ? folderPrompt.folder?.id : null;
    const clash = folders.some(
      f => f.id !== editingId && (f.name || '').trim().toLowerCase() === name.toLowerCase(),
    );
    if (clash) {
      setFolderError('A folder with that name already exists');
      return;
    }
    setSavingFolder(true);
    try {
      if (folderPrompt?.mode === 'rename' && folderPrompt.folder) {
        await renamePlanFolder(folderPrompt.folder.id, name);
      } else {
        await createPlanFolder(user.id, name);
      }
      setFolderPrompt(null);
      setFolderName('');
      await loadData();
    } catch (e) {
      logError('PlansScreen.handleSaveFolder', e, { userId: user?.id });
      toast.show("Could not save the folder. Please try again.", { variant: 'error' });
    } finally {
      setSavingFolder(false);
    }
  }

  // Undo, not a confirm: the folder leaves the page at once and is deleted when the Undo window closes.
  function handleDeleteFolder(folder) {
    scheduleSessionDelete(folder.id, async () => {
      try {
        await deletePlanFolder(folder.id);
        await loadData();
      } catch (e) {
        logError('PlansScreen.handleDeleteFolder', e, { userId: user?.id, folderId: folder?.id });
        toast.show("Could not delete the folder. Please try again.", { variant: 'error' });
      }
    }, DELETE_UNDO_MS);
    toast.show('Folder deleted. Its plans are kept in My plans.', {
      variant: 'undo',
      duration: DELETE_UNDO_MS,
      action: { label: 'Undo', onPress: () => cancelSessionDelete(folder.id) },
    });
  }

  function handleFolderOptions(folder) {
    // R9 (D70): every peek-menu-opening tap ticks selection().
    haptics.selection();
    peekRef.current?.open({
      title: folder.name,
      items: [
        { icon: 'create-outline', label: 'Rename folder', onPress: () => openRenameFolder(folder) },
        {
          icon: 'trash-outline', label: 'Delete folder', destructive: true,
          onPress: () => handleDeleteFolder(folder),
        },
      ],
    });
  }

  async function handleMovePlanToFolder(plan, folderId) {
    try {
      await setPlanFolder(plan.id, folderId);
      await loadData();
    } catch (e) {
      logError('PlansScreen.handleMovePlanToFolder', e, { userId: user?.id, planId: plan?.id });
      toast.show("Could not move your plan. Please try again.", { variant: 'error' });
    }
  }

  // "Move to folder" peek: lists every folder plus "No folder" to unfile.
  function handleMovePlanOptions(plan) {
    const items = folders.map(f => ({
      icon: plan.folderId === f.id ? 'checkmark-circle-outline' : 'folder-outline',
      label: f.name,
      onPress: () => handleMovePlanToFolder(plan, f.id),
    }));
    items.push({
      icon: plan.folderId == null ? 'checkmark-circle-outline' : 'remove-circle-outline',
      label: 'No folder',
      onPress: () => handleMovePlanToFolder(plan, null),
    });
    peekRef.current?.open({ title: `Move ${planHeadingName(plan.name)}`, items });
  }

  // "Start this plan again" (founder 2026-10-17): available at any time from
  // the active plan's options. A new block of the same plan at week 1 from the
  // plan's own starting targets (an authored plan's authored week 1). The
  // existing workouts stay in history; the literal repeat path, no generator.
  function handleStartPlanAgain() {
    if (!activePlan || restartingRef.current) return;
    restartingRef.current = true;
    appAlert(
      'Start this plan again?',
      'Your plan starts fresh from week 1 today. Your logged workouts stay in your history.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => { restartingRef.current = false; } },
        {
          text: 'Start again',
          onPress: async () => {
            try {
              logInfo('PlansScreen.blockRestart', 'intent=repeat fromStart=true');
              await runBlockActivation({ intent: 'repeat', refine: false, fromStart: true });
            } catch (e) {
              logError('PlansScreen.handleStartPlanAgain', e, { userId: user?.id, planId: activePlan?.id });
              toast.show("Could not restart your plan. Please try again.", { variant: 'error' });
            } finally {
              restartingRef.current = false;
            }
          },
        },
      ],
    );
  }

  function handleSwitchProgramme() {
    if (myPlans.length === 0) { navigation.navigate('PlanLibrary'); return; }
    setPreviousExpanded(true);
    setTimeout(() => scrollRef.current?.scrollTo({ y: manageYRef.current, animated: true }), 0);
  }

  async function handlePlanOptions(plan) {
    // R9 (D70): every peek-menu-opening tap ticks selection().
    haptics.selection();
    const isActiveForUser = activePlan?.id === plan.id;
    // FOUNDER DECISION (fully free, no tier split): every account keeps an
    // always-active plan as part of Precision Coaching now, so nobody gets
    // the Duplicate action (it applied to Free only). Archiving inactive
    // plans stays available, with restore from the Archived section.
    const items = [
      {
        icon: 'eye-outline',
        label: isActiveForUser ? 'View full plan' : 'View plan',
        onPress: () => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false }),
      },
    ];
    if (isActiveForUser) {
      items.push({
        icon: 'options-outline',
        label: 'Adjust training plan',
        onPress: () => navigation.navigate('PlanUpdate'),
      });
      // F-153: switching back to a previous plan was buried three collapsed groups down. It is one tap from the
      // programme's own menu now: it opens the previous plans in place, or the library when there are none.
      items.push({
        icon: 'swap-horizontal-outline',
        label: 'Switch plan',
        onPress: handleSwitchProgramme,
      });
    } else {
      items.push({
        icon: 'play-circle-outline',
        label: 'Set active',
        onPress: () => handleSetActive(plan),
      });
    }
    items.push({
      icon: 'folder-outline',
      label: plan.folderId ? 'Move to another folder' : 'Move to folder',
      onPress: () => handleMovePlanOptions(plan),
    });
    if (isActiveForUser) {
      items.push({
        icon: 'refresh-outline',
        label: 'Start this plan again',
        onPress: handleStartPlanAgain,
      });
    }
    if (!isActiveForUser) {
      items.push({
        icon: 'archive-outline',
        label: 'Archive plan',
        destructive: true,
        // R9 (D70): archiving is reversible by its own copy (the Archived section restores it), so per the house
        // rule it commits immediately with an undo toast instead of a blocking confirm.
        onPress: async () => {
          try {
            await archivePlan(plan.id);
          } catch (e) {
            logError('PlansScreen.archivePlan', e, { userId: user?.id, planId: plan?.id });
            toast.show('Could not archive that plan. Please try again.', { variant: 'error' });
            await loadData();
            return;
          }
          await loadData();
          toast.show(`${planHeadingName(plan.name)} archived. Workout history stays intact.`, {
            variant: 'undo',
            action: {
              label: 'Undo',
              onPress: async () => {
                try { await unarchivePlan(plan.id); } catch (e) {
                  logError('PlansScreen.undoArchivePlan', e, { userId: user?.id, planId: plan?.id });
                  toast.show('Could not restore that plan. Please try again.', { variant: 'error' });
                }
                await loadData();
              },
            },
          });
        },
      });
    }
    peekRef.current?.open({ title: planHeadingName(plan.name), items });
  }

  function handleArchivedPlanOptions(plan) {
    // R9 (D70): every peek-menu-opening tap ticks selection().
    haptics.selection();
    const items = [
      {
        icon: 'eye-outline',
        label: 'View plan',
        onPress: () => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false }),
      },
      {
        icon: 'arrow-undo-outline',
        label: 'Restore plan',
        onPress: async () => {
          try { await unarchivePlan(plan.id); } catch (e) {
            logError('PlansScreen.restorePlan', e, { userId: user?.id, planId: plan?.id });
            toast.show('Could not restore that plan. Please try again.', { variant: 'error' });
          }
          await loadData();
        },
      },
    ];
    peekRef.current?.open({ title: planHeadingName(plan.name), items });
  }

  // The one delete route for a saved workout: the Options menu and the row's swipe both run it. Undo, not a confirm.
  function confirmDeleteTemplate(routine) {
    scheduleSessionDelete(routine.id, async () => {
      try {
        await softDeleteRoutine(routine.id);
        await loadData();
      } catch (e) {
        logError('PlansScreen.handleDeleteRoutine', e, { userId: user?.id, routineId: routine?.id });
        toast.show("Could not delete that workout. Please try again.", { variant: 'error' });
      }
    }, DELETE_UNDO_MS);
    toast.show('Saved workout deleted.', {
      variant: 'undo',
      duration: DELETE_UNDO_MS,
      action: { label: 'Undo', onPress: () => cancelSessionDelete(routine.id) },
    });
  }

  // The saved workout's options open the app's own sheet, as the plan options do (one idiom on Train).
  function handleTemplateOptions(routine) {
    haptics.selection();
    peekRef.current?.open({
      title: routine.name,
      items: [
        { icon: 'play-outline', label: 'Start workout', onPress: () => handleStartTemplate(routine) },
        { icon: 'trash-outline', label: 'Delete workout', destructive: true, onPress: () => confirmDeleteTemplate(routine) },
      ],
    });
  }

  async function handleStartTemplate(routine) {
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
      logError('PlansScreen.handleStartTemplate', e, { userId: user?.id, routineId: routine?.id });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  // D231 (batch 2): when the plans could not be read and there is no plan on
  // screen, nothing here can say whether a plan week exists, so the week items
  // (the no-plan count, the strip) wait for the retry like the rest.
  const planUnknown = loadError && !activePlan;

  // Lane F6 (N-027): no block advice while coaching is paused (the plan itself, and choosing a new plan by hand, are untouched).
  const showBlockCard = blockAdvice && activePlan &&
    blockAdvice.action !== 'continue' &&
    (!blockSnoozed || blockAskedFor) && !coachingPaused;

  // FB-04 (D96): exactly the week the advisor's dead 'continue' body is a
  // real warning -- the last accumulation week, with the recovery week next.
  // Founder order, 26 Dec 2026: that line now carries the choice (recoveryChoice), here and in every added build week.
  const recoveryChoiceShown = blockAdvice?.action === 'continue' && !coachingPaused ? (blockAdvice.recoveryChoice ?? null) : null;
  const showPeakWeekNote = blockAdvice?.action === 'continue'
    && !coachingPaused && !recoveryChoiceShown
    && blockAdvice.blockStatus
    && (blockAdvice.blockStatus.recoveryWeek - blockAdvice.blockStatus.currentWeek) === 1;

  // FQ-2 (D96): the block-completion decision. The two options are constants
  // of this surface, always both, always in this order; the advisor's
  // recommendation can only MARK one of them (blockAdvisor.buildNextBlockOptions).
  // Which options a user can reach comes from the real entitlement, never
  // from what the advisor decided or what check-in rows happen to exist.
  // C8 Work 1 (RA6-8/RA6-9): the recommendation is re-decided from the
  // evidence that actually seeds the adjusted block, so the mark on the
  // options, the headline/body and the delta lines all agree. With no
  // preview this is the base recommendation, unchanged. FQ-2 is intact:
  // buildNextBlockOptions still receives only a MARK, never a gate.
  const nextBlockDecided = blockAdvice?.nextBlock
    ? applyAdjustEvidence(blockAdvice.nextBlock, adjustPreview, {
        finished: blockAdvice.action === 'post_recovery',
      })
    : null;
  // FOUNDER DECISION (fully free, no tier split): isPro is always true, so
  // buildNextBlockOptions never marks an option locked any more.
  const nextBlockOptions = nextBlockDecided
    ? buildNextBlockOptions({
        recommendation: nextBlockDecided.recommendation,
        isPro: true,
      })
    : [];
  const reachableOptions = nextBlockOptions.filter((o) => !o.locked);
  // "This week is different": each choice opens a flow the app already has (lib/weekIsDifferent.js).
  const weekOptions = weekDifferentOptions({
    hasPlan: !!activePlan, coachingSetUp: pauseRowAvailable(userProfile), pauseSet, workoutLive,
  });
  function handleWeekChoice(key) {
    const target = weekOptions.find((o) => o.key === key)?.target;
    setWeekSheetOpen(false);
    if (!target) return;
    haptics.selection();
    if (target.tab) navigateCrossTab(navigation, target.tab, target.screen, target.params);
    else navigation.navigate(target.screen, target.params);
  }
  // Group the non-active plans by folder. Plans whose folder_id is null (or
  // points at a now-deleted folder) fall through to the unfiled "My plans"
  // list, so a plan can never become unreachable.
  // A folder, plan or saved workout inside its Undo window is off the page; a hidden folder's plans list unfiled.
  const shownTemplates = templates.filter((r) => !pendingDeletes.has(r.id));
  const folderIds = new Set(folders.map(f => f.id));
  const plansByFolder = {};
  const unfiledPlans = [];
  for (const plan of myPlans.filter((p) => !pendingDeletes.has(p.id))) {
    if (plan.folderId && folderIds.has(plan.folderId)) {
      (plansByFolder[plan.folderId] = plansByFolder[plan.folderId] || []).push(plan);
    } else {
      unfiledPlans.push(plan);
    }
  }

  const progress = blockProgress(blockAdvice?.blockStatus);
  const perWeek = activePlan ? planWorkoutCounts[activePlan.id] : 0;
  const updatedLine = (routineId) => (updatedIds.has(routineId) ? 'Updated last time' : null);
  const sequence = buildWorkoutSequence(trainWeek.position, exerciseCounts)
    .map((it) => ({ ...it, detail: joinDot(it.detail || null, updatedLine(it.routineId)) }));
  // Today's "Done today" rule and words, from the same newest workout (a deleted one has already left this list).
  const doneToday = recentSessions[0] && localDayKey(recentSessions[0].startedAt) === todayLocalKey()
    ? lastWorkoutRow(recentSessions[0])
    : null;
  const nextName = sequence.find((it) => it.state === 'next')?.name ?? null;
  const showVolumeRow = !planUnknown && (!!activePlan || trainWeek.hasData);
  const noPlanWeekText = !activePlan && trainWeek.showPlanWeek ? noPlanWeekLine(trainWeek.planWeekSummary) : null;
  const hasPrevious = myPlans.length > 0;
  const hasArchived = archivedPlans.length > 0;
  const openPlan = (plan) => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false });
  const planMeta = (plan) => (planWorkoutCounts[plan.id] ? `${planWorkoutCounts[plan.id]} workout${planWorkoutCounts[plan.id] !== 1 ? 's' : ''}` : null);

  // One list of plan rows (previous, archived, or one folder's). Same handlers as before.
  const renderPlanRows = (plans, { archived = false, optionsFor = handlePlanOptions } = {}) => plans.map((plan, i) => (
    <CompactPlanRow
      key={plan.id}
      plan={plan}
      meta={archived ? archivedPlanMeta(plan, planMeta(plan), archivedSpans[plan.id]) : planMeta(plan)}
      onPress={() => openPlan(plan)}
      onLongPress={() => optionsFor(plan)}
      onOptions={() => optionsFor(plan)}
      onSetActive={archived ? null : () => handleSetActive(plan)}
      archived={archived}
      first={i === 0}
    />
  ));

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingHorizontal: pageSide }, tabRootContentStyle(t)]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />}
      >
        <ScreenHeader title="Train" />
        <View style={styles.body}>

        {/* First-load skeleton, so the screen does not flash an empty state before data arrives. Refreshes (pull to
            refresh, focus) keep the real content, since `loaded` stays true after the first pass. */}
        {!loaded ? <SkeletonPage /> : null}

        {loaded ? (
          <>
        {loadError && !activePlan ? (
          // EP-09/P-06: only shown when there is genuinely nothing to fall back on. A load failure must never be
          // mistaken for a confirmed "no active plan" account state.
          <EmptyState
            icon="cloud-offline-outline"
            title="Could not load your plans"
            text="Your plans are safe on this phone."
            actionLabel="Try again"
            onAction={loadData}
            actionAccessibilityLabel="Try loading your plans again"
          />
        ) : activePlan ? (
          <View style={styles.section}>
            {/* The approved open programme overview: no card, no Active badge, no weekday cells. */}
            {/* Layout fix 2026-12-19: no header "Manage" link; every item its menu held now has a visible row under
                "Manage plan" below (View full plan is the Workouts link). */}
            {/* Design audit r8 V-010: the programme header (name, week, bar) is one filled panel, as Today's hero is. */}
            <View style={[styles.heroPanel, { backgroundColor: t.colors.surface }]}>
            <ProgrammeOptionsRow label="Active plan" />
            <ClampedName
              testID="train-plan-name"
              name={planHeadingName(activePlan.name)}
              siblings={[...myPlans, ...archivedPlans].map((p) => planHeadingName(p.name))}
              role="subject"
            />
            <View style={styles.weekRow}>
              {progress ? <Type role="labelStrong" testID="train-block-week">{progress.label}</Type> : null}
              {perWeek ? <Type role="sub" tone="muted">{`${perWeek} workout${perWeek !== 1 ? 's' : ''} per week`}</Type> : null}
            </View>
            {progress && progress.total > 0 ? <SegmentBar total={progress.total} done={progress.done} current={progress.current} /> : null}
            <RecoveryChoice choice={recoveryChoiceShown} onChanged={loadData} />
            {blockAdvice?.action === 'continue' && showPeakWeekNote ? <AttentionLine>{blockAdvice.body}</AttentionLine> : null}
            {/* A lighter week the coach brought forward is named here as the weekly decision names it. */}
            {!showPeakWeekNote && !coachingPaused && blockAdvice?.recoveryWeekLine ? <AttentionLine>{blockAdvice.recoveryWeekLine}</AttentionLine> : null}
            {/* Design round 2 (2026-12-19, V-010): the two starts live inside the programme panel they start from. */}
            {/* B-1 (F-18): once every required session this week is resolved there is no "next workout" to start, and
                the button becomes the choice, as Today's week-complete hero does. One name, the same as Today's. */}
            {/* Stacked, one filled primary above one outline button (the kit's pair), at every text size. */}
            {doneToday ? (
              <View testID="train-done-today">
                <SectionLabel>Done today</SectionLabel>
                <Type role="labelStrong">{doneToday.name}</Type>
                {!weekComplete && nextName ? <Type role="sub" tone="muted">{`Next workout: ${nextName}`}</Type> : null}
              </View>
            ) : null}
            <View style={styles.buttonStack}>
            <Button
              variant={doneToday ? 'secondary' : 'primary'}
              icon={weekComplete ? 'list-outline' : 'play'}
              title={weekComplete ? 'Do another workout' : 'Start workout'}
              onPress={() => (weekComplete ? handleDoAnotherSession() : handleStartNextWorkout(activePlan))}
              accessibilityLabel={weekComplete ? 'Do another workout from your plan' : 'Start workout'}
            />
            {/* Always there with a plan: the kit's outline button, never a second filled one (one primary a screen). */}
            <Button
              variant="secondary"
              title="Start a blank workout"
              onPress={handleStartBlankWorkout}
              accessibilityLabel="Start a blank workout"
              testID="train-start-blank"
            />
            </View>
            </View>

            {/* Design pass round 2 (2026-12-19): a heading sits a section gap below what comes before it, here as
                everywhere; inside the programme block it was 12 under the week bar. */}
            <SectionHeader
              style={styles.headingAfterBlock}
              title="Workouts"
              linkLabel="View full plan"
              onLinkPress={() => navigation.navigate('PlanDetail', { planId: activePlan.id, isLibrary: false })}
            />
            <WorkoutSequence items={sequence} onOpen={(it) => navigation.navigate('RoutineDetail', { routineId: it.routineId })} />
          </View>
        ) : (
          <View style={styles.section}>
            {/* No active plan: the one approved empty block, then Plans and Your setup below. */}
            {/* Layout fix 2026-12-19: EmptyState draws its action as the outline button, so the screen's one filled
                primary is drawn here, as Today's no-programme state does. */}
            {restoringPlan ? <SkeletonCard height={160} /> : (
              <EmptyState
                icon="barbell-outline"
                title="Choose your plan"
              />
            )}
            {/* sweep-allow competing-primary: the no-programme branch; the other primary is the with-programme branch, never both */}
            {restoringPlan ? null : <Button
              variant="primary"
              title="Choose plan"
              fullWidth
              onPress={handleChooseProgramme}
              accessibilityLabel="Choose plan"
              loading={preparingPlan}
              testID="train-choose-programme"
            />}
            <Button
              variant="secondary"
              title="Start a blank workout"
              onPress={handleStartBlankWorkout}
              accessibilityLabel="Start a blank workout"
              testID="train-start-blank"
            />
            {noPlanWeekText ? <Type role="sub" tone="muted" testID="train-plan-week">{noPlanWeekText}</Type> : null}
          </View>
        )}

        {/* The coach's block decision, compact: one headline, the choices, "See why". */}
        {showBlockCard ? (
          <View onLayout={(e) => { blockYRef.current = e.nativeEvent.layout.y; }}>
          <BlockDecisionPanel
            advice={blockAdvice}
            decided={nextBlockDecided}
            options={nextBlockOptions}
            reachableCount={reachableOptions.length}
            ledgerStory={ledgerStory}
            adjustPreview={adjustPreview}
            canShowSummary={!!activeBlockId}
            preparing={preparingReview}
            onChoose={(intent) => handleRestartPlan(intent)}
            onChange={() => {
              // D139 item 9: funnel telemetry, the block decision by intent ('change' is "Change my training setup").
              if (user?.id) track(user.id, 'block_decision', { intent: 'change' }).catch(() => {});
              navigation.navigate('PlanUpdate');
            }}
            onSummary={() => navigateCrossTab(navigation, 'ProfileTab', 'BlockReflection', { mesocycleId: activeBlockId, returnToTab: 'PlansTab' })}
            onSnooze={handleSnoozeBlock}
            openChooser={openChooser}
            onChooserOpened={() => setOpenChooser(false)}
          />
          </View>
        ) : null}

        {/* Volume: one navigation row. The week's sets per muscle and their reading live on the volume screen. */}
        {showVolumeRow ? (
          <NavGroup>
            <NavRow
              first
              label="Volume"
              sub="Weekly sets per muscle"
              onPress={() => navigation.navigate('VolumeHeatmap', { windowWeeks: 1 })}
            />
          </NavGroup>
        ) : null}

        {/* Recent sessions: compact rows (date, minutes, sets), the newest with a subdued Repeat. */}
        {recentSessions.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title="Recent workouts"
              linkLabel="All workouts"
              linkAccessibilityLabel="See all workouts"
              onLinkPress={() => navigation.navigate('WorkoutHistory')}
            />
            <NavGroup>
              {recentSessions.map((w, i) => {
                // L04-1 / D218: the rows open the read-only Workout Summary with the shared session report's params.
                const mySets = trainWeek.allSets.filter((set) => set.workoutId === w.id);
                const params = sessionSummaryParams(w, mySets, trainWeek.exerciseLookup);
                // Swipe left: the same Edit session and Delete the All sessions row offers. Delete keeps its confirmation
                // and its five seconds of Undo; the visible Repeat stays on the newest row.
                const swipeActions = [
                  { key: 'edit', label: 'Edit workout', shortLabel: 'Edit', icon: 'create-outline', onPress: () => sessionOptions.editSession(w) },
                  { key: 'delete', label: 'Delete workout', shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => sessionOptions.deleteSession(w) },
                ];
                return (
                  <SwipePanelRow
                    key={w.id}
                    first={i === 0}
                    actions={swipeActions}
                    renderRow={({ first, accessibilityActions, onAccessibilityAction }) => (
                      <NavRow
                        first={first}
                        label={w.routineName || w.name || 'Workout'}
                        sub={recentSessionDetail(w, params.workingSetCount) || undefined}
                        onPress={() => navigation.navigate('WorkoutSummary', {
                          ...params,
                          // Founder device report 2026-08-24: without the routine the summary has nothing to title the
                          // session with and its share card falls back to a join of the first two exercise names.
                          routineId: w.routineId ?? null,
                          routineName: w.routineName ?? null,
                        })}
                        action={i === 0 ? 'Repeat' : undefined}
                        onAction={i === 0 ? () => handleRepeatSession(w) : undefined}
                        accessibilityActions={accessibilityActions}
                        onAccessibilityAction={onAccessibilityAction}
                      />
                    )}
                  />
                );
              })}
              {/* B19: the one door to a workout done on another day, in words (it was a plus icon on All sessions). */}
              <NavRow label="Log a past workout" onPress={() => navigation.navigate('SessionEdit', { mode: 'log' })} />
            </NavGroup>
          </View>
        ) : null}

        {/* Saved workouts: one row anatomy, name, sub line and chevron. The row opens the workout; its menu (Start workout, Delete workout) is the long-press and the swipe, design round 3 (2026-12-20, X-015). With none, one row to make one. */}
        {!planUnknown ? (
          <View style={styles.section}>
            <SectionHeader title="Saved workouts" />
            <NavGroup>
              {shownTemplates.length > 0 ? shownTemplates.map((routine, i) => (
                // Swipe left: the Options menu's own Start workout and Delete workout (Delete offers Undo; a full swipe
                // only opens the buttons).
                <SwipePanelRow
                  key={routine.id}
                  first={i === 0}
                  actions={[
                    { key: 'start', label: `Start ${routine.name}`, shortLabel: 'Start', icon: 'play-outline', onPress: () => handleStartTemplate(routine) },
                    { key: 'delete', label: `Delete ${routine.name}`, shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => confirmDeleteTemplate(routine) },
                  ]}
                  renderRow={({ first, accessibilityActions, onAccessibilityAction }) => (
                    <NavRow
                      first={first}
                      label={balancedTitle(routine.name)}
                      labelLines={2}
                      sub={joinDot(exerciseCounts[routine.id] ? `${exerciseCounts[routine.id]} ${plural(exerciseCounts[routine.id], 'exercise')}` : null, updatedLine(routine.id)) || undefined}
                      onPress={() => navigation.navigate('RoutineDetail', { routineId: routine.id })}
                      onLongPress={() => handleTemplateOptions(routine)}
                      accessibilityActions={accessibilityActions}
                      onAccessibilityAction={onAccessibilityAction}
                    />
                  )}
                />
              )) : null}
              {/* B10: always the last row of the list, so a second saved workout is as easy to make as the first. */}
              <NavRow
                first={shownTemplates.length === 0}
                label="New saved workout"
                onPress={() => navigation.navigate('BuildWorkout', { saveFirst: true })}
              />
            </NavGroup>
          </View>
        ) : null}

        {/* Programme management: one entry per destination, each under a name of its own. */}
        {!planUnknown ? (
          <>
          {activePlan || hasPrevious || hasArchived ? (
          <>
          {/* Design audit r8 V-012: the eight-row list is two panels under two headings. "Programme" is what you do to
              the plan you are on; "Library and setup" is where plans come from, the plans you have set aside, and the
              limits the plan works around. (With no programme the one "Plans" list stays, as before.) */}
          <View style={styles.section} onLayout={(e) => { manageYRef.current = e.nativeEvent.layout.y; }}>
            <SectionHeader title={activePlan ? 'Plan' : 'Plans'} />
            <NavGroup>
              {activePlan ? (
                <>
                  <NavRow first label="Adjust training plan" sub="Change goal, days or equipment" onPress={() => navigation.navigate('PlanUpdate')} />
                  {weekOptions.length > 0 ? <NavRow label={WEEK_DIFFERENT_TITLE} onPress={() => setWeekSheetOpen(true)} /> : null}
                  <NavRow label="Training blocks" onPress={() => navigation.navigate('MesocycleBuilder')} />
                  {/* Moved from the header Manage menu (2026-12-19), so the one list holds them: switch, restart, file. */}
                  <NavRow label="Switch plan" onPress={handleSwitchProgramme} />
                  <NavRow label="Start this plan again" onPress={handleStartPlanAgain} />
                  <NavRow label="Move to folder" onPress={() => handleMovePlanOptions(activePlan)} />
                </>
              ) : null}
              {!activePlan ? (
                <>
              {hasPrevious ? (
                <NavRow
                  first={!activePlan}
                  label="Previous plans"
                  onPress={() => setPreviousExpanded((v) => !v)}
                  expanded={previousExpanded}
                />
              ) : null}
              {hasPrevious && previousExpanded ? (
                <View style={styles.planList}>
                  {/* Folders are only shown when they already exist. A plan is never hidden: filed or not, it is listed. */}
                  {folders.map((folder) => {
                    const filed = plansByFolder[folder.id] || [];
                    const collapsed = !!collapsedFolders[folder.id];
                    return (
                      <View key={folder.id}>
                        <View style={styles.folderHeader}>
                          <Press
                            label={`${folder.name}, ${filed.length} plan${filed.length !== 1 ? 's' : ''}`}
                            onPress={() => toggleFolder(folder.id)}
                            onLongPress={() => handleFolderOptions(folder)}
                            accessibilityState={{ expanded: !collapsed }}
                            style={styles.folderPress}
                          >
                            <Icon name={collapsed ? 'chevron-forward' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
                            <Type role="label" numberOfLines={2} style={styles.folderName}>{folder.name}</Type>
                            <Type role="detail" tone="muted">{String(filed.length)}</Type>
                          </Press>
                          <Press label={`${folder.name} folder options`} onPress={() => handleFolderOptions(folder)} visual={24} style={styles.moreControl}>
                            <SectionLinkFace label="Options" />
                          </Press>
                        </View>
                        {!collapsed && filed.length > 0 ? renderPlanRows(filed) : null}
                      </View>
                    );
                  })}
                  {renderPlanRows(unfiledPlans)}
                </View>
              ) : null}
              {hasArchived ? (
                <NavRow
                  first={!activePlan && !hasPrevious}
                  label="Archived plans"
                  onPress={() => setArchivedExpanded((v) => !v)}
                  expanded={archivedExpanded}
                />
              ) : null}
              {hasArchived && archivedExpanded ? (
                <View style={styles.planList}>{renderPlanRows(archivedPlans, { archived: true, optionsFor: handleArchivedPlanOptions })}</View>
              ) : null}
                </>
              ) : null}
            </NavGroup>
          </View>
          {activePlan ? (
            <View style={styles.section}>
              <SectionHeader title="Library and setup" />
              <NavGroup>
                {/* B8: with no programme the Choose programme menu is the one door to the library and Create your own. */}
                <NavRow first label="Plan library" onPress={() => navigation.navigate('PlanLibrary')} />
                <NavRow label="Create your own" onPress={() => navigation.navigate('ManualBuilder')} />
                <>
              {hasPrevious ? (
                <NavRow
                  first={false}
                  label="Previous plans"
                  onPress={() => setPreviousExpanded((v) => !v)}
                  expanded={previousExpanded}
                />
              ) : null}
              {hasPrevious && previousExpanded ? (
                <View style={styles.planList}>
                  {/* Folders are only shown when they already exist. A plan is never hidden: filed or not, it is listed. */}
                  {folders.map((folder) => {
                    const filed = plansByFolder[folder.id] || [];
                    const collapsed = !!collapsedFolders[folder.id];
                    return (
                      <View key={folder.id}>
                        <View style={styles.folderHeader}>
                          <Press
                            label={`${folder.name}, ${filed.length} plan${filed.length !== 1 ? 's' : ''}`}
                            onPress={() => toggleFolder(folder.id)}
                            onLongPress={() => handleFolderOptions(folder)}
                            accessibilityState={{ expanded: !collapsed }}
                            style={styles.folderPress}
                          >
                            <Icon name={collapsed ? 'chevron-forward' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
                            <Type role="label" numberOfLines={2} style={styles.folderName}>{folder.name}</Type>
                            <Type role="detail" tone="muted">{String(filed.length)}</Type>
                          </Press>
                          <Press label={`${folder.name} folder options`} onPress={() => handleFolderOptions(folder)} visual={24} style={styles.moreControl}>
                            <SectionLinkFace label="Options" />
                          </Press>
                        </View>
                        {!collapsed && filed.length > 0 ? renderPlanRows(filed) : null}
                      </View>
                    );
                  })}
                  {renderPlanRows(unfiledPlans)}
                </View>
              ) : null}
              {hasArchived ? (
                <NavRow
                  first={!activePlan && !hasPrevious}
                  label="Archived plans"
                  onPress={() => setArchivedExpanded((v) => !v)}
                  expanded={archivedExpanded}
                />
              ) : null}
              {hasArchived && archivedExpanded ? (
                <View style={styles.planList}>{renderPlanRows(archivedPlans, { archived: true, optionsFor: handleArchivedPlanOptions })}</View>
              ) : null}
                </>
                <NavRow label="Injuries and limitations" sub={hytSummary.empty ? undefined : (hytSummary.sub || undefined)} onPress={() => navigation.navigate('HowYouTrain')} />
                {/* The always-on lines from Today (works around an injury, the build-back line, could-not-check). */}
                <InjuryLines lines={injuryLines} hasPlan={!!activePlan} />
              </NavGroup>
            </View>
          ) : null}
          </>
          ) : null}
          {/* The approved empty state keeps the setup apart from the plans: Injuries and limitations is its own
              "Your setup" group, with the same section spacing as Plans above it. */}
          {!activePlan ? (
            <View style={styles.section}>
              <SectionHeader title="Your setup" />
              <NavGroup>
                <NavRow first label="Injuries and limitations" sub={hytSummary.empty ? undefined : (hytSummary.sub || undefined)} onPress={() => navigation.navigate('HowYouTrain')} />
                <InjuryLines lines={injuryLines} hasPlan={!!activePlan} />
              </NavGroup>
            </View>
          ) : null}
          </>
        ) : null}
          </>
        ) : null}
        </View>
      </ScrollView>
      <PeekMenu ref={peekRef} />

      <ChoiceSheet
        visible={weekSheetOpen && weekOptions.length > 0}
        onClose={() => setWeekSheetOpen(false)}
        title={WEEK_DIFFERENT_TITLE}
        options={weekOptions}
        onSelect={handleWeekChoice}
      />

      {/* F-296: the readiness ask for every Train start (the plan's next workout, a saved
          workout), the same sheet Today's own Start workout uses. */}
      <SessionIntentSheet {...sessionStart.sheetProps} />
      {/* D231 (batch 2), LOC-1024 (F-405): the readiness ask for Repeat belongs to the one
          repeat path, which runs the same start path. */}
      {repeatSession.sheet}

      {/* D139: the first plan is previewed before it is built. The sheet
          shows the prospective week, what a block is, and what happens to
          the plans already on the device; the generator runs on confirm. */}
      <PlanPreviewSheet
        userId={user?.id ?? null}
        source="plans"
        visible={!!planPreview}
        preview={planPreview?.preview ?? null}
        currentPlanName={planPreview?.preview?.currentPlanName ?? null}
        otherPlansCount={planPreview?.otherPlansCount ?? 0}
        confirmLabel="Start this plan"
        onConfirm={handleConfirmStartWithPlan}
        onClose={() => { if (!startingPlan) setPlanPreview(null); }}
        busy={startingPlan}
        onChooseOption={handleChoosePlanOption}
        onChooseEquipment={() => { setPlanPreview(null); navigation.navigate('PlanUpdate'); }}
        onChooseAvoided={() => { setPlanPreview(null); navigation.navigate('AvoidedMovements'); }}
        onChooseManual={() => { setPlanPreview(null); navigation.navigate('ManualBuilder'); }}
      />

      {/* FB-24 (D96): the receipt for "Continue with adjustments". Every
          line is composed from the ledger the decision card already showed
          plus the seed ranges the write actually used, so it can only ever
          describe what happened. Retention is stated as a decision
          (FB-27) rather than left as an absence. */}
      <BottomSheet
        visible={!!seedReceipt}
        onClose={() => setSeedReceipt(null)}
        accessibilityLabel="What changed in your next block"
      >
        <Text style={[styles.receiptTitle, live.receiptTitle]}>Your next block is set</Text>
        {/* RA-2 (D96, Review A): "Here is what your last block changed"
            above zero changed rows was a false note. */}
        <Text style={[styles.receiptSub, live.receiptSub]}>
          {(seedReceipt?.changed?.length ?? 0) > 0
            ? 'Same workouts. Here is what your last block changed.'
            : 'Same workouts. No targets moved this time.'}
        </Text>
        {(seedReceipt?.changed ?? []).map((row) => (
          <View key={row.muscle} style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>
              {row.label}: {row.change}
            </Text>
            {row.rationale ? (
              <Text style={[styles.receiptRowBody, live.receiptRowBody]}>{row.rationale}</Text>
            ) : null}
          </View>
        ))}
        {seedReceipt?.moreChanged > 0 ? (
          <Text style={[styles.receiptRowBody, live.receiptRowBody]}>
            Plus {seedReceipt.moreChanged} more muscle group{seedReceipt.moreChanged === 1 ? '' : 's'} that moved.
          </Text>
        ) : null}
        {seedReceipt?.heldLine ? (
          <Text style={[styles.receiptRowBody, live.receiptRowBody]}>{seedReceipt.heldLine}</Text>
        ) : null}
        <Button
          variant="secondary"
          title="Got it"
          onPress={() => setSeedReceipt(null)}
          accessibilityLabel="Got it"
        />
      </BottomSheet>

      {/* C16 phase C + D (completion pass): the NEXT-BLOCK REVIEW. The user
          sees what stays, what changes, why, the volume moves and any
          prescription change BEFORE anything is activated. Every line comes
          from the same dry run and the same resolved ledger the confirm
          will act on, so the activated plan matches what was shown. Nothing
          has happened at the point this is on screen. */}
      <BottomSheet
        visible={!!blockReview}
        onClose={() => {
          if (!restartingRef.current) return;
          setBlockReview(null);
          restartingRef.current = false;
        }}
        accessibilityLabel="Your next block"
        scroll
      >
        <Text style={[styles.receiptTitle, live.receiptTitle]}>Your next block</Text>
        {blockReview?.verdictCopy ? (
          <>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>
              {blockReview.verdictCopy.title}
            </Text>
            <Text style={[styles.receiptSub, live.receiptSub]}>{blockReview.verdictCopy.body}</Text>
          </>
        ) : (
          <Text style={[styles.receiptSub, live.receiptSub]}>
            Here is what your next block would look like. Nothing changes until you confirm.
          </Text>
        )}

        {/* WHAT STAYS. A retained exercise is a decision that was made, so
            it is named with its reason rather than left as the remainder. */}
        {(blockReview?.receipt?.stays?.length ?? 0) > 0 ? (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>What stays</Text>
            {blockReview.receipt.stays.slice(0, 6).map((l, i) => (
              <Text key={`rv-stay-${l.exerciseId ?? l.exerciseName}-${i}`} style={[styles.receiptRowBody, live.receiptRowBody]}>
                {l.exerciseName}{l.why ? `${DOT_JOIN}${l.why}` : ''}
                {l.prescriptionCopy ? ` ${l.prescriptionCopy}` : ''}
              </Text>
            ))}
            {blockReview.receipt.stays.length > 6 ? (
              <Text style={[styles.receiptRowBody, live.receiptRowBody]}>
                Plus {blockReview.receipt.stays.length - 6} more staying as they are.
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* WHAT CHANGES, and why. */}
        {(blockReview?.receipt?.changes?.length ?? 0) > 0 ? (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>What changes</Text>
            {blockReview.receipt.changes.map((l, i) => (
              <Text key={`rv-chg-${l.exerciseId ?? l.exerciseName}-${i}`} style={[styles.receiptRowBody, live.receiptRowBody]}>
                {l.previousExerciseName ? `${l.previousExerciseName} to ` : ''}{l.exerciseName}
                {l.why ? `${DOT_JOIN}${l.why}` : ''}
              </Text>
            ))}
          </View>
        ) : null}

        {(blockReview?.receipt?.added?.length ?? 0) > 0 ? (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>New in your plan</Text>
            {blockReview.receipt.added.map((l, i) => (
              <Text key={`rv-new-${l.exerciseId ?? l.exerciseName}-${i}`} style={[styles.receiptRowBody, live.receiptRowBody]}>
                {l.exerciseName}{l.why ? `${DOT_JOIN}${l.why}` : ''}
              </Text>
            ))}
          </View>
        ) : null}

        {/* CC33 round 5 (R5-1): the receipt's completeness section, on
            THIS renderer too - round 4 added it to PlanUpdateScreen only,
            and the block-boundary sheet (the more travelled rebuild
            route) still dropped incumbents in silence. Keys are the
            exercise's ID (R5-3): names are not unique. */}
        {(blockReview?.receipt?.noLongerIn?.length ?? 0) > 0 ? (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>No longer in your plan</Text>
            {blockReview.receipt.noLongerIn.map((l, i) => (
              <Text key={`rv-gone-${l.previousExerciseId ?? i}`} style={[styles.receiptRowBody, live.receiptRowBody]}>
                {l.exerciseName}{l.why ? `${DOT_JOIN}${l.why}` : ''}
              </Text>
            ))}
          </View>
        ) : null}

        {/* VOLUME. The same numbers the activation seeds. */}
        {(blockReview?.volume?.changed?.length ?? 0) > 0 ? (
          <View style={styles.receiptRow}>
            <Text style={[styles.receiptRowTitle, live.receiptRowTitle]}>Your set targets</Text>
            {blockReview.volume.changed.map((row) => (
              <Text key={`rv-vol-${row.muscle}`} style={[styles.receiptRowBody, live.receiptRowBody]}>
                {row.label}: {row.change}
              </Text>
            ))}
            {blockReview.volume.heldLine ? (
              <Text style={[styles.receiptRowBody, live.receiptRowBody]}>{blockReview.volume.heldLine}</Text>
            ) : null}
          </View>
        ) : null}

        {blockReview
          && blockReview.exerciseChanges === 0
          && blockReview.prescriptionChanges === 0 ? (
          <Text style={[styles.receiptRowBody, live.receiptRowBody]}>
            Your workouts stay exactly as they are. Only your set targets move.
          </Text>
        ) : null}

        {blockReview
          && blockReview.exerciseChanges === 0
          && blockReview.prescriptionChanges > 0 ? (
            <Text style={[styles.receiptRowBody, live.receiptRowBody]}>
              Your exercises stay. The rep target changes shown above will be applied.
            </Text>
          ) : null}

        {/* sweep-allow competing-primary: the next-block review is its own sheet; this is that surface's one main action, not a second one on the Train page. */}
        <Button
          variant="emphatic"
          title="Start next block"
          onPress={confirmNextBlockReview}
          accessibilityLabel="Start next block"
        />
        <Button
          variant="tertiary"
          title="Not yet"
          onPress={() => { setBlockReview(null); restartingRef.current = false; }}
          accessibilityLabel="Not yet"
        />
      </BottomSheet>

      {/* Folder name prompt, shared by create + rename. */}
      {/* R9 (D70): the folder create/rename prompt moves off its hand-rolled
          centred Modal (backdrop, panel, keyboard maths all bespoke) onto the
          shared BottomSheet, which owns scrim, chrome, keyboard avoidance and
          every dismiss path. The title now reflects the actual mode - the old
          dialog said "Rename folder" even when creating one. */}
      <BottomSheet
        visible={!!folderPrompt}
        // Close-review fix (R9): the clear must be UNCONDITIONAL. BottomSheet
        // adds a swipe-down gesture the old Modal never had; a swipe while a
        // save was in flight animated the panel closed but the savingFolder
        // guard kept `visible` true, so the next open produced no transition
        // and the sheet went dark. An in-flight save still completes in the
        // background (its own success path clears the prompt as a no-op; a
        // failure shows the error toast and the user reopens to retry).
        onClose={() => setFolderPrompt(null)}
        keyboardAvoiding
        accessibilityLabel="Folder name"
      >
        <Text style={[styles.folderSheetTitle, live.folderSheetTitle]}>
          {folderPrompt?.mode === 'rename' ? 'Rename folder' : 'New folder'}
        </Text>
        <TextField
          fieldStyle={styles.folderInputField}
          inputStyle={[styles.folderInput, live.folderInput]}
          value={folderName}
          onChangeText={(v) => { setFolderName(v); setFolderError(null); }}
          error={folderError}
          placeholder="Folder name"
          placeholderTextColor={t.colors.textMuted}
          autoFocus
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={handleSaveFolder}
          accessibilityLabel="Folder name"
        />
        <View style={styles.folderSheetActions}>
          <Button
            title="Cancel"
            variant="secondary"
            size="sm"
            fullWidth={false}
            onPress={() => { if (!savingFolder) setFolderPrompt(null); }}
            disabled={savingFolder}
            accessibilityLabel="Cancel"
          />
          <Button
            title="Save"
            size="sm"
            fullWidth={false}
            onPress={handleSaveFolder}
            disabled={!folderName.trim() || savingFolder}
            disabledReason={!folderName.trim() && !savingFolder ? 'Enter a name to save.' : undefined}
            loading={savingFolder}
            accessibilityLabel="Save folder name"
            accessibilityState={{ disabled: !folderName.trim() || savingFolder }}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  heroPanel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, padding: spacing.lg, gap: spacing.sm },
  safe: { flex: 1, backgroundColor: colors.background },
  // The side padding comes from the page token (usePageSide), set where the scroller is drawn.
  content: { paddingBottom: redesignTokens.space.tabBottom },
  // Everything under the title: the one title-to-first-block gap, then one section gap between sections.
  body: { marginTop: redesignTokens.space.tabTitleToContent - redesignTokens.space.eyebrowRowInset, gap: redesignTokens.space.sectionGap },
  section: { gap: redesignTokens.space.headingGap },
  headingAfterBlock: { marginTop: redesignTokens.space.sectionGap - redesignTokens.space.headingGap },
  buttonStack: { gap: redesignTokens.space.sm, marginTop: spacing.sm },
  weekRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md, rowGap: spacing.xs },

  // Previous and archived plans, listed in place under their Manage rows (hairline rows, no box).
  planList: { paddingLeft: spacing.lg },
  folderHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52 },
  folderPress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  folderName: { flex: 1 },
  // The word "Options" (it was three dots, which said nothing of what they open): never shrinks, 48 tall, and the
  // name beside it gives way first.
  moreControl: { minWidth: 48, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', columnGap: spacing.xs, flexShrink: 0 },
  compactRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  compactRowFirst: { borderTopWidth: 0 },
  // A hugging Button aligns itself to the top of a row (alignSelf flex-start), so it is centred in its own 48 tall box,
  // on the row's one centre line with the name and "Options".
  setActive: { minHeight: 48, justifyContent: 'center', flexShrink: 0 },
  // The name takes the row's free width with the count under it: beside it, the count and the two controls starved it.
  compactRowPress: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 48, paddingVertical: spacing.xs },
  compactRowName: { alignSelf: 'stretch' },

  // The sheets that open from Train (receipt, next-block review, folder name).
  // Type and colour come from the approved roles in buildLiveStyles (LOC-1117); these carry layout only.
  folderSheetTitle: {},
  receiptTitle: { marginBottom: spacing.xs },
  receiptSub: { marginBottom: spacing.lg },
  receiptRow: { marginBottom: spacing.md, gap: spacing.xs },
  receiptRowTitle: {},
  receiptRowBody: { marginBottom: spacing.sm },
  folderInputField: { borderRadius: radius.md },
  folderInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
  },
  folderSheetActions: {
    flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm,
  },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above carries layout and tokens at rest. This mirrors ONLY
// the colour/type-bearing sub-properties of the matching frozen style (the sheets that open from Train), so the
// screen carries no static island under a live theme toggle. LOC-864 retired the plan card, advisor card, volume
// strip and recent-session card styles with the layouts they drew; the rows now take their type and colour from
// the shared roles.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    folderSheetTitle: designRole('labelStrong', t.colors.textPrimary).style,
    receiptTitle: designRole('sheetTitle', t.colors.textPrimary).style,
    receiptSub: designRole('sub', t.colors.textMuted).style,
    receiptRowTitle: designRole('labelStrong', t.colors.textPrimary).style,
    receiptRowBody: designRole('sub', t.colors.textSecondary).style,
    folderInput: { fontSize: t.fontSize.md },
  };
}
