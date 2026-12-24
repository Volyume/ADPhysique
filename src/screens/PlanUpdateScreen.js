import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { setupFormSignature, SETUP_CHANGED_NOTICE, TRAIN_FORM_FIELDS } from '../lib/setupFormSeed';
import {
  View, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { spacing, redesignTokens } from '../styles/theme';
import { FORM_ACTION_GAP } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Type from '../components/Type';
import Card from '../components/Card';
import SectionHeader from '../components/SectionHeader';
import { usePageSide, PageHeader } from '../components/Page';
import { weakPointDisplayLabel } from '../lib/weakPointLabels';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import { COACHING_SETUP_COPY } from '../lib/coachingSetup';
import Chip from '../components/Chip';
import ChipRow from '../components/ChipRow';
import ChoiceSheet from '../components/ChoiceSheet';
import Press from '../components/Press';
import Icon from '../components/Icon';
import ArchetypePicker from '../components/ArchetypePicker';
import { trackNow, trackFeatureSeen } from '../lib/telemetry/growth';
import { TRAINING_PHASES } from '../lib/coachingGoals';
import { saveGoalPhase, currentProteinApproach, goalChangeSummaryParams, previewGoalPhase } from '../lib/goalPhaseSave';
import { goalsOffered } from '../lib/deficitHold';
import useDeficitHold from '../hooks/useDeficitHold';
import { setGoalReviewSaved } from '../lib/goalReview';
import { archetypeApplies, normaliseArchetype, ARCHETYPE_OPTIONS } from '../lib/trainingArchetypes';
import BottomSheet from '../components/BottomSheet';
import FieldLabel from '../components/FieldLabel';
import { useToast } from '../components/Toast';
import { logError, logWarn } from '../lib/errorLog';
import {
  PHYSIQUE_GOALS,
  GOALS_WITH_WEAK_POINTS, WEAK_POINT_MUSCLES,
} from '../lib/coachingGoals';
import { capabilityPreflight, offerCapabilityPreflightChoice } from '../lib/capability/preflight';
import {
  generateAndSavePlan, generatePlanDryRun, planShortfallNote, assessScheduleFit, thinSessionReport,
  activePlanHasCircuitGroups, CIRCUIT_FLATTEN_NOTICE,
} from '../lib/planAutoGen';
// F-16 REVISED point 3 / F-15: the active plan's own style tag and its
// circuit grouping decide what this screen may offer. The lock rule itself is
// shared with ProGoalSetupScreen (the other screen that rebuilds the active
// plan), so the two cannot drift.
import {
  styleLockFromTags, styleLockRebuildNotice, styleLockBrowseLabel,
} from '../lib/exercise/styleLock';
import { appAlert } from '../components/AppAlert';
import { PLAN_FIT } from '../lib/planFit';
import { buildChangeReceipt } from '../lib/planRationale';
import { getAllPlansForUser, getActivePlan } from '../lib/database';
import { diffPlans, summariseProspectivePlan, keepsBlockOnRebuild } from '../lib/planDiff';
// D139: the preview sheet is shared with the three other generation moments
// (Today and Train's no-plan empty states, and a goal/phase change), so all
// four say the same things in the same order before anything is written.
import PlanPreviewSheet from '../components/PlanPreviewSheet';
import { profileWithOption } from '../lib/structure/adapt';
// F-16 REVISED, parity with first run: 'Kettlebells' and 'Bands' are answers
// that install a library plan and never generate, and are stored as the
// equipment PROFILE generationEquipmentFor maps them to. Same helpers, same
// copy as ProOnboardingScreen, so the two screens cannot drift.
import {
  readActivePlanSummary, installLibraryPlanForKit, libraryKitForEquipment,
  generationEquipmentFor, libraryKitInstalledLine, libraryKitExtraOfferLine, libraryKitWord,
} from '../lib/startWithPlan';
// F-061: equipment is a checklist of the kit the person has, shared with onboarding
// (the answers it yields are still the one list in src/lib/equipmentOptions.js).
import EquipmentChecklist from '../components/EquipmentChecklist';
import { normaliseItems, seedEquipment } from '../lib/equipmentItems';
import { confirmPlanSwitchMidBlock, readActiveBlockStatus } from '../lib/planSwitch';

// Training setup options, mirror the lists in ProOnboardingScreen and
// ProGoalSetupScreen so a re-run here produces the same plan structure as a
// fresh wizard run with identical answers.
const EXPERIENCE_OPTIONS = [
  { value: 'beginner',     label: 'Beginner',     sub: 'Less than 18 months of consistent training' },
  { value: 'intermediate', label: 'Intermediate', sub: '18 months to 3 years of consistent training' },
  { value: 'advanced',     label: 'Advanced',     sub: '3 to 5 years, consistently adding weight over time' },
  { value: 'competitive',  label: 'Competitive',  sub: '5+ years, training for physique or performance' },
];

// Two sessions is a real, supported week: the engine builds a full-body plan
// for it rather than quietly rounding the athlete up to three. Kept identical
// to the onboarding list so the two schedule questions offer the same answers.
const DAYS_OPTIONS = [2, 3, 4, 5, 6];

const SESSION_LENGTH_OPTIONS = [
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
  { label: '75 min', value: 75 },
  { label: '90 min', value: 90 },
];

// C1 (pre-release sweep 2026-07-27, LANE C): one calm, fixed message for
// every rebuild-failure toast on this screen, regardless of which internal
// error code or exception produced it, so no raw technical text ever reaches
// the user here. The real reason is always logged via errorLog just before
// this is shown, so the diagnostic survives, it is just never displayed.
const REBUILD_FAILED_MESSAGE = "Could not rebuild your plan. Your training setup has not changed. Please try again.";

// Training-only plan update for the Train tab. It OWNS the training setup
// (category, style, weak points, experience, days, session length, equipment)
// and rebuilds the plan around it; "Update goal and phase" on the Coach tab owns
// protein, show date and the targets (proposal 10, Option B). F-141 (LOC-1206):
// the phase is ALSO changed here, so "switch to 5 days and cut" is one flow. A
// phase change is saved by the same producer the Coach tab uses (saveGoalPhase,
// src/lib/goalPhaseSave.js), after the plan is in place, so the calorie maths,
// the floors and the rapid-loss gate are the Coach tab's own. Recovery (F-151)
// lives on the Recovery screen, where its effect is shown. Save order: the plan
// first, the profile after, so a declined preview or a failed build saves
// nothing; the staged sheet stays open after a failure so confirming again
// is the retry.
export default function PlanUpdateScreen({ navigation, route }) {
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, saveLocalProfile } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    saveLocalProfile: s.saveLocalProfile,
  })));

  // Founder ruling 24 Dec 2026: under 18, or under a BMI of 18.5, losing fat is not offered as a goal.
  const phases = goalsOffered(TRAINING_PHASES, useDeficitHold(navigation));
  const [selectedGoal, setSelectedGoal] = useState(userProfile?.trainingGoal ?? null);
  // Telemetry: the training-style cards were shown (first sighting only).
  // The cards now live in the picker sheet, so they are "shown" when it opens.
  // Owner ruling (LOC-1117 Q13, Q14): training style and focus muscles are one field each that opens a picker.
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  // Design round 5 (V5-005): which of the three plain pickers (goal, category, experience) is open.
  const [choiceOpen, setChoiceOpen] = useState(null);
  useEffect(() => {
    if (stylePickerOpen) trackFeatureSeen('archetype_cards');
  }, [stylePickerOpen]);
  const [focusPickerOpen, setFocusPickerOpen] = useState(false);
  const [planWeakPoints, setPlanWeakPoints] = useState(userProfile?.planWeakPoints ?? []);
  // Founder ruling 2026-10-19: the training style. A person who never chose
  // one has been on the balanced plan, so that is what shows as theirs.
  const [trainingArchetype, setTrainingArchetype] = useState(normaliseArchetype(userProfile?.trainingArchetype) ?? 'balanced');
  const [experience, setExperience] = useState(userProfile?.experience ?? 'intermediate');
  // Best coach 2.4: the weekly review can open this form on the number of days the person actually trains.
  const offeredDays = Number.isInteger(route?.params?.days) && route.params.days >= 2 && route.params.days <= 6 ? route.params.days : null;
  const [daysPerWeek, setDaysPerWeek] = useState(offeredDays ?? userProfile?.daysPerWeek ?? 4);
  const [sessionLengthMinutes, setSessionLengthMinutes] = useState(userProfile?.sessionLengthMinutes ?? 60);
  // F-061: the ticked kit, and the answer the ticks give. One seed (seedEquipment) for both, so
  // the checklist and the plan that is built can never name different kit.
  const [equipment, setEquipment] = useState(() => seedEquipment(userProfile).answer);
  const [equipmentItems, setEquipmentItems] = useState(() => seedEquipment(userProfile).items);
  // F-141: the phase, changed in the same flow as days and equipment.
  const [selectedPhase, setSelectedPhase] = useState(userProfile?.trainingPhase ?? null);
  // D228 item 5: "Allow more equipment" in a refusal closes the sheet and
  // brings this screen's own equipment field into view.
  const scrollRef = useRef(null);
  const equipmentYRef = useRef(0);
  // Train's "Training style" line opens here with { focus: 'style' }: scroll
  // once to the style section after it has laid out (never when it is hidden).
  const styleYRef = useRef(null);
  const styleScrolledRef = useRef(false);
  const focusStyle = route?.params?.focus === 'style';
  const scrollToStyleOnce = () => {
    if (!focusStyle || styleScrolledRef.current || styleYRef.current == null) return;
    styleScrolledRef.current = true;
    scrollRef.current?.scrollTo?.({ y: Math.max(0, styleYRef.current - spacing.md), animated: true });
  };

  // Proposal 10 (F1): reload the form from the saved profile whenever the
  // screen regains focus AND the saved setup has changed since this form last
  // seeded. Tabs keep their stack, so this form can sit mounted while the other
  // setup screen saves; without this, pressing save writes the old values back.
  // Unsaved edits survive a trip to a sub-screen (same signature, no reseed).
  const seededSigRef = useRef(setupFormSignature(userProfile, TRAIN_FORM_FIELDS));
  const [setupReloaded, setSetupReloaded] = useState(false);
  useFocusEffect(useCallback(() => {
    const sig = setupFormSignature(userProfile, TRAIN_FORM_FIELDS);
    if (sig === seededSigRef.current) return;
    seededSigRef.current = sig;
    const p = userProfile || {};
    setSelectedGoal(p.trainingGoal ?? null);
    setPlanWeakPoints(p.planWeakPoints ?? []);
    setTrainingArchetype(normaliseArchetype(p.trainingArchetype) ?? 'balanced');
    setExperience(p.experience ?? 'intermediate');
    setDaysPerWeek(p.daysPerWeek ?? 4);
    setSessionLengthMinutes(p.sessionLengthMinutes ?? 60);
    const kit = seedEquipment(p);
    setEquipment(kit.answer);
    setEquipmentItems(kit.items);
    setSelectedPhase(p.trainingPhase ?? null);
    setSetupReloaded(true);
  }, [userProfile]));
  // Days and experience feed the calorie calculation, which this screen never
  // runs (item 10, owner answer): say so once either differs from what is
  // saved. "Update now" opens the Coach form, whose save recalculates targets.
  // A person whose coaching is not set up has no goal field here: goal and phase write nutrition
  // targets, which stay closed until coaching is set up (the same gate ProGoalSetupScreen holds).
  const coachingSetUp = useCoachingSetUp();
  const phaseChanged = coachingSetUp && phases.some((ph) => ph.value === selectedPhase) && selectedPhase !== (userProfile?.trainingPhase ?? null);
  // F-141: true when anything the plan is built from differs from what is saved. When only the
  // goal changed there is nothing to rebuild: the goal saves on its own and the Coach tab's
  // "what changed" summary shows it.
  const savedKit = seedEquipment(userProfile);
  const planInputsChanged = selectedGoal !== (userProfile?.trainingGoal ?? null)
    || JSON.stringify(planWeakPoints) !== JSON.stringify(userProfile?.planWeakPoints ?? [])
    || trainingArchetype !== (normaliseArchetype(userProfile?.trainingArchetype) ?? 'balanced')
    || experience !== (userProfile?.experience ?? 'intermediate')
    || daysPerWeek !== (userProfile?.daysPerWeek ?? 4)
    || sessionLengthMinutes !== (userProfile?.sessionLengthMinutes ?? 60)
    || equipment !== savedKit.answer
    || JSON.stringify(normaliseItems(equipmentItems)) !== JSON.stringify(savedKit.items);
  const goalOnly = phaseChanged && !planInputsChanged;
  // A phase change recalculates the targets when this is confirmed (saveGoalPhase), and that
  // calculation reads the new days and experience, so the "targets stay" line is for the other case.
  const targetsMayBeOutOfStep = !phaseChanged && (daysPerWeek !== (userProfile?.daysPerWeek ?? 4)
    || experience !== (userProfile?.experience ?? 'intermediate'));
  const [nextCheckinLabel, setNextCheckinLabel] = useState(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('@volyume_notification_prefs');
        const day = raw ? (JSON.parse(raw).checkinDay ?? 0) : 0;
        const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        if (!cancelled) setNextCheckinLabel(DAYS[day] ?? 'Sunday');
      } catch (_) { /* the line falls back to the undated wording */ }
    })();
    return () => { cancelled = true; };
  }, []);
  const [saving, setSaving] = useState(false);
  // Plan diff/preview (ULTIMATE-PLANDIFF-01): a pre-commit dry-run + diff sheet.
  const [previewing, setPreviewing] = useState(false);
  const [diff, setDiff] = useState(null);     // Now/After view-model for the sheet
  const [staged, setStaged] = useState(null); // { profile, partial, missedCount }
  // F-16 REVISED point 3 / F-15: what the ACTIVE plan is, read once on entry.
  // `styleLock` non-null removes the regenerate path entirely; `hasCircuit`
  // keeps it but discloses that the rounds are not carried across.
  const [planKind, setPlanKind] = useState(null); // { styleLock, hasCircuit } once read
  const [kindChecked, setKindChecked] = useState(false);
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // F-430: page side padding from the token, never typed here.
  const side = usePageSide();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let styleLock = null;
      let hasCircuit = false;
      try {
        const active = user?.id ? await getActivePlan(user.id) : null;
        styleLock = styleLockFromTags(active?.tags);
        // A style plan never reaches the preview, so the circuit read is
        // only needed for the plans that still can.
        if (!styleLock) hasCircuit = await activePlanHasCircuitGroups(user?.id ?? null);
      } catch (e) {
        // Best effort: an unreadable plan behaves exactly as it did before
        // this existed. It is logged rather than shown.
        logWarn('PlanUpdateScreen.readPlanKind', e?.message ?? 'unknown', { userId: user?.id });
      }
      if (cancelled) return;
      setPlanKind({ styleLock, hasCircuit });
      setKindChecked(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const styleLock = planKind?.styleLock ?? null;
  const hasCircuitGroups = !!planKind?.hasCircuit;
  // F-16 REVISED point 1: non-null means the chosen answer installs a
  // LIBRARY plan and never reaches the generator (see handleInstallKitPlan).
  const libraryKit = libraryKitForEquipment(equipment);

  const weakPointsApplicable = GOALS_WITH_WEAK_POINTS.includes(selectedGoal);

  function toggleWeakPoint(muscle) {
    setPlanWeakPoints(prev => {
      if (prev.includes(muscle)) return prev.filter(m => m !== muscle);
      if (prev.length >= 3) {
        toast.show('Pick up to 3 muscles. Deselect one first', { variant: 'warning' });
        return prev;
      }
      return [...prev, muscle];
    });
  }

  // Build the staged training profile from the current form values. Training
  // fields only; goal, phase, protein approach and body composition are left
  // exactly as they were, so nothing here changes calorie or macro targets.
  function buildUpdatedProfile() {
    const nextWeakPoints = GOALS_WITH_WEAK_POINTS.includes(selectedGoal)
      ? planWeakPoints
      : [];
    return {
      ...(userProfile || {}),
      trainingGoal: selectedGoal,
      planWeakPoints: nextWeakPoints,
      // Kept while competing (the engine ignores it there), so going back to
      // not competing finds the person's own choice.
      trainingArchetype: archetypeApplies(selectedGoal) ? trainingArchetype : (normaliseArchetype(userProfile?.trainingArchetype) ?? null),
      experience,
      daysPerWeek,
      sessionLengthMinutes,
      // F-16 REVISED: stored as an equipment PROFILE, never as the raw
      // 'kettlebells'/'bands' answer. Every engine (planEngine.filterPool,
      // swapEngine.rankSwaps) does a bare membership test against the
      // closed six-value profile vocabulary, so an unknown string would
      // empty the pool rather than filter it. A pass-through for the six
      // ordinary answers, exactly as onboarding stores it.
      equipment: generationEquipmentFor(equipment),
      // F-061: the ticks themselves, so the checklist reopens as the person left it. Recovery
      // is not set here (F-151); the spread above carries it through untouched.
      equipmentItems: normaliseItems(equipmentItems),
    };
  }

  // F-141: after the plan is in place, save a changed phase through the one shared producer (the
  // Coach tab's own save), so targets, phase clock and deficit start date are written exactly as
  // there. Best effort on the plan's success: the plan is already saved, so a failure here is said
  // calmly and the phase can be set again on the Coach tab.
  async function savePhaseIfChanged(savedProfile) {
    if (!phaseChanged || !user?.id) return null;
    try {
      const saved = await saveGoalPhase({
        user,
        userProfile: savedProfile,
        selectedPhase,
        proteinApproach: await currentProteinApproach(user.id, savedProfile),
        saveLocalProfile,
        notify: (message, opts) => toast.show(message, opts),
      });
      return saved.updatedProfile;
    } catch (e) {
      logError('PlanUpdateScreen.savePhase', e, { userId: user?.id });
      toast.show('Your plan was saved, but your goal could not be updated. Set it again on the Coach tab.', { variant: 'warning', duration: 6000 });
      return null;
    }
  }

  function phaseLabel(value) {
    return phases.find((ph) => ph.value === value)?.label ?? null;
  }
  function goalChangeLine() {
    const from = phaseLabel(userProfile?.trainingPhase);
    const to = phaseLabel(selectedPhase);
    return `${from ? `From ${from} to ${to}` : `To ${to}`}. Your calorie and protein targets are recalculated when you confirm.`;
  }

  // F-141: only the goal changed, so there is no plan to rebuild. It opens the same review the Coach
  // tab shows, in this stack, so Back returns here; the review's Save writes it, nothing before.
  async function handleGoalOnlySave() {
    if (previewing || saving || !phaseChanged || !user?.id) return;
    setSaving(true);
    try {
      const proteinApproach = await currentProteinApproach(user.id, userProfile);
      const { previousProfile, previousTargets, nextTargets, heldReason } = await previewGoalPhase({
        user, userProfile, selectedPhase, proteinApproach,
      });
      setGoalReviewSaved((updatedProfile) => {
        seededSigRef.current = setupFormSignature(updatedProfile, TRAIN_FORM_FIELDS);
        setSetupReloaded(false);
      });
      navigation.navigate('GoalChangeSummary', {
        ...goalChangeSummaryParams({ previousProfile, previousTargets, nextTargets, selectedPhase, proteinApproach }),
        review: { selectedPhase, proteinApproach, heldReason },
      });
    } catch (e) {
      logError('PlanUpdateScreen.reviewGoalOnly', e, { userId: user?.id });
      toast.show('Your new targets could not be worked out. Please try again, or set your goal on the Coach tab.', { variant: 'warning', duration: 6000 });
    } finally {
      setSaving(false);
    }
  }

  // Read the current active plan into a comparable summary (NA-coaching-13:
  // getActivePlan → getRoutinesForPlan → getRoutineExercisesWithDetails).
  // Returns null when there is no active plan or the read fails; the diff then
  // shows everything in the prospective plan as new. D139: the same reader the
  // other three generation surfaces use, so no two previews can drift.
  async function readCurrentPlanSummary() {
    return readActivePlanSummary(user.id, userProfile?.sessionLengthMinutes ?? null);
  }

  // Step 1 (NEW): the review button runs a dry-run + diff and opens the preview.
  // Nothing is written until the user confirms, the active plan and profile are
  // untouched if they back out.
  // D222 phase 7 (R83): `chosen` is the profile after the person took one of
  // the structure engine's choices in the sheet (handleChooseRebuildOption);
  // the pre-flight was already answered for this preview. A press of the
  // review button passes an event, never a profile.
  async function handleRebuildPress(chosen = null) {
    if (previewing || saving) return;
    // F-16 REVISED point 3: belt and braces. The button is not rendered for
    // a style plan, so this can only be reached by a stale render.
    if (styleLock) return;
    setPreviewing(true);
    const fromChoice = chosen != null && typeof chosen === 'object' && chosen.trainingGoal !== undefined && !chosen.nativeEvent;
    const updatedProfile = fromChoice ? chosen : buildUpdatedProfile();
    try {
      // CC27 (section 9.6) / D112 R3 (closes audit T1-21): the SAME
      // capability pre-flight the commit runs, taken before the dry run,
      // so the preview can never show an unchecked plan that the confirm
      // step would then refuse to build.
      const preflight = fromChoice ? { proceed: true } : await capabilityPreflight(user.id);
      if (!preflight.proceed) {
        const goAhead = await new Promise((resolve) => {
          offerCapabilityPreflightChoice({
            onHold: () => resolve(false),
            onContinue: () => resolve(true),
          });
        });
        if (!goAhead) return;
      }
      const dry = await generatePlanDryRun(user.id, updatedProfile);
      // D222 phase 6 (R65): a week the structure engine refuses opens the
      // sheet with the engine's own words and nothing to confirm.
      if (!dry.ok && dry.refusal) {
        setDiff(null);
        setStaged({
          profile: updatedProfile,
          plan: null,
          sessionLengthMinutes: dry.sessionLengthMinutes ?? null,
          refusal: dry.refusal,
          currentPlanName: null,
          otherPlansCount: 0,
        });
        return;
      }
      if (!dry.ok) {
        // C1: the code is logged for diagnostics, never shown, see
        // REBUILD_FAILED_MESSAGE above.
        logWarn('PlanUpdateScreen.reviewRebuild', dry.error ?? 'unknown', { userId: user?.id });
        toast.show(REBUILD_FAILED_MESSAGE, { variant: 'error', duration: 5000 });
        return;
      }
      const nowSummary = await readCurrentPlanSummary();
      // C9 cosmetic patch: hand the summariser the dry run's own blocked
      // list so the preview never names an exercise the user set aside as
      // though it were about to be prescribed.
      const afterSummary = summariseProspectivePlan(dry.plan, dry.sessionLengthMinutes, {
        blockedSlots: dry.blockedSlots ?? null,
      });
      // The SAME schedule-fit resolver onboarding uses (founder law: one
      // resolver, so the two surfaces cannot give the athlete different
      // answers about the same schedule). Advisory here: the preview says
      // how the new schedule fits, and the athlete still decides.
      const fit = await assessScheduleFit(updatedProfile, {
        userId: user.id,
        durationOptions: SESSION_LENGTH_OPTIONS.map(o => o.value),
        dayOptions: DAYS_OPTIONS,
      }).catch(() => null);
      // D139: the same two facts every preview now carries - where the
      // block stands (read through planSwitch, so the sheet and the confirm
      // dialogue can never disagree), and how many plans the commit will
      // archive.
      const blockStatus = await readActiveBlockStatus(user.id).catch(() => null);
      const otherPlans = await getAllPlansForUser(user.id).catch(() => []);
      const nextDiff = diffPlans(nowSummary, afterSummary);
      // C16 job 11: the reason-coded receipt. Built from the SAME
      // continuity decisions the commit will act on, so the sheet cannot
      // describe a change the rebuild is not about to make.
      const receipt = dry.continuity?.decisions?.length
        ? buildChangeReceipt(dry.continuity.decisions)
        : null;
      setDiff(nextDiff);
      setStaged({
        profile: updatedProfile,
        plan: dry.plan,
        sessionLengthMinutes: dry.sessionLengthMinutes ?? null,
        // CAMPAIGN 18 JOB C (moved forward, D139): the athlete's own history
        // is named BEFORE they confirm, not in a receipt toast afterwards.
        structureMemory: dry.structureMemory ?? null,
        blockStatus,
        // D140 (founder decision 2026-09-03): a rebuild that keeps every
        // exercise keeps the running block. Ruled here by the one pure rule
        // the commit re-reads below, so the sheet's line and the write agree.
        keepBlock: keepsBlockOnRebuild({ diff: nextDiff, receipt, blockStatus }),
        currentPlanName: nowSummary?.planName ?? null,
        otherPlansCount: Array.isArray(otherPlans) ? otherPlans.length : 0,
        // F-141: the one preview names the goal change when there is one.
        goalChange: phaseChanged ? goalChangeLine() : null,
        partial: !!dry.partial,
        missedCount: dry.missedCount ?? 0,
        blockedCount: afterSummary.blockedCount ?? 0,
        // CC27 (sections 9.5, 33.11, 33.14): the capability reason class,
        // its near misses, and per-session thinness ride the preview so
        // the copy below never conflates "you set this aside" with
        // "clashes with a limitation you have set".
        capabilityBlockedCount: dry.capabilityBlockedCount ?? 0,
        capabilityNearMisses: dry.capabilityNearMisses ?? null,
        thinSessions: thinSessionReport(dry.plan, dry.blockedSlots ?? []),
        // Schedule fit, from the shared resolver. Only staged when the new
        // schedule cannot carry the plan comfortably: telling someone their
        // week works every single time they rebuild is noise, not guidance.
        fit: fit?.ok
          && (fit.state === PLAN_FIT.VALID_TIME_CONSTRAINED
            || fit.state === PLAN_FIT.INSUFFICIENT_FOR_VALID_PLAN)
          ? fit : null,
        receipt,
        // D222 phase 6 (R65): the structure engine's real length and its
        // message lines, shown beside the fit.
        structure: dry.structure ?? null,
      });
    } catch (e) {
      logError('PlanUpdateScreen.reviewRebuild', e, { userId: user?.id });
      toast.show(REBUILD_FAILED_MESSAGE, { variant: 'error', duration: 5000 });
    } finally {
      setPreviewing(false);
    }
  }

  // D222 phase 7 (R83): one of the structure engine's choices (more days, a
  // longer session, without a focus pick). The form takes it, so what the
  // screen shows is what is previewed, and the sheet is prepared again from
  // it; nothing is saved until the person confirms.
  async function handleChooseRebuildOption(option) {
    if (previewing || saving || !staged?.profile) return;
    const next = profileWithOption(staged.profile, option);
    if (next === staged.profile) return;
    if (Number.isFinite(next.daysPerWeek)) setDaysPerWeek(next.daysPerWeek);
    if (Number.isFinite(next.sessionLengthMinutes)) setSessionLengthMinutes(next.sessionLengthMinutes);
    if (Array.isArray(next.planWeakPoints)) setPlanWeakPoints(next.planWeakPoints);
    await handleRebuildPress(next);
  }

  // Step 2 (NEW): confirm → the real commit. FF-002 split-brain protection is
  // unchanged: generateAndSavePlan rebuilds-first-then-activates, and the
  // profile is only saved as canonical once that succeeds.
  async function handleConfirmRebuild() {
    if (saving || !staged) return;
    setSaving(true);
    const updatedProfile = staged.profile;

    // F-15 (evidence A3): no generation path emits `groupKind`, so a plan
    // with circuit groups comes back as ungrouped straight sets. Said in
    // full, and answered, BEFORE anything is written.
    if (hasCircuitGroups) {
      const acceptsFlatten = await new Promise((resolve) => {
        appAlert('Your plan has circuits', CIRCUIT_FLATTEN_NOTICE, [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Rebuild anyway', onPress: () => resolve(true) },
        ]);
      });
      if (!acceptsFlatten) { setSaving(false); return; }
    }

    // FF-002 (unchanged invariant): rebuild FIRST, bail on failure without
    // saving or navigating, and only commit the profile as canonical once the
    // rebuild succeeds, so a failed rebuild can't split-brain.
    // CC27 (section 9.6): capability pre-flight BEFORE the engine call.
    // Rebuild-first means nothing has been saved yet, so a hold aborts the
    // whole update cleanly.
    const preflight = await capabilityPreflight(user.id);
    if (!preflight.proceed) {
      const goAhead = await new Promise((resolve) => {
        offerCapabilityPreflightChoice({
          onHold: () => resolve(false),
          onContinue: () => resolve(true),
        });
      });
      if (!goAhead) { setSaving(false); return; }
    }
    // D140: re-rule "keep the block" against the block's position NOW, not
    // the one the preview read. If the block finished between preview and
    // confirm, the rule flips to a restart and the dialogue below says so
    // honestly, rather than keeping a finished block the preview never saw.
    const blockStatusNow = await readActiveBlockStatus(user.id).catch(() => null);
    const keepBlock = keepsBlockOnRebuild({ diff, receipt: staged.receipt ?? null, blockStatus: blockStatusNow });
    // D139: the same mid-block confirm every other plan-replacing path runs,
    // in its usual position (before the write, with the rebuild wording).
    // The preview above already SAYS what happens to the block; this is the
    // explicit yes to a restart. With the block kept (D140) nothing at block
    // level is lost, so the sheet's confirm is the explicit yes and the
    // dialogue is skipped. Abort leaves the setup and the active plan
    // untouched.
    const proceed = await confirmPlanSwitchMidBlock(user.id, { mode: 'rebuild', keepBlock });
    if (!proceed) { setSaving(false); return; }
    let planResult = { ok: false, error: 'not attempted' };
    try {
      planResult = await generateAndSavePlan(user.id, updatedProfile, { keepBlock, telemetryTrigger: 'rebuild' });
    } catch (e) {
      // C1: log the real exception here, the diagnostic must survive even
      // though planResult.error below is never shown to the user.
      logError('PlanUpdateScreen.confirmRebuild', e, { userId: user?.id });
      planResult = { ok: false, error: e?.message ?? 'unknown' };
    }

    if (!planResult.ok) {
      setSaving(false);
      // C1: a code from generateAndSavePlan (not necessarily a caught
      // exception) still gets logged for diagnostics before the calm,
      // fixed message is shown, see REBUILD_FAILED_MESSAGE above.
      logWarn('PlanUpdateScreen.confirmRebuild', planResult.error ?? 'unknown', { userId: user?.id });
      toast.show(REBUILD_FAILED_MESSAGE, { variant: 'error', duration: 5000 });
      return;
    }

    let profileSaved = false;
    try {
      await saveLocalProfile(user.id, updatedProfile);
      profileSaved = true;
      // Our own save is not "another screen": keep the reload check quiet.
      seededSigRef.current = setupFormSignature(updatedProfile, TRAIN_FORM_FIELDS);
      setSetupReloaded(false);
    } catch (_) {}
    // F-141: the phase, after the plan and the setup are saved (rebuild first, as above).
    const withPhase = profileSaved ? await savePhaseIfChanged(updatedProfile) : null;
    if (withPhase) seededSigRef.current = setupFormSignature(withPhase, TRAIN_FORM_FIELDS);

    setSaving(false);
    setDiff(null);
    setStaged(null);

    // D141 item 10c: the `else if` branch that used to key off the commit
    // result's own structureMemory field is removed. generateAndSavePlan's
    // commit-side success result never carries that field (only
    // generatePlanDryRun does,
    // src/lib/planAutoGen.js ~line 1263 vs the commit's own result object
    // ~line 1112) -- the history line already shows on the preview sheet
    // before confirm (D139, `dry.structureMemory` staged above), so this
    // branch could never fire. `structureMemoryCopy` and `SPLIT_LABELS` are
    // no longer used anywhere else in this file and their imports are
    // removed with it.
    if (planResult.partial) {
      // FF-003: the plan generated but couldn't fulfil every requested move.
      toast.show(planShortfallNote(planResult.missedCount), { variant: 'warning', duration: 6000 });
    } else if (planResult.blockKept) {
      // D140: say what the preview promised, in the same terms.
      toast.show(`Plan rebuilt around your new training setup. Your block carries on where it was${withPhase ? '. Your goal and targets are updated too' : ''}`, { variant: 'success', duration: 5000 });
    } else {
      toast.show(`Plan rebuilt around your new training setup${withPhase ? '. Your goal and targets are updated too' : ''}`, { variant: 'success' });
    }
    navigation.goBack();
  }

  // F-16 REVISED, parity with first run: a kit answer installs the library
  // plan that fits the week, through the Plan Library's own copy + activate
  // path (installLibraryPlanForKit), and never generates. There is no
  // generated plan to dry-run or diff, so for these two answers this replaces
  // the review sheet; every other answer still goes through
  // handleRebuildPress above.
  async function handleInstallKitPlan() {
    if (previewing || saving || !libraryKit) return;
    // Belt and braces, as handleRebuildPress: a style plan never renders
    // this form.
    if (styleLock) return;
    setSaving(true);
    const updatedProfile = buildUpdatedProfile();
    let planResult = { ok: false, error: 'not attempted' };
    try {
      planResult = await installLibraryPlanForKit(user.id, {
        kit: libraryKit,
        daysPerWeek,
        experience,
        // D139: the same mid-block confirm every plan-replacing path runs,
        // asked once the plan is known and BEFORE anything is written. A no
        // leaves the active plan, the block and the setup exactly as they
        // were (FF-002: nothing is saved until the plan is in place).
        confirm: ({ planName }) => confirmPlanSwitchMidBlock(user.id, { newPlanName: planName }),
      });
    } catch (e) {
      // C1: the real exception is logged; planResult.error is never shown.
      logError('PlanUpdateScreen.installKitPlan', e, { userId: user?.id });
      planResult = { ok: false, error: e?.message ?? 'unknown' };
    }
    if (!planResult.ok) {
      setSaving(false);
      // The athlete's own no at the confirm is not a failure.
      if (planResult.error === 'cancelled') return;
      logWarn('PlanUpdateScreen.installKitPlan', planResult.error ?? 'unknown', { userId: user?.id });
      toast.show(REBUILD_FAILED_MESSAGE, { variant: 'error', duration: 5000 });
      return;
    }
    // FF-002 (unchanged invariant): the setup becomes canonical only once
    // the plan is active, so a failed install can never split-brain.
    let profileSaved = false;
    try {
      await saveLocalProfile(user.id, updatedProfile);
      profileSaved = true;
      // Our own save is not "another screen": keep the reload check quiet.
      seededSigRef.current = setupFormSignature(updatedProfile, TRAIN_FORM_FIELDS);
      setSetupReloaded(false);
    } catch (_) {}
    // F-141: the phase, after the kit plan is active (same order as a rebuild).
    const withPhase = profileSaved ? await savePhaseIfChanged(updatedProfile) : null;
    if (withPhase) seededSigRef.current = setupFormSignature(withPhase, TRAIN_FORM_FIELDS);
    setSaving(false);
    // The ONE line first run shows for the same answer: it names the plan
    // and never claims it was generated.
    toast.show(libraryKitInstalledLine(libraryKit, planResult.planName) + (withPhase ? ' Your goal and targets are updated too.' : ''), { variant: 'success', duration: 5000 });
    navigation.goBack();
  }

  // The primary action names what it does. F-061 (ruled 17 Dec): every tick, a kettlebell-only or
  // band-only one included, reviews a rebuild from what is ticked; the engine's own refusal says
  // so when the kit cannot carry a week. The library kit plan is an extra, separate action.
  const primaryLabel = goalOnly ? 'Review my goal change' : 'Review my plan changes';

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Adjust training plan" /></PageHeader>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: side }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* F-16 REVISED point 3: nothing on this form can be applied to a
            library style plan, because the only thing it does is regenerate
            and generation cannot build that kind of plan. So the form is
            replaced by the plain reason and the route that CAN change it,
            rather than left on screen as an inert set of controls. */}
        {!kindChecked ? (
          <View style={styles.kindLoading}>
            <ActivityIndicator color={t.colors.primary} />
          </View>
        ) : null}

        {kindChecked && styleLock ? (
          <>
            <Type role="detail" tone="muted" style={styles.sectionSub}>
              {styleLockRebuildNotice(styleLock.label)}
            </Type>
            <Button
              title={styleLockBrowseLabel(styleLock.label)}
              onPress={() => navigation.navigate('PlanLibrary', { initialCollection: styleLock.collection })}
              accessibilityLabel={styleLockBrowseLabel(styleLock.label)}
              variant="secondary"
            />
          </>
        ) : null}

        {setupReloaded ? (
          <Type role="detail" tone="muted" style={styles.sectionSub} accessibilityLiveRegion="polite">
            {SETUP_CHANGED_NOTICE}
          </Type>
        ) : null}

        {kindChecked && !styleLock ? (
        <>
        {/* F-430: one sentence on what this screen does. The goal is not set here, and the
            row below says where it is, in the words the row uses. */}
        <Type role="sub" tone="muted" style={styles.intro}>
          Change your setup. Your plan is rebuilt to match.
        </Type>
        {/* F-141 (owner decision 11 Dec 2026): the goal (phase) is changed in the same flow as the
            days, so "switch to 5 days and cut" is one screen. It is saved after the plan, by the
            Coach tab's own producer. Protein target and show date stay on the Coach tab. */}
        {/* Design round 4 (2026-12-20, X-017): the form is three sections, each a heading over ONE panel (goal and style, the
            week, equipment), instead of a long run of loose boxes: the same pickers and chips, with their labels, grouped. */}
        <View style={styles.section}>
        <SectionHeader title="Goal" />
        {/* Design round 5 (V5-005, 2026-12-20): every choice is a value row, label left and the current value with a chevron
            right, opening its picker. One panel, hairlines between rows. */}
        <Card style={styles.valuePanel} padding="none">
          {coachingSetUp ? (
            <ValueRow
              first
              label="Goal"
              value={phaseLabel(selectedPhase) ?? 'Choose your goal'}
              onPress={() => setChoiceOpen('goal')}
              accessibilityLabel="Goal. Opens the goal choices."
            />
          ) : (
            <View style={styles.valueNote}>
              <Type role="detail" tone="muted" testID="plan-update-goal-closed">{COACHING_SETUP_COPY.closedNote}</Type>
            </View>
          )}
          <ValueRow
            first={!coachingSetUp}
            label="Competing category"
            value={PHYSIQUE_GOALS.find((g) => g.value === selectedGoal)?.label ?? 'Not competing'}
            onPress={() => setChoiceOpen('category')}
            accessibilityLabel="Competing category. Opens the categories."
          />
          {/* Training style (founder ruling 2026-10-19): not competing only. */}
          {archetypeApplies(selectedGoal) ? (
            <View
              testID="plan-update-style-section"
              onLayout={(e) => { styleYRef.current = e.nativeEvent.layout.y; scrollToStyleOnce(); }}
            >
              <ValueRow
                label="Training style"
                value={ARCHETYPE_OPTIONS.find((o) => o.value === trainingArchetype)?.label ?? 'Not chosen'}
                onPress={() => setStylePickerOpen(true)}
                accessibilityLabel="Training style. Opens the six styles."
              />
            </View>
          ) : null}
          {weakPointsApplicable ? (
            <ValueRow
              label="Focus muscles"
              value={planWeakPoints.length ? planWeakPoints.map(weakPointDisplayLabel).join(', ') : 'None chosen'}
              onPress={() => setFocusPickerOpen(true)}
              accessibilityLabel="Focus muscles. Opens the muscle picker, up to 3."
            />
          ) : null}
          <ValueRow
            label="Experience"
            value={EXPERIENCE_OPTIONS.find((o) => o.value === experience)?.label ?? 'Choose your experience'}
            onPress={() => setChoiceOpen('experience')}
            accessibilityLabel="Experience. Opens the experience levels."
          />
        </Card>
        {phaseChanged ? (
          <Type role="detail" tone="muted">
            {goalOnly
              ? 'Your plan stays as it is. Saving updates your goal and recalculates your calorie and protein targets. Protein target and show date are set on the Coach tab.'
              : 'Changing your goal also updates your calorie and protein targets when you confirm. Protein target and show date are set on the Coach tab.'}
          </Type>
        ) : null}
        </View>

        {/* ── Training schedule ── */}
        <View style={styles.section}>
        <SectionHeader title="Schedule" />
        <Card style={styles.group}>
        <View>
        <FieldLabel style={styles.fieldLabel}>Training days per week</FieldLabel>
        <ChipRow
          options={DAYS_OPTIONS.map(d => ({ label: String(d), value: d }))}
          value={daysPerWeek}
          onChange={setDaysPerWeek}
          accessibilityLabel="Training days per week"
        />
        </View>
        <View>
        <FieldLabel style={styles.fieldLabel}>Workout length</FieldLabel>
        {/* F-430: the same "45 min" wording as Workout settings; wraps instead of cutting a word. */}
        <ChipRow
          options={SESSION_LENGTH_OPTIONS.map(o => ({ ...o, accessibilityLabel: `Workout length ${o.value} minutes` }))}
          value={sessionLengthMinutes}
          onChange={setSessionLengthMinutes}
          accessibilityLabel="Workout length"
        />
        </View>
        </Card>
        </View>
        {targetsMayBeOutOfStep ? (
          <>
            <Type role="detail" tone="muted" style={styles.sectionSub}>
              {nextCheckinLabel
                ? `Your calorie and macro targets stay as they are. Your coach will update them at your next check-in on ${nextCheckinLabel}.`
                : 'Your calorie and macro targets stay as they are. Your coach will update them at your next check-in.'}
            </Type>
            <Button
              title="Update now"
              onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'ProGoalSetup')}
              accessibilityLabel="Update now"
              variant="secondary"
            />
          </>
        ) : null}


        {/* ── Equipment ── */}
        <View style={styles.section} onLayout={(e) => { equipmentYRef.current = e.nativeEvent.layout.y; }}>
        <SectionHeader title="Equipment" />
        <EquipmentChecklist
          panel
          label={null}
          items={equipmentItems}
          answer={equipment}
          onChange={(nextItems, answer) => { setEquipmentItems(nextItems); setEquipment(answer); }}
        />
        </View>
        {/* F-16 REVISED: said as soon as a kit answer is chosen, because the
            copy at the top of this form and the button below otherwise
            promise a rebuild, and these two answers never rebuild. */}
        {libraryKit && !goalOnly ? (
          <Type role="detail" tone="muted" style={styles.sectionSub}>{libraryKitExtraOfferLine(libraryKit)}</Type>
        ) : null}

        {/* F-15 (evidence A3): the circuit grouping is not carried across a
            rebuild. Said here, before the preview is even opened, and again
            as an explicit answer before anything is written. A kit answer
            replaces the plan outright rather than rebuilding it (its own
            line above says so), so the rebuild wording is not shown for it. */}
        {hasCircuitGroups ? (
          <Type role="detail" tone="muted" style={styles.circuitNotice}>{CIRCUIT_FLATTEN_NOTICE}</Type>
        ) : null}

        {libraryKit && !goalOnly ? (
          <View style={styles.cta}>
            <Button
              title={`Add the ${libraryKitWord(libraryKit)} plan instead`}
              variant="secondary"
              onPress={handleInstallKitPlan}
              loading={saving}
              disabled={previewing || saving}
              accessibilityLabel={`Add the ${libraryKitWord(libraryKit)} plan instead`}
            />
          </View>
        ) : null}
        </>
        ) : null}
      </ScrollView>

      {kindChecked && !styleLock ? (
        <View style={[styles.footer, { paddingHorizontal: side }]}>
          <Button
            title={primaryLabel}
            onPress={goalOnly ? handleGoalOnlySave : handleRebuildPress}
            loading={goalOnly ? saving : previewing}
            disabled={previewing || saving || !equipment}
            disabledReason={equipment ? 'Your plan is being prepared' : 'Tick the equipment you have to continue'}
            accessibilityLabel={primaryLabel}
          />
        </View>
      ) : null}

      <ChoiceSheet
        visible={choiceOpen === 'goal'}
        onClose={() => setChoiceOpen(null)}
        title="Goal"
        options={phases.map((ph) => ({ key: ph.value, label: ph.label, sub: ph.detail }))}
        selectedKey={selectedPhase}
        onSelect={(k) => { setSelectedPhase(k); setChoiceOpen(null); }}
      />
      <ChoiceSheet
        visible={choiceOpen === 'category'}
        onClose={() => setChoiceOpen(null)}
        title="Competing category"
        options={PHYSIQUE_GOALS.map((g) => ({ key: g.value, label: g.label, sub: g.subtitle, group: g.group }))}
        selectedKey={selectedGoal}
        onSelect={(k) => { setSelectedGoal(k); setChoiceOpen(null); }}
      />
      <ChoiceSheet
        visible={choiceOpen === 'experience'}
        onClose={() => setChoiceOpen(null)}
        title="Experience"
        options={EXPERIENCE_OPTIONS.map((o) => ({ key: o.value, label: o.label, sub: o.sub }))}
        selectedKey={experience}
        onSelect={(k) => { setExperience(k); setChoiceOpen(null); }}
      />

      <BottomSheet visible={stylePickerOpen} onClose={() => setStylePickerOpen(false)} accessibilityLabel="Training style" scroll>
        <ArchetypePicker
          value={trainingArchetype}
          onChange={(v) => {
            trackNow('archetype_chosen', { archetype: v, surface: 'plan_update' });
            setTrainingArchetype(v);
            setStylePickerOpen(false);
          }}
        />
      </BottomSheet>
      <BottomSheet visible={focusPickerOpen} onClose={() => setFocusPickerOpen(false)} accessibilityLabel="Focus muscles, up to 3" scroll>
        <View style={styles.weakPointGrid}>
          {WEAK_POINT_MUSCLES.map(muscle => (
            <Chip
              key={muscle}
              label={weakPointDisplayLabel(muscle)}
              selected={planWeakPoints.includes(muscle)}
              onPress={() => toggleWeakPoint(muscle)}
            />
          ))}
        </View>
        <Button title="Done" variant="secondary" onPress={() => setFocusPickerOpen(false)} accessibilityLabel="Done" />
      </BottomSheet>

      {/* Plan diff/preview (ULTIMATE-PLANDIFF-01, shared out under D139): the
          before/after of what the rebuild would change, shown BEFORE the
          active plan is overwritten, in the same sheet the other three
          generation moments use. The real commit only runs on confirm;
          backing out writes nothing. */}
      <PlanPreviewSheet
        userId={user?.id ?? null}
        source="update"
        visible={!!diff || !!staged?.refusal}
        preview={staged && (diff || staged.refusal) ? { ...staged, mode: 'rebuild', diff } : null}
        currentPlanName={staged?.currentPlanName ?? null}
        otherPlansCount={staged?.otherPlansCount ?? 0}
        confirmLabel="Confirm and rebuild"
        onConfirm={handleConfirmRebuild}
        onChooseOption={handleChooseRebuildOption}
        onChooseEquipment={() => {
          setDiff(null); setStaged(null);
          scrollRef.current?.scrollTo?.({ y: Math.max(0, equipmentYRef.current - spacing.md), animated: true });
        }}
        onChooseAvoided={() => { setDiff(null); setStaged(null); navigation.navigate('AvoidedMovements'); }}
        onChooseManual={() => { setDiff(null); setStaged(null); navigation.navigate('ManualBuilder'); }}
        onClose={() => { if (!saving) { setDiff(null); setStaged(null); } }}
        busy={saving || previewing}
      />
    </SafeAreaView>
  );
}

