import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { appAlert } from '../components/AppAlert';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, useWindowDimensions,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { planHeadingName } from '../lib/planDisplay';
import { useFocusEffect, useScrollToTop } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, fontSize, fontWeight, spacing, radius, type, withAlpha, circle, alpha, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import { SkeletonCard } from '../components/Skeleton';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import TextField from '../components/TextField';
import SectionLabel from '../components/SectionLabel';
import ClampedName from '../components/ClampedName';
import PressableCard from '../components/PressableCard';
// D231 (app layout rework, batch 2): the week section Train took over from
// Progress, the Your setup / Plans lists, and the Repeat on the newest session.
import { NavRow, NavGroup } from '../components/NavRow';
import PlanWeekCard from '../components/PlanWeekCard';
import VolumeStrip from '../components/VolumeStrip';
import RecentSessionCard from '../components/RecentSessionCard';
import InjuryLines from '../components/InjuryLines';
import SessionIntentSheet from '../components/SessionIntentSheet';
import useTrainWeek from '../hooks/useTrainWeek';
import useInjuryLines from '../hooks/useInjuryLines';
import { prepareRepeatSession } from '../lib/repeatSession';
import { sessionSummaryParams } from '../lib/sessionReport';
import { computeAndLogSessionAdjustments } from '../lib/sessionAdjustments';
import PeekMenu from '../components/PeekMenu';
import BottomSheet from '../components/BottomSheet';
import {
  getActivePlan, getAllPlansForUser, getArchivedPlansForUser,
  getWorkoutTemplates, getPlanWorkoutCounts, getAllRoutineExerciseCounts,
  activatePlanWithBlock, getRoutinesForPlan, createWorkout, getRoutineExercisesWithDetails, isAuthoredBlockRunning,
  archivePlan, unarchivePlan, softDeleteRoutine, getActiveBlock,
  getPlanFolders, createPlanFolder, renamePlanFolder, deletePlanFolder, setPlanFolder, getAllExercises,
  getProgrammePlanFacts } from '../lib/database';
import { isAuthoredFacts } from '../lib/library/authored';
import { planTrainingStyleLabel } from '../lib/trainingArchetypes';
// D228 Q4-A: the ONE style-lock rule (PlanUpdateScreen and ProGoalSetupScreen
// read the same module), so a block boundary cannot disagree with them.
import { styleLockFromTags } from '../lib/exercise/styleLock';
import { getBlockAdvice, buildNextBlockOptions, applyAdjustEvidence } from '../lib/blockAdvisor';
import { adjustPreviewLines } from '../lib/nextBlockPreview';
import { confirmPlanSwitchMidBlock } from '../lib/planSwitch';
import { BLOCK_START_SENTENCE, ACTIVATION_MEANING_SENTENCE, blockStartSentenceFor, buildSeedReceipt, BLOCK_DEFINITION } from '../lib/blockExplain';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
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
import { navigateCrossTab } from '../navigation/navigateCrossTab';
// D134 (founder 2026-09-03): the Injuries & limitations row's live line.
import { loadCapabilityState } from '../lib/capability/store';
import { howYouTrainSummary } from '../lib/capability/summary';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import { track } from '../lib/telemetry';
import { logError, logInfo } from '../lib/errorLog';
import * as haptics from '../lib/haptics';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { DOT_JOIN } from '../lib/format';

// C6 F8 (D97): per-user, matching every sibling dismissal key - a second
// account on the same device must not inherit the first account's snooze.
// LOC-742 Step 5: the redesigned plan card stacks its two buttons from this text scale, or on a phone narrower than this width.
const STACK_BUTTONS_FROM_TEXT_SCALE = 1.05;
const STACK_BUTTONS_BELOW_WIDTH = 360;
const BLOCK_SNOOZE_KEY_FOR = (uid) => `@volyume_block_snooze_${uid ?? 'anon'}`;


// D231 (app layout rework, batch 2): the rows that used to be the "Plan tools" card
// list are two grouped lists now, "Your setup" (Adjust training plan, Injuries &
// limitations) and "Plans" (the plan library, Create your own, Past blocks). Goal
// and calorie/macro changes live in the Coach tab (Update goal and phase /
// Nutrition targets), so the Adjust training plan flow (training-only PlanUpdate)
// never touches nutrition targets.

const BLOCK_ICON = {
  heads_up: 'alert-circle-outline',
  early_deload: 'battery-charging-outline',
  in_recovery: 'moon-outline',
  post_recovery: 'checkmark-circle-outline',
};