// Design round 5 (V5-005): a picker row, label left, the current value and a chevron right, with the panel's hairline above it.
function ValueRow({ label, value, onPress, accessibilityLabel, first = false }) {
  const t = useTheme();
  // Round 7 (LQ6-003, 2026-12-20): at large text the label sits over its value (the kit's 1.3 rule), whole words, no clamp; the chevron stays on the row's end.
  const stacked = useStackAtLargeText();
  return (
    <Press
      label={accessibilityLabel || `${label}. ${value}`}
      onPress={onPress}
      style={[styles.valueRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.borderSubtle }]}
    >
      {stacked ? (
        <View style={styles.valueStack}>
          <Type role="label">{label}</Type>
          <Type role="label" tone="muted">{value}</Type>
        </View>
      ) : (
        <>
          <Type role="label" style={styles.valueLabel}>{label}</Type>
          <Type role="label" tone="muted" style={styles.valueText} numberOfLines={2}>{value}</Type>
        </>
      )}
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </Press>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  // Round 8 (V8-003): the last section already ends with its own 24 (S.xl), which is the form action gap to the pinned button.
  scroll: { paddingTop: S.md, paddingBottom: FORM_ACTION_GAP - S.xl },

  // One field gap for every field on the form: each field block ends with S.xl, the same gap the shared Dropdown
  // leaves under itself (spacing.xl).
  field: { marginBottom: S.xl },
  // Design round 4 (X-017): a section is a heading over one panel; the panel's own gap sits between its fields.
  section: { gap: S.md, marginBottom: S.xl },
  group: { gap: S.lg },
  flush: { marginBottom: 0 },
  intro: { marginBottom: S.lg },
  firstField: { marginTop: S.md },
  fieldLabel: { marginBottom: S.sm },
  sectionSub: { marginBottom: S.md },

  weakPointGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: S.xs,
    marginBottom: S.md,
  },
  cta: { marginTop: S.xl },
  footer: { paddingTop: 0, paddingBottom: S.md },
  valuePanel: { overflow: 'hidden' },
  valueNote: { padding: S.lg },
  valueRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.sm },
  valueLabel: { flexShrink: 0 },
  valueText: { flex: 1, textAlign: 'right' },
  valueStack: { flex: 1, minWidth: 0, gap: S.xs },
  kindLoading: { paddingVertical: S.xl, alignItems: 'center' },
  circuitNotice: { marginTop: S.xl },
});

// CP-10: the one light palette follows the live theme, so the safe-area background is read from the
// hook. Every other colour here comes from a shared component, which reads the live theme itself
// (F-430: the local style table this used to mirror is gone).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