// Campaign 25 (PLANS-SCREEN-SPEC.md §2/§3): the single-line-height plan row
// that replaces the retired renderPlanCard (and its duplicated archived
// copy) everywhere a non-hero plan is listed -- folder bodies, the unfiled
// list and the archived list. Sibling function-component scope, own
// useTheme(), matching YouScreen's NavRow precedent (CP-10 batch G).
//
// AX-11 LAW (unnest the options button, launch accessibility audit): the
// options button is a SIBLING of the row's pressable, never nested inside
// it -- the same law renderPlanCard enforced with an absolutely-positioned
// overlay button. A compact row has no card padding to overlay against, so
// the row itself lays every action out as true flex siblings under one
// plain, non-interactive View: the PressableCard (row press = View plan,
// long-press = options), the previous-only "Set active" button, then the
// options button. None nests inside another.
//
// Props: plan, meta (workout-count string or null), onPress, onLongPress,
// onOptions, onSetActive (null for archived rows -- activation stays
// inside the archived options sheet, unchanged), archived (muted name
// styling variant, matching the old archivedPlanCardName treatment),
// isLast (drops the row's own hairline divider on the final row of its
// section body).
function CompactPlanRow({
  plan, meta, onPress, onLongPress, onOptions, onSetActive, archived = false, isLast = false,
}) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const name = planHeadingName(plan.name);
  return (
    <View style={[styles.compactRow, live.compactRow, isLast && styles.compactRowLast]}>
      <PressableCard
        style={styles.compactRowPress}
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={name}
      >
        <Text
          style={[styles.compactRowName, live.compactRowName, archived && [styles.compactRowNameArchived, live.compactRowNameArchived]]}
          numberOfLines={1}
        >
          {name}
        </Text>
        {meta ? (
          <Text style={[styles.compactRowMeta, live.compactRowMeta]} numberOfLines={1}>{meta}</Text>
        ) : null}
      </PressableCard>
      {onSetActive ? (
        <Button
          variant="tertiary"
          size="sm"
          fullWidth={false}
          title="Set active"
          onPress={onSetActive}
          accessibilityLabel={`Set ${name} as active plan`}
        />
      ) : null}
      <TouchableOpacity
        style={styles.moreBtn}
        onPress={onOptions}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        accessibilityRole="button"
        accessibilityLabel={archived ? 'Archived plan options' : 'Plan options'}
      >
        <Ionicons name="ellipsis-vertical" size={18} color={t.colors.textSecondary} />
      </TouchableOpacity>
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

export default function PlansScreen({ navigation }) {
  const toast = useToast();
  // Selector-scoped subscription: only re-render when these specific
  // fields change. Without useShallow, the previous `useAppStore()` call
  // subscribed to every store mutation (rest timer ticks, PR queue
  // updates, set saves) which forced a full PlansScreen re-render every
  // second during a workout.
  // R9 (D70): reduceMotion left with the raw folder Modal - BottomSheet
  // owns it now.
  const { user, startWorkout, tier, userProfile, setSessionAdjustments } = useAppStore(useShallow(s => ({
    user: s.user,
    startWorkout: s.startWorkout,
    tier: s.tier,
    userProfile: s.userProfile,
    setSessionAdjustments: s.setSessionAdjustments,
  })));
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // because this screen renders plan/folder/template lists via .map.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // LOC-742 Step 5: the plan card's two buttons stack as soon as text is enlarged at all or the phone is narrower than 360
  // wide: at 360 and 1.0x the pair only just fits, and from 1.29x the primary's label was cut (the redesign's Button never
  // shrinks a label, so a pair that cannot fit must stack).
  const { fontScale: phoneTextScale, width: phoneWidth } = useWindowDimensions();
  const stackPlanButtons = !!t.redesign && (phoneTextScale >= STACK_BUTTONS_FROM_TEXT_SCALE || phoneWidth < STACK_BUTTONS_BELOW_WIDTH);
  const [activePlan, setActivePlanData] = useState(null);
  const [myPlans, setMyPlans] = useState([]);
  // Plan folders (Hevy teardown R1): organise the My plans list. FREE, no Pro gate.
  const [folders, setFolders] = useState([]);
  const [collapsedFolders, setCollapsedFolders] = useState({});
  // Name prompt drives both create and rename. { mode: 'create' | 'rename', folder }.
  const [folderPrompt, setFolderPrompt] = useState(null);
  const [folderName, setFolderName] = useState('');
  const [savingFolder, setSavingFolder] = useState(false);
  const [archivedPlans, setArchivedPlans] = useState([]);
  const [archivedExpanded, setArchivedExpanded] = useState(false);
  // Campaign 25 (PLANS-SCREEN-SPEC.md §3): the "Previous plans" collapsed
  // section mirrors archivedExpanded's own precedent -- session-scoped,
  // collapsed by default on every mount.
  const [previousExpanded, setPreviousExpanded] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [planWorkoutCounts, setPlanWorkoutCounts] = useState({});
  const [exerciseCounts, setExerciseCounts] = useState({});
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
  const [loaded, setLoaded] = useState(false);
  // The training style the active plan was built with (display only); null hides the line.
  const [activePlanStyle, setActivePlanStyle] = useState(null);
  useScreenReady('Plans', loaded);
  // D231 (app layout rework, batch 2): Avoided movements is reached inside
  // Injuries & limitations ("Movements you would rather not do"), so this
  // screen no longer reads its count or carries its own row.
  // D134: the live one-line status under the Injuries & limitations row.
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
  const injuryLines = useInjuryLines();
  // Repeat on the newest Recent session: the same flow Today's last-session row
  // had. The rows are assembled first (a calm toast names anything left out),
  // then the same readiness sheet asks, then the workout starts.
  const [showRepeatIntent, setShowRepeatIntent] = useState(false);
  const pendingRepeatRef = useRef(null); // ({ routineId, initialExercises })
  const repeatFlowRef = useRef(false);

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

  /** D134: the Injuries & limitations line, refreshed on every focus so a change made there shows here on the way back. */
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
      // One read of the active plan's facts (the same read the screen makes
      // elsewhere); best-effort, a failure just hides the style line.
      // Not awaited, so the rest of the screen never waits on it.
      (active ? getProgrammePlanFacts(active.id).catch(() => null) : Promise.resolve(null)).then((styleFacts) => {
        if (req !== ledgerLoadRef.current) return;
        setActivePlanStyle(planTrainingStyleLabel(styleFacts, { styleLocked: !!styleLockFromTags(active?.tags) }));
      });
      // FB-15 (D96): the finished block's id, so the decision card can offer
      // the summary that informs the decision.
      setActiveBlockId(block?.id ?? null);
      setMyPlans(all.filter(p => !active || p.id !== active.id));
      setFolders(folderRows || []);
      setArchivedPlans(archived || []);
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

  // ── Repeat (D231, moved from Today's last-session row, behaviour unchanged) ──
  // R2-1: one start flow at a time. The ref is synchronous so a rapid double-tap
  // cannot queue a second sheet-open that would resolve after the workout began.
  async function handleRepeatSession(session) {
    if (!session || !user?.id) return;
    if (repeatFlowRef.current || showRepeatIntent) return;
    repeatFlowRef.current = true;
    try {
      const { routineId, initialExercises, leftOutNote } = await prepareRepeatSession(session);
      // D218 (F-2, P7): anything left out is said, calmly and exactly; the repeat
      // proceeds either way.
      if (leftOutNote) toast.show(leftOutNote, { variant: 'info', duration: 5000 });
      pendingRepeatRef.current = { routineId, initialExercises };
      // D2 (Option A), as Today's Start does: a person who turned the
      // readiness ask off starts at once with no readiness signal (the exact
      // Skip path). Re-read each time so the Settings toggle applies at once.
      const promptOff = await AsyncStorage.getItem('@volyume_intent_prompt_off').catch(() => null);
      if (promptOff === 'true') {
        repeatFlowRef.current = false;
        await confirmRepeatStart(null, { soreness24hBefore: null, sleepQuality: null, energyScore: null });
        return;
      }
      setShowRepeatIntent(true);
    } catch (e) {
      logError('PlansScreen.handleRepeatSession', e, { userId: user?.id, lastSessionId: session?.id });
      toast.show('Could not load your last session. Please try again.', { variant: 'error' });
    } finally {
      repeatFlowRef.current = false;
    }
  }

  // COMP-008: an intent tap carries whatever readiness chips were set; Skip passes
  // intent null and no readiness (SessionIntentSheet). The values flow straight into
  // createWorkout, which writes them to the workout row.
  async function confirmRepeatStart(intent, readinessAnswers) {
    setShowRepeatIntent(false);
    const pending = pendingRepeatRef.current;
    if (!pending || repeatFlowRef.current) return;
    repeatFlowRef.current = true;
    try {
      const workout = await createWorkout(user.id, pending.routineId, {
        intent,
        ...readinessAnswers,
      });
      startWorkout(workout, pending.initialExercises);
      // Always pass starterSession explicitly so a normal start can never inherit
      // a stale starterSession:true param on a reused ActiveWorkout instance.
      navigation.navigate('HomeTab', { screen: 'ActiveWorkout', initial: false, params: { starterSession: false } });
      // COMP-015: compute + log this session's adjustments in the background so it
      // never delays the session opening.
      computeAndLogSessionAdjustments({ userId: user.id, workout, exercises: pending.initialExercises })
        .then(setSessionAdjustments)
        .catch(() => {});
    } catch (e) {
      logError('PlansScreen.confirmRepeatStart', e, { userId: user?.id, routineId: pending?.routineId, intent });
      toast.show('Could not start that workout. Please try again.', { variant: 'error' });
    } finally {
      pendingRepeatRef.current = null;
      repeatFlowRef.current = false;
    }
  }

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
        ? 'A new 8-week block starts today with the same workouts: 7 Growth weeks carrying on from the level you reached, then a reduction week.'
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
      const workout = await createWorkout(user.id, routine.id, {
        mesocycleWeekId: position?.activeWeekId,
      });
      const withExercises = await getRoutineExercisesWithDetails(routine.id);
      const initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
        exercise, routineExercise, sets: [],
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      startWorkout(workout, initialExercises);
      navigation.navigate('HomeTab', { screen: 'ActiveWorkout', initial: false });
    } catch (e) {
      logError('PlansScreen.handleStartNextWorkout', e, { userId: user?.id, planId: plan?.id });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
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
      toast.show('A folder with that name already exists', { variant: 'warning' });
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

  function handleDeleteFolder(folder) {
    appAlert(
      'Delete folder?',
      `"${folder.name}" will be removed. Its plans are kept and moved back to My plans.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete folder',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePlanFolder(folder.id);
              await loadData();
            } catch (e) {
              logError('PlansScreen.handleDeleteFolder', e, { userId: user?.id, folderId: folder?.id });
              toast.show("Could not delete the folder. Please try again.", { variant: 'error' });
            }
          },
        },
      ],
    );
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
        label: 'View plan',
        onPress: () => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false }),
      },
      {
        icon: 'play-circle-outline',
        label: 'Set active',
        onPress: () => handleSetActive(plan),
      },
      {
        icon: 'folder-outline',
        label: plan.folderId ? 'Move to another folder' : 'Move to folder',
        onPress: () => handleMovePlanOptions(plan),
      },
    ];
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
        // R9 (D70): archiving is reversible by its own copy (the Archived
        // section restores it), so per the house rule it commits
        // immediately with an undo toast instead of a blocking confirm.
        onPress: async () => {
          await archivePlan(plan.id);
          await loadData();
          toast.show(`${planHeadingName(plan.name)} archived. Session history stays intact.`, {
            variant: 'undo',
            action: {
              label: 'Undo',
              onPress: async () => {
                try { await unarchivePlan(plan.id); await loadData(); } catch (_) { /* best effort */ }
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
        onPress: async () => { await unarchivePlan(plan.id); await loadData(); },
      },
    ];
    peekRef.current?.open({ title: planHeadingName(plan.name), items });
  }

  async function handleTemplateOptions(routine) {
    // R9 (D70): the "..." options tap ticks selection(), same as the other
    // plan/folder options affordances, even though this one opens an
    // appAlert rather than the shared PeekMenu.
    haptics.selection();
    appAlert(routine.name, undefined, [
      { text: 'Edit', onPress: () => navigation.navigate('RoutineDetail', { routineId: routine.id }) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => appAlert(
          'Delete saved workout?',
          `"${routine.name}" will be removed.`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              // D141 item 4: the sibling folder delete above logs and tells
              // the user on failure; this one had no handling at all, so a
              // thrown softDeleteRoutine was an unhandled rejection and the
              // workout simply failed to disappear with nothing said.
              onPress: async () => {
                try {
                  await softDeleteRoutine(routine.id);
                  await loadData();
                } catch (e) {
                  logError('PlansScreen.handleDeleteRoutine', e, { userId: user?.id, routineId: routine?.id });
                  toast.show("Could not delete that workout. Please try again.", { variant: 'error' });
                }
              },
            },
          ],
        ),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function handleStartTemplate(routine) {
    try {
      const workout = await createWorkout(user.id, routine.id);
      const withExercises = await getRoutineExercisesWithDetails(routine.id);
      const initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
        exercise, routineExercise, sets: [],
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      startWorkout(workout, initialExercises);
      navigation.navigate('HomeTab', { screen: 'ActiveWorkout', initial: false });
    } catch (e) {
      logError('PlansScreen.handleStartTemplate', e, { userId: user?.id, routineId: routine?.id });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  // CP-10 batch G (2026-07-11): defined inside the component body (not
  // module scope), so it already closes over `t` from the render above --
  // wording/logic byte-identical, only the token SOURCE moved from the
  // frozen import to the live theme.
  function blockIconColor(action) {
    if (action === 'in_recovery') return t.colors.primary;
    if (action === 'post_recovery') return t.colors.success;
    return t.colors.warning;
  }

  // D231 (batch 2): when the plans could not be read and there is no plan on
  // screen, nothing here can say whether a plan week exists, so the week items
  // (the no-plan count, the strip) wait for the retry like the rest.
  const planUnknown = loadError && !activePlan;

  const showBlockCard = blockAdvice && activePlan &&
    blockAdvice.action !== 'continue' &&
    !blockSnoozed;

  // FB-04 (D96): exactly the week the advisor's dead 'continue' body is a
  // real warning -- the last accumulation week, with the recovery week next.
  const showPeakWeekNote = blockAdvice?.action === 'continue'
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
  const anyRecommended = nextBlockOptions.some((o) => o.recommended);
  function optionVariant(opt) {
    if (opt.recommended) return 'primary';
    // With nothing recommended and only one option reachable, that option
    // carries the card. Two reachable options stay visually equal unless the
    // advisor has actually suggested one.
    if (!anyRecommended && reachableOptions.length === 1) return 'primary';
    return 'secondary';
  }

  // Group the non-active plans by folder. Plans whose folder_id is null (or
  // points at a now-deleted folder) fall through to the unfiled "My plans"
  // list, so a plan can never become unreachable.
  const folderIds = new Set(folders.map(f => f.id));
  const plansByFolder = {};
  const unfiledPlans = [];
  for (const plan of myPlans) {
    if (plan.folderId && folderIds.has(plan.folderId)) {
      (plansByFolder[plan.folderId] = plansByFolder[plan.folderId] || []).push(plan);
    } else {
      unfiledPlans.push(plan);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, live.content]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />}
      >
        <ScreenHeader title="Train" />

        {/* First-load skeleton: mirror the active-plan hero + a couple of
            plan cards so the screen doesn't flash empty states before data
            arrives. Refreshes (pull-to-refresh, focus) keep the real
            content, since `loaded` stays true after the first pass. */}
        {!loaded ? (
          <View style={styles.skeletonWrap}>
            <SkeletonCard height={120} />
            <SkeletonCard height={72} />
            <SkeletonCard height={72} />
          </View>
        ) : null}

        {loaded ? (
          <>
        {/* Active Plan. Campaign 25 (PLANS-SCREEN-SPEC.md §2 item 1): the
            hero renders FIRST -- content and the three branches below are
            byte-identical to before, only their position (now ahead of the
            block-advice card) moved. */}
        {loadError && !activePlan ? (
          // EP-09/P-06: only shown when there is genuinely nothing to fall
          // back on (a refresh failure with an already-loaded active plan
          // keeps showing that plan card instead, per loadError being gated
          // on !activePlan here). A load failure must never be mistaken for
          // a confirmed "no active plan" account state.
          <EmptyState
            icon="cloud-offline-outline"
            title="Could not load your plans"
            text="Check your connection and try again. Nothing has been lost."
            actionLabel="Retry"
            onAction={loadData}
            actionAccessibilityLabel="Retry loading your plans"
          />
        ) : activePlan ? (
          <View style={styles.section}>
            <Card style={[styles.activePlanCard, live.activePlanCard]}>
              <View style={styles.activePlanHeader}>
                <View style={[styles.activeBadge, live.activeBadge]}>
                  <Text style={[styles.activeBadgeText, live.activeBadgeText]}>Active</Text>
                </View>
                <TouchableOpacity onPress={() => handlePlanOptions(activePlan)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityRole="button" accessibilityLabel="Plan options">
                  <Ionicons name="ellipsis-vertical" size={18} color={t.colors.textSecondary} />
                </TouchableOpacity>
              </View>
              {/* Must-fix 3 (2026-07-11): this is the card heading, so it drops the
                  "N×/Week" frequency baked into activePlan.name (see planDisplay.js);
                  the raw name is unchanged everywhere else it is read. */}
              {t.redesign ? (
                // LOC-742 Step 5 (review items 11, 43, 47): the programme name
                // is clamped at two lines (four at large text), a look-alike
                // sibling is told apart on its own line, and "Show full name"
                // appears only when the name is actually cut. It is the same
                // heading string every other screen draws (planHeadingName).
                <ClampedName
                  testID="train-plan-name"
                  name={planHeadingName(activePlan.name)}
                  siblings={[...myPlans, ...archivedPlans].map((p) => planHeadingName(p.name))}
                  role="subject"
                />
              ) : (
                <Text style={[styles.activePlanName, live.activePlanName]}>{planHeadingName(activePlan.name)}</Text>
              )}
              {planWorkoutCounts[activePlan.id] ? (
                <Text style={[styles.activePlanMeta, live.activePlanMeta]}>
                  {planWorkoutCounts[activePlan.id]} workout{planWorkoutCounts[activePlan.id] !== 1 ? 's' : ''}
                </Text>
              ) : null}
              {/* D231 (batch 2): the training style is a plain line now, not its own
                  tappable row (Adjust training plan below is the one door). Same
                  rules as before: from the plan's own facts, hidden for library,
                  authored, style-locked and competing-category plans. */}
              {activePlanStyle ? (
                <Text testID="active-plan-style" style={[styles.activePlanMeta, live.activePlanMeta]}>
                  Training style: {activePlanStyle}
                </Text>
              ) : null}
              {/* D139 (finding: "the one good block definition sat behind a
                  tooltip on a secondary screen while 'Week N of M' hid
                  whenever the advisor was not on 'continue'"): the block
                  position now renders whenever a block exists, on every
                  advisor branch, not only 'continue' -- with a state-aware
                  label (recovery week; block finished, awaiting a decision)
                  and the same block definition MesocycleBuilderScreen's own
                  tooltip carries, from the one shared constant. */}
              {blockAdvice?.blockStatus && (
                <View style={styles.activePlanWeekRow}>
                  <Text style={[styles.activePlanWeek, live.activePlanWeek]}>
                    {blockAdvice.blockStatus.status === 'recovery'
                      ? `Recovery week, week ${blockAdvice.blockStatus.currentWeek} of ${blockAdvice.blockStatus.totalWeeks}`
                      : blockAdvice.blockStatus.status === 'completed_awaiting_decision'
                        ? 'Block finished'
                        : `Week ${blockAdvice.blockStatus.currentWeek} of ${blockAdvice.blockStatus.totalWeeks}`}
                  </Text>
                  <InfoTooltip text={BLOCK_DEFINITION} size={13} />
                </View>
              )}
              {/* FB-04 (D96): the only forward warning in the product --
                  "One more week before your recovery week. Push hard this
                  week. It's your peak." -- was composed by the advisor's
                  'continue' branch and then never rendered, because the
                  block card is hidden on 'continue'. It is surfaced here in
                  the week it is true, so a first-time user meets the
                  recovery week having been told it is coming. The other
                  'continue' bodies ("Training is going well. Stay on plan.")
                  stay unrendered: they add nothing this card does not say. */}
              {blockAdvice?.action === 'continue' && showPeakWeekNote && (
                <Text style={[styles.proCoachNote, live.proCoachNote]}>{blockAdvice.body}</Text>
              )}
              {/* D231 (batch 2): this week's days, moved from Progress: the plan
                  week's count and the seven day cells from the one view-model
                  (planWeek.js), drawn by the same PlanWeekCard. They show the
                  week, so the "Your coach reviews this plan each week..."
                  paragraph and the separate "Week complete. Your next session is
                  on Monday." line are gone. */}
              {trainWeek.showPlanWeek ? (
                <PlanWeekCard summary={trainWeek.planWeekSummary} embedded testID="train-plan-week" />
              ) : null}
              {/* B-1 (F-18): once every required session this week is
                  resolved there is no "next workout" to start, and the row
                  used to start session 1 again. Its action becomes the
                  choice, mirroring Today's own week-complete hero. */}
              <View style={[styles.activePlanActions, stackPlanButtons && styles.activePlanActionsStacked]}>
                {/* R9 (D70): startNextBtn -> shared Button primary (fires its
                    own selection() tick on press). */}
                <Button
                  variant="primary"
                  icon={weekComplete ? 'list-outline' : 'play'}
                  title={weekComplete ? 'Do another session' : 'Start next workout'}
                  onPress={() => (weekComplete
                    ? navigation.navigate('PlanDetail', { planId: activePlan.id, isLibrary: false })
                    : handleStartNextWorkout(activePlan))}
                  accessibilityLabel={weekComplete ? 'Do another session from your plan' : 'Start next workout'}
                  style={stackPlanButtons ? undefined : styles.startNextBtnWrap}
                />
                {/* B-1 (F-18): in the week-complete state the primary above
                    already opens the plan (to choose an extra session), so a
                    second button to the same screen would be noise. Nothing
                    is lost: the destination is identical. */}
                {weekComplete ? null : (
                  <Button
                    variant="secondary"
                    title="View plan"
                    onPress={() => navigation.navigate('PlanDetail', { planId: activePlan.id, isLibrary: false })}
                    accessibilityLabel="View plan"
                  />
                )}
              </View>
            </Card>
          </View>
        ) : (
          <>
          {/* FOUNDER DECISION (fully free, no tier split): the Free no-plan
             branch (FreeStarter quiz) is retired -- this is the only
             no-plan state now.
             C5-P10-09 (D96): the Pro no-plan state used to be an inert Card
             naming an action it did not offer ("Start with a plan" is the
             FREE path's route to the starter quiz; there was no Pro
             affordance with that name, no onPress and no button). It gets
             the same real two-CTA EmptyState shape the free branch had,
             with the coach-built plan Home's Pro branch already offers, so
             the verb and the action finally agree. */
          /* D141 item 10a: unified with HomeScreen's own no-plan copy.
             Voice rule applied: COACHING_VOICE_SYNTHESIS_LOCKED.md addendum
             "actor-naming rule (two registers)" (line ~836) -- "Volyume"
             names the app only (saving, syncing, reminders), never the
             coaching decider; building the plan is Precision Coaching's
             call, so the actor is "your coach", the locked informal actor
             for running prose (line ~829-830), not collaborative "we".
             Noun unified to "setup" (was "profile" here). Plans' own extra
             clause (the library) is kept. */}
          <EmptyState
            icon="barbell-outline"
            title="No active plan yet"
            text={`Start with a plan and your coach builds one from your setup, or browse the library and pick one yourself. ${BLOCK_START_SENTENCE}`}
            actionLabel="Start with a plan"
            onAction={handleStartWithPlanPress}
            actionAccessibilityLabel="Start with a plan built from your setup"
            busy={preparingPlan}
            secondaryLabel="Browse plans"
            onSecondary={() => navigation.navigate('PlanLibrary')}
            secondaryAccessibilityLabel="Browse the plan library"
          />
          {/* D231 (batch 2): with no active plan the week's count ("2 sessions so
              far this week", planWeek.js's no-plan variant) shows here, as it did
              on Progress. */}
          {trainWeek.showPlanWeek ? (
            <PlanWeekCard summary={trainWeek.planWeekSummary} testID="train-plan-week" />
          ) : null}
          </>
        )}

        {/* D231 (batch 2): this week's training volume strip, moved from Progress
            with its logic and its tap (the one-week volume view). Its own card
            now, under the plan card, instead of inside the plan-week card. */}
        {!planUnknown && trainWeek.showPlanWeek && trainWeek.hasData ? (
          <Card testID="train-volume-strip">
            <VolumeStrip
              strip={trainWeek.strip}
              legendItems={trainWeek.legendItems}
              onOpen={() => navigation.navigate('VolumeHeatmap', { windowWeeks: 1 })}
            />
          </Card>
        ) : null}

        {/* Block advisor card */}
        {showBlockCard && (
          <Card style={[
            styles.blockCard,
            blockAdvice.action === 'heads_up' && [styles.blockCardHeadsUp, live.blockCardHeadsUp],
            blockAdvice.action === 'early_deload' && [styles.blockCardWarning, live.blockCardWarning],
            blockAdvice.action === 'in_recovery' && [styles.blockCardRecovery, live.blockCardRecovery],
            blockAdvice.action === 'post_recovery' && [styles.blockCardComplete, live.blockCardComplete],
          ]}>
            <View style={styles.blockCardHeader}>
              <View style={[styles.blockCardIconWrap, live.blockCardIconWrap]}>
                <Ionicons
                  name={BLOCK_ICON[blockAdvice.action] || 'information-circle-outline'}
                  size={20}
                  color={blockIconColor(blockAdvice.action)}
                />
              </View>
              <Text style={[styles.blockCardTitle, live.blockCardTitle]}>{blockAdvice.headline}</Text>
            </View>

            <Text style={[styles.blockCardBody, live.blockCardBody]}>{blockAdvice.body}</Text>

            {/* C16 phase C: the recovery-week heads-up. It says a review is
                coming and what it will consider. It promises no changes,
                because none have been decided yet. */}
            {blockAdvice.reviewHeadsUp && (
              <Text style={[styles.blockReviewHeadsUp, live.blockReviewHeadsUp]}>
                {blockAdvice.reviewHeadsUp}
              </Text>
            )}

            {/* C16 phase C: the programme verdict, in user language, on the
                persistent decision surface. Shown beside the volume
                recommendation, never instead of it: a block boundary always
                evaluates volume, and structure only when there is history
                for it. Nothing here has happened yet. */}
            {blockAdvice.programmeReview?.copy && (
              <View style={[styles.programmeVerdict, live.programmeVerdict]}>
                <Text style={[styles.programmeVerdictTitle, live.programmeVerdictTitle]}>
                  {blockAdvice.programmeReview.copy.title}
                </Text>
                <Text style={[styles.programmeVerdictBody, live.programmeVerdictBody]}>
                  {blockAdvice.programmeReview.copy.body}
                </Text>
              </View>
            )}

            {/* Signal chips, shown for early_deload and heads_up */}
            {blockAdvice.signals?.filter(s => s.severity !== 'info').length > 0 && (
              <View style={styles.signalRow}>
                {blockAdvice.signals.filter(s => s.severity !== 'info').map((sig, i) => (
                  <View key={i} style={[styles.signalChip, live.signalChip, sig.severity === 'high' && [styles.signalChipHigh, live.signalChipHigh]]}>
                    <Text style={[styles.signalChipText, live.signalChipText, sig.severity === 'high' && [styles.signalChipTextHigh, live.signalChipTextHigh]]}>
                      {sig.label}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Next block recommendation */}
            {blockAdvice.nextBlock && (
              <View style={[styles.nextBlockSection, live.nextBlockSection]}>
                {blockAdvice.action === 'in_recovery' && (
                  <Text style={[styles.nextBlockPreLabel, live.nextBlockPreLabel]}>After your recovery week</Text>
                )}
                {/* C8 Work 1: recommendation and explanation come from ONE
                    source - the same seed evidence the lines below show. */}
                <Text style={[styles.nextBlockHeadline, live.nextBlockHeadline]}>{nextBlockDecided.headline}</Text>
                <Text style={[styles.nextBlockBody, live.nextBlockBody]}>{nextBlockDecided.body}</Text>

                {/* Stage 8 (§3.6): the block-end story, muscle by muscle,
                    each line the ledger's own delta-composed rationale.
                    FQ-2 (D96): the rows render with the decision whatever
                    the advisor favours -- a well-run block never silently
                    discards its own ledger again (FB-19) -- gated only on
                    the Pro entitlement in loadData, since they are the
                    coaching decision's evidence. The framing line below
                    keeps the forward claims honest now that both options
                    are on the card. The recovery proposal line is a
                    user-call statement and renders for any post_recovery
                    card. */}
                {blockAdvice.action === 'post_recovery'
                  && (ledgerStory?.rows?.length || ledgerStory?.recoveryLine) ? (
                    <View style={styles.ledgerStory}>
                      {ledgerStory.rows?.length ? (
                        <Text style={[styles.ledgerStoryLabel, live.ledgerStoryLabel]}>
                          What this block showed
                        </Text>
                      ) : null}
                      {(ledgerStory.rows || []).map((row) => (
                        <Text key={row.muscle} style={[styles.ledgerStoryLine, live.nextBlockBody]}>
                          {row.rationale}
                        </Text>
                      ))}
                      {/* C8 Work 1 (RA6-8/RA6-9): the REAL difference between
                          the two options, computed from the seed ranges the
                          adjust intent would actually use. When there is no
                          meaningful difference the preview says so plainly
                          rather than implying adaptation. Falls back to the
                          previous framing line only when the preview could
                          not be built. */}
                      {ledgerStory.rows?.length ? (
                        adjustPreview ? (
                          <>
                            <Text style={[styles.ledgerStoryLabel, live.ledgerStoryLabel]}>
                              {adjustPreview.meaningful
                                ? 'What continuing with adjustments would change'
                                : 'What continuing with adjustments would change: nothing'}
                            </Text>
                            {adjustPreviewLines(adjustPreview).map((line, i) => (
                              <Text key={String(i)} style={[styles.ledgerStoryLine, live.nextBlockBody]}>
                                {line}
                              </Text>
                            ))}
                            <Text style={[styles.ledgerStoryLine, live.nextBlockBody]}>
                              {adjustPreview.meaningful
                                ? 'Running the plan again keeps the same targets as last time.'
                                : 'Either option gives you the same training week.'}
                            </Text>
                          </>
                        ) : (
                          <Text style={[styles.ledgerStoryLine, live.nextBlockBody]}>
                            {ledgerStory.allUnjudged
                              ? 'This block did not log enough recovery feedback to judge these, so this time both options start the next block from the same targets.'
                              : 'These apply if you continue with adjustments. Running the plan again keeps the same targets as last time.'}
                          </Text>
                        )
                      ) : null}
                      {ledgerStory.recoveryLine ? (
                        <Text style={[styles.ledgerStoryLine, live.nextBlockBody]}>
                          {ledgerStory.recoveryLine}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                {/* FB-15 (D96): the block summary, reachable AT the decision
                    it exists to inform. A finished block keeps is_active = 1
                    until the next one is created, so it appeared in neither
                    "Past blocks" nor MesocycleBuilder's "View block summary"
                    button for the entire awaiting-decision window -- the one
                    screen that answers "what did this block show" was
                    reachable only after the decision had been made. */}
                {blockAdvice.action === 'post_recovery' && activeBlockId && (
                  <Button
                    variant="tertiary"
                    size="sm"
                    fullWidth={false}
                    icon="document-text-outline"
                    title="See what this block showed"
                    onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'BlockReflection', { mesocycleId: activeBlockId })}
                    accessibilityLabel="See what this block showed"
                  />
                )}

                {/* CTAs only shown when block is complete and recovery is done.
                    FQ-2 (D96): BOTH next-block options render, side by side as
                    equally reachable choices. Before this, the advisor returned
                    ONE object and the screen rendered ONE primary button, so
                    the other path was unreachable from the only decision
                    surface in the app (FB-31) and which one you got turned on
                    weekly check-in readiness (FB-19/FB-36). The advisor is now
                    advice: it may mark one option "Suggested" and explains why
                    in the headline/body above, and it can neither hide nor
                    pre-select away the other. Every option still goes through
                    handleRestartPlan's explicit confirm (FB-34/35 unchanged:
                    nothing transitions on its own). */}
                {blockAdvice.action === 'post_recovery' && (
                  <View style={styles.blockDecision}>
                    {reachableOptions.length > 1 ? (
                      // RA-6 (D96, Review A): the entire difference between
                      // the two options rests on "weekly set targets", a
                      // term unglossed at the most consequential decision
                      // in the app. GLOSSARY.volume defines it plainly.
                      <Text style={[styles.nextBlockBody, live.nextBlockBody]}>
                        Both options are open. Whichever you choose, the new block starts today.{' '}
                        <InfoTooltip text={GLOSSARY.volume} size={13} />
                      </Text>
                    ) : null}

                    {nextBlockOptions.map((opt) => (
                      <View key={opt.intent} style={styles.blockOption}>
                        {/* R9 (D70): the shared Button primitive. Primary
                            fires its own selection() tick, so no manual
                            haptic here. */}
                        {/* FOUNDER DECISION (fully free, no tier split):
                            nextBlockOptions is built with isPro: true now,
                            so no option is ever locked -- the ProUpgrade
                            route and the ProBadge/"Part of Pro" tag below
                            are retired. */}
                        <Button
                          variant={optionVariant(opt)}
                          icon={opt.intent === 'repeat' ? 'refresh-outline' : 'trending-up-outline'}
                          title={opt.label}
                          onPress={() => handleRestartPlan(opt.intent)}
                          // The adjusted route reads the plan and dry-runs the
                          // generator before it can show the review, so the
                          // button reports that rather than sitting inert.
                          loading={preparingReview && opt.intent === 'adjust'}
                          disabled={preparingReview}
                          accessibilityLabel={opt.label}
                        />
                        {opt.recommended ? (
                          <View style={styles.blockOptionTags}>
                            <Text style={[styles.blockOptionFlag, live.blockOptionFlag]}>Suggested</Text>
                          </View>
                        ) : null}
                        <Text style={[styles.blockOptionDetail, live.blockOptionDetail]}>
                          {opt.detail}
                        </Text>
                      </View>
                    ))}

                    {/* FOUNDER DECISION (fully free, no tier split): this
                        always opens PlanUpdate now -- the Free route to
                        PlanLibrary/ProUpgrade (D94, Campaign 3, F1) is
                        retired. */}
                    <Button
                      variant="secondary"
                      title={blockAdvice.nextBlock.secondaryLabel}
                      onPress={() => {
                        // D139 item 9: funnel telemetry, the block decision
                        // by intent -- 'change' for the "Change my training
                        // setup" route.
                        if (user?.id) track(user.id, 'block_decision', { intent: 'change' }).catch(() => {});
                        navigation.navigate('PlanUpdate');
                      }}
                      accessibilityLabel={blockAdvice.nextBlock.secondaryLabel}
                    />
                  </View>
                )}
              </View>
            )}

            {/* Early deload dismiss options */}
            {blockAdvice.action === 'early_deload' && (
              <View style={styles.blockCardActions}>
                {/* D204 addendum 3 (lead ruling, 2026-09-26): one honest action.
                    The card describes signs of fatigue and says the plan sets
                    the sessions; the old pair ("Got it, ease off this week" and
                    "Keep going") both only snoozed it, and the first told the
                    athlete to ease off beside a body saying it is not an
                    instruction. R9 (D70): Button primary fires its own
                    selection() tick, so handleSnoozeBlock gets no manual one. */}
                <Button
                  variant="primary"
                  title="Got it"
                  onPress={handleSnoozeBlock}
                  accessibilityLabel="Got it"
                  style={styles.blockCtaButton}
                />
              </View>
            )}

            {/* Snooze links for recovery states */}
            {(blockAdvice.action === 'in_recovery' || blockAdvice.action === 'post_recovery') && (
              <TouchableOpacity
                onPress={() => { haptics.selection(); handleSnoozeBlock(); }}
                style={styles.blockSnooze}
                accessibilityRole="button"
                accessibilityLabel={blockAdvice.action === 'in_recovery'
                  ? 'Remind me after recovery week'
                  : 'Not quite ready. Remind me later.'}
              >
                <Text style={[styles.blockSnoozeText, live.blockSnoozeText]}>
                  {blockAdvice.action === 'in_recovery'
                    ? 'Remind me after recovery week'
                    : 'Not quite ready. Remind me later.'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Heads-up acknowledge: lets the user close the banner once
                they've read it. Reuses the same 7-day snooze used by the
                recovery states; the next weekly check-in (or fresh signals)
                will surface the banner again if conditions still apply. */}
            {blockAdvice.action === 'heads_up' && (
              <TouchableOpacity onPress={() => { haptics.selection(); handleSnoozeBlock(); }} style={styles.blockSnooze} accessibilityRole="button" accessibilityLabel="Got it">
                <Text style={[styles.blockSnoozeText, live.blockSnoozeText]}>Got it</Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* Founder correction 2026-09-08: this card ("Programmes from the
            community", linking to Community's discover segment focused on
            "programmes") was removed. The shared-programme layer it pointed
            at was retired by the 2026-09-07 community product audit
            (migrate_164 gap closure) - Community was rebuilt around
            connecting with other people who train, not sharing programmes,
            so the destination this card promised no longer exists. */}

        {/* Recent sessions (D231, batch 2: moved from Progress, same cards and the
            same tap to the read-only Workout Summary), with the All sessions door.
            The newest card carries Repeat, moved from Today's last-session row. */}
        {trainWeek.recentSessions.length > 0 && (
          <View style={styles.section}>
            <View style={styles.rowBetween}>
              <SectionLabel>Recent sessions</SectionLabel>
              {/* R9 (D70): seeAllButton -> shared Button outline sm. */}
              <Button
                variant="outline"
                size="sm"
                fullWidth={false}
                icon="list-outline"
                title="All sessions"
                onPress={() => navigation.navigate('WorkoutHistory')}
                accessibilityLabel="See all sessions"
              />
            </View>
            {trainWeek.recentSessions.map((w, i) => {
              // L04-1 (design audit 2026-07-09): the cards open WorkoutSummary
              // (read-only). D218 (founder order 2026-10-03, audit F-2): the params
              // are the shared session report's (src/lib/sessionReport.js), the
              // very object History's "View summary" and "Rate your last session"
              // carry, over the unfiltered, survivor-aware exercise lookup the
              // hook returns (null until loaded, which the helper accepts).
              const mySets = trainWeek.allSets.filter(set => set.workoutId === w.id);
              return (
                <RecentSessionCard
                  key={w.id}
                  workout={w}
                  onPress={() => navigation.navigate('WorkoutSummary', {
                    ...sessionSummaryParams(w, mySets, trainWeek.exerciseLookup),
                    // Founder device report 2026-08-24: without the routine the
                    // summary has nothing to title the session with and its share
                    // card falls back to a join of the first two exercise names,
                    // which then moves whenever an exercise is swapped.
                    routineId: w.routineId ?? null,
                    routineName: w.routineName ?? null,
                  })}
                  onRepeat={i === 0 ? () => handleRepeatSession(w) : null}
                />
              );
            })}
          </View>
        )}

        {/* Your setup (D231, batch 2): the two ways to change what the plan is
            built from. Avoided movements is reached inside Injuries & limitations
            ("Movements you would rather not do"), and the Training style row is
            the plain line on the plan card, so neither has a row of its own. */}
        <View style={styles.section}>
          <SectionLabel>Your setup</SectionLabel>
          <NavGroup>
            {/* D139 (finding: "'Adjust training plan' rendered with no plan to
                adjust"): with no active plan there is nothing for it to adjust. */}
            {activePlan ? (
              <NavRow
                icon="flag-outline"
                label="Adjust training plan"
                sub="Change days, equipment or focus areas"
                onPress={() => navigation.navigate('PlanUpdate')}
              />
            ) : null}
            {/* D134 (founder 2026-09-03): always shown - the thing every plan is
                built from lives where plans are built. The live line is its one
                sub line. */}
            <NavRow
              icon="body-outline"
              label="Injuries & limitations"
              sub={hytSummary.sub}
              onPress={() => navigation.navigate('HowYouTrain')}
            />
            {/* The always-on lines from Today (works around an injury, the build-
                back line, could-not-check), plain text under the row with the
                conditions they had. */}
            <InjuryLines lines={injuryLines} hasPlan={!!activePlan} />
          </NavGroup>
        </View>

        {/* Plans (D231, batch 2): the plan library (only with an active plan, as
            before: with none, the empty state above already offers "Browse
            plans"), Create your own, and Past blocks (the training blocks
            screen, today's "Training blocks" row). */}
        <View style={styles.section}>
          <SectionLabel>Plans</SectionLabel>
          <NavGroup>
            {activePlan ? (
              <NavRow
                icon="library-outline"
                label="Pick from the plan library"
                sub="Choose a ready-made plan"
                onPress={() => navigation.navigate('PlanLibrary')}
              />
            ) : null}
            <NavRow
              icon="create-outline"
              label="Create your own"
              sub="Choose every exercise yourself"
              onPress={() => navigation.navigate('ManualBuilder')}
            />
            <NavRow
              icon="layers-outline"
              label="Past blocks"
              sub="Completed blocks and long-term progress"
              onPress={() => navigation.navigate('MesocycleBuilder')}
            />
          </NavGroup>
        </View>

        {/* Previous plans. Campaign 25 (PLANS-SCREEN-SPEC.md §2 item 4): the
            NEW collapsed section replacing the previously always-open
            Folders + "My plans" stacks. Collapsed by default on every mount
            (session-scoped, archivedExpanded's own precedent); renders
            nothing at all when there are no non-active plans (no empty
            shell -- §4 edge case). N = myPlans.length (filed + unfiled). */}
        {myPlans.length > 0 && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.archivedHeader}
              onPress={() => setPreviousExpanded(v => !v)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityState={{ expanded: previousExpanded }}
              accessibilityLabel={`Previous plans, ${myPlans.length}`}
            >
              <Text style={[styles.archivedHeaderText, live.archivedHeaderText]}>
                Previous plans · {myPlans.length}
              </Text>
              <Ionicons
                name={previousExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={t.colors.textSecondary}
              />
            </TouchableOpacity>
            {previousExpanded && (
              <>
                {/* Folders are only shown when they already exist. Folder
                    creation is intentionally hidden from the main Train
                    surface to keep the core coaching flow clean. Toggle,
                    options and a11y semantics, and the empty-folder copy,
                    are byte-identical to before this campaign; only each
                    folder's body content (compact rows, not renderPlanCard)
                    changed. */}
                {folders.length > 0 && folders.map(folder => {
                  const filed = plansByFolder[folder.id] || [];
                  const collapsed = !!collapsedFolders[folder.id];
                  return (
                    <View key={folder.id} style={[styles.folderBlock, live.folderBlock]}>
                      {/* AX-11 (launch accessibility audit): the folder-options
                          button used to be a TouchableOpacity nested inside this
                          header TouchableOpacity, so an accessible iOS parent
                          grouped it and it was never a separate VoiceOver focus
                          stop. folderHeader (row/gap/padding, unchanged) now
                          wraps a plain View instead of being touchable itself;
                          its two children -- folderHeaderPress (the toggle,
                          flex:1) and the options button -- are true siblings, and
                          folderHeaderPress's own row+gap reproduces the same
                          uniform gap:sm the five items used to share, so the
                          pixel layout is unchanged (verified in
                          PlansScreen.optionsButtonSiblings.guard.test.js). */}
                      <View style={styles.folderHeader}>
                        <TouchableOpacity
                          style={styles.folderHeaderPress}
                          onPress={() => toggleFolder(folder.id)}
                          onLongPress={() => handleFolderOptions(folder)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: !collapsed }}
                          accessibilityLabel={`${folder.name}, ${filed.length} plan${filed.length !== 1 ? 's' : ''}`}
                        >
                          <Ionicons
                            name={collapsed ? 'chevron-forward' : 'chevron-down'}
                            size={16}
                            color={t.colors.textSecondary}
                          />
                          <Ionicons name="folder-outline" size={16} color={t.colors.textSecondary} />
                          <Text style={[styles.folderName, live.folderName]} numberOfLines={1}>{folder.name}</Text>
                          <Text style={[styles.folderCount, live.folderCount]}>{filed.length}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.moreBtn}
                          onPress={() => handleFolderOptions(folder)}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                          accessibilityRole="button"
                          accessibilityLabel={`${folder.name} folder options`}
                        >
                          <Ionicons name="ellipsis-vertical" size={18} color={t.colors.textSecondary} />
                        </TouchableOpacity>
                      </View>
                      {!collapsed && (
                        filed.length > 0
                          ? (
                            <View style={[styles.folderBody, live.folderBody]}>
                              {filed.map((plan, i) => (
                                <CompactPlanRow
                                  key={plan.id}
                                  plan={plan}
                                  meta={planWorkoutCounts[plan.id] ? `${planWorkoutCounts[plan.id]} workout${planWorkoutCounts[plan.id] !== 1 ? 's' : ''}` : null}
                                  onPress={() => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false })}
                                  onLongPress={() => handlePlanOptions(plan)}
                                  onOptions={() => handlePlanOptions(plan)}
                                  onSetActive={() => handleSetActive(plan)}
                                  isLast={i === filed.length - 1}
                                />
                              ))}
                            </View>
                          )
                          : <Text style={[styles.folderEmpty, live.folderEmpty]}>No plans in here yet. Use a plan&apos;s options to move it in.</Text>
                      )}
                    </View>
                  );
                })}

                {/* Unfiled plans. Plans not in any folder, or whose folder was
                    deleted, always live here so a plan is never hidden (§4
                    deleted-folder fallthrough). No "My plans" sub-label --
                    the section header above already covers them. */}
                {unfiledPlans.length > 0 && (
                  <View style={[styles.compactListBody, live.compactListBody]}>
                    {unfiledPlans.map((plan, i) => (
                      <CompactPlanRow
                        key={plan.id}
                        plan={plan}
                        meta={planWorkoutCounts[plan.id] ? `${planWorkoutCounts[plan.id]} workout${planWorkoutCounts[plan.id] !== 1 ? 's' : ''}` : null}
                        onPress={() => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false })}
                        onLongPress={() => handlePlanOptions(plan)}
                        onOptions={() => handlePlanOptions(plan)}
                        onSetActive={() => handleSetActive(plan)}
                        isLast={i === unfiledPlans.length - 1}
                      />
                    ))}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* Archived Plans. Campaign 25 (PLANS-SCREEN-SPEC.md §2 item 5, §5):
            kept as its own section (a deliberate "I am done with this" user
            act, distinct from Previous plans), same header idiom, same
            position (last), same collapsed-by-default behaviour. The
            duplicated full-card JSX is retired: expanded content is now the
            SAME compact row component the Previous section uses, with the
            archived name-style variant and no inline Set-active -- restoring
            activation stays inside handleArchivedPlanOptions's sheet exactly
            as before. */}
        {archivedPlans.length > 0 && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.archivedHeader}
              onPress={() => setArchivedExpanded(v => !v)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityState={{ expanded: archivedExpanded }}
              accessibilityLabel={`Archived plans, ${archivedPlans.length}`}
            >
              <Text style={[styles.archivedHeaderText, live.archivedHeaderText]}>
                Archived plans · {archivedPlans.length}
              </Text>
              <Ionicons
                name={archivedExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={t.colors.textSecondary}
              />
            </TouchableOpacity>
            {archivedExpanded && (
              <View style={[styles.compactListBody, live.compactListBody]}>
                {archivedPlans.map((plan, i) => (
                  <CompactPlanRow
                    key={plan.id}
                    plan={plan}
                    meta={planWorkoutCounts[plan.id] ? `${planWorkoutCounts[plan.id]} workout${planWorkoutCounts[plan.id] !== 1 ? 's' : ''}` : null}
                    onPress={() => navigation.navigate('PlanDetail', { planId: plan.id, isLibrary: false })}
                    onLongPress={() => handleArchivedPlanOptions(plan)}
                    onOptions={() => handleArchivedPlanOptions(plan)}
                    onSetActive={null}
                    archived
                    isLast={i === archivedPlans.length - 1}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* Workout Templates. Not part of the spec's five-section target
            architecture (spec silent on it); left in its existing relative
            position -- immediately after Archived, which it already
            followed -- since only the Training-blocks row and action cards
            that used to sit after it were named for relocation. */}
        {templates.length > 0 && (
          <View style={styles.section}>
            <SectionLabel>Saved workouts</SectionLabel>
            <Text style={[styles.sectionSubtitle, live.sectionSubtitle]}>Saved workouts you can start directly.</Text>
            {templates.map(routine => (
              <Card key={routine.id} style={styles.templateCard}>
                <View style={styles.templateMain}>
                  <Text style={[styles.templateName, live.templateName]} numberOfLines={2}>{routine.name}</Text>
                  {exerciseCounts[routine.id] ? (
                    <Text style={[styles.templateMeta, live.templateMeta]}>{exerciseCounts[routine.id]} exercises</Text>
                  ) : null}
                </View>
                <View style={styles.templateActions}>
                  {/* R9 (D70): startTemplateBtn -> shared Button secondary sm. */}
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    icon="play"
                    title="Start"
                    onPress={() => handleStartTemplate(routine)}
                    accessibilityLabel={`Start ${routine.name}`}
                  />
                  <TouchableOpacity
                    style={styles.moreBtn}
                    onPress={() => handleTemplateOptions(routine)}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    accessibilityRole="button"
                    accessibilityLabel="Routine options"
                  >
                    <Ionicons name="ellipsis-vertical" size={18} color={t.colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}
          </>
        ) : null}

      </ScrollView>
      <PeekMenu ref={peekRef} />

      {/* D231 (batch 2): the readiness ask for Repeat, the same sheet Today's own
          Start workout uses. */}
      <SessionIntentSheet
        visible={showRepeatIntent}
        onClose={() => { setShowRepeatIntent(false); pendingRepeatRef.current = null; }}
        onConfirm={confirmRepeatStart}
      />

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
          variant="primary"
          title="Got it"
          onPress={() => setSeedReceipt(null)}
          accessibilityLabel="Got it"
          style={styles.receiptBtn}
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

        <Button
          variant="emphatic"
          title="Start next block"
          onPress={confirmNextBlockReview}
          accessibilityLabel="Start next block"
          style={styles.receiptBtn}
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
          onChangeText={setFolderName}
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
            style={styles.folderSheetCancelButton}
            textStyle={[styles.folderSheetCancel, live.folderSheetCancel]}
            onPress={() => { if (!savingFolder) setFolderPrompt(null); }}
            disabled={savingFolder}
            accessibilityLabel="Cancel"
          />
          <Button
            title="Save"
            size="sm"
            fullWidth={false}
            style={styles.folderSheetSaveButton}
            textStyle={[styles.folderSheetSave, live.folderSheetSave]}
            onPress={handleSaveFolder}
            disabled={!folderName.trim() || savingFolder}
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
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  skeletonWrap: { gap: spacing.lg },
  section: { gap: spacing.md },
  sectionSubtitle: { ...type.caption, color: colors.textMuted, marginTop: -spacing.sm },

  // Folders (Hevy teardown R1)
  foldersHeaderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  folderBlock: {
    borderWidth: 1, borderColor: colors.borderSubtle, borderRadius: radius.lg,
    backgroundColor: colors.surface, overflow: 'hidden',
  },
  folderHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
  },
  // AX-11: the toggle-pressable's own row, sibling to moreBtn inside
  // folderHeader. flex: 1 takes the same remaining width the whole row used
  // to give folderName, and its own gap: sm reproduces the uniform spacing
  // the five original children shared.
  folderHeaderPress: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1,
  },
  folderName: { flex: 1, ...type.bodyStrong, color: colors.textPrimary },
  folderCount: { ...type.num('caption'), color: colors.textMuted },
  // Campaign 25: folderBody now holds CompactPlanRow children directly (no
  // per-row Card, so no gap/padding of its own -- each row self-pads and
  // draws its own hairline divider); only the separator from the header
  // above survives from the pre-campaign style.
  folderBody: {
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  folderEmpty: {
    ...type.caption, color: colors.textMuted,
    paddingHorizontal: spacing.md, paddingBottom: spacing.md,
  },

  // Folder name prompt
  // R9 (D70): folderModalFill/backdrop/folderSheet deleted - the shared
  // BottomSheet owns scrim and panel chrome now.
  folderSheetTitle: { ...type.bodyStrong, color: colors.textPrimary },
  // FB-24 (D96): the next-block receipt sheet.
  receiptTitle: { ...type.h3, color: colors.textPrimary, marginBottom: spacing.xs },
  receiptSub: { ...type.bodySm, color: colors.textMuted, marginBottom: spacing.lg },
  receiptRow: { marginBottom: spacing.md, gap: spacing.xs },
  receiptRowTitle: { ...type.bodyStrong, color: colors.textPrimary },
  receiptRowBody: { ...type.bodySm, color: colors.textSecondary, marginBottom: spacing.sm },
  receiptBtn: { marginTop: spacing.md },
  folderInputField: { borderRadius: radius.md },
  folderInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
  },
  folderSheetActions: {
    flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm,
  },
  folderSheetCancelButton: { borderRadius: radius.md },
  folderSheetCancel: { ...type.label, color: colors.textSecondary },
  folderSheetSaveButton: { borderRadius: radius.md },
  folderSheetSave: { ...type.label },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  proCoachNote: {
    fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 18,
    borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm,
  },

  noActivePlanRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
  },
  noActivePlanText: { ...type.bodySm, flex: 1, color: colors.textMuted },

  activePlanCard: {
    borderColor: withAlpha(colors.primary, alpha.edge), gap: spacing.md,
  },
  activePlanHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activeBadge: {
    backgroundColor: colors.primaryBg, borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.strong),
  },
  activeBadgeText: { fontSize: fontSize.xs, color: colors.primary, fontFamily: fontFamily.heavy, fontWeight: fontWeight.black },
  activePlanName: { fontSize: fontSize.xl, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary },
  activePlanMeta: { fontSize: fontSize.sm, color: colors.textSecondary },
  activePlanWeek: { ...type.num('caption'), color: colors.textMuted },
  // D139: the block-position line plus its InfoTooltip, as true row
  // siblings (AX-11 law: never nest a touchable inside another).
  activePlanWeekRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  activePlanActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  activePlanActionsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // R9 (D70): startNextBtn/startNextBtnText/viewPlanBtn/viewPlanBtnText
  // deleted - converted to the shared Button primitive (primary/secondary).
  // startNextBtnWrap carries only the pure layout key (flex: 1) the old
  // startNextBtn used to fill the row; Button owns the rest of the chrome.
  startNextBtnWrap: { flex: 1 },

  archivedHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  archivedHeaderText: {
    ...type.label, color: colors.textSecondary,
  },
  moreBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },

  // Campaign 25 (PLANS-SCREEN-SPEC.md §2/§3): the compact plan row that
  // replaced renderPlanCard and the archived section's duplicated card JSX.
  // compactListBody is the standalone bordered section body (the folderBody
  // idiom, without a header above it) used by the unfiled list and the
  // archived list; folder bodies reuse the existing folderBlock/folderBody
  // pair instead, since they already carry a header.
  compactListBody: {
    borderWidth: 1, borderColor: colors.borderSubtle, borderRadius: radius.lg,
    backgroundColor: colors.surface, overflow: 'hidden',
  },
  compactRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderSubtle,
  },
  // The last row in any section body drops its own divider so the body's
  // own bottom edge is the only line there.
  compactRowLast: { borderBottomWidth: 0 },
  compactRowPress: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
  },
  compactRowName: { ...type.bodyStrong, color: colors.textPrimary, flex: 1 },
  compactRowNameArchived: { color: colors.textSecondary },
  compactRowMeta: { ...type.num('caption'), color: colors.textSecondary },

  templateCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
  },
  templateMain: { flex: 1, gap: spacing.xs },
  templateName: { ...type.bodyStrong, color: colors.textPrimary },
  templateMeta: { ...type.num('caption'), color: colors.textSecondary },
  templateActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // R9 (D70): startTemplateBtn/startTemplateBtnText deleted - converted to
  // the shared Button primitive (secondary sm).

  // Block advisor card
  blockCard: {
    gap: spacing.md,
  },
  blockCardHeadsUp: {
    backgroundColor: colors.surface,
    borderColor: withAlpha(colors.warning, alpha.mid),
  },
  blockCardWarning: {
    backgroundColor: colors.surface,
    borderColor: withAlpha(colors.warning, alpha.strong),
  },
  blockCardRecovery: {
    backgroundColor: colors.surface,
    borderColor: withAlpha(colors.primary, alpha.mid),
  },
  blockCardComplete: {
    backgroundColor: colors.surface,
    borderColor: withAlpha(colors.success, alpha.mid),
  },
  blockCardHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
  },
  blockCardIconWrap: {
    width: 36, height: 36, borderRadius: circle(36),
    backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  blockCardTitle: {
    flex: 1, ...type.bodyStrong, color: colors.textPrimary,
  },
  blockCardBody: {
    ...type.bodySm, color: colors.textSecondary,
  },

  // C16 phase C: block-boundary review surfaces.
  blockReviewHeadsUp: {
    ...type.bodySm, color: colors.textSecondary, marginTop: spacing.sm,
  },
  programmeVerdict: {
    marginTop: spacing.md, paddingTop: spacing.md,
    borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xxs,
  },
  programmeVerdictTitle: { ...type.w('bodySm', 'semibold'), color: colors.textPrimary },
  programmeVerdictBody: { ...type.bodySm, color: colors.textSecondary },

  // Signal chips
  signalRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs,
  },
  signalChip: {
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    backgroundColor: colors.surface2, borderRadius: radius.full,
    borderWidth: 1, borderColor: withAlpha(colors.warning, alpha.mid),
  },
  signalChipHigh: {
    borderColor: withAlpha(colors.error, alpha.strong),
    backgroundColor: withAlpha(colors.error, alpha.ghost),
  },
  signalChipText: {
    fontSize: fontSize.xs, color: colors.warning, fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
  },
  signalChipTextHigh: {
    color: colors.error,
  },

  // Next block section
  nextBlockSection: {
    borderTopWidth: 1, borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md, gap: spacing.sm,
  },
  nextBlockPreLabel: {
    fontSize: fontSize.xs, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.textMuted,
  },
  nextBlockHeadline: {
    ...type.bodyStrong, color: colors.textPrimary,
  },
  nextBlockBody: {
    ...type.bodySm, color: colors.textSecondary,
  },
  // Stage 8: the block-end ledger story under the decision body.
  ledgerStory: { marginTop: spacing.sm, gap: spacing.xs },
  ledgerStoryLabel: {
    fontSize: fontSize.xs, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: colors.textMuted,
  },
  ledgerStoryLine: { ...type.bodySm, color: colors.textSecondary },

  // FQ-2 (D96): the two next-block options, stacked so each carries its own
  // one-line description (and, where it applies, its Pro mark or the
  // advisor's "Suggested" flag) instead of two bare side-by-side buttons.
  blockDecision: { marginTop: spacing.xs, gap: spacing.md },
  blockOption: { gap: spacing.xs },
  blockOptionTags: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  blockOptionFlag: {
    fontSize: fontSize.xs, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: colors.primary,
  },
  blockOptionDetail: { ...type.caption, color: colors.textSecondary },

  // Block card action buttons
  blockCardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xs },
  // R9 (D70): blockRestartBtn/blockRestartBtnText/blockNewBtn/blockNewBtnText
  // deleted - converted to the shared Button primitive (primary/secondary).
  // blockCtaButton carries only the pure layout keys the two old styles
  // shared (flex: 1, minWidth: 144); Button owns the rest of the chrome.
  blockCtaButton: { flex: 1, minWidth: 144 },
  blockSnooze: { alignItems: 'center', paddingTop: spacing.xs },
  blockSnoozeText: { ...type.caption, color: colors.textMuted },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/width/borderWidth, no token) are correctly omitted
// -- there is nothing to unfreeze for them. Same pattern as
// WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    content: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    sectionSubtitle: { ...t.type.caption, color: t.colors.textMuted },
    folderBlock: { borderColor: t.colors.borderSubtle, backgroundColor: t.colors.surface },
    folderName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    folderCount: { ...t.type.num('caption'), color: t.colors.textMuted },
    folderBody: { borderTopColor: t.colors.border },
    folderEmpty: { ...t.type.caption, color: t.colors.textMuted },
    folderSheetTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    receiptTitle: { ...t.type.h3, color: t.colors.textPrimary },
    receiptSub: { ...t.type.bodySm, color: t.colors.textMuted },
    receiptRowTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    receiptRowBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    folderInput: { fontSize: t.fontSize.md },
    folderSheetCancel: { ...t.type.label, color: t.colors.textSecondary },
    folderSheetSave: { ...t.type.label },
    proCoachNote: { fontSize: t.fontSize.xs, color: t.colors.textMuted, borderTopColor: t.colors.border },
    noActivePlanText: { ...t.type.bodySm, color: t.colors.textMuted },
    activePlanCard: { borderColor: withAlpha(t.colors.primary, alpha.edge) },
    activeBadge: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.strong) },
    activeBadgeText: { fontSize: t.fontSize.xs, color: t.colors.primary },
    activePlanName: { fontSize: t.fontSize.xl, color: t.colors.textPrimary },
    activePlanMeta: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    activePlanWeek: { ...t.type.num('caption'), color: t.colors.textMuted },
    // R9 (D70): startNextBtn/startNextBtnText/viewPlanBtn/viewPlanBtnText/
    // planCardFooterGhost/planCardFooterPrimary/startTemplateBtn/
    // startTemplateBtnText live twins deleted alongside their frozen styles -
    // the shared Button primitive resolves its own live theme internally.
    archivedHeaderText: { ...t.type.label, color: t.colors.textSecondary },
    // Campaign 25: renderPlanCard's live twins (planCardName/planCardMeta/
    // planCardFooter/archivedPlanCardName) are retired alongside their
    // frozen styles. CompactPlanRow calls this SAME buildLiveStyles(t) from
    // its own useTheme() (sibling scope, matching NavRow's precedent), so
    // its tokens live here once and both callers (this screen and the row
    // component) read the identical entries.
    compactListBody: { borderColor: t.colors.borderSubtle, backgroundColor: t.colors.surface },
    compactRow: { borderBottomColor: t.colors.borderSubtle },
    compactRowName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    compactRowNameArchived: { color: t.colors.textSecondary },
    compactRowMeta: { ...t.type.num('caption'), color: t.colors.textSecondary },
    templateName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    templateMeta: { ...t.type.num('caption'), color: t.colors.textSecondary },
    blockCardHeadsUp: { backgroundColor: t.colors.surface, borderColor: withAlpha(t.colors.warning, alpha.mid) },
    blockCardWarning: { backgroundColor: t.colors.surface, borderColor: withAlpha(t.colors.warning, alpha.strong) },
    blockCardRecovery: { backgroundColor: t.colors.surface, borderColor: withAlpha(t.colors.primary, alpha.mid) },
    blockCardComplete: { backgroundColor: t.colors.surface, borderColor: withAlpha(t.colors.success, alpha.mid) },
    blockCardIconWrap: { backgroundColor: t.colors.surface2 },
    blockCardTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    blockCardBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    blockReviewHeadsUp: { ...t.type.bodySm, color: t.colors.textSecondary },
    programmeVerdict: { borderTopColor: t.colors.border },
    programmeVerdictTitle: { ...t.type.w('bodySm', 'semibold'), color: t.colors.textPrimary },
    programmeVerdictBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    signalChip: { backgroundColor: t.colors.surface2, borderColor: withAlpha(t.colors.warning, alpha.mid) },
    signalChipHigh: { borderColor: withAlpha(t.colors.error, alpha.strong), backgroundColor: withAlpha(t.colors.error, alpha.ghost) },
    signalChipText: { fontSize: t.fontSize.xs, color: t.colors.warning },
    signalChipTextHigh: { color: t.colors.error },
    nextBlockSection: { borderTopColor: t.colors.borderSubtle },
    nextBlockPreLabel: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    nextBlockHeadline: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    nextBlockBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    ledgerStoryLabel: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    // FQ-2 (D96): the two next-block options' flag and description lines.
    blockOptionFlag: { fontSize: t.fontSize.xs, color: t.colors.primary },
    blockOptionDetail: { ...t.type.caption, color: t.colors.textSecondary },
    // R9 (D70): blockRestartBtn/blockRestartBtnText/blockNewBtn/
    // blockNewBtnText live twins deleted alongside their frozen styles - the
    // shared Button primitive resolves its own live theme internally.
    blockSnoozeText: { ...t.type.caption, color: t.colors.textMuted },
  };
}
