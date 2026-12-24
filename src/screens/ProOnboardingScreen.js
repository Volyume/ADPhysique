import { useState, useRef, useEffect, useMemo } from 'react';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { View, StyleSheet, ScrollView, ActivityIndicator, Platform, Animated, AccessibilityInfo, BackHandler, Keyboard } from 'react-native';
// The shared avoiding view: on Android the fields and Continue sat behind the keyboard (emulator pass, 2026-12-23).
import KeyboardAvoid from '../components/KeyboardAvoid';
import Text from '../components/Text';
import Type from '../components/Type';
import Press from '../components/Press';
import CollapsibleSection from '../components/CollapsibleSection';
import Icon from '../components/Icon';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spacing, radius, motion, circle, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import { selectedChoice } from '../styles/selected';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';
import useSafetyState from '../hooks/useSafetyState';
import { weightReminderPromptAllowed, mayPromptWeightReminders } from '../lib/safetyState';
import { VolyumeIcon } from '../components/BrandMark';
import SegmentedControl from '../components/SegmentedControl';
import Chip from '../components/Chip';
import ChipRow from '../components/ChipRow';
import ArchetypePicker from '../components/ArchetypePicker';
import { archetypeApplies, normaliseArchetype } from '../lib/trainingArchetypes';
import { canFinishCoachingSetup, COACHING_SETUP_COPY } from '../lib/coachingSetup';
import Button from '../components/Button';
import TextField from '../components/TextField';
import FieldError from '../components/FieldError';
import * as haptics from '../lib/haptics';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import Dropdown from '../components/Dropdown';
// CR-15 / D158: the "Your gym" step reuses Community's own pieces so this
// step and the Join screen can never say different things. The email is
// never read here: the handle comes from the server's own suggestion.
import GymPicker from '../components/community/GymPicker';
import GymDetailSheet from '../components/community/GymDetailSheet';
import PrivacyReceipt from '../components/community/PrivacyReceipt';
import { venueLine } from '../lib/gyms';
import {
  isValidHandle, checkHandle, suggestHandle, performCommunityJoin, rememberOnboardingChoice,
  applyOnboardingGym, COMMUNITY_RULES_SUMMARY, DISPLAY_NAME_MAX,
} from '../lib/community';
import OAuthButtons from '../components/auth/OAuthButtons';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import {
  logBodyMetric, logMorningWeight, saveNutritionTargets, saveUserBodyProfile,
  getProgrammeById,
} from '../lib/database';
import { stoneLbsToKg, ftInToCm, parseBodyWeightToKg } from '../lib/units';
import { signInWithGoogle, signInWithApple } from '../lib/supabase';
import { isAppleUser, appleFirstName } from '../lib/appleIdentity';
import { generateAndSavePlan, planShortfallNote, assessScheduleFit } from '../lib/planAutoGen';
// F-16 REVISED: the library route for the kettlebell-only / band-only kit
// answers, and the equipment-profile mapping that keeps every other engine
// (generation, swaps) reading a value it understands.
import {
  installLibraryPlanForKit, libraryKitForEquipment, generationEquipmentFor,
  libraryKitInstalledLine, prepareStartWithPlan, commitStartWithPlan,
} from '../lib/startWithPlan';
import PlanPreviewSheet from '../components/PlanPreviewSheet';
import { logError } from '../lib/errorLog';
import { trackNow, trackFeatureSeen } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
// The equipment answers themselves live in ONE shared list, so this screen
// and Adjust training (PlanUpdateScreen) can never offer different answers or
// different wording for the same answer.
// F-061: the equipment question is a checklist of the kit the person has (the answer it yields is
// still one of the values in src/lib/equipmentOptions.js).
import EquipmentChecklist from '../components/EquipmentChecklist';
import { itemsFromAnswer, normaliseItems } from '../lib/equipmentItems';
import { capabilityPreflight, offerCapabilityPreflightChoice } from '../lib/capability/preflight';
import { loadCapabilityState } from '../lib/capability/store';
import {
  PLAN_FIT, fitCopy, alternativeCopy, keepChoiceCopy, coverageCopy,
} from '../lib/planFit';
import { profileWithOption, refusalNextSteps } from '../lib/structure/adapt';
import { loadAvoidedMovementsCount } from '../lib/avoidedMovementsCount';
import {
  requestNotificationPermissions,
  scheduleMorningWeightNotification,
  scheduleEveningWeightReminder,
  scheduleCheckinReminder,
} from '../lib/notifications';
import { setPreference as setPrefRow } from '../lib/notifications/preferences';
import { getQuietHours, shiftHourMinuteOutOfQuietHours } from '../lib/notifications/quietHours';
import { ENROLMENT_WEIGHT_NOTE } from '../lib/checkinDerive';
import {
  PHYSIQUE_GOALS,
  TRAINING_PHASES,
  GOALS_WITH_WEAK_POINTS,
  GOAL_LABELS,
  PHASE_LABELS,
  weakPointSetForGoal,
  weakPointChipLabel,
  phaseToNutritionKey,
  phaseToCoachingKey,
  buildNutritionEngineInputs,
} from '../lib/coachingGoals';
import { calculateNutritionTargets, PROTEIN_APPROACHES, ADVANCED_PROTEIN_GOALS, deficitHoldReason } from '../lib/nutritionEngine';
import { goalsOffered } from '../lib/deficitHold';
import { SPLIT_LABELS } from '../lib/planEngine';
import { BLOCK_PLANNED_WEEKS } from '../lib/mesocycle';
import { resolveEffectiveMaintenanceForUser } from '../lib/effectiveMaintenanceService';
import {
  saveDraft, loadDraft, clearDraft, clampResumeStep, loadBuildProgress, markBuildProgress, DRAFT_DEBOUNCE_MS,
} from '../lib/proOnboardingDraft';
import { dateOfBirthFromAgeYears } from '../lib/profileAge';
import { SENSITIVE_NOTES } from '../lib/sensitiveFieldNotes';
import { deferCoachingSetup } from '../lib/onboarding/deferCoachingSetup';
import { FIRST_CHECKIN_MIN_DAYS } from '../lib/trialActivation';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { DOT_JOIN, unitLabel } from '../lib/format';
import { gymUnitOfProfile } from '../lib/gymLoad';
import { keepRangeUnbroken, holdHyphens } from '../lib/displayFormat';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';

// Plain-language one-liners for the protein tiers, kept short for the
// onboarding collapsible. The engine's own descriptions read more technical;
// these mirror the wording the plan builder uses so the two surfaces match.
const PROTEIN_SHORT = {
  standard:  'Enough for consistent training. Easy to sustain day to day.',
  optimised: 'The proven target for serious training. Best for most people.',
  advanced:  'Upper end for competitive athletes and harder cuts.',
};

// L04-6: Step 2 used to bundle two QuestionGroups (required details, then
// starting body composition) on one scroll, up to 7 fields at the highest-
// abandon-risk moment in onboarding, breaking the wizard's own "few fields
// per step" rule that Steps 3-4 (now 4-5) already followed. Body composition
// is now its own step (3), matching the one-QuestionGroup-per-step pattern
// used everywhere else. TOTAL_STEPS moved from 5 to 6; every step after the
// old Step 2 shifted up by one.
// CC28 (ARCHITECTURE section 11.1): one OPTIONAL capability step between
// Training week and Targets - the pinned-contract change done under the
// sexGate suite's guards (its step-2 pins are untouched). TOTAL_STEPS
// moved from 6 to 7; every step after Training week shifted up by one.
// CR-15 / D158 (docs/communities-revamp-2026-09-10/25-ONBOARDING-COMMUNITY-
// SPEC.md section 4.3): step 5, "Your gym", between Training week and
// Injuries. TOTAL_STEPS moved from 7 to 8; every step after Training week
// shifted up by one. Under 18 the step does not exist (isMinorAnswer).
const TOTAL_STEPS = 8;
// The wizard's step numbering, for the activation funnel
// (`onboarding_step_completed`): 1 was the seven-step wizard; 2 is the
// eight-step wizard with "Your gym" at step 5 (CR-15, 2026-09-11), which
// moved every later step's number by one. An integer beside `step`, so a
// funnel reader never compares a step 6 of one wizard with a step 6 of the
// other (D160; integer-only payload, the Campaign 1 privacy law).
const ONBOARDING_WIZARD_VERSION = 2;
const STEP_LABELS = ['Account', 'About you', 'Body fat', 'Training week', 'Your gym', 'Injuries and limitations', 'Training focus', 'Weekly check-in'];
// What each step sets, said once under the title as one plain muted line
// ("Sets: Calorie baseline, Weight trend"). It used to be a block of chips with
// glyphs, which looked tappable and was not (LOC-870, F-034).
const STEP_OUTCOMES = {
  1: [{ label: 'Secure sign-in' }, { label: 'Account recovery' }],
  2: [{ label: 'Starting calories' }, { label: 'Weight trend' }],
  3: [{ label: 'Body fat estimate' }, { label: 'Starting point' }],
  4: [{ label: 'Training split' }, { label: 'Workout length' }, { label: 'Exercise pool' }],
  5: [{ label: 'Your gym' }, { label: 'People who train there' }],
  6: [{ label: 'Built around you' }, { label: 'Optional, skip freely' }],
  7: [{ label: 'Your focus' }, { label: 'Muscles to bring up' }, { label: 'Nutrition target' }],
  8: [{ label: 'Check-in day' }],
};

// COMP-013 plan setup sequence. Four honest stage lines, each mapped
// to a real _generatePlanInner phase, displayed for a minimum 800ms dwell while
// the real plan generation + DB writes run underneath. 3.2s total sits inside
// the evidence band (>2s informative, ~3-5s the working range of plan-build
// screens) without escalating into theatre. The sequence never completes before
// the real work does; failure aborts it instantly (no completion tick).
const STAGE_DWELL_MS = 800;
const SEQUENCE_TOTAL_MS = STAGE_DWELL_MS * 4;
// D147: how long every tick is shown before the card turns into the payoff.
const PAYOFF_HOLD_MS = 500;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// FOUNDER LAW (2026-08-13): there is NO default number of training days.
// This screen used to start everyone on four, which then fed the plan, the
// split, the volume landmarks and the calorie target - a load-bearing answer
// nobody had given. The athlete chooses, from two upwards, and the step will
// not advance until they have.
function daysToFreqBucket(daysPerWeek) {
  if (daysPerWeek <= 3) return '2-3';
  if (daysPerWeek <= 5) return '4-5';
  return '6+';
}

// The wizard's only accepted biological-sex values. The step-2 picker and the
// draft-restore step clamp read this SAME set, so the sex gate and its UI can
// never drift apart (F11: sex drives the sacred ED calorie floor + BMR).
const SEX_OPTIONS = [{ label: 'Male', value: 'male' }, { label: 'Female', value: 'female' }];
const ACCEPTED_SEX_VALUES = SEX_OPTIONS.map((o) => o.value);
const BODY_FAT_SOURCE_OPTIONS = [
  { label: 'Best estimate', value: 'visual' },
  { label: 'BIA', value: 'bia' },
  { label: 'Caliper', value: 'caliper' },
  { label: 'DEXA', value: 'dexa' },
];
const BODY_FAT_SOURCE_VALUES = BODY_FAT_SOURCE_OPTIONS.map((o) => o.value);

function normaliseBodyFatSource(source) {
  return BODY_FAT_SOURCE_VALUES.includes(source) ? source : 'visual';
}

// ONBOARD-001: height bounds (cm) for the required-details gate. Height feeds
// BMR and the calorie / FFM targets, so the step-2 gate refuses to advance until
// the entered height parses to a realistic figure. The band is deliberately
// wide, it spans the 13-100 age range the wizard allows, while still rejecting
// typos (a single digit, or a body weight typed into the height field). The
// nutrition engine keeps its OWN [100, 250] clamp; this gate is the user-facing
// refusal so a default is never silently treated as a confirmed height.
const MIN_HEIGHT_CM = 120;
const MAX_HEIGHT_CM = 250;

// Resolve the step-2 height inputs to a single cm value, in whichever unit the
// user is using. Returns NaN when the required field is blank, so the button's
// canContinue predicate and advanceFrom2 read the SAME result and can never
// drift apart (F11 spirit, mirroring the sex gate). Imperial requires feet;
// inches default to 0 for an exact "N ft" height.
function resolveHeightCm(units, cm, ft, inches) {
  // F-031: no unit chosen yet means no height yet.
  if (units !== 'imperial' && units !== 'metric') return NaN;
  if (units === 'imperial') {
    return ft.trim() !== '' ? ftInToCm(ft, inches) : NaN;
  }
  return parseDecimalInput(cm);
}

function isValidHeightCm(hcm) {
  return Number.isFinite(hcm) && hcm >= MIN_HEIGHT_CM && hcm <= MAX_HEIGHT_CM;
}

const EXPERIENCE_OPTIONS = [
  { value: 'beginner',     label: 'Beginner',     sub: 'Less than 18 months of consistent training' },
  { value: 'intermediate', label: 'Intermediate', sub: '18 months to 3 years of consistent training' },
  { value: 'advanced',     label: 'Advanced',     sub: '3 to 5 years, consistently adding weight over time' },
  { value: 'competitive',  label: 'Competitive',  sub: '5+ years, training for physique or performance' },
];

const SESSION_LENGTH_OPTIONS = [
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
  { label: '75 min', value: 75 },
  { label: '90 min', value: 90 },
];

// Two is a real answer, not a rounding error: the engine builds a genuine
// full-body week at two sessions and no longer quietly promotes it to three.
const DAYS_PER_WEEK_OPTIONS = [2, 3, 4, 5, 6];

// Finishing setup reports where it is, and never changes what it does
// (Android spinner report, 2026-10-18). A wait that never returns throws
// nothing, so a phone stuck on the Continue spinner sent Sentry nothing at
// all. Each stage leaves a breadcrumb; a stage still unsettled after its
// window sends ONE warning naming the stage reached. Stage names and timings
// only, nothing about the person.
function watchSetupStage(stage, reportAfterMs = 30000) {
  const startedAt = Date.now();
  let current = stage;
  const log = (fn, ...args) => {
    // eslint-disable-next-line global-require
    try { require('../lib/errorLog')[fn](...args); } catch (_) { /* reporting is best-effort */ }
  };
  log('logInfo', 'ProOnboarding.stage', `start ${stage}`);
  const timer = setTimeout(() => {
    // Growth telemetry (2026-10-19): the stall is also counted, stage name only.
    // eslint-disable-next-line global-require
    try { require('../lib/telemetry/setupStalled').emitSetupStageStalled(stage); } catch (_) { /* best-effort */ }
    log('logWarn', 'ProOnboarding.stageStalled', `stage=${stage} at=${current}`, {
      stage, at: current, waitedMs: Date.now() - startedAt,
    });
  }, reportAfterMs);
  return {
    at(next) { current = next; log('logInfo', 'ProOnboarding.stage', `${stage} at ${next}`); },
    done() { clearTimeout(timer); },
  };
}

// D228 Q5-A (2026-10-15): onboarding no longer asks the recovery-level question.
// The structure engine never reads it (its inputs are goal, days, length,
// equipment, experience, focus). The profile field stays: the muscle recovery
// model, the legacy generator, the block ledger and the two edit screens
// (Adjust training, Update goal and phase) still read `userProfile.recoveryRating`,
// all of them falling back to 'average' when it is absent. Onboarding therefore
// keeps writing the key, with the default every one of those readers already
// uses, so nothing downstream ever sees it missing, and it never overwrites a
// value the person has already set.
const DEFAULT_RECOVERY_RATING = 'average';

// Step 5 handle line (CR-15): the Join screen's own states and words.
const HANDLE_HINT = 'Use 3 to 20 letters, numbers or underscores.';
const HANDLE_OFFLINE_HINT = 'Could not check that username. You are offline.';
const HANDLE_UNAVAILABLE_HINT = 'Could not check that username just now.';
const HANDLE_CHECK_DEBOUNCE_MS = 400;
// The longest a Join tap waits for a live handle check that has not
// answered (D160, hostile review OJ-REV-SQL-3 F1): the check has no timeout
// of its own, so a hung request must never hold the tap for ever (D141).
// After the bound the tap goes through exactly as it did before the hold.
const HANDLE_CHECK_HOLD_MAX_MS = 3000;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Review B finding 6: the canonical editor (CoachingRemindersScreen
// HOURS_MORNING) offers 5am to 12pm; onboarding offering later hours
// left the editor showing no selected chip - same defect class as the
// fixed check-in hour.
const HOURS = Array.from({ length: 8 }, (_, i) => i + 5); // 5am to 12pm

function fmt12(h) {
  if (h === 0) return '12 am';
  if (h < 12) return `${h} am`;
  if (h === 12) return '12 pm';
  return `${h - 12} pm`;
}

// CP-10 batch G lane 1 (2026-07-11): each of these three helpers is a
// sibling function-component scope (not prop-drilled `live`/`t` from
// ProOnboardingScreen), so its own useTheme() call is cleaner than
// threading two extra props through every call site. Same shared
// buildLiveStyles(t) as the wizard screen itself.
// RA-3 (D96, Review A): the wizard's first visible screen was labelled
// "Step 2 of 6". Step 1 is the account leg, which every real user completes
// before this stack renders (and no producer of user.isLocal exists), so the
// visible steps are renumbered 1..5. The internal `step` state is untouched:
// gates, draft clamps and the sex gate all keep their numbering.
// CR-15 / D158: under 18 the "Your gym" step (5) does not exist, so the
// visible count drops by one more and every step after it shifts down.
const displayStepOf = (step, skipGym = false) => {
  if (step <= 1) return { n: step, total: TOTAL_STEPS };
  if (skipGym) return { n: step >= 6 ? step - 2 : step - 1, total: TOTAL_STEPS - 2 };
  return { n: step - 1, total: TOTAL_STEPS - 1 };
};

// The one age test the wizard makes for Community (CR-08; CR-15 ruling f):
// an age under 18, or an age that cannot be read, means no Community step.
// The age itself is validated 13 to 100 at step 2; this only asks "adult?"
// and fails closed.
// Whether arriving on "Your starting details" puts the cursor in the name box (and so raises the keyboard): only
// when the box is shown and still empty.
export function shouldFocusNameOnArrival({ step, hideNameField, firstName }) {
  return step === 2 && !hideNameField && !String(firstName || '').trim();
}

/**
 * The number asked for straight after a choice on "Your starting details" (sex, then age; a unit, then
 * its figure), or null when nothing changed or that number is already there.
 */
export function fieldAfterChoice(was, now, values) {
  let field = null;
  if (now.sex && now.sex !== was.sex) field = 'age';
  else if (now.height && now.height !== was.height) field = now.height === 'imperial' ? 'heightFt' : 'heightCm';
  else if (now.weight && now.weight !== was.weight) field = now.weight === 'st' ? 'bodyWeightSt' : 'bodyWeight';
  return field && !String(values[field] || '').trim() ? field : null;
}

export function isMinorAnswer(age) {
  const n = parseInt(age, 10);
  return !Number.isFinite(n) || n < 18;
}

// Design round 4 (2026-12-20, Z-013): the coaching run draws the same bar as the full run, from its own count (step 4 of 5).
function ProOnboardingProgressBar({ step, skipGym = false, coaching = false }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // Endowed Progress Effect: the bar opens with a small amount already filled
  // rather than empty, so step 1 doesn't read as "0% done, long way to go".
  const BASE = 0.12;
  const d = coaching ? setupStepCount(step, { coaching: true }) : displayStepOf(step, skipGym);
  const advanced = d.total > 1 ? (d.n - 1) / (d.total - 1) : 1;
  const filled = Math.round((BASE + (1 - BASE) * advanced) * 100);
  return (
    <View style={[styles.progressTrack, live.progressTrack]}>
      <View style={[styles.progressFill, live.progressFill, { width: `${filled}%` }]} />
    </View>
  );
}

// Coaching mode (founder brief 2026-10-19) asks five of the eight steps.
const COACHING_STEPS = Object.freeze([2, 3, 4, 7, 8]);

// The ONE step count. The step line ("Step 3 of 7") and the time line on step 2
// ("About 2 minutes, 7 short steps") both read it, so the two can never
// disagree: 7 for a full run, 6 under 18 (no gym step), 5 in coaching mode
// (LOC-870, F-030).
export function setupStepCount(step, { skipGym = false, coaching = false } = {}) {
  if (coaching) return { n: COACHING_STEPS.indexOf(step) + 1, total: COACHING_STEPS.length };
  return displayStepOf(step, skipGym);
}

// `stepLabel` names a screen that sits inside a step but asks its own question (F-146: the plan-fit review sits in
// step 8 and used to wear its "Check-in rhythm" label and that step's "Sets:" line); it then carries no "Sets:" line.
function ProOnboardingHeader({ step, title, sub, onBack, skipGym = false, coaching = false, stepLabel: stepLabelOverride = null }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const stepLabel = stepLabelOverride || STEP_LABELS[step - 1] || 'Setup';
  const outcomes = stepLabelOverride ? [] : (STEP_OUTCOMES[step] || []).map((o) => o.label);
  const { n, total } = setupStepCount(step, { skipGym, coaching });
  return (
    <View style={styles.headerBlock}>
      <View style={styles.brandRow}>
        {onBack ? (
          <Press
            label="Back"
            testID="onboarding-back"
            onPress={onBack}
            visual={redesignTokens.iconRole.control}
            style={styles.brandBack}
          >
            <Icon name="chevron-back" role="control" color={t.colors.textPrimary} />
          </Press>
        ) : null}
        <VolyumeIcon size={22} />
      </View>
      <ProOnboardingProgressBar step={step} skipGym={skipGym} coaching={coaching} />
      {/* F-035: the line is the count only. The step's name is the title just
          below it, so it is not said twice; a screen reader still hears which
          step it is. */}
      <Text style={[styles.stepCount, live.stepCount]} accessibilityLabel={`Step ${n} of ${total}, ${stepLabel}`}>
        {`Step ${n} of ${total}`}
      </Text>
      <Type role="pageTitle" accessibilityRole="header" style={styles.stepTitle}>{title}</Type>
      {sub ? <Text style={[styles.stepSub, live.stepSub]}>{sub}</Text> : null}
      {/* F-030: how long setup takes, from the same count as the step line. */}
      {step === 2 ? (
        <Text style={[styles.stepMeta, live.stepMeta]} testID="onboarding-duration">{`About 2 minutes, ${total} short steps`}</Text>
      ) : null}
      {outcomes.length ? (
        <Text style={[styles.stepMeta, live.stepMeta]}>{`Sets: ${outcomes.join(', ')}`}</Text>
      ) : null}
    </View>
  );
}

// D147: one stage row. The row's box never changes; only its status
// treatment does: the tick fades in, the text steps between muted and full.
function StageRow({ label, state, reduceMotion, t, live }) {
  const textOpacity = useRef(new Animated.Value(state === 'upcoming' ? 0.55 : 1)).current;
  const tickOpacity = useRef(new Animated.Value(state === 'done' ? 1 : 0)).current;
  useEffect(() => {
    const textTo = state === 'upcoming' ? 0.55 : 1;
    const tickTo = state === 'done' ? 1 : 0;
    if (reduceMotion) {
      textOpacity.setValue(textTo);
      tickOpacity.setValue(tickTo);
      return;
    }
    Animated.parallel([
      Animated.timing(textOpacity, { toValue: textTo, duration: motion.state, useNativeDriver: true }),
      Animated.timing(tickOpacity, { toValue: tickTo, duration: motion.state, useNativeDriver: true }),
    ]).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, reduceMotion]);
  return (
    <View style={styles.seqRow} accessibilityLabel={`${label}, ${state === 'done' ? 'done' : state === 'current' ? 'in progress' : 'next'}`}>
      <View style={styles.seqIcon}>
        {state === 'current' ? <ActivityIndicator size="small" color={t.colors.primary} /> : null}
        {state === 'upcoming' ? <View style={[styles.seqDot, live.seqDot]} /> : null}
        <Animated.View style={[StyleSheet.absoluteFill, styles.seqIconCentre, { opacity: tickOpacity }]} pointerEvents="none">
          <Icon name="checkmark-circle" role="row" color={t.colors.textPrimary} />
        </Animated.View>
      </View>
      <Animated.Text style={[styles.seqLine, live.seqLine, state === 'current' && live.seqLineCurrent, { opacity: textOpacity }]}>
        {label}
      </Animated.Text>
    </View>
  );
}

// A grey panel with no edge. The glyph and the head exist only when the group
// has a title or a sub to head (F-034): a step with exactly one group has
// neither (the page header already says what the step is), and a glyph there
// sat orphaned beside an empty column. The `icon` prop is kept for the groups
// that do have a head.
function QuestionGroup({ icon, title, sub, children }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const hasHead = !!(title || sub);
  return (
    <View style={[styles.questionGroup, live.questionGroup]}>
      {hasHead ? (
        <View style={styles.questionGroupHead}>
          {icon ? <Icon name={icon} role="row" color={t.colors.textMuted} /> : null}
          <View style={styles.questionGroupCopy}>
            {/* RA-7 (D96, Review A): title optional. On a step with exactly
                one group it grouped nothing and restated the header. */}
            {title ? <Text style={[styles.questionGroupTitle, live.questionGroupTitle]}>{title}</Text> : null}
            {sub ? <Text style={[styles.questionGroupSub, live.questionGroupSub]}>{sub}</Text> : null}
          </View>
        </View>
      ) : null}
      {children}
    </View>
  );
}

// A field's label. When the field is sensitive its "who can see this" note
// sits behind the shared info control beside the label (a 48 dp target), not
// as a second paragraph under the field (F-403): the note is still one tap
// away, and the step reads as label, one hint, field.
function FieldLabel({ label, note }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  return (
    <View style={styles.labelRow}>
      <Text style={[styles.fieldLabel, live.fieldLabel, styles.labelRowText]}>{label}</Text>
      {note ? <InfoTooltip text={note} /> : null}
    </View>
  );
}

// "Finish later", from step 4 on (F-030). A quiet text action under the step's
// main button: the person leaves setup with coaching marked as not set up.
function FinishLater({ onPress }) {
  return (
    <View style={styles.finishLater}>
      <Button
        variant="tertiary"
        // Usability round one, R2-4 (2026-12-20): the kit tertiary in its standard tone (it was muted grey and read as a stray line
        // of text), at least 44 dp tall, centred under the primary.
        style={styles.finishLaterButton}
        title="Finish later"
        onPress={onPress}
        accessibilityLabel="Finish later"
        testID="onboarding-finish-later"
      />
    </View>
  );
}

// A tappable option row on the one selected grammar (styles/selected.js: an ink
// edge, a tick that is not a colour). Used for the protein tiers, the fit
// review's session lengths and the other ways forward. `active` is a choice made
// (a tick); an action row passes `trailing` (a chevron) and is never "active".
function ChoiceRow({ label, active = false, onPress, disabled, accessibilityRole = 'radio', accessibilityState, trailing, children }) {
  const t = useTheme();
  const choice = selectedChoice(t, !!active, { horizontal: spacing.md, vertical: spacing.md });
  return (
    <Press
      label={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      style={[styles.choiceRow, choice.box]}
    >
      <View style={styles.choiceCopy}>{children}</View>
      {active ? <Icon name="check" role="row" color={t.colors.textPrimary} /> : trailing || null}
    </Press>
  );
}

// The one main action of a step. Every step's Continue, the gym step's "Join
// Community", the injuries step's "Yes, set that up", the fit review's "Build my
// plan" and the build card's "See my plan" are THIS button, so a step has one
// main action by construction (F-449) and none is styled locally (F-370). A main
// button that cannot be pressed says why on a line under it (`disabledReason`);
// while it is busy it shows the spinner instead, which is what `loading` is.
function StepContinue({ title, onPress, accessibilityLabel, loading, disabled, disabledReason, trailingIcon = 'arrow-forward', testID }) {
  return (
    <View style={styles.cta}>
      <Button
        title={title}
        trailingIcon={trailingIcon}
        onPress={onPress}
        loading={loading}
        disabled={disabled}
        disabledReason={disabledReason}
        accessibilityLabel={accessibilityLabel ?? title}
        testID={testID}
      />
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

// Wizard error keys to the telemetry schema's field names; anything else is
// 'other'. Telemetry only: no answers, just which required field was missing.
const GAP_FIELD = {
  sex: 'sex', age: 'age', height: 'height', weight: 'weight', phase: 'phase',
  archetype: 'archetype', experience: 'experience', sessionLength: 'session_length',
  days: 'days', equipment: 'equipment',
};

export default function ProOnboardingScreen({ navigation, route }) {
  const toast = useToast();
  // Coaching-first onboarding (founder brief 2026-10-19): the same wizard,
  // opened from a "Set up coaching" card by a quick-start person whose first
  // run is already complete. It asks only what coaching needs (baseline,
  // body composition, training week, focus, check-in rhythm), never skips or
  // defaults a required field, then asks whether to keep the current plan
  // or build a new one. It never completes first run or builds a plan
  // unasked; the rebuild goes through the same preview every rebuild uses.
  const coachingMode = route?.params?.mode === 'coaching';
  const [planChoice, setPlanChoice] = useState(null); // coaching mode: 'keep' | 'rebuild'
  const [planChoiceAttempted, setPlanChoiceAttempted] = useState(false);
  const [planPreview, setPlanPreview] = useState(null);
  const [planCommitting, setPlanCommitting] = useState(false);
  const planPreviewResolveRef = useRef(null);
  const coachingProfileRef = useRef(null);
  const {
    user, bodyWeightUnits, setBodyWeightUnits, userProfile, saveLocalProfile,
    proOnboardingAccountCreated, setProOnboardingAccountCreated,
    completeFirstRun, setPostSetupLanding,
  } = useAppStore(useShallow(s => ({
    completeFirstRun: s.completeFirstRun,
    setPostSetupLanding: s.setPostSetupLanding,
    user: s.user,
    bodyWeightUnits: s.bodyWeightUnits,
    setBodyWeightUnits: s.setBodyWeightUnits,
    userProfile: s.userProfile,
    saveLocalProfile: s.saveLocalProfile,
    proOnboardingAccountCreated: s.proOnboardingAccountCreated,
    setProOnboardingAccountCreated: s.setProOnboardingAccountCreated,
  })));

  // Founder 2026-11-29 (LOC-784 card 2b4c96cd): the morning weight reminder
  // offer is hidden for a person in calm mode, with an open eating-concern
  // flag or a screening score of 2 or more. The verdict is the ONE shared
  // composition in safetyState.js (the same the schedulers and the delivery
  // handler ask); it starts unknown, which is a no, so the offer never
  // flashes up for someone it is withheld from. Set-up itself asks neither
  // the calm question nor the screening, so these are the values the person
  // already holds (a second run of set-up, or a restored account). Hiding
  // the offer writes nothing: a saved reminder setting is kept.
  const weightOfferAllowed = weightReminderPromptAllowed(useSafetyState());
  // The fresh read taken when setup is finished (a render-behind screen value
  // is never trusted for the write); askAndLayReminders reads it. Fail closed.
  const weightOfferedRef = useRef(false);

  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  // Memoised: this wizard renders several mapped option/chip lists per
  // step. Every wizard step gate (advanceFromN, canContinue, the sex/
  // height/weight/age validation), the plan-generation sequence and every
  // saved value are untouched -- colours only.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  // RA-3 (D96, Review A): lazy initialiser. The advance-past-step-1 effect
  // below runs AFTER the first paint, so an already-signed-in user (every
  // real user: nothing in src/ produces isLocal) saw the sign-in step they
  // had just completed flash for a frame before landing on step 2.
  const [step, setStep] = useState(() => (user && !user.isLocal ? 2 : 1));

  // Activation funnel: setup_started fires once, on the first visible step's
  // mount (whichever step that is for this user), for a signed-in user only.
  // trackFirst is durably deduped per (user, event) in AsyncStorage, so a
  // remount never double-counts; fire-and-forget, never blocks the paint.
  useEffect(() => {
    if (user?.id && !user.isLocal) {
      try {
        // eslint-disable-next-line global-require
        const { trackFirst } = require('../lib/telemetry/firsts');
        trackFirst(user.id, 'setup_started').catch(() => {});
      } catch (_) { /* tolerate */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A4 (pre-release sweep 2026-07-27): feet/inches and stone/lbs are both
  // numeric-pad pairs (no Return key on iOS, so returnKeyType/
  // onSubmitEditing would be inert -- A3 removed exactly that dead-prop
  // pattern). Chain focus instead via TextField's numeric Done-bar "Next"
  // affordance.
  const heightInchesRef = useRef(null);
  const bodyWeightLbsRef = useRef(null);
  // D146 (founder, 2026-09-04): the wizard points at what is missing rather
  // than greying the button out. Continue stays enabled; a tap with a gap
  // marks the step "attempted", the missing boxes take the error state with
  // a one-line message, the first of them is scrolled into view and focused
  // where it is a text field, and the line under Continue names what is
  // still needed. Errors clear live as each box is filled. Before the first
  // attempt nothing is red: the labels mark the optional boxes, everything
  // else is required.
  const ageRef = useRef(null);
  const heightFtRef = useRef(null);
  const heightCmRef = useRef(null);
  const bodyWeightStRef = useRef(null);
  const bodyWeightRef = useRef(null);
  const scrollRef = useRef(null);
  // Field y positions inside the step, captured by onLayout: the group's own
  // offset in the scroll content plus each section's offset in the group.
  const fieldY = useRef({});
  const [attempted2, setAttempted2] = useState(false);
  const [attempted4, setAttempted4] = useState(false);
  const [attempted7, setAttempted7] = useState(false);
  // ── Step 5, Your gym (CR-15 / D158; 25-ONBOARDING-COMMUNITY-SPEC.md 4.3) ──
  // Two answers: the gym (OPTIONAL, founder ruling 2026-09-11: a venue, an
  // explicit "none", or nothing) and whether to join Community now ("Join
  // Community" beside "Skip for now") with the profile below already
  // filled in. Nothing here is a default: `gymChoice` and `communityJoin`
  // start null and only a tap sets them.
  const [gymVenue, setGymVenue] = useState(null);       // { id, display_name, town, outward, brand } | null
  const [gymChoice, setGymChoice] = useState(null);     // null | 'picked' | 'none'
  const [pendingGym, setPendingGym] = useState(null);   // a tapped venue awaiting GymDetailSheet
  const [communityHandle, setCommunityHandle] = useState('');
  // 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'unknown'
  const [communityHandleState, setCommunityHandleState] = useState('idle');
  const [communityHandleFailure, setCommunityHandleFailure] = useState(null);
  const [communityDisplayName, setCommunityDisplayName] = useState('');
  const [communityJoin, setCommunityJoin] = useState(null); // null | 'join' | 'later' | 'existing'
  const [attempted5, setAttempted5] = useState(false);
  const [joinAttempted, setJoinAttempted] = useState(false);
  const communityHandleRef = useRef(null);
  const communityNameRef = useRef(null);
  const handleCheckRef = useRef(0);
  // A Join tap that lands while the live handle check is still running waits
  // for its answer (the Join screen disables Create for the same moment)
  // rather than creating with an unverified handle or refusing a person for
  // typing quickly; the effect below resumes the tap the moment it settles.
  const [joinHeldForCheck, setJoinHeldForCheck] = useState(false);
  const suggestedRef = useRef(false);
  const namePrefilledRef = useRef(false);

  function markY(key) {
    return (e) => { fieldY.current[key] = e.nativeEvent.layout.y; };
  }
  function scrollToField(groupKey, key) {
    const y = (fieldY.current[groupKey] || 0) + (fieldY.current[key] || 0);
    scrollRef.current?.scrollTo?.({ y: Math.max(0, y - spacing.md), animated: true });
  }
  // Shared by every gated step: mark attempted, tell the hand, bring the
  // first gap into view, and put the cursor in it when it is a text field.
  function surfaceGaps(errs, order, groupKey, focusRefs, setAttempted) {
    setAttempted(true);
    haptics.error();
    const first = order.find((k) => errs[k]);
    if (!first) return;
    trackNow('onboarding_validation_blocked', {
      step, field: GAP_FIELD[first] || 'other', mode: coachingMode ? 'coaching_setup' : 'full',
    });
    scrollToField(groupKey, first);
    const ref = focusRefs?.[first];
    if (ref?.current?.focus) setTimeout(() => ref.current?.focus?.(), 260);
  }
  const STEP2_LABELS = { sex: 'biological sex', age: 'age', height: 'height', weight: 'body weight' };
  const STEP4_LABELS = { experience: 'training experience', sessionLength: 'workout length', days: 'training days', equipment: 'equipment' };
  function stillNeeded(errs, order, labels) {
    const names = order.filter((k) => errs[k]).map((k) => labels[k]);
    if (!names.length) return null;
    return `Still needed: ${names.join(', ')}.`;
  }
  function validateStep2() {
    const errs = {};
    if (sex !== 'male' && sex !== 'female') errs.sex = 'Choose your biological sex.';
    if (!age || isNaN(parseInt(age, 10)) || parseInt(age, 10) < 13 || parseInt(age, 10) > 100) errs.age = 'Enter your age, 13 to 100.';
    // F-031 (owner decision 11 Dec 2026): neither unit is pre-selected, so the
    // unit is a required choice before the number.
    const enteredHeightCm = resolveHeightCm(localHeightUnits, heightCm, heightFt, heightIn);
    if (!localHeightUnits) errs.height = 'Choose your height units, then enter your height.';
    else if (!isValidHeightCm(enteredHeightCm)) errs.height = 'Enter your height.';
    const bwKg = localBWUnits === 'st'
      ? stoneLbsToKg(bodyWeightSt, bodyWeightStLbs || '0')
      : parseBodyWeightToKg(bodyWeight, localBWUnits);
    if (!localBWUnits) errs.weight = 'Choose your weight units, then enter your body weight.';
    else if (!bwKg || isNaN(bwKg) || bwKg < 30 || bwKg > 300) errs.weight = 'Enter your body weight.';
    return errs;
  }
  function validateStep4() {
    const errs = {};
    if (!experience) errs.experience = 'Choose your training experience.';
    if (!sessionLengthMinutes) errs.sessionLength = 'Choose your usual workout length.';
    if (!daysPerWeek) errs.days = 'Choose your training days.';
    if (!equipment) errs.equipment = 'Choose your equipment.';
    return errs;
  }
  function validateReminderChoices() {
    const errs = {};
    // "No reminders" asks for no time; the check-in day is still kept (OB-2).
    if (weightOfferAllowed && remindersWanted !== false && morningHour == null) errs.hour = 'Choose a morning reminder time.';
    if (checkinDay == null) errs.day = 'Choose your check-in day.';
    return errs;
  }
  // Founder ruling 24 Dec 2026: under 18, or under a BMI of 18.5, losing fat is not offered (from the answers given here).
  function phasesOffered() {
    const weightKg = localBWUnits === 'st'
      ? stoneLbsToKg(bodyWeightSt, bodyWeightStLbs || '0')
      : parseBodyWeightToKg(bodyWeight, localBWUnits);
    return goalsOffered(TRAINING_PHASES, deficitHoldReason({
      ageYears: parseInt(age, 10), heightCm: resolveHeightCm(localHeightUnits, heightCm, heightFt, heightIn), weightKg,
    }));
  }
  function validateStep7() {
    const errs = {};
    if (!trainingPhase) errs.phase = 'Choose what you are focused on.';
    else if (!phasesOffered().some((p) => p.value === trainingPhase)) errs.phase = 'Choose what you are focused on.';
    if (archetypeApplies(trainingGoal) && !trainingArchetype) errs.archetype = 'Choose a training style.';
    return errs;
  }

  // COMP-013: Reduce Motion skips the staged build sequence entirely (the button
  // spinner stays, exactly the old behaviour). Same flag ProSetupComplete reads.
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const [sequenceActive, setSequenceActive] = useState(false);
  // The stage that is current (1..4); 5 = every stage done. 0 = not started.
  // D147 (founder, 2026-09-04): every stage row is rendered from the first
  // frame, so the card never grows; only each row's status treatment
  // animates. When the fourth completes, the card's content crossfades to
  // the plan-ready payoff in place. The outer composition never moves.
  const [sequenceStage, setSequenceStage] = useState(0);
  const stageTimersRef = useRef([]);
  const sequenceFade = useRef(new Animated.Value(0)).current;
  const stageContentOpacity = useRef(new Animated.Value(1)).current;
  const payoffOpacity = useRef(new Animated.Value(0)).current;
  // The generated plan, read back once it exists: what the payoff shows.
  const [payoff, setPayoff] = useState(null);
  const [payoffShown, setPayoffShown] = useState(false);
  // The payoff is laid out invisibly from the start and measured, so the
  // card reserves the taller of the two contents before anything moves.
  const [payoffH, setPayoffH] = useState(0);
  // F-145: the plan notes (equipment shortfall, a clash with a limitation, the kit line) said on the payoff card.
  const [payoffNotes, setPayoffNotes] = useState([]);
  // Guards a synchronous double-tap on Continue: in sequence mode the button is
  // covered by the overlay rather than disabled by `busy`, so a fast second tap
  // before the overlay commits could fire two plan generations.
  const submittingRef = useRef(false);

  // True when this ACCOUNT authenticates through Apple, read from the Supabase
  // auth user rather than from anything this wizard run observed.
  //
  // The first attempt at this gated the field on a `nameFromApple` state that
  // handleOAuthOnboarding set. That was dead code and changed nothing for
  // anybody: this stack only mounts once a
  // session exists (RootNavigator returns WelcomeStack while `user` is null),
  // `step` therefore initialises to 2, step 1 never renders, and the handler
  // that set the flag never ran for a single real user. Deriving it from the
  // session instead means it is true on every route, on the first sign-in and
  // on every one after, with no ordering to get wrong.
  const appleUser = isAppleUser(user);

  // Step 1, profile. For an Apple account, seed from what Authentication
  // Services already supplied (the credential on first authorisation, the auth
  // user's metadata thereafter) so the greeting has a name without the athlete
  // ever being asked. Non-Apple routes keep the exact prior behaviour.
  const [firstName, setFirstName] = useState(
    () => appleFirstName({ sessionUser: user, storedProfile: userProfile }) || '',
  );
  // Founder ruling 2026-08-19, SECOND report, from a TestFlight build that
  // already carried the first attempt: an Apple-authenticated athlete is never
  // shown this box. Not conditionally. Never.
  //
  // The first attempt gated on "did a name actually arrive", to avoid leaving
  // a nameless athlete with nowhere to answer. It reads well and it fails the
  // one case that matters most. Apple hands the name over on the FIRST
  // authorisation for an Apple ID and returns null on every sign-in after
  // that, so everybody who re-installs - every TestFlight tester, every App
  // Review re-test, every athlete on a new phone - arrives with no name, and
  // the box came straight back on the screen directly after the Apple button.
  // That IS the complaint the fix was for.
  //
  // Nobody is stranded by hiding it: the name is presentation only, no engine
  // reads it, every surface that greets by name has a neutral fallback, and
  // Settings -> Profile sets or changes it at any time.
  const hideNameField = appleUser;


  // F-031 (owner decision 11 Dec 2026) supersedes F-403's region-based starting
  // units: NO unit is pre-selected, on any phone. A unit the person has already
  // chosen is kept (the profile holds it, or the store holds something other
  // than its own initial 'st'), and a restored draft overrides either (below).
  // The number field for each measurement appears once its unit is chosen, and
  // step 2 will not continue without both units and both numbers.
  const [localBWUnits, setLocalBWUnits] = useState(() => {
    const chosen = ['st', 'kg', 'lbs'].includes(userProfile?.bodyWeightUnits)
      ? userProfile.bodyWeightUnits
      : (['kg', 'lbs'].includes(bodyWeightUnits) ? bodyWeightUnits : null);
    // F-031: no starting unit. Only a unit the person has already chosen (the
    // profile, the store, or a restored draft) is kept.
    return chosen || null;
  });
  // OB-5 (audit 02): body weight and age start EMPTY and join sex as
  // explicit-entry fields. The old prefills (80 kg, age 30) were real editable
  // values that validated untouched, so plausible-looking calorie targets
  // could be computed on someone else's body. The example values now live in
  // the placeholders, and the step-2 Continue stays disabled (canContinue)
  // until both are genuinely entered.
  const [bodyWeightSt, setBodyWeightSt] = useState('');
  const [bodyWeightStLbs, setBodyWeightStLbs] = useState('');
  const [bodyWeight, setBodyWeight] = useState('');
  // Optional body fat, mirrors NutritionTargetsScreen. When a measured value is
  // given (not visual) the engine uses the lean-mass BMR formula, the same as
  // Nutrition Targets, so onboarding and the targets screen compute the SAME
  // maintenance. Without it, onboarding under-estimated maintenance (Mifflin
  // only) and the bulk target came out ~300 kcal too low, landing on the lean
  // bulk number.
  const [bodyFat, setBodyFat] = useState('');
  const [bfSource, setBfSource] = useState('visual');
  const [localHeightUnits, setLocalHeightUnits] = useState(null);
  // Biological sex has NO default (founder 2026-07-01): it drives the ED
  // calorie floor (1500 male / 1200 female) and BMR, so a silent 'male' default
  // could mis-floor a female. advanceFrom2 requires an explicit choice before
  // the profile step can complete, so sex is never unknown by the time targets
  // are computed.
  const [sex, setSex] = useState(null);
  // OB-5: age starts empty too (see the body-weight note above).
  const [age, setAge] = useState('');
  // CR-15 ruling f: under 18 there is no Community step (fails closed on an
  // unreadable age; the age is validated 13 to 100 at step 2 either way).
  const skipGymStep = isMinorAnswer(age);
  // The header's count only (every gate still uses skipGymStep, which fails closed). Until an age has been typed the
  // count is the adult one: it used to say "6 short steps" and grow to 7 as an adult typed their age (emulator
  // pass, 2026-12-23). Under 18 it drops to 6 once the age is in, which is fewer steps than promised, not more.
  const headerSkipGym = skipGymStep && Number.isFinite(parseInt(age, 10));
  // ONBOARD-001 (audit): height starts BLANK and joins sex / body weight / age
  // as an explicit-entry field. The old '175' cm / 5 ft 9 in seed was a real,
  // plausible height that validated untouched, so calorie / FFM / BMR targets
  // could be computed on a height the user never confirmed. The example values
  // now live in the placeholders; the step-2 Continue stays disabled
  // (canContinue) and advanceFrom2 refuses until a realistic height is entered.
  const [heightCm, setHeightCm] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');

  // Step 2, training setup (all dropdowns / segments)
  const [experience, setExperience] = useState(null);
  // F-031: no pre-selected session length; step 4 asks for it.
  const [sessionLengthMinutes, setSessionLengthMinutes] = useState(null);
  // No default: an unanswered schedule stays unanswered until the athlete
  // answers it. See DAYS_PER_WEEK_OPTIONS above.
  const [daysPerWeek, setDaysPerWeek] = useState(null);
  const [equipment, setEquipment] = useState(null);
  const [equipmentItems, setEquipmentItems] = useState([]);
  // Defaults to 'general' (not competing). Users tap into the optional
  // "Competing in a category?" dropdown to pick a physique category.
  const [trainingGoal, setTrainingGoal] = useState('general');
  // Founder ruling 2026-10-19: a not-competing person's training style
  // (structure/rulebook.js ARCHETYPES). Required while the category is "Not
  // competing" (answer 4b), nothing pre-selected; never saved for a
  // competing category, which ignores it.
  const [trainingArchetype, setTrainingArchetype] = useState(null);
  const effectiveArchetype = archetypeApplies(trainingGoal) ? trainingArchetype : null;
  // Default to lean gain (lean bulk) rather than an empty greyed picker, so
  // the screen lands on the most common phase and the user changes it only if
  // they want something else.
  // Founder device report 2026-08-18 ("I selected bulk... my training says
  // lean gain"): the phase used to start PRE-SELECTED as 'lean_gain', so a
  // user could sail through step 5 without their real choice ever
  // registering - the exact silent default the onboarding-enforcement law
  // (CLAUDE.md Section 2) forbids for required fields. No default: the
  // advanceFrom7 gate now genuinely blocks until a phase is chosen. Quiz
  // answers and saved drafts still prefill - both are explicit choices.
  const [trainingPhase, setTrainingPhase] = useState(null);
  // Weak points the user wants to bring up (UI labels, max 3). Division-scoped:
  // the options shown depend on trainingGoal. Passed into plan generation, which
  // biases volume towards these muscles within the recovery envelope.
  const [planWeakPoints, setPlanWeakPoints] = useState([]);

  // Protein target. Left null, the engine picks the right approach for the
  // goal (advanced for physique competitors, optimised for everyone else),
  // which is exactly what we want by default. The user only overrides it by
  // opening the collapsible and choosing, so the default path never shifts
  // anyone's targets away from the engine's recommendation.
  const [proteinOverride, setProteinOverride] = useState(null);
  const [proteinOpen, setProteinOpen] = useState(false);
  // F3-8 (N-036): the optional refinements on the training-focus step sit in one closed section.
  const [fineTuneOpen, setFineTuneOpen] = useState(false);
  const suggestedApproach = ADVANCED_PROTEIN_GOALS.includes(trainingGoal) ? 'advanced' : 'optimised';
  const proteinApproach = proteinOverride ?? suggestedApproach;
  // s8 / F-372 (owner answer 11 Dec 2026): no provisional calorie figure on
  // the focus step. A number shown before full targets exist was never
  // checked against the eating-concern withholds; the targets appear once,
  // at the results step, where every safety rule already applies.

  // Changing division re-scopes the weak-point options, so drop any selected
  // muscle that the new division does not offer.
  function changeGoal(nextGoal) {
    setTrainingGoal(nextGoal);
    const allowed = weakPointSetForGoal(nextGoal);
    setPlanWeakPoints(prev => prev.filter(m => allowed.includes(m)));
  }

  function toggleWeakPoint(muscle) {
    setPlanWeakPoints(prev => {
      if (prev.includes(muscle)) return prev.filter(m => m !== muscle);
      if (prev.length >= 3) return prev; // cap at 3; chips show the current pick
      return [...prev, muscle];
    });
  }

  // Step 8, reminders. D228 Q5-A: there is no recovery answer to collect any
  // more; this is the profile's own value, or the default every reader uses.
  const recoveryRating = userProfile?.recoveryRating ?? DEFAULT_RECOVERY_RATING;
  // F-031: no pre-selected reminder hour or check-in day; step 8 asks for them.
  const [morningHour, setMorningHour] = useState(null);
  // C5-P28-01 (D96): quiet hours default to 22:00 -> 07:00, so a 5 AM or 6 AM
  // pick is shifted to 07:00 at schedule time while every display kept showing
  // the picked hour. The rule itself is locked and unchanged; the picker now
  // states the time the reminder will actually arrive.
  const [quietHours, setQuietHoursState] = useState(null);
  useEffect(() => {
    let cancelled = false;
    getQuietHours()
      .then((q) => { if (!cancelled) setQuietHoursState(q); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const morningShift = quietHours && morningHour != null
    ? shiftHourMinuteOutOfQuietHours(morningHour, 0, quietHours)
    : { shifted: false };
  const [checkinDay, setCheckinDay] = useState(null);
  const [reminderChoicesAttempted, setReminderChoicesAttempted] = useState(false);
  // F-144 (owner s9, 11 Dec 2026): reminders are asked for, never assumed.
  // Nothing is pre-selected and an unanswered question means no reminders,
  // so no weigh-in or check-in prompt is laid until the person says yes.
  const [remindersWanted, setRemindersWanted] = useState(null);

  // Step 1, account. This step offers the Apple/Google buttons only. Email and
  // password is available (re-added 2026-07-21, founder order) on the Welcome
  // sign-in sheet (components/auth/AuthSheet.js), not here, and a signed-in
  // user never sees step 1 at all. OAuth completes the account inside
  // handleOAuthOnboarding, which sets accountCreated and advances to step 2;
  // there is no signup/signin mode on this step.
  // RA-3: initialised alongside `step` above, for the same reason - a
  // signed-in user starts at step 2 with the account leg already done.
  const [accountCreated, setAccountCreated] = useState(() => !!(user && !user.isLocal));

  const [busy, setBusy] = useState(false);
  const oauthInFlightRef = useRef(false);

  // ── Schedule fit ──────────────────────────────────────────────────────────
  // The fit answer is computed from the athlete's REAL prescription, which is
  // not fully known until the last question is answered: the division sets
  // which muscles are prioritised, the weak points add volume on top, and the
  // recovery rating (the profile's own since D228 Q5-A; it is no longer asked
  // here) scales the whole week on the legacy generator. So the assessment runs at the END
  // of the wizard, after step 6, rather than beside the schedule controls in
  // step 4 where three of its four inputs would still be missing. Assessing
  // early and calling the result a recommendation would be fake precision.
  const [fitReview, setFitReview] = useState(null);
  // Step 6: whether any injury or limitation is recorded, so the way on reads
  // "Continue" rather than "Skip for now" after coming back from setting it up.
  const [capabilityRecorded, setCapabilityRecorded] = useState(false);
  useEffect(() => {
    if (step !== 6 || !user?.id) return undefined;
    let live = true;
    const read = () => {
      loadCapabilityState(user.id)
        .then((s) => { if (live) setCapabilityRecorded(s.baseline.length + s.episodes.length > 0); })
        .catch(() => {});
    };
    read();
    const off = navigation?.addListener?.('focus', read);
    return () => { live = false; off?.(); };
  }, [step, user?.id, navigation]);
  // D228 item 5: the count behind the fit review's "Review avoided movements"
  // step, read once when a refused week is shown (best effort, 0 on failure).
  const [fitAvoidedCount, setFitAvoidedCount] = useState(0);
  const fitRefused = typeof fitReview?.refusal?.text === 'string';
  useEffect(() => {
    if (!fitRefused || !user?.id) { setFitAvoidedCount(0); return undefined; }
    let alive = true;
    loadAvoidedMovementsCount(user.id).then((n) => { if (alive) setFitAvoidedCount(n); }).catch(() => {});
    return () => { alive = false; };
  }, [fitRefused, user?.id]);
  const [fitBusy, setFitBusy] = useState(false);
  // Set once the athlete has seen the fit panel and made their call. Their
  // decision is then honoured without being asked again - Volyume recommends,
  // it does not nag.
  const [fitAccepted, setFitAccepted] = useState(false);
  const fitResumeRef = useRef(false);
  // Synchronous twin of fitBusy: two fast taps both read the state flag as
  // false before either render lands, and would each start an assessment.
  const fitInFlightRef = useRef(false);

  const nameRef = useRef(null);
  const nameNowRef = useRef(firstName);
  nameNowRef.current = firstName;
  useEffect(() => {
    // Not for an Apple-authenticated user: the first-name field is not
    // rendered for them at all (App Review Guideline 4), so there is nothing
    // to focus and no keyboard should be raised. The optional chain below
    // already made this harmless; the condition makes it deliberate.
    // Nor when a name is already there (back from a later step, or a setup picked up again): the keyboard came up
    // over a filled-in page and had to be closed before the page could be read (emulator pass, 2026-12-23). Asked
    // again when the timer fires, because a saved draft can fill the name after this step first draws.
    if (shouldFocusNameOnArrival({ step, hideNameField, firstName: nameNowRef.current })) {
      const t = setTimeout(() => {
        if (shouldFocusNameOnArrival({ step, hideNameField, firstName: nameNowRef.current })) nameRef.current?.focus();
      }, 350);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [step, hideNameField]);

  // A choice whose very next question is an empty number puts the cursor in it, so the person types
  // straight away (each used to need a tap of its own). Never on arrival, and never into a filled field.
  const askedRef = useRef({ sex, height: localHeightUnits, weight: localBWUnits });
  useEffect(() => {
    const now = { sex, height: localHeightUnits, weight: localBWUnits };
    const field = step === 2 ? fieldAfterChoice(askedRef.current, now, { age, heightFt, heightCm, bodyWeightSt, bodyWeight }) : null;
    askedRef.current = now;
    if (!field) return undefined;
    const refs = { age: ageRef, heightFt: heightFtRef, heightCm: heightCmRef, bodyWeightSt: bodyWeightStRef, bodyWeight: bodyWeightRef };
    const id = setTimeout(() => refs[field].current?.focus(), 80);
    return () => clearTimeout(id);
    // Only a changed choice moves the cursor, never typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sex, localHeightUnits, localBWUnits]);

  // Auto-advance past Step 1 if the user is already authenticated when the
  // screen mounts. Happens after OAuth: SIGNED_IN flips isAuthLoading true,
  // RootNavigator's splash gate unmounts ProOnboardingStack, the cloud
  // restore finishes, the stack remounts, and `step` resets to 1, dropping
  // the user back on "Create your account" even though they're signed in.
  // Without this, the OAuth flow loops: Step 1 → auth → splash → Step 1.
  // Local-only users (isLocal: true) still see Step 1 because they haven't
  // created a cloud account yet.
  useEffect(() => {
    if (step === 1 && user && !user.isLocal) {
      // If this session already created (or signed into) the account,
      // resume past Step 1 no matter what. The Article 9 consent gate
      // unmounts this stack right after sign-up, wiping the local step
      // state; the persisted flag is how we get back to where the wizard
      // continues instead of stranding the user on Create your account.
      // The old userProfile guard failed here because the sign-up sync
      // hydrates a profile, so it wrongly blocked the resume (the loop).
      if (proOnboardingAccountCreated) {
        setAccountCreated(true);
        setStep(2);
        return;
      }
      // Any OTHER authenticated non-local user advances too. Step 1 exists
      // only to create an account, and this stack only mounts when the
      // navigator has already decided the user belongs in the wizard
      // (firstRunComplete false). The old `if (userProfile) return;` guard
      // here assumed a hydrated profile meant "restored account about to be
      // sent to MainTabs" - false in two deterministic live states (the
      // Free-to-Pro upgrade via resetFirstRun, and a relaunch after a kill
      // on the hand-off screen), where it trapped a signed-in user on an
      // OAuth-only screen with no forward or back (C5-P29-01, D96).
      setAccountCreated(true);
      setStep(2);
    }
  }, [step, user, userProfile, proOnboardingAccountCreated]);

  // ── OB-3: draft persistence across process death ─────────────────────────────
  // The wizard's answers live in screen-local state, so a process kill used to
  // lose steps 2-5. A per-uid AsyncStorage draft (lib/proOnboardingDraft)
  // restores { step, answers } on mount and is cleared when the wizard
  // completes. Restoring NEVER weakens the sex gate: a draft saved with sex
  // null restores sex null, so step 2's canContinue still blocks Continue.
  const draftRestoredRef = useRef(false);
  // Saving stays off until the restore read has settled, so a mount-time save
  // of default answers can never overwrite a further-along draft mid-load.
  const draftLoadedRef = useRef(false);
  useEffect(() => {
    if (draftRestoredRef.current) return;
    if (!user?.id || user.isLocal) return;
    draftRestoredRef.current = true;
    loadDraft(user.id).then((loaded) => {
      draftLoadedRef.current = true;
      if (!loaded) return;
      // Coaching mode does not run steps 5 or 6, so a draft parked there by
      // a full-setup run resumes on the next step coaching does run (7);
      // otherwise the header read "Step 0 of 5". Applied to the draft before
      // the pinned minor and sex-gate steps below, which are unchanged.
      const draft = coachingMode ? { ...loaded, step: clampResumeStep(loaded.step, COACHING_STEPS) } : loaded;
      const a = draft.answers || {};
      const str = (v, set) => { if (typeof v === 'string') set(v); };
      const num = (v, set) => { if (Number.isFinite(v)) set(v); };
      str(a.firstName, setFirstName);
      if (a.localBWUnits === 'st' || a.localBWUnits === 'kg' || a.localBWUnits === 'lbs') setLocalBWUnits(a.localBWUnits);
      str(a.bodyWeightSt, setBodyWeightSt);
      str(a.bodyWeightStLbs, setBodyWeightStLbs);
      str(a.bodyWeight, setBodyWeight);
      str(a.bodyFat, setBodyFat);
      if (typeof a.bfSource === 'string') setBfSource(normaliseBodyFatSource(a.bfSource));
      if (a.localHeightUnits === 'imperial' || a.localHeightUnits === 'metric') setLocalHeightUnits(a.localHeightUnits);
      // Sex only ever restores an explicit prior choice; anything else stays null.
      const sexValid = ACCEPTED_SEX_VALUES.includes(a.sex);
      if (sexValid) setSex(a.sex);
      str(a.age, setAge);
      str(a.heightCm, setHeightCm);
      str(a.heightFt, setHeightFt);
      str(a.heightIn, setHeightIn);
      str(a.experience, setExperience);
      num(a.sessionLengthMinutes, setSessionLengthMinutes);
      num(a.daysPerWeek, setDaysPerWeek);
      str(a.equipment, setEquipment);
      setEquipmentItems(normaliseItems(a.equipmentItems ?? itemsFromAnswer(a.equipment).items));
      str(a.trainingGoal, setTrainingGoal);
      if (normaliseArchetype(a.trainingArchetype)) setTrainingArchetype(a.trainingArchetype);
      str(a.trainingPhase, setTrainingPhase);
      if (Array.isArray(a.planWeakPoints)) setPlanWeakPoints(a.planWeakPoints.filter((m) => typeof m === 'string').slice(0, 3));
      str(a.proteinOverride, setProteinOverride);
      num(a.morningHour, setMorningHour);
      num(a.checkinDay, setCheckinDay);
      // CR-15: the step 5 answers, restored as typed values only.
      if (a.gymVenue && typeof a.gymVenue === 'object' && typeof a.gymVenue.id === 'string') {
        setGymVenue({
          id: a.gymVenue.id,
          display_name: typeof a.gymVenue.display_name === 'string' ? a.gymVenue.display_name : '',
          town: typeof a.gymVenue.town === 'string' ? a.gymVenue.town : null,
          outward: typeof a.gymVenue.outward === 'string' ? a.gymVenue.outward : null,
          brand: typeof a.gymVenue.brand === 'string' ? a.gymVenue.brand : null,
        });
      }
      if (a.gymChoice === 'picked' || a.gymChoice === 'none') setGymChoice(a.gymChoice);
      str(a.communityHandle, setCommunityHandle);
      str(a.communityDisplayName, setCommunityDisplayName);
      if (a.communityJoin === 'join' || a.communityJoin === 'later' || a.communityJoin === 'existing') setCommunityJoin(a.communityJoin);
      // The account step is behind a restored draft by definition.
      setAccountCreated(true);
      // F11 seam: a draft persisted past step 2 whose sex is not an accepted
      // value (corrupt/hand-edited storage) must NOT restore past the sex
      // gate, sex drives the sacred ED floor, and step 2's canContinue is
      // the only thing enforcing it. Clamp the restored step to 2 until the
      // draft carries a valid explicit choice.
      // CR-15 ruling f: a draft parked on the gym step by a minor (an age
      // edited back under 18, or a stale draft) resumes on Training week.
      const resumeStep = isMinorAnswer(a.age) && draft.step === 5 ? 4 : draft.step;
      setStep((s) => Math.max(s, sexValid ? resumeStep : Math.min(resumeStep, 2)));
    }).catch(() => { draftLoadedRef.current = true; /* fresh start, same as no draft */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Debounced draft save on any answer/step change while the wizard is live.
  // Skips step 1 (auth-owned) and the final submission (advanceFrom8 clears
  // the draft; a queued save after that would resurrect it).
  const draftTimerRef = useRef(null);
  // The answers as the draft stores them. One place, so the debounced save and
  // the save made on the way out of the wizard (Back to the start choice,
  // Finish later) can never store different shapes.
  function draftAnswers() {
    return {
      firstName, localBWUnits, bodyWeightSt, bodyWeightStLbs, bodyWeight,
      bodyFat, bfSource, localHeightUnits, sex, age, heightCm, heightFt,
      heightIn, experience, sessionLengthMinutes, daysPerWeek, equipment, equipmentItems,
      trainingGoal, trainingArchetype, trainingPhase, planWeakPoints, proteinOverride,
      morningHour, checkinDay,
      gymVenue, gymChoice, communityHandle, communityDisplayName, communityJoin,
    };
  }
  useEffect(() => {
    if (!user?.id || user.isLocal || step < 2) return undefined;
    if (!draftLoadedRef.current || submittingRef.current) return undefined;
    const answers = draftAnswers();
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      saveDraft(user.id, step, answers);
    }, DRAFT_DEBOUNCE_MS);
    return () => { if (draftTimerRef.current) clearTimeout(draftTimerRef.current); };
  // draftAnswers reads exactly the values listed below; the list is the trigger.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user, step, firstName, localBWUnits, bodyWeightSt, bodyWeightStLbs,
    bodyWeight, bodyFat, bfSource, localHeightUnits, sex, age, heightCm,
    heightFt, heightIn, experience, sessionLengthMinutes, daysPerWeek,
    equipment, equipmentItems, trainingGoal, trainingArchetype, trainingPhase, planWeakPoints, proteinOverride,
    morningHour, checkinDay,
    gymVenue, gymChoice, communityHandle, communityDisplayName, communityJoin,
  ]);

  // ── Step transition helpers ──────────────────────────────────────────────────

  function goBack() {
    if (step === 1) return;
    Keyboard.dismiss();
    if (step === 2 && accountCreated) return; // can't go back past completed registration
    // The fit answer sits over the reminders step: Back closes it, as its
    // header Back does, and stays on that step.
    if (fitReview) { setFitReview(null); return; }
    // Going back means an answer may change, and every answer behind this
    // screen feeds the fit assessment. A stale acceptance would let a
    // re-edited schedule skip the check it was never run against.
    setFitAccepted(false);
    setFitReview(null);
    // Coaching mode skips the gym and injuries steps (7 goes back to 4).
    if (coachingMode && step === 7) { setStep(4); return; }
    // CR-15 ruling f: a minor steps straight over the Community step.
    setStep(s => (s === 6 && skipGymStep ? 4 : s - 1));
  }

  // Save the draft NOW, for a person who is leaving the wizard (the debounced
  // save would be cancelled by the unmount). Only once the restore read has
  // settled, so it can never overwrite a further-along draft. Best effort: a
  // failed write is logged, never thrown, and never blocks the exit.
  async function flushDraft() {
    if (!user?.id || user.isLocal || step < 2 || !draftLoadedRef.current) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    try {
      await saveDraft(user.id, step, draftAnswers());
    } catch (e) {
      logError('ProOnboarding.flushDraft', e);
    }
  }

  // F-030: step 2 of a full run has a way back to the start choice. The draft
  // stays saved, so choosing coaching there returns to this step with the
  // answers as they were; StartChoice skips its draft redirect on `revisit`.
  // The sex gate is untouched: leaving is not advancing.
  const leavingRef = useRef(false);
  async function backToStartChoice() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    Keyboard.dismiss();
    await flushDraft();
    navigation.replace('StartChoice', { revisit: true });
  }
  // The hardware Back handler below subscribes once per step, so it reads the
  // latest closure (and so the latest answers) through this ref.
  const backToStartChoiceRef = useRef(backToStartChoice);
  backToStartChoiceRef.current = backToStartChoice;

  // F-030: "Finish later", from step 4 on. It is the start choice's quick
  // start: the same deferral (src/lib/onboarding/deferCoachingSetup.js) marks
  // coaching as not set up and completes first run, and the same event says a
  // quick start was chosen (no plan source). Step 2's required answers (sex,
  // age, height, weight) were given by step 4, the draft is kept (nothing here
  // clears it), and coaching setup resumes from it later. A failure keeps the
  // person here with a calm line.
  const finishLaterRef = useRef(false);
  async function finishLater() {
    if (finishLaterRef.current || submittingRef.current) return;
    finishLaterRef.current = true;
    Keyboard.dismiss();
    try {
      await flushDraft();
      trackNow('onboarding_path_chosen', { path: 'quick_start', plan_source: 'none' });
      await deferCoachingSetup();
    } catch (e) {
      logError('ProOnboardingScreen.finishLater', e);
      toast.show('That did not go through. Try again in a moment.', { variant: 'error' });
      finishLaterRef.current = false;
    }
  }

  // Design round 5 (V5-007, 2026-12-20): the coaching run offers "Finish later" like the full run. First run is already complete
  // here and coaching is already marked not set up, so leaving writes nothing: the draft is flushed and the person goes back to
  // the screen they came from.
  async function finishCoachingLater() {
    Keyboard.dismiss();
    try { await flushDraft(); } catch (e) { logError('ProOnboardingScreen.finishCoachingLater', e); }
    if (navigation?.canGoBack?.()) navigation.goBack();
  }

  // C5-P1-04 / C5-P30-01 (D96): the whole six-step wizard is ONE registered
  // screen, so React Navigation had nothing to pop and Android's Back button
  // closed the app from any step. The on-screen chevron (steps 3-6) and the
  // hardware button did different things on the same screen, and the exit read
  // as a crash. Hardware Back now mirrors the chevron exactly: it steps the
  // wizard back where a legal previous step exists, and returns false at step
  // 1 so the fail-closed exit stands. Step 2 is the required-safe baseline
  // (sex, age, height, weight) and step 1 the account, so neither can be
  // reached past backwards, and the consent gate lives in a different stack
  // entirely (pins C5-P30-05/06 unchanged). Step 2 of a full run goes back to
  // the start choice (F-030), which sits AFTER the consent gate in the same
  // stack and is not an earlier step of this wizard. Mid-build, the sequence overlay
  // owns the screen and Back must not unwind a running plan generation.
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submittingRef.current) return true;
      if (step > 2) { goBack(); return true; }
      // F-030: step 2 of a full run does what its on-screen Back does. Coaching
      // mode (a pushed screen) keeps the system's own back.
      if (step === 2 && !coachingMode) { backToStartChoiceRef.current(); return true; }
      return false;
    });
    return () => sub.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, accountCreated, fitReview]);

  async function handleOAuthOnboarding(provider) {
    // OAuth happens inside the in-app browser sheet, the Supabase session
    // callback is handled by App.js's deep-link handler. We just need to
    // wait for the result, then advance onboarding if successful.
    // VOLYUME-2B: under Fabric the native Apple button can fire onPress twice
    // per tap; the duplicate authorization request always died with Apple
    // error 1000 and logged a sign-in error against every successful sign-in.
    // A ref is synchronous where `busy` state is not, so the duplicate
    // invocation exits before it touches anything.
    if (oauthInFlightRef.current) return;
    oauthInFlightRef.current = true;
    const { logInfo, logError } = require('../lib/errorLog');
    logInfo('ProOnboarding.oauth.begin', `provider=${provider}`);
    setBusy(true);
    try {
      const fn = provider === 'google' ? signInWithGoogle : signInWithApple;
      const result = await fn();
      if (result?.error) {
        logError('ProOnboarding.oauth.providerError', result.error, { provider });
        // FR-2: never show raw provider/SDK error text at the user's very
        // first touchpoint. The real error is already captured above by
        // logError; the user only ever sees one calm fallback sentence
        // (same fix pattern as L01-B35).
        appAlert('Sign-in failed', "That did not go through. Please try again.");
        return;
      }
      if (result?.cancelled) {
        logInfo('ProOnboarding.oauth.cancelled', `provider=${provider}`);
        return;
      }
      // Guideline 4 (App Review, 2026-07-21): Sign in with Apple already
      // provides the user's name via Authentication Services on first sign-in,
      // so pre-fill the first-name field from it rather than requiring the user
      // to re-type information Apple gave us. Only pre-fill an empty field, and
      // only when Apple actually returned a name (null on later sign-ins).
      if (result?.appleGivenName && !firstName.trim()) {
        setFirstName(result.appleGivenName);
      }
      // Founder report (2026-08-19): pre-filling was not enough, because the
      // box was still there. Apple returns fullName ONLY on the very first
      // authorisation for an Apple ID, so signing in again gets
      // appleGivenName === null and lands on a blank "First name" box on the
      // screen straight after the Apple button. The problem is that the app
      // asks at all for something Authentication Services already supplies.
      //
      // So an Apple-authenticated user is never shown the field. Whatever
      // Apple gave is kept and used for the greeting; where Apple gave
      // nothing, the greeting simply carries no name. Nothing is required,
      // nothing is re-asked, and the name stays editable later in Settings ->
      // Profile for anyone who wants to set or change it.
      // (No flag is set for Apple here. The suppression is derived from the
      // session by `appleUser` above, which is already true by the time this
      // runs and stays true on every later mount - see its comment.)
      // The onboarding wizard collects the training fields in the next steps.
      // Mark the auth step complete and advance.
      logInfo('ProOnboarding.oauth.success', `provider=${provider}, advancing to step 2`);
      setProOnboardingAccountCreated(true);
      setAccountCreated(true);
      emitStepDone(1);
      setStep(2);
    } catch (e) {
      logError('ProOnboarding.oauth.threw', e, { provider });
      // EP-18/UI-07: a thrown exception (native-bridge failure, browser-
      // launch failure, malformed config) used to leave the wizard silently
      // returning to idle with no explanation. Show the same calm fallback
      // sentence as the resolved-error branch above (same fix pattern as
      // AuthSheet's and ProUpgradeScreen's oauth.threw catches).
      appAlert('Sign-in failed', "That did not go through. Please try again.");
    } finally {
      oauthInFlightRef.current = false;
      setBusy(false);
    }
  }


  // E7.2 activation funnel: a forward advance through the wizard. `n` is the
  // step just completed (1..4). Counts only, no answers. Lazy-required so the
  // test env that mocks the store/telemetry does not pull the supabase client.
  //
  // C5-P38-05 (D96): the emit was unconditional inside each advanceFromN and
  // the wizard allows stepping back from 3 onwards, so any back-and-forward
  // round trip re-fired the step's event and a raw count of
  // "onboarding_step_completed {step: 4}" over-stated how many users had
  // completed step 4. The order's contract for this event is "fires exactly
  // once", so a seen-set makes it once per wizard run. No new event, no new
  // payload field, no catalogue or allow-list change.
  const emittedStepsRef = useRef(new Set());
  // CR-15: the server's suggestion, asked once, the first time step 5 shows.
  // An existing member gets their own handle back and no second profile is
  // ever created; a failure leaves the field empty for the person to type.
  useEffect(() => {
    if (step !== 5 || skipGymStep || suggestedRef.current) return undefined;
    suggestedRef.current = true;
    let alive = true;
    // The name typed at step 2 rides as the hint (D159 Q2: the person's
    // own name first; the sign-in address only as a last resort, and only
    // its leading letters). A blank name sends null.
    suggestHandle(firstName.trim() || null).then((res) => {
      if (!alive || !res?.handle) return;
      if (res.source === 'existing') {
        setCommunityJoin('existing');
        setCommunityHandle(res.handle);
        setCommunityHandleState('available');
        return;
      }
      setCommunityHandle((h) => (h ? h : res.handle));
      setCommunityDisplayName((n) => (n || firstName.trim() ? n : res.handle));
    }).catch(() => { /* offline or unavailable: the field stays empty, a typed handle still works */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, skipGymStep]);

  // The name is pre-filled once from the first name given at step 2 (RA-4:
  // optional), then owned by the person.
  useEffect(() => {
    if (step !== 5 || namePrefilledRef.current) return;
    namePrefilledRef.current = true;
    if (!communityDisplayName && firstName.trim()) setCommunityDisplayName(firstName.trim().slice(0, DISPLAY_NAME_MAX));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Live handle check, the Join screen's own shape: shape first (nothing is
  // asked of the server until the shape is right), then availability. A
  // check that cannot run says so and never blocks the tap.
  useEffect(() => {
    if (step !== 5) return undefined;
    const trimmed = communityHandle.trim().toLowerCase();
    if (!trimmed) { setCommunityHandleFailure(null); setCommunityHandleState('idle'); return undefined; }
    if (!isValidHandle(trimmed)) { setCommunityHandleFailure(null); setCommunityHandleState('invalid'); return undefined; }
    if (communityJoin === 'existing') { setCommunityHandleState('available'); return undefined; }
    setCommunityHandleFailure(null);
    setCommunityHandleState('checking');
    const seq = handleCheckRef.current + 1;
    handleCheckRef.current = seq;
    const timer = setTimeout(async () => {
      try {
        const free = await checkHandle(trimmed);
        if (handleCheckRef.current !== seq) return;
        setCommunityHandleFailure(null);
        setCommunityHandleState(free ? 'available' : 'taken');
      } catch (e) {
        if (handleCheckRef.current !== seq) return;
        setCommunityHandleFailure(e?.code === 'offline' ? 'offline' : 'unavailable');
        setCommunityHandleState('unknown');
      }
    }, HANDLE_CHECK_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityHandle, step]);

  // The held Join tap resumes as soon as the live check settles, with the
  // same validation a fresh tap gets (taken or invalid still stops it).
  // Leaving the step spends the tap: joining is a consent act and never
  // fires from a tap the person walked away from. A check that cannot
  // answer never holds the tap beyond HANDLE_CHECK_HOLD_MAX_MS.
  useEffect(() => {
    if (!joinHeldForCheck) return undefined;
    if (step !== 5) { setJoinHeldForCheck(false); return undefined; }
    if (communityHandleState !== 'checking') {
      setJoinHeldForCheck(false);
      advanceFrom5('join');
      return undefined;
    }
    const timer = setTimeout(() => {
      setJoinHeldForCheck(false);
      advanceFrom5('join');
    }, HANDLE_CHECK_HOLD_MAX_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinHeldForCheck, communityHandleState, step]);

  // Telemetry: the wizard's start (for the completion time) and each step
  // viewed once per mount.
  const mountedAtRef = useRef(Date.now());
  const viewedStepsRef = useRef(new Set());
  useEffect(() => {
    if (viewedStepsRef.current.has(step)) return;
    viewedStepsRef.current.add(step);
    trackNow('onboarding_step_viewed', { step, mode: coachingMode ? 'coaching_setup' : 'full' });
  }, [step, coachingMode]);
  useEffect(() => {
    if (step === 7 && archetypeApplies(trainingGoal)) trackFeatureSeen('archetype_cards');
  }, [step, trainingGoal]);
  function emitOnboardingCompleted(path) {
    trackNow('onboarding_completed', {
      path,
      mode: coachingMode ? 'coaching_setup' : 'full',
      duration: toBucket('minutes', (Date.now() - mountedAtRef.current) / 60000),
    });
  }

  function emitStepDone(n) {
    if (!user?.id) return;
    if (emittedStepsRef.current.has(n)) return;
    emittedStepsRef.current.add(n);
    try {
      // eslint-disable-next-line global-require
      const { track } = require('../lib/engineTelemetry');
      track(user.id, 'onboarding_step_completed', { step: n, wizard: ONBOARDING_WIZARD_VERSION, mode: coachingMode ? 'coaching_setup' : 'full' }).catch(() => {});
    } catch (_) { /* tolerate */ }
  }

  // Keyboard (founder defect 2026-09-04, Android walk): the number pad has
  // no Done bar on Android (the iOS-only bar is TextField's A1), the steps'
  // ScrollViews keep taps on controls from blurring the field, and Android
  // does not reliably hide the IME when the focused input unmounts with the
  // step. So the keyboard stayed up across Continue, Back and the
  // selectors until the user closed it by hand. Every transition and every
  // non-text selector on an input step now puts it away first, the way
  // SetEntry does on submit and the Done bar does on iOS.
  function advanceFrom2() {
    Keyboard.dismiss();
    // Biological sex (and every required baseline field) blocks progression
    // until explicitly chosen: no default, no tap-through. The gap is shown
    // on the box itself, not in an alert.
    const errs = validateStep2();
    if (Object.keys(errs).length) {
      surfaceGaps(errs, ['sex', 'age', 'height', 'weight'], 'group2', {
        age: ageRef,
        height: localHeightUnits === 'imperial' ? heightFtRef : heightCmRef,
        weight: localBWUnits === 'st' ? bodyWeightStRef : bodyWeightRef,
      }, setAttempted2);
      return;
    }
    emitStepDone(2);
    setStep(3);
  }

  // L04-6: body composition (body fat % + source) is entirely optional, so
  // this step carries no required-field gate, unlike advanceFrom2. It is its
  // own step purely so the required-details step (2) doesn't also have to
  // carry it, matching the "few fields per step" rule the rest of the wizard
  // follows.
  function advanceFrom3() {
    Keyboard.dismiss();
    emitStepDone(3);
    setStep(4);
  }

  function advanceFrom4() {
    Keyboard.dismiss();
    // Step 4 is logistics only (experience, session length, days, kit). The
    // goal/phase questions live in step 5 so neither step carries more than a
    // handful of fields (the 3-5-per-step rule).
    // daysPerWeek is gated HERE, not defaulted above it. It drives the split,
    // the weekly volume, the calorie target and the whole schedule-fit
    // assessment, so a tap-through would be a guess dressed as an answer.
    const errs = validateStep4();
    if (Object.keys(errs).length) {
      surfaceGaps(errs, ['experience', 'sessionLength', 'days', 'equipment'], 'group4', null, setAttempted4);
      return;
    }
    emitStepDone(4);
    // Coaching mode: the gym (Community) and injuries steps are not part of
    // coaching setup; injuries stay editable from How you train.
    if (coachingMode) { setStep(7); return; }
    // CR-15 ruling f: under 18 there is no Community step.
    setStep(skipGymStep ? 6 : 5);
  }

  // ── Step 5, Your gym: gates (CR-15 / D158) ─────────────────────────────
  // NOTHING on this step is compulsory (founder rulings 2026-09-11: "the
  // gym can't be compulsory", then "both are optional" for the handle and
  // the name). The gym is a venue, an explicit "none", or nothing. A join
  // with an empty handle is given one by the server at join time
  // (performCommunityJoin suggests when null); an empty name falls back to
  // the handle. The only gap left is a handle the person TYPED that cannot
  // work: an invalid shape, or one already taken, both of which the server
  // would refuse. Neither button greys out (the D146 rule): a tap surfaces
  // that one gap.
  function validateStep5({ join = joinAttempted } = {}) {
    const errs = {};
    if (join && communityJoin !== 'existing' && communityHandle.trim()) {
      if (communityHandleState === 'invalid') errs.handle = HANDLE_HINT;
      else if (communityHandleState === 'taken') errs.handle = 'That username is taken. Try another.';
    }
    return errs;
  }

  function advanceFrom5(intent) {
    Keyboard.dismiss();
    const join = intent === 'join';
    setJoinAttempted(join);
    if (join && communityJoin !== 'existing' && communityHandle.trim() && communityHandleState === 'checking') {
      // The live check has the answer that decides this tap: hold it.
      setJoinHeldForCheck(true);
      return;
    }
    const errs = validateStep5({ join });
    if (Object.keys(errs).length) {
      surfaceGaps(errs, ['handle'], 'group5', { handle: communityHandleRef }, setAttempted5);
      return;
    }
    // An existing member's answer is recorded as such: nothing is created
    // or rewritten for them at completion.
    if (communityJoin !== 'existing') setCommunityJoin(join ? 'join' : 'later');
    emitStepDone(5);
    setStep(6);
    // Founder order 2026-09-22, item 3 (audit docs/audit/
    // community-audit-2026-09-22/A-adoption-visibility-look-copy.md
    // A-06/Q2): create the profile the MOMENT "Join Community" is
    // tapped, not only at wizard completion -- someone who taps Join
    // and abandons step 6, 7 or 8 must still have joined. Fire-and-
    // forget: never awaited, so the step transition and the funnel
    // event just above, and the draft handling, are all untouched.
    // advanceFrom8's own join at completion STAYS as the fallback
    // (performCommunityJoin skips an already-created profile and
    // drains anything queued here), so an existing member and anyone
    // who chose "Skip for now" are both left to that path unchanged.
    if (join && communityJoin !== 'existing' && user?.id) {
      const chosenHandle = communityHandle.trim().toLowerCase() || null;
      const hcm = localHeightUnits === 'imperial'
        ? (!isNaN(parseInt(heightFt, 10)) ? ftInToCm(heightFt, heightIn) : null)
        : (parseDecimalInput(heightCm) || null);
      const ageNum = parseInt(age, 10) || null;
      // eslint-disable-next-line global-require
      require('../lib/community/onboardingJoin').performEarlyCommunityJoin(user.id, {
        handle: chosenHandle,
        displayName: communityDisplayName.trim() || chosenHandle,
        gymId: gymVenue?.id ?? null,
        gym: gymVenue,
        body: {
          sex,
          heightCm: hcm,
          dateOfBirth: dateOfBirthFromAgeYears(ageNum),
        },
      }).then((out) => {
        // Fresh-eyes review F2 (lead ruling under D33, 2026-09-22): once the
        // profile genuinely exists, the step becomes the existing-member
        // state the wizard already has, so going back to step 5 and editing
        // the handle or name can never look like it took (performCommunityJoin
        // never overwrites an existing profile) and the completion path
        // applies only a gym change. A queued join (offline) stays 'join'
        // so the completion fallback drains it.
        if (out?.ok && !out?.queued) setCommunityJoin('existing');
        // L11 (D221): one confirming line once the join has fired, since
        // the wizard has already moved on to the next step.
        if (out?.ok) toast?.show?.(out.queued ? 'You will join Community when you are back online.' : 'You have joined Community.');
      }).catch((e) => {
        // eslint-disable-next-line global-require
        try { require('../lib/errorLog').logError('ProOnboarding.performEarlyCommunityJoin', e, { uid: user?.id }); } catch (_) {}
      });
    }
  }

  // CC28 (section 11.2): the capability step is OPTIONAL and one-tap
  // skippable - no gate, no required field. The full add flow (consent,
  // cards, durability, readback) is the shared Injuries and limitations surface;
  // this step only offers the entry choice, so the two paths cannot
  // drift (section 12: "Add flows = the onboarding cards").
  function advanceFrom6() {
    Keyboard.dismiss();
    emitStepDone(6);
    setStep(7);
  }

  function advanceFrom7() {
    Keyboard.dismiss();
    const errs = validateStep7();
    if (Object.keys(errs).length) {
      surfaceGaps(errs, ['phase', 'archetype'], 'group7', null, setAttempted7);
      return;
    }
    // The "aggressive cuts" goal-lock interstitial was removed from
    // onboarding (founder, 2026-05-29): it fired for anyone picking a
    // competition division even when they were lean-gaining, so the copy
    // was wrong, and the framing doesn't fit a science-led app. Everyone
    // now keeps the standard ED-pattern threshold (the more protective
    // 2-signal setting); the advanced opt-in still lives on the Goal lock
    // screen under Coach for anyone who wants it.
    emitStepDone(7);
    setStep(8);
  }

  // The four honest stage lines, mapped to real _generatePlanInner phases.
  // Stage 2 gains a division-priorities suffix for the physique divisions
  // (it maps to applyGoalOverlay); stage 4 names the user's actual session
  // length, the single highest-leverage word, proving the labels are real.
  function sequenceStages() {
    const divisionLabel = trainingGoal && trainingGoal !== 'general' ? GOAL_LABELS[trainingGoal] : null;
    // NV-3 (ux-world-class-audit-2026-07-09/cohesion-02-novice-psychology.md):
    // "volume" is resistance-training jargon a brand-new user has had zero
    // prior exposure to at this, the single highest-attention beat in
    // onboarding. This is a transient ~800ms animated caption, not a static
    // screen, so it can't carry an InfoTooltip; reworded to the plain
    // mechanism GLOSSARY.volume already uses ("the total work for a muscle").
    // No meaning lost, animation/staging untouched.
    return [
      'Balancing your week',
      // D147: one line each, so the rows keep one height from the start.
      divisionLabel ? `Setting each muscle's work for ${divisionLabel}` : "Setting each muscle's weekly work",
      'Choosing your exercises',
      `Fitting workouts to your ${sessionLengthMinutes} minutes`,
    ];
  }

  function cancelSequenceTimers() {
    stageTimersRef.current.forEach(clearTimeout);
    stageTimersRef.current = [];
  }

  function startSequence() {
    const lines = sequenceStages();
    setSequenceActive(true);
    setSequenceStage(1);
    setPayoff(null);
    setPayoffShown(false);
    stageContentOpacity.setValue(1);
    payoffOpacity.setValue(0);
    sequenceFade.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) {
      Animated.timing(sequenceFade, {
        toValue: 1, duration: motion.enter, useNativeDriver: true,
      }).start();
    }
    AccessibilityInfo.announceForAccessibility(lines[0]);
    cancelSequenceTimers();
    const ids = [];
    for (let i = 2; i <= lines.length; i++) {
      ids.push(setTimeout(() => {
        setSequenceStage(i);
        AccessibilityInfo.announceForAccessibility(lines[i - 1]);
      }, STAGE_DWELL_MS * (i - 1)));
    }
    stageTimersRef.current = ids;
  }

  function endSequence() {
    cancelSequenceTimers();
    setSequenceActive(false);
    setSequenceStage(0);
    setPayoff(null);
    setPayoffShown(false);
  }

  // D147: the payoff. Every stage shows its tick, a short pause so the
  // completion registers, then the card's content crossfades in place.
  // Nothing outside the card changes; the card itself keeps its size.
  async function revealPayoff(nextPayoff) {
    cancelSequenceTimers();
    setPayoff(nextPayoff);
    setSequenceStage(sequenceStages().length + 1);
    AccessibilityInfo.announceForAccessibility('Your plan is ready');
    await wait(reduceMotion ? 0 : PAYOFF_HOLD_MS);
    haptics.planReady();
    if (reduceMotion) {
      stageContentOpacity.setValue(0);
      payoffOpacity.setValue(1);
    } else {
      await new Promise((resolve) => {
        Animated.parallel([
          Animated.timing(stageContentOpacity, { toValue: 0, duration: motion.exit, useNativeDriver: true }),
          Animated.timing(payoffOpacity, { toValue: 1, duration: motion.exit, delay: 80, useNativeDriver: true }),
        ]).start(() => resolve());
      });
    }
    setPayoffShown(true);
  }

  // Adversarial review (minor): a double tap on "See my plan" must send
  // onboarding_completed once.
  const seePlanTappedRef = useRef(false);
  async function seePlan() {
    if (seePlanTappedRef.current) return;
    seePlanTappedRef.current = true;
    // B25: every setup path ends on Today (the full path, Start training, Finish later and a quick start), so the first
    // tab is the same whichever way the person came. Today's block card shows the plan that was just made.
    emitOnboardingCompleted('coaching');
    setPostSetupLanding('HomeTab');
    await completeFirstRun();
  }

  // Tidy the stage timers if the screen unmounts mid-sequence.
  useEffect(() => cancelSequenceTimers, []);

  // The reminder half of finishing setup: the preference blob and the SQLite
  // mirror are written here, before the build; the OS permission prompt and
  // the day-0 schedules are started here and run alongside it
  // (askAndLayReminders, see below for why they are not awaited).
  async function applyReminderPreferences() {
    // Flat schema: CoachingReminders, WeeklyCheckIn and the Coach tab
    // all read these top-level keys. The coaching loop needs both
    // reminders, so onboarding matches Settings > Coaching reminders:
    // users pick times, not on/off switches.
    //
    // #13: checkinHour is fixed at 18 (not user-picked here, only the
    // day is), matching CoachingRemindersScreen's own picker default
    // (CoachingRemindersScreen.js:177/202). It used to be 12, which
    // sits outside that screen's HOURS_EVENING range [14..21], so a
    // normally-onboarded user opened Coaching reminders and saw no
    // hour chip selected even though the reminder really was scheduled
    // for 12:00 (finding 13).
    //
    // #14: read-merge-write, matching every other writer of this blob
    // (NotificationSettingsScreen, CoachingRemindersScreen). This was
    // previously a wholesale replace; blast radius was low (onboarding
    // is normally the first write to this key) but it was the one
    // non-merging writer of a key several screens share (finding 14).
    let existingPrefs = {};
    try {
      const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) existingPrefs = JSON.parse(raw) ?? {};
    } catch (_) {}
    // Read fresh, at the moment of writing, from the shared verdict. When the
    // offer was withheld nothing about the morning reminder is written, so a
    // setting the person already holds is kept untouched.
    // F-144: only an explicit yes turns a reminder on; the check-in day is
    // kept either way (OB-2).
    const wanted = remindersWanted === true;
    // F-031: the morning reminder is never written or scheduled without an
    // hour the person chose. Step 8 only shows (and so only asks for) the hour
    // while the screen's safety hook allows the offer; this fresh verdict can
    // differ from it, and then there is no chosen hour to use.
    const offerWeight = (await mayPromptWeightReminders(user?.id, { scoffScore: userProfile?.scoffScore }))
      && morningHour != null;
    weightOfferedRef.current = offerWeight && wanted;
    // "No reminders" asks for no hour, so a morning reminder already held on
    // is switched off here; its saved time is left as it was. It rests on the
    // same fresh verdict as the offer: when the offer is withheld, nothing
    // about the morning reminder is written.
    const declineHeld = remindersWanted === false
      && morningHour == null && existingPrefs.morningEnabled === true
      && (await mayPromptWeightReminders(user?.id, { scoffScore: userProfile?.scoffScore }));
    const prefs = {
      ...existingPrefs,
      ...(offerWeight ? { morningEnabled: wanted, morningHour, morningMinute: 0 } : {}),
      ...(declineHeld ? { morningEnabled: false } : {}),
      checkinEnabled: wanted,
      checkinDay,
      checkinHour: 18,
      checkinMinute: 0,
    };
    // OB-2: the chosen check-in day is a preference, not a notification,
    // so it persists whatever the permission dialog returns. Denying the
    // permission used to silently discard the day picked here, then the
    // check-in gate told the user to come back on the default Sunday.
    // eslint-disable-next-line global-require
    try { require('../lib/sync').notePrefWrite(NOTIF_PREFS_KEY); } catch (_) {} // C6 S-2 (D97-23)
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs)).catch(() => {});
    // C5-P28-02 (D96): onboarding wrote ONLY the device-local AsyncStorage
    // blob, never the per-category SQLite rows, and those rows are the only
    // thing the registry push ships to the cloud notification_preferences
    // table. A user who onboarded on their phone and signed in on a tablet
    // saw the Sunday defaults instead of the day they picked. This is the
    // same dual-write CoachingRemindersScreen.applyScheduled already
    // performs, with the same categories and the same time_pref encoding.
    // No schema change, no migration; the dual-family architecture question
    // (FR-C4-2) is untouched and still open.
    try {
      if (user?.id) {
        const morningTime = `${String(morningHour).padStart(2, '0')}:00`;
        const dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][checkinDay] ?? 'sun';
        if (offerWeight) await setPrefRow(user.id, 'morning_weight', { enabled: wanted, time_pref: morningTime });
        if (declineHeld) {
          const held = `${String(existingPrefs.morningHour ?? 7).padStart(2, '0')}:00`;
          await setPrefRow(user.id, 'morning_weight', { enabled: false, time_pref: held });
        }
        await setPrefRow(user.id, 'weekly_checkin_reminder', {
          enabled: wanted,
          time_pref: `${dow}_18:00`,
        });
      }
    } catch (_) { /* tolerate; the blob write already succeeded */ }
    // The permission request and the reminder lay run alongside the build,
    // never ahead of it (Android spinner report, 2026-10-18). Both cross into
    // native code whose promises settle only on a reply from the platform: the
    // permission answer comes back through the activity, and on Android every
    // expo-notifications schedule and cancel is a broadcast to the app's own
    // receiver (about 75 round trips here, the morning and evening 14-day runs
    // each cancelled and re-laid). None of them has a timeout or an error path
    // if the reply never comes, so awaiting them tied finishing setup to the
    // platform, and setup sat on the Continue spinner. The preferences above
    // are already saved, each scheduling helper self-gates (ED flag,
    // stand-down, tier), and restoreNotifications re-lays everything at every
    // launch, so nothing is lost by not waiting. The cost is cosmetic: the OS
    // dialog can now appear over the build card (C5-P27-02 had moved it ahead).
    if (!wanted) return;
    askAndLayReminders().catch((e) => {
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logError('ProOnboarding.askAndLayReminders', e, { userId: user?.id }); } catch (_) {}
    });
  }

  async function askAndLayReminders() {
    // A person may sit on the OS dialog for a while, hence the longer window.
    const askWatch = watchSetupStage('notification_permission', 120000);
    let layWatch = null;
    try {
      const status = await requestNotificationPermissions();
      if (status === 'granted') {
        askWatch.done();
        layWatch = watchSetupStage('reminder_lay', 60000);
        if (weightOfferedRef.current) {
          await scheduleMorningWeightNotification(morningHour, 0);
          await scheduleEveningWeightReminder();
        }
        // Audit finding 2 (2026-07-13): the first check-in unlocks only
        // after FIRST_CHECKIN_MIN_DAYS of data, so the first reminder must
        // never fire before then -- a day-0 schedule could invite a brand
        // new user into a locked "wait a few days" screen.
        await scheduleCheckinReminder(checkinDay, 18, 0, {
          earliestMs: Date.now() + FIRST_CHECKIN_MIN_DAYS * 86400000,
        });
        // OPP-C03: pre-lay the missed check-in follow-up pair for the
        // first check-in cycle (reads the prefs blob just saved; the
        // helper self-guards on tier, toggle and ED flag).
        try {
          // eslint-disable-next-line global-require
          const { scheduleMissedCheckinFollowups } = require('../lib/notifications');
          // eslint-disable-next-line global-require
          const { default: store } = require('../store/useAppStore');
          await scheduleMissedCheckinFollowups(store.getState().user?.id ?? null);
        } catch (_) {}
      }
    } finally {
      askWatch.done();
      layWatch?.done();
    }
  }

  /**
   * The exact profile the build will use.
   *
   * Extracted so the schedule-fit assessment and the plan it describes can
   * never be computed from different answers - a fit answer derived from a
   * second, slightly different profile is worse than no fit answer at all.
   */
  function planProfileNow(overrides = {}) {
    return {
      experience,
      daysPerWeek,
      sessionLengthMinutes,
      // F-16 REVISED: 'kettlebells' / 'bands' are ANSWERS, not equipment
      // profiles. Every engine (planEngine.filterPool, swapEngine.rankSwaps)
      // does a bare membership test against the closed six-value profile
      // vocabulary, so an unknown string would empty the pool rather than
      // filter it. Mapped to the profile that keeps the kit's own style pool
      // whole (home_gym for kettlebells, bodyweight for bands).
      equipment: generationEquipmentFor(equipment),
      trainingGoal,
      trainingArchetype: effectiveArchetype,
      trainingPhase,
      planWeakPoints,
      recoveryRating,
      ...overrides,
    };
  }

  /**
   * Ask the engine what it would actually build at a given schedule.
   *
   * Read-only: assessScheduleFit runs the pure generator and persists
   * nothing, so this can be called as often as the athlete taps.
   */
  async function runFitAssessment(overrides = {}, { withDurations = true } = {}) {
    if (fitInFlightRef.current) return null;
    fitInFlightRef.current = true;
    setFitBusy(true);
    try {
      // One tick so the spinner paints before the engine takes the JS thread.
      await new Promise((resolve) => { setTimeout(resolve, 0); });
      // withDurations: false skips the per-length builds, which only the fit
      // review's length chips read. Continue needs the state and the focus
      // questions only, and neither depends on them (structureFit).
      const fit = await assessScheduleFit(planProfileNow(overrides), {
        userId: user?.id ?? null,
        durationOptions: withDurations ? SESSION_LENGTH_OPTIONS.map(o => o.value) : [],
        dayOptions: DAYS_PER_WEEK_OPTIONS,
      });
      return fit?.ok ? fit : null;
    } catch (e) {
      // A fit answer is guidance. If it cannot be computed, setup continues
      // exactly as it did before this existed rather than blocking the build.
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logError('ProOnboarding.assessScheduleFit', e, { userId: user?.id }); } catch (_) {}
      return null;
    } finally {
      fitInFlightRef.current = false;
      setFitBusy(false);
    }
  }

  /**
   * Resume the build after the athlete has answered the fit panel.
   *
   * Via an effect rather than a direct call, because choosing an alternative
   * sets the day count and the session length first; calling straight back
   * into the build would read the previous render's values and build the plan
   * they just chose to move away from.
   */
  useEffect(() => {
    if (!fitResumeRef.current || !fitAccepted || fitReview) return;
    fitResumeRef.current = false;
    advanceFrom8();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitAccepted, fitReview, daysPerWeek, sessionLengthMinutes]);

  /**
   * Try a different session length from the fit panel and show what the
   * engine says about it. The athlete's pick is honoured whatever the label
   * says - "Too tight" is information, not a refusal.
   */
  async function chooseDuration(minutes) {
    if (!minutes || minutes === fitReview?.sessionLengthMinutes) return;
    setSessionLengthMinutes(minutes);
    const fit = await runFitAssessment({ sessionLengthMinutes: minutes });
    if (fit) setFitReview(fit);
  }

  /**
   * D222 phase 7 (R83): one of the structure engine's focus choices. Without
   * the pick, the focus picks change and the engine is asked again (a week
   * with nothing left to ask carries on); more days carries on at that day
   * count, as the extra-day option does.
   */
  async function chooseFocusOption(option) {
    if (!option?.change || fitBusy) return;
    if (option.kind === 'days') {
      acceptFit({
        daysPerWeek: option.change.daysPerWeek,
        sessionLengthMinutes: option.change.sessionLengthMinutes ?? fitReview?.sessionLengthMinutes ?? sessionLengthMinutes,
      });
      return;
    }
    const next = profileWithOption(planProfileNow(), option);
    setPlanWeakPoints(next.planWeakPoints ?? []);
    const fit = await runFitAssessment({ planWeakPoints: next.planWeakPoints ?? [] });
    if (fit && (fit.state === PLAN_FIT.INSUFFICIENT_FOR_VALID_PLAN
      || fit.state === PLAN_FIT.VALID_TIME_CONSTRAINED
      || (Array.isArray(fit.focusQuestions) && fit.focusQuestions.length > 0))) {
      setFitReview(fit);
      return;
    }
    acceptFit(null);
  }

  /** Take the athlete's answer to the fit panel and carry on. */
  function acceptFit(alternative) {
    if (alternative) {
      setDaysPerWeek(alternative.daysPerWeek);
      setSessionLengthMinutes(alternative.sessionLengthMinutes);
    }
    setFitReview(null);
    setFitAccepted(true);
    fitResumeRef.current = true;
  }

  async function advanceFrom8() {
    Keyboard.dismiss();
    // Coaching mode: keeping or rebuilding the plan is an explicit answer.
    if (coachingMode && !planChoice) { trackNow('onboarding_validation_blocked', { step: 8, field: 'plan_choice', mode: 'coaching_setup' }); setPlanChoiceAttempted(true); haptics.error(); return; }
    // F-031 (owner decision 11 Dec 2026): the reminder hour and the check-in
    // day are no longer pre-selected, so they are the one gate on this step.
    // Nothing is scheduled until both are chosen (the hour only where the
    // morning weight reminder is offered).
    if (Object.keys(validateReminderChoices()).length) { trackNow('onboarding_validation_blocked', { step: 8, field: 'reminder_choices', mode: coachingMode ? 'coaching_setup' : 'full' }); setReminderChoicesAttempted(true); haptics.error(); return; }
    // Schedule fit, checked ONCE, with every answer in hand. A schedule that
    // carries the plan is never interrupted; one that does not gets the
    // athlete a real choice instead of a silently shortened plan or a
    // 45-minute session that runs to 70.
    // F-16 REVISED: a kettlebell or band answer installs a hand-authored
    // library plan, so there is no generated plan for the fit resolver to
    // describe. Running it here would interrupt the athlete with a verdict
    // about a plan they are never going to receive.
    // Keeping the current plan builds nothing, so there is no fit to check.
    if (!fitAccepted && !libraryKitForEquipment(equipment) && !(coachingMode && planChoice === 'keep')) {
      if (fitInFlightRef.current) return;
      // Light pass first: one engine build, not five. The per-length labels
      // are read only by the review, so only a person who is shown it pays
      // for the full pass below.
      const fitWatch = watchSetupStage('fit');
      const fit = await runFitAssessment({}, { withDurations: false });
      fitWatch.done();
      // D222 phase 7 (R83): a focus pick the structure engine asks about is
      // answered here too, before the plan is saved.
      if (fit && (fit.state === PLAN_FIT.INSUFFICIENT_FOR_VALID_PLAN
        || fit.state === PLAN_FIT.VALID_TIME_CONSTRAINED
        || (Array.isArray(fit.focusQuestions) && fit.focusQuestions.length > 0))) {
        const fullWatch = watchSetupStage('fit_full');
        const full = await runFitAssessment();
        fullWatch.done();
        setFitReview(full ?? fit);
        return;
      }
      setFitAccepted(true);
    }
    if (submittingRef.current) return;
    submittingRef.current = true;
    // RB-12 (D96, Review B): from this line hardware Back is swallowed, but
    // no busy state rendered until startSequence, so a slow permission
    // dialog left an idle-looking, Back-dead step 6. The spinner now shows
    // for the whole guarded window (the sequence overlay covers it later).
    setBusy(true);
    // RB-9 (D96, Review B): a draft save debounced within the last 600ms
    // would otherwise fire mid-build and re-save a step-6 draft, racing the
    // clearDraft below. The guard in the save effect reads this ref at
    // effect-run time only, so kill the pending timer at the source.
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);

    // The reminder preferences are saved BEFORE the build animation starts;
    // the OS permission dialog and the schedules then run alongside the
    // build (Android spinner report, 2026-10-18: awaiting them held setup on
    // the Continue spinner; see applyReminderPreferences). The OB-2 order
    // (preference first, prompt second) is preserved. Wrapped in its own try
    // so a storage throw cannot skip the build below.
    const prefsWatch = watchSetupStage('reminder_prefs');
    try {
      await applyReminderPreferences();
    } catch (_) { /* reminders are best-effort; setup continues */ }
    prefsWatch.done();

    // D147: the staged card runs for everyone; under Reduce Motion every
    // transition inside it is instant. The real work below is identical.
    // Coaching mode builds no plan here, so there is no build sequence.
    const useSequence = !coachingMode;
    const startedAt = Date.now();
    if (useSequence) startSequence();
    coachingProfileRef.current = null;
    const buildWatch = watchSetupStage('build', 90000);

    let planFailed = false;
    // D147: the id of the plan this run wrote (or reused), for the payoff.
    let builtPlanId = null;
    // C5-P29-07 (D96): what an interrupted earlier run of this same build
    // already wrote. Null on a first run and on any storage failure, in which
    // case every write below runs exactly as it always did.
    const priorBuild = user?.id ? await loadBuildProgress(user.id) : null;
    try {
      // Gym weights are kilograms unless the person chooses pounds in
      // Settings > Units. The body-weight unit chosen here never decides it.
      if (setBodyWeightUnits) setBodyWeightUnits(localBWUnits);

      const bwKg = localBWUnits === 'st'
        ? stoneLbsToKg(bodyWeightSt, bodyWeightStLbs)
        : parseBodyWeightToKg(bodyWeight, localBWUnits);
      const hcm = localHeightUnits === 'imperial'
        ? (!isNaN(parseInt(heightFt, 10)) ? ftInToCm(heightFt, heightIn) : null)
        : (parseDecimalInput(heightCm) || null);
      const ageNum = parseInt(age, 10) || null;

      if (!ACCEPTED_SEX_VALUES.includes(sex) || !Number.isFinite(bwKg) || bwKg <= 0 || !isValidHeightCm(hcm) || !ageNum || ageNum < 13 || ageNum > 100) {
        buildWatch.done();
        endSequence();
        setBusy(false);
        submittingRef.current = false;
        setAttempted2(true);
        setStep(2);
        appAlert(
          'Please check your details',
          'Please confirm your sex, body weight, height and age again. Volyume will not build targets from fallback body data.',
        );
        return;
      }

      const safeWeightKg = bwKg;
      // ONBOARD-001: height is gated in step 2 (advanceFrom2 + canContinue both
      // require a realistic height), so hcm is the user's confirmed entry here.
      // No 175cm fallback, a silent default would feed BMR / calorie / FFM as if
      // the user had provided it. The nutrition engine keeps its own finite-guard
      // (safeHeight clamp) for the unreachable corrupt-draft edge; the screen
      // never fabricates a plausible height that reads as user data.
      const safeHeightCm = hcm;
      const safeAge = ageNum;
      // Parse body fat as a low-confidence baseline unless it came from a
      // measured source. It can shape the first plan, but measured-only safety
      // floors still live inside nutritionEngine.
      const bfParsed = parseDecimalInput(bodyFat);
      const bfNum = bodyFat.trim() && Number.isFinite(bfParsed) && bfParsed > 0 && bfParsed < 60 ? bfParsed : null;
      const baselineBfSource = bfNum != null ? normaliseBodyFatSource(bfSource) : null;
      // Build inputs through the shared builder so onboarding and Update Your
      // Plan can never feed the engine different shapes (the bug that made the
      // two flows disagree). Same values as before, so onboarding output is
      // unchanged.
      const nutritionInputs = buildNutritionEngineInputs({
        sex,
        age: safeAge,
        heightCm: safeHeightCm,
        weightKg: safeWeightKg,
        bodyFatPct: bfNum,
        bodyFatSource: baselineBfSource,
        daysPerWeek,
        trainingPhase,
        trainingGoal,
        proteinApproach,
        experience,
      });
      let nutritionTargets = calculateNutritionTargets(nutritionInputs);

      const goalPhase = phaseToCoachingKey(trainingPhase);
      const trainingFreqBucket = daysToFreqBucket(daysPerWeek);

      // weeklyCoach.js reads `goalStartDate` to time diet-break suggestions
      // when the user is in a cut. Set it here if onboarding lands them in
      // a deficit; otherwise leave it null so the bulk/maintain path isn't
      // misinterpreted as a long-running cut.
      const isDeficit = trainingPhase === 'cut';
      const merged = {
        ...(userProfile || {}),
        // The gym unit is its own choice (gymUnits, kept by the spread above):
        // kg unless pounds were chosen. Never the body-weight unit.
        units: gymUnitOfProfile(userProfile),
        bodyWeightUnits: localBWUnits,
        sex,
        age: safeAge,
        heightCm: safeHeightCm,
        weightKg: safeWeightKg,
        trainingGoal,
        trainingArchetype: effectiveArchetype,
        trainingPhase,
        goalPhase,
        phaseStartedAt: Date.now(),
        goalStartDate: isDeficit ? new Date().toISOString() : null,
        trainingFreq: trainingFreqBucket,
        trainingFreqBucket,
        daysPerWeek,
        experience,
        sessionLengthMinutes,
        // F-16 REVISED: stored as an equipment PROFILE, never as the raw
        // 'kettlebells'/'bands' answer - see planProfileNow above for why.
        equipment: generationEquipmentFor(equipment),
        equipmentItems: normaliseItems(equipmentItems),
        recoveryRating,
        planWeakPoints,
        proteinApproach,
        // Persist body composition so later recalcs (Update Your Plan, manual
        // Nutrition Targets) read the same BF% + method onboarding used.
        bodyFatPct: bfNum,
        bodyFatSource: baselineBfSource,
        // Store the nutrition goal key alongside the phase so surfaces that read
        // userProfile.goal (Nutrition Targets summary) show the right phase
        // instead of defaulting to lean_gain.
        goal: phaseToNutritionKey(trainingPhase),
        // Coaching-first onboarding (src/lib/coachingSetup.js): a full
        // onboarding is set up; coaching mode keeps the marker until the
        // targets below are written (adversarial review, round 1).
        coachingDeferred: coachingMode,
      };
      // RA-4 (D96, Review A): the name is optional now (presentation only,
      // no engine reads it - the same rationale C5-P1-09 recorded for the
      // free path). An empty field leaves any stored name intact rather
      // than writing a blank over it.
      if (firstName.trim()) merged.firstName = firstName.trim();

      buildWatch.at('profile');
      if (user?.id) await saveLocalProfile(user.id, merged);
      coachingProfileRef.current = merged;

      // (Health Connect / Apple Health connect-on-enrolment was removed with the
      // step-target feature, founder 2026-06-30.)

      // C5-P29-07: the enrolment body-metric row is INSERT-only (unlike the
      // profile and targets upserts beside it), so a retry after a mid-build
      // kill used to leave two rows for one enrolment. It is written once per
      // build; the weight itself still reaches the profile and the morning
      // series (which dedups by local day) on every run.
      if (user?.id && !isNaN(bwKg) && bwKg > 0) {
        // RB-7 (D96, Review B): a mid-build kill, a step back to change the
        // weight, and a resubmit used to keep the FIRST weight in the
        // enrolment row forever while the profile and morning series carried
        // the new one. The record stores the weight it logged, so an edited
        // weight re-logs and the enrolment row agrees with its siblings.
        // D153 follow-up (2026-09-06): the MARKED morning-weight write goes
        // FIRST. logBodyMetric below writes through to the same day's row
        // (preserving notes), and each write fires its own cloud push; with
        // the marker set before the write-through, both pushes carry it and
        // the order they land in cannot change what the row means.
        // Also seed the morning weights series so the weekly check-in
        // gate (needs 3 readings in the last 7 days) counts enrolment
        // day. Without this, a user who enrols on their chosen check-in
        // day and tries to check in is told "0 readings this week" even
        // though they just typed a weight two screens ago.
        //
        // C5-P22-01 (D96): the row is MARKED as the enrolment starting
        // point rather than passing as a morning the user weighed. It is a
        // figure typed from memory, possibly in the evening, possibly
        // clothed, so surfaces that speak about the user's own weigh-in
        // behaviour (Home's "Logged" tick, the check-in's "not yet today")
        // read the marker and treat today as un-weighed. What counts toward
        // the check-in gate is deliberately unchanged: tightening that gate
        // would be a worse defect than the disclosure gap. A real weigh-in
        // on the same day overwrites this row (logMorningWeight upserts per
        // local day) and clears the marker with it.
        await logMorningWeight(user.id, {
          weightKg: bwKg,
          loggedAt: Date.now(),
          notes: ENROLMENT_WEIGHT_NOTE,
        }).catch((e) => {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('ProOnboarding.logMorningWeight', e, { uid: user?.id }); } catch (_) {}
        });
        if (!priorBuild?.weightLoggedAt || (Number.isFinite(priorBuild?.weightKg) && priorBuild.weightKg !== bwKg)) {
          await logBodyMetric(user.id, {
            weightKg: bwKg,
            bodyFatPercent: bfNum,
            bodyFatSource: baselineBfSource,
            loggedAt: Date.now(),
          });
          await markBuildProgress(user.id, { weightLoggedAt: Date.now(), weightKg: bwKg });
        }
      }

      if (user?.id && (sex || hcm || ageNum)) {
        // Names four fields only. Since D198 (2026-09-24) saveUserBodyProfile
        // keeps every field a caller leaves undefined, so a re-run of the
        // wizard no longer nulls the SCOFF score, the experience level, the
        // training age or the consent flag on the stored row.
        await saveUserBodyProfile(user.id, {
          sex,
          heightCm: hcm,
          dateOfBirth: dateOfBirthFromAgeYears(ageNum),
          primaryGoal: trainingGoal,
        }).catch((e) => {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('ProOnboarding.saveUserBodyProfile', e, { uid: user?.id }); } catch (_) {}
        });
      }

      buildWatch.at('targets');
      let maintenanceAuthority = null;
      if (user?.id) {
        // First enrolment is a cold formula start. Re-onboarding, interrupted
        // restore and resumed setup may already have a valid learned memo, so
        // they must enter the same resolver as every later target regeneration.
        maintenanceAuthority = await resolveEffectiveMaintenanceForUser(user.id, {
          ...nutritionInputs,
          dateOfBirth: dateOfBirthFromAgeYears(ageNum),
        });
        nutritionTargets = calculateNutritionTargets({
          ...nutritionInputs,
          effectiveMaintenanceResidualKcal: maintenanceAuthority.resolved.appliedResidualKcal,
        });
      }

      const nutritionData = {
        ...nutritionTargets,
        maintenanceAuthority: maintenanceAuthority?.resolved ?? null,
      };
      // FF-005: the AsyncStorage copy is what other screens read; the DB save is
      // now awaited (not fire-and-forget) so a failure is logged rather than
      // silently dropped. Targets stay usable from AsyncStorage and sync retries
      // the cloud write, so onboarding still completes (founder decision
      // 2026-06-08: complete + retry from Home).
      await AsyncStorage.setItem('@volyume_nutrition_targets', JSON.stringify(nutritionData)).catch((e) => {
        // eslint-disable-next-line global-require
        try { require('../lib/errorLog').logError('ProOnboarding.nutritionTargetsAsyncStorage', e, { uid: user?.id }); } catch (_) {}
      });
      if (user?.id) {
        try {
          await saveNutritionTargets(user.id, nutritionData);
        } catch (e) {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('ProOnboardingScreen.saveNutritionTargets', e, { userId: user.id }); } catch (_) {}
        }
      }

      // Coaching mode: the baseline and the targets are now written, so the
      // marker clears here, and only with every required field present
      // (canFinishCoachingSetup). Anything missing is a failed setup, never
      // a defaulted one: the catch below tells the person and nothing opens.
      if (coachingMode && user?.id) {
        const setUp = { ...merged, coachingDeferred: false };
        if (!canFinishCoachingSetup(setUp)) throw new Error('coaching baseline incomplete');
        await saveLocalProfile(user.id, setUp);
        coachingProfileRef.current = setUp;
      }

      buildWatch.at('plan');
      // Auto-generate the training plan so the user lands on a ready-to-train
      // home screen rather than a "build me a plan" empty state. Coaching
      // mode never builds here: the person keeps their plan, or rebuilds it
      // through the preview below (finishCoachingSetup).
      if (user?.id && !coachingMode) {
        const planProfile = planProfileNow();
        // F-16 REVISED point 1: 'Kettlebells' and 'Bands' never reach the
        // generator. Non-null here means this build installs a LIBRARY plan
        // instead, through the Plan Library's own copy + activate path.
        const libraryKit = libraryKitForEquipment(equipment);
        let planResult = { ok: false, error: 'not attempted' };
        // C5-P29-07: a retry after a kill used to build a SECOND plan, which
        // archived the first and took the "Your plan 2" name. If the earlier
        // run already built a plan from these exact answers, that plan IS the
        // result of this build, so it is adopted rather than rebuilt. Edited
        // answers produce a different signature and generate as before.
        const planSignature = JSON.stringify([
          experience, daysPerWeek, sessionLengthMinutes, equipment,
          trainingGoal, effectiveArchetype, trainingPhase, planWeakPoints, recoveryRating,
        ]);
        const reusablePlanId = priorBuild?.planId && priorBuild.planSignature === planSignature
          ? priorBuild.planId
          : null;
        const priorPlan = reusablePlanId
          ? await getProgrammeById(reusablePlanId).catch(() => null)
          : null;
        // Reused only while it is still the one active, unarchived plan the
        // earlier run left behind. Anything else regenerates, so first-run
        // always ends on exactly one valid active plan and block.
        if (priorPlan && priorPlan.isActive && !priorPlan.isArchived) {
          planResult = { ok: true, programmeId: priorPlan.id, planName: priorPlan.name ?? null };
        } else if (libraryKit) {
          // F-16 REVISED: the honest route for a kit the generator cannot
          // build. copyPlanFromLibrary + activatePlanWithBlock, so the
          // athlete lands on an active plan AND a running block exactly as
          // a generated plan would leave them.
          planResult = await installLibraryPlanForKit(user.id, {
            kit: libraryKit,
            daysPerWeek,
            experience,
          });
          if (planResult.ok && planResult.programmeId) {
            await markBuildProgress(user.id, { planId: planResult.programmeId, planSignature });
          }
        } else {
          // CC27 (section 9.6): capability pre-flight before the first
          // generation. A hold falls into the existing plan-recovery path
          // (HomeScreen CTA) rather than blocking onboarding completion.
          const preflight = await capabilityPreflight(user.id);
          if (!preflight.proceed) buildWatch.at('capability_choice');
          const goAhead = preflight.proceed || await new Promise((resolve) => {
            offerCapabilityPreflightChoice({
              onHold: () => resolve(false),
              onContinue: () => resolve(true),
            });
          });
          if (goAhead) {
            buildWatch.at('plan_generate');
            try { planResult = await generateAndSavePlan(user.id, planProfile, { telemetryTrigger: 'onboarding' }); }
            catch (e) { planResult = { ok: false, error: e?.message ?? 'unknown' }; }
          } else {
            planResult = { ok: false, error: 'capability_preflight_hold' };
          }
          if (planResult.ok && planResult.programmeId) {
            await markBuildProgress(user.id, { planId: planResult.programmeId, planSignature });
          }
        }
        if (planResult.ok && planResult.programmeId) builtPlanId = planResult.programmeId;
        if (!planResult.ok) {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('ProOnboardingScreen.generateAndSavePlan', planResult.error, { userId: user.id }); } catch (_) {}
          // COMP-013: a failed generation must abort the sequence, three
          // seconds of "building" followed by "didn't generate" is worse than
          // a bare spinner. Flag it; the post-try block falls back to the form
          // with this alert and never plays a completion tick.
          planFailed = true;
          // D112 R5 (closes audit T1-13): a TOTAL capability block is a
          // state, not an engine failure, so it gets its own honest graded
          // alert instead of the generic retry-loop copy below. Gated on
          // blockedByCapability specifically - a total block caused purely
          // by the user's own set-aside exercises (preference lane, not
          // capability) still reads as the plain generic failure, unchanged.
          if (libraryKit) {
            // The generic copy below points at "Start with a plan", which
            // GENERATES. That is the wrong instruction for this kit, so the
            // retry route named here is the library the plan came from.
            appAlert(
              "Plan setup did not finish",
              `Your profile is saved, but your plan was not added. Open Plans from the Train tab, browse the plan library and choose a ${libraryKit === 'kettlebell' ? 'kettlebell' : 'band'} plan.`,
            );
          } else if (planResult.error === 'plan_blocked_by_exclusions' && planResult.blockedByCapability) {
            appAlert(
              'Volyume could not build a full plan within your limitations.',
              "Your profile and targets are saved. Every workout needed at least one movement that clashes with an injury or limitation you have set right now.",
              [
                { text: 'Open Injuries and limitations', onPress: () => navigation.navigate('HowYouTrain') },
                // First run has no plan library route from this screen
                // (AUDIT-A precedent, FreeStarterScreen's own fromFirstRun
                // branch): a plain hold instead of a browse action that
                // would silently do nothing. Round 11 (C1): 'Not now' is
                // the capability lane's decline word and this dismiss
                // writes nothing - 'Got it' is the codebase's own word
                // for acknowledging an informational alert.
                { text: 'Got it', style: 'cancel' },
                {
                  text: 'Try again',
                  onPress: async () => {
                    try {
                      const retryPreflight = await capabilityPreflight(user.id);
                      const retryGoAhead = retryPreflight.proceed || await new Promise((resolve) => {
                        offerCapabilityPreflightChoice({
                          onHold: () => resolve(false),
                          onContinue: () => resolve(true),
                        });
                      });
                      if (!retryGoAhead) return;
                      const retryResult = await generateAndSavePlan(user.id, planProfile, { telemetryTrigger: 'onboarding' });
                      if (retryResult.ok) {
                        if (retryResult.programmeId) {
                          await markBuildProgress(user.id, { planId: retryResult.programmeId, planSignature });
                        }
                        appAlert('Plan ready', 'Your training plan is ready. Open Today to see it.');
                      } else {
                        // eslint-disable-next-line global-require
                        try { require('../lib/errorLog').logError('ProOnboardingScreen.generateAndSavePlan.retry', retryResult.error, { userId: user.id }); } catch (_) {} // logging must never break the retry
                        appAlert(
                          'Plan setup did not finish',
                          'Your profile is saved, but your training plan did not generate. Open Train, tap Choose plan, then Plan built from your answers to retry.',
                        );
                      }
                    } catch (e) {
                      // eslint-disable-next-line global-require
                      try { require('../lib/errorLog').logError('ProOnboardingScreen.generateAndSavePlan.retry', e, { userId: user.id }); } catch (_) {} // logging must never break the retry
                    }
                  },
                },
              ],
            );
          } else if (planResult.error === 'structure_refused' && typeof planResult.refusal?.text === 'string') {
            // D228 item 5: the reason is said, not dropped. The refusal's own
            // sentence, then the way on; the plan can be set up from Today.
            appAlert(
              "Plan setup did not finish",
              `Your profile is saved, but your plan was not built. ${planResult.refusal.text} Open Today to choose how to go on.`,
              [{ text: 'Open Today' }],
            );
          } else {
            // D88: the caught error is logged just above, never shown. It was
            // being interpolated raw into this alert, so the last thing a new
            // user saw at the end of setup could be a JS or database error.
            appAlert(
              'Plan setup did not finish',
              'Your profile is saved, but your training plan did not generate. Open Train, tap Choose plan, then Plan built from your answers to retry.',
            );
          }
        } else if (libraryKit) {
          // F-16 REVISED: ONE line, and it never claims the plan was
          // generated for them. `partial` / capability shortfall notes below
          // describe generation and cannot apply to a hand-authored plan.
          // F-145: said on the payoff card, not in a blocking alert ahead of it.
          setPayoffNotes([libraryKitInstalledLine(libraryKit, planResult.planName)]);
        } else {
          const notes = [];
          if (planResult.partial) {
            // FF-003: the plan generated but couldn't fulfil every requested
            // move (typically constrained equipment). Tell the user plainly.
            notes.push(planShortfallNote(planResult.missedCount));
          }
          // D112 R5 (closes audit T1-12): every generation entry reveals
          // capability effects. Independent of the `partial` (equipment)
          // alert above - the two reason classes never conflate, matching
          // PlanUpdateScreen's dry-run preview, which shows both separately
          // when both apply.
          if (planResult.capabilityBlockedCount > 0) {
            notes.push(capabilityBlockedNote(planResult.capabilityBlockedCount));
          }
          // F-145: the shortfall and the clash notes sit on the payoff card the person is about to read, so there
          // is one success message and no extra tap before it (they were blocking alerts above the build screen).
          setPayoffNotes(notes);
        }
      }
      // CR-15 / D158 (25-ONBOARDING-COMMUNITY-SPEC.md 4.3 step 8): the
      // Community answer from step 5, acted on only now that the profile
      // and the body profile are written. Best effort and queued offline
      // (performCommunityJoin never throws); it never changes the sequence,
      // the payoff or the alert path, and a minor never reaches it.
      buildWatch.at('community');
      if (user?.id && !skipGymStep) {
        try {
          if (communityJoin === 'join') {
            const chosenHandle = communityHandle.trim().toLowerCase() || null;
            await performCommunityJoin(user.id, {
              handle: chosenHandle,
              displayName: communityDisplayName.trim() || chosenHandle,
              gymId: gymVenue?.id ?? null,
              gym: gymVenue,
            });
          } else if (communityJoin === 'later') {
            await rememberOnboardingChoice(user.id, {
              gym: gymVenue,
              displayName: communityDisplayName.trim() || null,
            });
          } else if (communityJoin === 'existing' && gymChoice === 'picked' && gymVenue?.id) {
            // An existing member re-running the wizard: the gym they chose
            // goes on their profile with their other gyms kept; "none"
            // leaves their profile alone (fresh-eyes review F2, lead ruling).
            await applyOnboardingGym(user.id, gymVenue.id);
          }
        } catch (e) {
          // eslint-disable-next-line global-require
          try { require('../lib/errorLog').logError('ProOnboardingScreen.communityJoin', e, { userId: user.id }); } catch (_) {}
        }
      }
    } catch (e) {
      // D88: never surface a raw exception message (the FR-2/EP-18 pattern
      // this catch-all had missed). It is logged instead, so the diagnostic
      // is not lost now that it no longer reaches the user.
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logError('ProOnboardingScreen.finish', e, { userId: user?.id }); } catch (_) {}
      appAlert('That did not work', 'We could not finish setting up your account. Check your connection and try again.');
      buildWatch.done();
      endSequence();
      setBusy(false);
      submittingRef.current = false;
      return;
    }

    // Plan generation failed, but the profile + targets are saved. Abort the
    // sequence's celebratory hold instantly (no min-display pad, no completion
    // tick) and still go to the completion screen, which handles the no-plan
    // state and whose alert ("Open Today and choose Start with a plan") then reads
    // correctly. Stranding the user on the step-5 form would not.
    // OB-3: the wizard is complete either way from here, so drop the resume
    // draft (and any queued save) before leaving the screen.
    buildWatch.done();
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    if (user?.id) clearDraft(user.id).catch(() => {});

    if (coachingMode) {
      await finishCoachingSetup();
      return;
    }

    if (planFailed) {
      cancelSequenceTimers();
      setBusy(false);
      submittingRef.current = false;
      emitOnboardingCompleted('coaching');
      navigation.replace('ProSetupComplete');
      return;
    }

    // Success: hold the sequence on its final stage until the minimum display
    // time has elapsed, so the real work (which may finish faster) never makes
    // the sequence complete before the named labour reads as real.
    if (useSequence) {
      const elapsed = Date.now() - startedAt;
      if (elapsed < SEQUENCE_TOTAL_MS) await wait(SEQUENCE_TOTAL_MS - elapsed);
    }
    // D147: the payoff is drawn from the plan that was actually written,
    // never from the wizard's guess at it. Anything unreadable is left out
    // rather than invented.
    let programme = null;
    try {
      if (builtPlanId) programme = await getProgrammeById(builtPlanId);
    } catch (_) { programme = null; }
    const splitName = programme?.splitType ? (SPLIT_LABELS[programme.splitType] ?? null) : null;
    setBusy(false);
    await revealPayoff({
      goalLabel: GOAL_LABELS[trainingGoal] ?? null,
      phaseLabel: PHASE_LABELS[trainingPhase] ?? null,
      splitName,
      days: Number.isFinite(daysPerWeek) ? daysPerWeek : null,
      buildWeeks: BLOCK_PLANNED_WEEKS - 1,
    });
  }

  // Coaching mode's ending: the profile, targets and reminders are saved.
  // "Keep" leaves the plan exactly as it is. "Rebuild" shows the same
  // preview every rebuild uses (D139) and builds only on confirm; declining
  // keeps the plan. Either way coaching is on, and the person goes back to
  // where they came from.
  async function finishCoachingSetup() {
    let message = 'Coaching is set up. Your plan stays as it is.';
    let variant = 'success';
    const profile = coachingProfileRef.current;
    let rebuildOutcome = 'none';
    if (planChoice === 'rebuild' && profile && user?.id) {
      rebuildOutcome = 'failed';
      try {
        const prep = await prepareStartWithPlan(user.id, profile, {
          mode: 'goal',
          currentSessionLengthMinutes: profile.sessionLengthMinutes ?? null,
        });
        if (!prep.ok) {
          message = 'Coaching is set up. The new plan could not be prepared, so your current plan stays. You can rebuild it from Update your plan.';
          variant = 'info';
        } else {
          rebuildOutcome = 'declined';
          setBusy(false);
          const confirmed = await new Promise((resolve) => {
            planPreviewResolveRef.current = resolve;
            setPlanPreview({ preview: prep.preview, otherPlansCount: prep.otherPlansCount });
          });
          planPreviewResolveRef.current = null;
          if (confirmed) {
            setPlanCommitting(true);
            const result = await commitStartWithPlan(user.id, profile).catch((e) => {
              logError('ProOnboarding.coachingRebuild', e, { userId: user?.id });
              return { ok: false };
            });
            setPlanCommitting(false);
            message = result?.ok
              ? 'Coaching is set up and your new plan is ready.'
              : 'Coaching is set up. The new plan did not build, so your current plan stays. You can rebuild it from Update your plan.';
            if (!result?.ok) variant = 'info';
            rebuildOutcome = result?.ok ? 'built' : 'failed';
          }
          setPlanPreview(null);
        }
      } catch (e) {
        logError('ProOnboarding.coachingRebuildPrepare', e, { userId: user?.id });
        message = 'Coaching is set up. The new plan could not be prepared, so your current plan stays. You can rebuild it from Update your plan.';
        variant = 'info';
      }
    }
    setBusy(false);
    submittingRef.current = false;
    trackNow('coaching_setup_finished', { plan_choice: planChoice === 'rebuild' ? 'rebuild' : 'keep', rebuild_outcome: rebuildOutcome });
    emitOnboardingCompleted('quick_start');
    toast.show(message, { variant });
    navigation.goBack();
  }

  // ── Step 1, Create account ──────────────────────────────────────────────────

  if (step === 1) {
    return (
      <SafeAreaView key="step-1" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Set up your account safely"
              sub="Sign in once so your plan, weight history and coaching updates can be restored if you change device."
            />

            <QuestionGroup
              icon="person-circle-outline"
              title="Your account"
              sub="This keeps your plan and coaching history tied to you. The training setup comes next."
            >
              {/* Apple and Google only on this step (email and password lives
                  on the Welcome sign-in sheet, AuthSheet). OAuth needs no
                  verification round-trip and either creates the account or signs
                  into the existing one. handleOAuthOnboarding advances to step 2
                  on success. */}
              <OAuthButtons
                onApple={() => handleOAuthOnboarding('apple')}
                onGoogle={() => handleOAuthOnboarding('google')}
                disabled={busy}
              />

              {busy ? (
                <View style={styles.oauthBusy}>
                  <ActivityIndicator color={t.colors.primary} />
                </View>
              ) : null}
            </QuestionGroup>
          </ScrollView>
        </KeyboardAvoid>
      </SafeAreaView>
    );
  }

  // ── Step 2, Profile ─────────────────────────────────────────────────────────

  if (step === 2) {
    // D146: the step never greys Continue out. Every required field is
    // validated by validateStep2 (biological sex first: an explicit
    // male/female choice, a null never progresses and is never defaulted
    // downstream), and after the first attempt the gaps are shown on the
    // boxes themselves.
    const errors2 = attempted2 ? validateStep2() : {};
    const needed2 = stillNeeded(errors2, ['sex', 'age', 'height', 'weight'], STEP2_LABELS);
    return (
      <SafeAreaView key="step-2" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              // F-030: coaching mode is a pushed screen and goes back to where it
              // came from; a full run goes back to the start choice (the draft kept).
              onBack={coachingMode ? () => navigation.goBack() : backToStartChoice}
              title="Your starting details"
              sub="These details let Volyume set a safe starting point without guessing."
            />
            {/* F-452: "Start with a plan" opened this setup because no training
                goal is saved; one calm line says why. */}
            {coachingMode && route?.params?.reason === 'start_with_plan' ? (
              <Text style={[styles.stepSub, live.stepSub]} testID="coaching-setup-start-with-plan-reason">
                {COACHING_SETUP_COPY.startWithPlanReason}
              </Text>
            ) : null}

            {/* C5-P36-01 (D96): every wizard step stated its purpose twice
                before the first field - a header title and sub, then a group
                title and sub saying the same thing five lines later. The
                header sub is kept as the single carrier. RA-7 (Review A)
                then dropped this group's TITLE too: step 2 has exactly one
                group, so "Required details" grouped nothing, restated the
                header a third time, and (after RA-4) sat above a field that
                is not required. The icon keeps the visual grouping; steps
                with real multi-group structure keep their titles. No field,
                gate, validation or safety hint is removed anywhere. */}
            <View onLayout={markY('group2')}>
            <QuestionGroup icon="person-outline">
              {/* An Apple-authenticated athlete is not asked for a name.
                  Authentication Services supplied it at the button, half a
                  second before this screen, and this is the screen directly
                  after - which is what App Review rejected the app for. No
                  condition: see hideNameField's declaration for why gating on
                  "did a name arrive" put the box straight back. Every other
                  sign-in route is untouched, and anyone can set or change a
                  name later in Settings -> Profile. */}
              {hideNameField ? null : (
              <View style={styles.section}>
                {/* RA-4 (D96, Review A): the one field in the block with no
                    stated reason, because there is none an engine could
                    give - so it is optional and says what it is for. */}
                <Text style={[styles.fieldLabel, live.fieldLabel]}>First name (optional)</Text>
                <Text style={[styles.fieldHint, live.fieldHint]}>Only used to greet you.</Text>
                <TextField accessibilityLabel="First name, optional"
                  ref={nameRef}
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Your name"
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoComplete="off"
                  textContentType="none"
                  returnKeyType="next"
                  onSubmitEditing={() => ageRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </View>
              )}

              <View style={styles.section} onLayout={markY('sex')}>
                {/* F-035: the words Settings > Profile uses for the same field. */}
                <FieldLabel label="Biological sex" note={SENSITIVE_NOTES.sex} />
                <Text style={[styles.fieldHint, live.fieldHint]}>Used for calorie floors and nutrition targets.</Text>
                <SegmentedControl
                  options={SEX_OPTIONS}
                  value={sex}
                  onChange={(v) => { Keyboard.dismiss(); setSex(v); }}
                  accessibilityLabel="Biological sex"
                  error={!!errors2.sex}
                />
                <FieldError message={errors2.sex} />
              </View>

              <View style={styles.section} onLayout={markY('age')}>
                <FieldLabel label="Age" note={SENSITIVE_NOTES.age} />
                <Text style={[styles.fieldHint, live.fieldHint]}>Used for calorie floors and nutrition targets.</Text>
                <TextField accessibilityLabel="Age"
                  ref={ageRef}
                  value={age}
                  onChangeText={setAge}
                  placeholder="e.g. 28"
                  keyboardType="number-pad"
                  maxLength={3}
                  autoComplete="off"
                  textContentType="none"
                  error={errors2.age}
                />
              </View>

              <View style={styles.section} onLayout={markY('height')}>
                <FieldLabel label="Height" note={SENSITIVE_NOTES.height} />
                <Text style={[styles.fieldHint, live.fieldHint]}>Used for calorie floors and nutrition targets.</Text>
                {/* The unit picker is the same control as the weight one
                    below, so the two read as one family (D146). */}
                <SegmentedControl
                  options={[{ label: 'ft + in', value: 'imperial' }, { label: 'cm', value: 'metric' }]}
                  value={localHeightUnits}
                  onChange={(v) => { Keyboard.dismiss(); setLocalHeightUnits(v); }}
                  accessibilityLabel="Height units"
                />
                {!localHeightUnits ? null : localHeightUnits === 'imperial' ? (
                  <View style={styles.pairRow}>
                    <View style={styles.pairHalf}>
                      <TextField accessibilityLabel="Height feet"
                        ref={heightFtRef}
                        value={heightFt}
                        onChangeText={(v) => { setHeightFt(v); if (/^[4-7]$/.test(v) && !heightIn) heightInchesRef.current?.focus(); }}
                        placeholder="5 ft"
                        keyboardType="number-pad"
                        maxLength={1}
                        autoComplete="off"
                        textContentType="none"
                        onAccessoryNext={() => heightInchesRef.current?.focus()}
                        error={errors2.height ? ' ' : undefined}
                      />
                    </View>
                    <View style={styles.pairHalf}>
                      <TextField accessibilityLabel="Height inches"
                        ref={heightInchesRef}
                        value={heightIn}
                        onChangeText={setHeightIn}
                        placeholder="9 in"
                        keyboardType="number-pad"
                        maxLength={2}
                        autoComplete="off"
                        textContentType="none"
                        error={errors2.height ? ' ' : undefined}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.pairRow}>
                    <TextField accessibilityLabel="Height in centimetres"
                      ref={heightCmRef}
                      containerStyle={styles.pairFull}
                      value={heightCm}
                      onChangeText={setHeightCm}
                      placeholder="e.g. 178 cm"
                      keyboardType="decimal-pad"
                      autoComplete="off"
                      textContentType="none"
                      error={errors2.height ? ' ' : undefined}
                    />
                  </View>
                )}
                <FieldError message={errors2.height} />
              </View>

              <View style={styles.sectionLast} onLayout={markY('weight')}>
                <FieldLabel label="Current body weight" note={SENSITIVE_NOTES.weight} />
                <Text style={[styles.fieldHint, live.fieldHint]}>Sets your starting trend and first calorie target.</Text>
                <SegmentedControl
                  options={[
                    // Design round 3 (2026-12-20, X-032): the same set, order and labels as Settings, Units (kg, Stone, lb).
                    { label: 'kg', value: 'kg' },
                    { label: 'Stone', value: 'st' },
                    { label: 'lb', value: 'lbs' },
                  ]}
                  value={localBWUnits}
                  onChange={(v) => { Keyboard.dismiss(); setLocalBWUnits(v); }}
                  accessibilityLabel="Body weight units"
                />
                {!localBWUnits ? null : localBWUnits === 'st' ? (
                  <View style={styles.pairRow}>
                    <View style={styles.pairHalf}>
                      <TextField accessibilityLabel="Current body weight in stones"
                        ref={bodyWeightStRef}
                        value={bodyWeightSt}
                        onChangeText={setBodyWeightSt}
                        placeholder="e.g. 12 st"
                        keyboardType="number-pad"
                        maxLength={3}
                        autoComplete="off"
                        textContentType="none"
                        onAccessoryNext={() => bodyWeightLbsRef.current?.focus()}
                        error={errors2.weight ? ' ' : undefined}
                      />
                    </View>
                    <View style={styles.pairHalf}>
                      <TextField accessibilityLabel="Current body weight remaining pounds"
                        ref={bodyWeightLbsRef}
                        value={bodyWeightStLbs}
                        onChangeText={setBodyWeightStLbs}
                        placeholder="e.g. 0 lb"
                        keyboardType="decimal-pad"
                        maxLength={4}
                        autoComplete="off"
                        textContentType="none"
                        error={errors2.weight ? ' ' : undefined}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.pairRow}>
                    <TextField accessibilityLabel={`Current body weight in ${unitLabel(localBWUnits)}`}
                      ref={bodyWeightRef}
                      containerStyle={styles.pairFull}
                      value={bodyWeight}
                      onChangeText={setBodyWeight}
                      placeholder={localBWUnits === 'kg' ? 'e.g. 80 kg' : 'e.g. 176 lb'}
                      keyboardType="decimal-pad"
                      autoComplete="off"
                      textContentType="none"
                      error={errors2.weight ? ' ' : undefined}
                    />
                  </View>
                )}
                <FieldError message={errors2.weight} />
              </View>
            </QuestionGroup>
            </View>

            {needed2 ? (
              <Text style={[styles.continueHint, live.continueHint]}>{needed2}</Text>
            ) : null}

            <StepContinue title="Continue" onPress={advanceFrom2} />
          </ScrollView>
        </KeyboardAvoid>
      </SafeAreaView>
    );
  }

  // ── Step 3, Starting body composition ───────────────────────────────────────
  // L04-6: split out of the old Step 2, which bundled this alongside the five
  // required-details fields (up to 7 fields on one scroll). Body fat is
  // optional, so this step carries no required-field gate (matches the old
  // behaviour, where these fields never featured in canContinue).

  if (step === 3) {
    return (
      <SafeAreaView key="step-3" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Add your body fat estimate"
              sub="An honest estimate makes your first plan more accurate."
              onBack={goBack}
            />

            <QuestionGroup
              icon="analytics-outline"
              // C5-P36-01 + C5-P36-03 (D96): this sub said the same thing as
              // the header sub five lines above it ("An honest estimate
              // sharpens your first plan"), and then advertised two features
              // the user has not reached, cannot open from here and does not
              // need in order to answer an optional body-fat field - exactly
              // the onboarding-as-advertising the order names as a non-goal,
              // taught weeks before it is relevant, and carrying none of the
              // careful framing the Volyume Score's own surfaces use. Both
              // sentences are deleted; the header sub and the field hint
              // below already answer the screen's question honestly.
              // RC-7 (D96, Review C): the title too - the step has exactly
              // one group, so it grouped nothing and restated the header.
            >
              <View style={styles.sectionLast}>
                <FieldLabel label="Body fat estimate % (optional)" note={SENSITIVE_NOTES.bodyFat} />
                {/* F-035: ONE instruction, and it is the one the Skip for now
                    button below carries out. It replaced two that disagreed
                    ("Skip this if you are not sure" under the title, "Leave it
                    blank only if you genuinely do not know" here). */}
                <Text style={[styles.fieldHint, live.fieldHint]}>
                  Enter your best current estimate or a measured value. Not sure? Choose Skip for now.
                </Text>
                <TextField
                  value={bodyFat}
                  onChangeText={setBodyFat}
                  placeholder="e.g. 15"
                  keyboardType="decimal-pad"
                  maxLength={4}
                  autoComplete="off"
                  textContentType="none"
                  accessibilityLabel="Starting body fat estimate percentage, optional"
                />
                {bodyFat.trim() ? (
                  <View style={{ marginTop: spacing.sm }}>
                    {/* U-E-1: gloss the body fat method abbreviations (BIA/Caliper/DEXA). */}
                    <View style={styles.measuredRow}>
                      <Text style={[styles.fieldHint, live.fieldHint, styles.labelRowText]}>Estimate source</Text>
                      <InfoTooltip text={GLOSSARY.bodyFatMethod} />
                    </View>
                    <SegmentedControl
                      options={BODY_FAT_SOURCE_OPTIONS}
                      value={bfSource}
                      onChange={(v) => { Keyboard.dismiss(); setBfSource(v); }}
                      accessibilityLabel="Body fat estimate source"
                      equalWidth={false}
                    />
                  </View>
                ) : null}
              </View>
            </QuestionGroup>

            <StepContinue title="Continue" onPress={advanceFrom3} />
            {/* The sub above says this is skippable, but Continue was the only
                affordance offered. Skips exactly as Continue does; the field
                is left as typed (or blank), never coerced, so nothing is
                saved that was not actually entered. */}
            <Button
              variant="tertiary"
              title="Skip for now"
              onPress={() => { setBodyFat(''); advanceFrom3(); }}
              accessibilityLabel="Skip for now"
            />
          </ScrollView>
        </KeyboardAvoid>
      </SafeAreaView>
    );
  }

  // ── Step 4, Training setup (logistics) ──────────────────────────────────────

  if (step === 4) {
    const errors4 = attempted4 ? validateStep4() : {};
    const needed4 = stillNeeded(errors4, ['experience', 'sessionLength', 'days', 'equipment'], STEP4_LABELS);

    return (
      <SafeAreaView key="step-4" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Shape your training week"
              sub="The plan should fit your real week, not the week you wish you had."
              onBack={goBack}
            />

            <View onLayout={markY('group4')}>
            <QuestionGroup
              icon="barbell-outline"
              // C5-P36-01 (D96): the header sub above is the single carrier.
              // RC-7 (D96, Review C): single-group step, so no group title.
            >
              <View style={styles.section} onLayout={markY('experience')}>
                <Dropdown
                  label="Training experience"
                  hint="This sets how much training you start with and how complex the exercises are."
                  tip={GLOSSARY.volume}
                  value={experience}
                  options={EXPERIENCE_OPTIONS}
                  onChange={setExperience}
                  placeholder="Choose your experience"
                  error={errors4.experience}
                />
              </View>

              <View style={styles.section} onLayout={markY('sessionLength')}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Workout length</Text>
                <Text style={[styles.fieldHint, live.fieldHint]}>Pick the time you can usually finish, including warm-ups.</Text>
                <SegmentedControl
                  options={SESSION_LENGTH_OPTIONS}
                  value={sessionLengthMinutes}
                  onChange={setSessionLengthMinutes}
                  accessibilityLabel="Workout length"
                  error={!!errors4.sessionLength}
                />
                <FieldError message={errors4.sessionLength} />
              </View>

              <View style={styles.section} onLayout={markY('days')}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Training days per week</Text>
                <Text style={[styles.fieldHint, live.fieldHint]}>Choose the number of days you can repeat most weeks. Two is enough to train everything, so pick the honest number rather than the ambitious one.</Text>
                <SegmentedControl
                  options={DAYS_PER_WEEK_OPTIONS.map(d => ({ label: String(d), value: d }))}
                  value={daysPerWeek}
                  onChange={setDaysPerWeek}
                  accessibilityLabel="Training days per week"
                  error={!!errors4.days}
                />
                <FieldError message={errors4.days} />
              </View>

              <View style={styles.sectionLast} onLayout={markY('equipment')}>
                <EquipmentChecklist
                  label="Equipment"
                  hint="Tick everything you normally have access to, so swaps and exercise choices make sense."
                  items={equipmentItems}
                  answer={equipment}
                  onChange={(nextItems, answer) => { setEquipmentItems(nextItems); setEquipment(answer); }}
                  error={errors4.equipment}
                />
              </View>
            </QuestionGroup>
            </View>

            {needed4 ? (
              <Text style={[styles.continueHint, live.continueHint]}>{needed4}</Text>
            ) : null}

            <StepContinue title="Continue" onPress={advanceFrom4} />
            <FinishLater onPress={coachingMode ? finishCoachingLater : finishLater} />
          </ScrollView>
        </KeyboardAvoid>
      </SafeAreaView>
    );
  }

  // ── Step 5, Your gym (CR-15 / D158; 25-ONBOARDING-COMMUNITY-SPEC.md 4.3) ──
  // Two answers, nothing pre-decided: the gym (a venue or an explicit
  // "none"), and whether to join Community now with the profile below
  // already filled in. Under 18 this step never renders (advanceFrom4 skips
  // it, goBack steps over it). The email is never read here.

  if (step === 5) {
    const errors5 = attempted5 ? validateStep5() : {};
    const handleLine = communityJoin === 'existing'
      ? `You are already in Community as @${communityHandle}. A gym chosen above goes on your profile.`
      : ({
        idle: 'Leave it blank and Volyume picks one for you.',
        invalid: HANDLE_HINT,
        checking: 'Checking that username.',
        available: 'Available.',
        taken: 'That username is taken. Try another.',
        unknown: communityHandleFailure === 'offline' ? HANDLE_OFFLINE_HINT : HANDLE_UNAVAILABLE_HINT,
      })[communityHandleState];
    const handleTone = communityHandleState === 'available' || communityJoin === 'existing'
      ? t.colors.success
      : (communityHandleState === 'taken' || communityHandleState === 'invalid' ? t.colors.error : t.colors.textMuted);
    const gymLine = gymVenue ? venueLine(gymVenue) : null;

    return (
      <SafeAreaView key="step-5" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Where you train, and Community"
              sub="Optional: pick your gym and Volyume connects you with the people who train there. Only training facts are ever shared: never your body, your food or your location."
              onBack={goBack}
            />

            <View onLayout={markY('group5')}>
            <QuestionGroup icon="location-outline">
              <View style={styles.sectionLast}>
                {gymChoice === 'picked' && gymLine ? (
                  <>
                    <Text style={[styles.fieldLabel, live.fieldLabel]}>Your gym</Text>
                    <View style={[styles.gymRow, live.gymRow]}>
                      <View style={styles.gymRowBody}>
                        <Text style={[styles.gymRowName, live.gymRowName]} numberOfLines={1}>{gymLine.primary}</Text>
                        {gymLine.secondary ? (
                          <Text style={[styles.fieldHint, live.fieldHint]} numberOfLines={1}>{gymLine.secondary}</Text>
                        ) : null}
                      </View>
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth={false}
                        title="Change gym"
                        onPress={() => setGymChoice(null)}
                        accessibilityLabel="Change gym"
                      />
                    </View>
                    <Text style={[styles.fieldHint, live.fieldHint]}>Only the gym you choose. Never your location.</Text>
                  </>
                ) : gymChoice === 'none' ? (
                  <>
                    <Text style={[styles.fieldLabel, live.fieldLabel]}>Your gym</Text>
                    <Text style={[styles.fieldHint, live.fieldHint]}>No gym chosen. You can add one any time from Community.</Text>
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      title="Choose a gym"
                      onPress={() => setGymChoice(null)}
                      accessibilityLabel="Choose a gym"
                    />
                  </>
                ) : (
                  <>
                    <GymPicker
                      navigation={navigation}
                      onSelect={(venue) => setPendingGym(venue)}
                      accessibilityLabel="Find your gym"
                    />
                    <Button
                      variant="secondary"
                      title="I do not train at a gym"
                      onPress={() => { setGymVenue(null); setGymChoice('none'); }}
                      accessibilityLabel="I do not train at a gym"
                    />
                  </>
                )}
              </View>
            </QuestionGroup>

            <QuestionGroup
              icon="people-outline"
              title="Your Community profile"
              sub={communityJoin === 'existing' ? null : 'Ready to go. Both optional: change either now, leave them, or edit them any time from Edit profile.'}
            >
              {communityJoin === 'existing' ? (
                <View style={styles.sectionLast}>
                  <Text style={[styles.fieldHint, live.fieldHint]}>{handleLine}</Text>
                </View>
              ) : (
                <>
                  <View style={styles.section} onLayout={markY('handle')}>
                    <Text style={[styles.fieldLabel, live.fieldLabel]}>Username</Text>
                    <TextField
                      ref={communityHandleRef}
                      value={communityHandle}
                      onChangeText={(v) => setCommunityHandle(v.replace(/\s/g, '').toLowerCase())}
                      autoCapitalize="none"
                      autoCorrect={false}
                      accessibilityLabel="Username"
                      error={errors5.handle}
                    />
                    {/* TextField renders the gap line itself from `error`
                        (the step 2 convention): only the live line here. */}
                    <Text style={[styles.fieldHint, live.fieldHint, { color: handleTone }]}>{handleLine}</Text>
                  </View>
                  <View style={styles.sectionLast} onLayout={markY('name')}>
                    <Text style={[styles.fieldLabel, live.fieldLabel]}>Name</Text>
                    <TextField
                      ref={communityNameRef}
                      value={communityDisplayName}
                      onChangeText={(v) => setCommunityDisplayName(v.slice(0, DISPLAY_NAME_MAX))}
                      accessibilityLabel="Display name"
                      error={errors5.name}
                    />
                  </View>
                </>
              )}
            </QuestionGroup>
            </View>

            {communityJoin === 'existing' ? null : (
              <>
                <PrivacyReceipt />
                {/* Founder order 2026-09-22: "Share what I did" is on by
                    default, so the step says exactly what that means
                    before the one button that creates the profile. */}
                <Text style={[styles.fieldHint, live.fieldHint]}>
                  Finished workouts are not posted on their own. When you post a workout yourself, it can show exercises, sets, the total lifted and any PRs, and you choose who sees it.
                </Text>
                <View style={[styles.rulesCard, live.rulesCard]}>
                  <Text style={[styles.fieldLabel, live.fieldLabel]}>Four rules</Text>
                  {COMMUNITY_RULES_SUMMARY.map((line) => (
                    <Text key={line} style={[styles.ruleLine, live.ruleLine]}>{line}</Text>
                  ))}
                </View>
                <Button
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  trailingIcon="chevron-forward"
                  title="Community rules"
                  onPress={() => navigation.navigate('CommunityRules')}
                  accessibilityLabel="Read the Community rules"
                />
              </>
            )}

            {communityJoin === 'existing' ? (
              <StepContinue title="Continue" onPress={() => advanceFrom5('continue')} />
            ) : (
              <>
                <StepContinue
                  title="Join Community"
                  loading={joinHeldForCheck}
                  onPress={() => advanceFrom5('join')}
                />
                <View style={styles.secondaryAction}>
                  {/* NOT "Not now": that phrase is reserved on this screen by
                      the R8-3/R9 guard for the button that DECLINES a
                      capability change (HowYouTrainScreen.capabilityFlows.
                      guard.test.js). The wizard's own skip word, as on the
                      injuries step; the gym and name are kept for the Join
                      screen either way. */}
                  <Button
                    title="Skip for now"
                    variant="secondary"
                    onPress={() => advanceFrom5('later')}
                    accessibilityLabel="Skip for now"
                  />
                </View>
              </>
            )}
            <FinishLater onPress={coachingMode ? finishCoachingLater : finishLater} />
          </ScrollView>
        </KeyboardAvoid>
        <GymDetailSheet
          visible={!!pendingGym}
          venue={pendingGym}
          onClose={() => setPendingGym(null)}
          onConfirm={(venue) => {
            setGymVenue({
              id: venue.id,
              display_name: venue.display_name ?? venue.name ?? '',
              town: venue.town ?? null,
              outward: venue.outward ?? null,
              brand: venue.brand ?? null,
            });
            setGymChoice('picked');
            setPendingGym(null);
          }}
        />
      </SafeAreaView>
    );
  }

  // ── Step 6, Injuries and limitations (CC28, section 11.2) ───────────────────
  // OPTIONAL, one-tap skippable, skip is first-class. The full add flow
  // (consent moment, functional cards, durability, readback) is the shared
  // Injuries and limitations surface, so the two entry points can never drift.

  if (step === 6) {
    return (
      <SafeAreaView key="step-6" style={[styles.safe, live.safe]}>
        <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
          <ProOnboardingHeader
            step={step} skipGym={headerSkipGym} coaching={coachingMode}
            title="Anything Volyume should build your training around?"
            sub="If you have an injury, pain, a long-term health condition or a disability, set it up now and every plan starts compatible. Plenty of people train seated, one-sided or without overhead work. If not, skip straight past."
            onBack={goBack}
          />

          {/* D152 / certification finding A-1: there used to be TWO skip
              buttons here, "Nothing in particular" and "Later, from
              Settings", running the identical handler. Nothing recorded a
              "later" and nothing ever followed up, so the second button
              promised a reminder that did not exist. One honest skip now,
              with the caption saying where the door actually is. */}
          <QuestionGroup icon="body-outline">
            {capabilityRecorded ? (
              <>
                <View style={styles.section}>
                  <StepContinue title="Continue" onPress={advanceFrom6} />
                </View>
                <View style={styles.sectionLast}>
                  <Button
                    title="Yes, set that up"
                    variant="secondary"
                    onPress={() => navigation.navigate('HowYouTrain')}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.section}>
                  <StepContinue
                    title="Yes, set that up"
                    trailingIcon={null}
                    onPress={() => navigation.navigate('HowYouTrain')}
                  />
                </View>
                <View style={styles.sectionLast}>
                  {/* NOT "Not now": that phrase is reserved by the R8-3/R9
                      guard for the button that actually DECLINES a capability
                      change (HowYouTrainScreen.capabilityFlows.guard.test.js).
                      This one writes nothing, so it says what it does. */}
                  <Button
                    title="Skip for now"
                    variant="secondary"
                    onPress={advanceFrom6}
                  />
                </View>
              </>
            )}
          </QuestionGroup>

          <Text style={[styles.fieldHint, live.fieldHint]}>
            You can add this any time under Injuries and limitations, in the Coach tab or Settings.
          </Text>
          <FinishLater onPress={coachingMode ? finishCoachingLater : finishLater} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Step 7, Goal ────────────────────────────────────────────────────────────

  if (step === 7) {
    const goalOptions = PHYSIQUE_GOALS.map(g => ({ value: g.value, label: g.label, sub: g.subtitle }));
    const errors7 = attempted7 ? validateStep7() : {};
    // F3-8: the defaults the closed section stands for, in plain words (no figures).
    const fineTuneDefaults = [
      trainingGoal && trainingGoal !== 'general' ? `Competing in ${GOAL_LABELS[trainingGoal] ?? 'a category'}` : 'Not competing',
      GOALS_WITH_WEAK_POINTS.includes(trainingGoal)
        ? (planWeakPoints.length > 0 ? `${planWeakPoints.length} muscle${planWeakPoints.length === 1 ? '' : 's'} to bring up` : 'no muscles to bring up')
        : null,
      `${String(PROTEIN_APPROACHES[proteinApproach]?.label ?? 'standard').toLowerCase()} protein`,
    ].filter(Boolean).join(', ');

    // A3 (audit 04 §4): preview and final save share the canonical resolver.
    // The preview is read-only and never creates a revalidation marker.

    return (
      <SafeAreaView key="step-7-goal" style={[styles.safe, live.safe]}>
        <KeyboardAvoid style={{ flex: 1 }}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Set your training focus"
              sub="Your goal sets the calorie direction, training bias and nutrition target."
              onBack={goBack}
            />

            {/* Primary question, single source of truth for what the
                current block is doing. Drives calories, plan structure,
                weak-point spec, and strength-size emphasis. */}
            <QuestionGroup
              icon="flag-outline"
              // C5-P36-01 (D96): the header sub above is the single carrier.
              // The optional-refinements point is already made by the fields
              // themselves, each of which is labelled optional.
              // RC-7 (D96, Review C): single-group step, so no group title.
            >
              <View style={styles.dropdownSection} onLayout={markY('phase')}>
                <Dropdown
                  label="What are you focused on right now?"
                  hint="This drives your calorie target and how your plan is built."
                  tip={GLOSSARY.phase}
                  value={trainingPhase}
                  options={phasesOffered().map(p => ({ value: p.value, label: p.label, sub: p.detail }))}
                  onChange={setTrainingPhase}
                  placeholder="Choose your focus"
                  error={errors7.phase}
                />
              </View>

              {/* Founder ruling 2026-10-19: a not-competing person picks a
                  training style (required, nothing pre-selected). Each card's
                  muscle map is filled from the rulebook's own tiers. Hidden
                  for a competing category, which ignores it. */}
              {archetypeApplies(trainingGoal) ? (
                <View style={styles.section} onLayout={markY('archetype')}>
                  <Text style={[styles.wpLabel, live.wpLabel]}>Your training style</Text>
                  <Text style={[styles.wpHint, live.wpHint]}>
                    How your plan shares out its work. The muscle map shows where the extra work goes. You can change it later.
                  </Text>
                  <ArchetypePicker
                    value={trainingArchetype}
                    onChange={(v) => { haptics.selection(); trackNow('archetype_chosen', { archetype: v, surface: 'onboarding' }); setTrainingArchetype(v); }}
                    error={errors7.archetype}
                  />
                </View>
              ) : null}

              {/* F3-8 (N-036, 2026-12-20): everything optional is one closed section. The required
                  questions (the focus above and, for a person not competing, the training style) stay
                  outside it, exactly as before. Opening it shows today's controls, in their order, with
                  their defaults and handlers untouched. */}
              <View style={styles.sectionLast}>
                <CollapsibleSection
                  first
                  title="Fine-tune (optional)"
                  open={fineTuneOpen}
                  onToggle={() => { haptics.selection(); setFineTuneOpen((v) => !v); }}
                >
              {/* Secondary, optional, only matters for competitive lifters
                  chasing a specific physique category. Defaults to 'general'
                  (balanced volume) for everyone else. */}
              <View style={styles.dropdownSection}>
                <Dropdown
                  label="Competing in a category? (optional)"
                  hint="Only if you are chasing a competitive physique. It biases the plan towards the muscles that category is judged on."
                  tip={GLOSSARY.division}
                  value={trainingGoal}
                  options={goalOptions}
                  onChange={changeGoal}
                  placeholder="Not competing, General"
                />
              </View>

              {/* Weak points, division-scoped. The options shown are the ones
                  this division is judged on (or commonly brings up). Picking none
                  is fine, it just means a balanced plan. */}
              {GOALS_WITH_WEAK_POINTS.includes(trainingGoal) && (
                <View style={styles.wpSection}>
                  <Text style={[styles.wpLabel, live.wpLabel]}>
                    Anything to bring up? <Text style={[styles.wpOptional, live.wpOptional]}>(optional, up to 3)</Text>
                  </Text>
                  <Text style={[styles.wpHint, live.wpHint]}>
                    Pick one to three muscles you want to bring up. Not sure? Leave it blank for a balanced plan.
                  </Text>
                  <ChipRow
                    multi
                    columns={2}
                    accessibilityLabel="Muscles to bring up"
                    options={weakPointSetForGoal(trainingGoal).map(muscle => ({ value: muscle, label: weakPointChipLabel(muscle), accessibilityLabel: muscle }))}
                    value={planWeakPoints}
                    onChange={toggleWeakPoint}
                  />
                </View>
              )}

              <View style={styles.sectionLast}>
              <Press
                style={styles.proteinHead}
                onPress={() => setProteinOpen(v => !v)}
                accessibilityState={{ expanded: proteinOpen }}
                label={`Protein target, ${PROTEIN_APPROACHES[proteinApproach]?.label}. Tap to change.`}
              >
                <View style={styles.proteinCopy}>
                  <View style={styles.measuredRow}>
                    <Text style={[styles.fieldLabel, live.fieldLabel, styles.labelRowText]}>Protein target</Text>
                    {/* U-E-1: gloss the Standard/Optimised/Advanced protein tiers. */}
                    <InfoTooltip text={GLOSSARY.proteinTier} />
                  </View>
                  <Text style={[styles.fieldHint, live.fieldHint]}>
                    {PROTEIN_APPROACHES[proteinApproach]?.label}{DOT_JOIN}{keepRangeUnbroken(PROTEIN_APPROACHES[proteinApproach]?.range)}. Set for you, tap to change.
                  </Text>
                </View>
                <Icon name={proteinOpen ? 'chevron-up' : 'chevron-down'} role="row" color={t.colors.textMuted} />
              </Press>

              {proteinOpen && (
                <View style={styles.proteinOptions} accessibilityRole="radiogroup" accessibilityLabel="Protein target">
                  {['standard', 'optimised', 'advanced'].map(key => {
                    const opt = PROTEIN_APPROACHES[key];
                    const active = proteinApproach === key;
                    const recommended = key === suggestedApproach;
                    return (
                      <ChoiceRow
                        key={key}
                        active={active}
                        onPress={() => setProteinOverride(key)}
                        accessibilityState={{ selected: active }}
                        label={`${opt.label}, ${opt.range}${recommended ? ', recommended' : ''}`}
                      >
                        <View style={styles.proteinOptTop}>
                          <Text style={[styles.proteinOptLabel, live.proteinOptLabel]}>{opt.label}</Text>
                          <Text style={[styles.proteinOptRange, live.proteinOptRange]}>{keepRangeUnbroken(opt.range)}</Text>
                          {recommended ? <Text style={[styles.recNote, live.recNote]}>Recommended</Text> : null}
                        </View>
                        <Text style={[styles.proteinOptDesc, live.proteinOptDesc]}>{PROTEIN_SHORT[key]}</Text>
                      </ChoiceRow>
                    );
                  })}
                </View>
              )}
              </View>
                </CollapsibleSection>
                {!fineTuneOpen ? (
                  <Type role="detail" tone="muted" testID="fine-tune-defaults">{fineTuneDefaults}</Type>
                ) : null}
              </View>
            </QuestionGroup>

            {errors7.phase || errors7.archetype ? (
              <Text style={[styles.continueHint, live.continueHint]}>
                {`Still needed: ${[errors7.phase ? 'your focus' : null, errors7.archetype ? 'your training style' : null].filter(Boolean).join(' and ')}.`}
              </Text>
            ) : null}

            <StepContinue title="Continue" onPress={advanceFrom7} />
            <FinishLater onPress={coachingMode ? finishCoachingLater : finishLater} />
          </ScrollView>
        </KeyboardAvoid>
      </SafeAreaView>
    );
  }

  // ── Step 8, Reminders ──────────────────────────────────────────────────────

  if (step === 8) {

    // ── Plan fit ────────────────────────────────────────────────────────────
    // Shown only when the athlete's schedule cannot carry the plan we would
    // build for them, and only once. Everything on it is calculated from
    // their own answers by the real generator; nothing here is a rule of
    // thumb, and no length is called optimal, because no length is.
    if (fitReview) {
      const keep = keepChoiceCopy(fitReview);
      // D222 phase 6 (R65): with the structure engine, a refused week names
      // the day count that builds, more or fewer, and cannot be kept as it is.
      const moreSessions = (fitReview.alternatives ?? [])
        .find(a => a.kind === 'more_sessions' || a.kind === 'fewer_sessions');
      const refusalText = typeof fitReview.refusal?.text === 'string' ? fitReview.refusal.text : null;
      // A refused week is said in the engine's own words (structure/messages.js).
      const copy = refusalText
        ? { ...fitCopy(fitReview.state, fitReview), body: refusalText }
        : fitCopy(fitReview.state, fitReview);
      const moreCopy = moreSessions ? alternativeCopy(moreSessions) : null;
      // D222 phase 7 (R83): the engine's focus questions, each sentence with
      // its choices beside it (never a "Choose ..." without a control).
      const focusAsked = Array.isArray(fitReview.focusQuestions) && fitReview.focusQuestions.length > 0;
      const focusLines = focusAsked
        ? (fitReview.messages ?? []).filter((m) => /focus/i.test(m) && /Choose /.test(m))
        : [];
      const focusOptions = focusAsked
        ? (fitReview.options ?? []).filter((o) => o.kind === 'drop_focus' || (o.kind === 'days' && fitReview.focusQuestions.some((f) => f.moreDays === o.change?.daysPerWeek)))
        : [];

      return (
        <SafeAreaView key="step-8-fit" style={[styles.safe, live.safe]}>
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
            <ProOnboardingHeader
              step={step} skipGym={headerSkipGym} coaching={coachingMode}
              title="Plan fit"
              stepLabel="Plan fit"
              sub="Here is how your week looks against the plan your coach would build for you."
              onBack={() => setFitReview(null)}
            />

            <View style={[styles.coachCard, live.coachCard]}>
              <View style={styles.coachCardHead}>
                <Icon name="time-outline" role="row" color={t.colors.textMuted} />
                <Text style={[styles.coachCardTitle, live.coachCardTitle]}>{copy.title}</Text>
              </View>
              <Text style={[styles.coachCardBody, live.coachCardBody]}>{copy.body}</Text>
            </View>

            {/* C16 DIVISION (completion pass): if this schedule cannot carry
                the shaping work the athlete's category is judged on, that is
                part of the fit answer and is said here rather than left for
                them to discover in the plan. */}
            {coverageCopy(fitReview) ? (
              <Text style={[styles.continueHint, live.continueHint]}>{coverageCopy(fitReview)}</Text>
            ) : null}

            <View style={styles.section}>
              <Text style={[styles.fieldLabel, live.fieldLabel]}>Workout length</Text>
              <Text style={[styles.fieldHint, live.fieldHint]}>
                These are worked out from your own plan, so they will not match someone else's.
              </Text>
              <View style={styles.proteinOptions}>
                {(fitReview.durations ?? []).map((d) => {
                  const active = d.minutes === fitReview.sessionLengthMinutes;
                  return (
                    <ChoiceRow
                      key={d.minutes}
                      active={active}
                      onPress={() => chooseDuration(d.minutes)}
                      disabled={fitBusy}
                      accessibilityState={{ checked: active, disabled: fitBusy }}
                      label={`${d.minutes} minute workouts, ${d.label}`}
                    >
                      <View style={styles.proteinOptTop}>
                        <Text style={[styles.proteinOptLabel, live.proteinOptLabel]}>{d.minutes} min</Text>
                        {d.label ? <Text style={[styles.recNote, live.recNote]}>{d.label}</Text> : null}
                      </View>
                    </ChoiceRow>
                  );
                })}
              </View>
            </View>

            {/* An extra training day is offered as an OPTION and never taken
                on the athlete's behalf. Only shown when it would genuinely
                help, because it was calculated, not assumed. */}
            {moreCopy ? (
              <View style={styles.section}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Another option</Text>
                <ChoiceRow
                  accessibilityRole="button"
                  onPress={() => acceptFit(moreSessions)}
                  disabled={fitBusy}
                  trailing={<Icon name="chevron" role="inline" color={t.colors.textMuted} />}
                  label={`${moreCopy.label}. ${moreCopy.detail}`}
                >
                  <Text style={[styles.proteinOptLabel, live.proteinOptLabel]}>{moreCopy.label}</Text>
                  <Text style={[styles.proteinOptDesc, live.proteinOptDesc]}>{moreCopy.detail}</Text>
                </ChoiceRow>
              </View>
            ) : null}

            {focusOptions.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>Your focus</Text>
                {focusLines.map((line, i) => (
                  <Text key={`focus-line-${i}`} style={[styles.fieldHint, live.fieldHint]}>{line}</Text>
                ))}
                {focusOptions.map((option) => (
                  <ChoiceRow
                    key={option.key ?? option.label}
                    accessibilityRole="button"
                    onPress={() => chooseFocusOption(option)}
                    disabled={fitBusy}
                    trailing={<Icon name="chevron" role="inline" color={t.colors.textMuted} />}
                    label={option.label}
                  >
                    <Text style={[styles.proteinOptLabel, live.proteinOptLabel]}>{option.label}</Text>
                  </ChoiceRow>
                ))}
              </View>
            ) : null}

            {/* D228 item 5: the rest of the way out of a refused week. Days
                and length have their own rows above; "Build it yourself" is
                not offered here (the plan builder is not part of setup). */}
            {refusalText ? (
              <View style={styles.section}>
                <Text style={[styles.fieldLabel, live.fieldLabel]}>More ways forward</Text>
                {refusalNextSteps(fitReview.refusal, { avoidedCount: fitAvoidedCount })
                  .filter((st) => st.key === 'equipment' || st.key === 'avoided')
                  .map((st) => (
                    <ChoiceRow
                      key={st.key}
                      accessibilityRole="button"
                      onPress={() => {
                        if (st.key === 'equipment') { setFitReview(null); setStep(4); } else { navigation.navigate('AvoidedMovements'); }
                      }}
                      disabled={fitBusy}
                      trailing={<Icon name="chevron" role="inline" color={t.colors.textMuted} />}
                      label={`${st.label}. ${st.detail}`}
                    >
                      <Text style={[styles.proteinOptLabel, live.proteinOptLabel]}>{st.label}</Text>
                      <Text style={[styles.proteinOptDesc, live.proteinOptDesc]}>{st.detail}</Text>
                    </ChoiceRow>
                  ))}
              </View>
            ) : null}

            {refusalText ? null : (
              <>
                <Text style={[styles.continueHint, live.continueHint]}>{keep.detail}</Text>
                <StepContinue
                  title={`Build my plan: ${keep.label}`}
                  onPress={fitBusy ? undefined : () => acceptFit(null)}
                  loading={fitBusy}
                  accessibilityLabel={`Build my plan, ${keep.label}`}
                />
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }

    // COMP-013: the staged setup sequence replaces the dead
    // button spinner. Same header furniture (brand row + a now-full progress
    // bar), no new route, so a failure can fall back to the form below.
    if (sequenceActive) {
      const lines = sequenceStages();
      const stateFor = (i) => (i < sequenceStage - 1 ? 'done' : i === sequenceStage - 1 ? 'current' : 'upcoming');
      const planLine1 = [payoff?.goalLabel, payoff?.phaseLabel].filter(Boolean).join(' · ');
      const planLine2 = [payoff?.splitName, payoff?.days ? `${payoff.days} days` : null].filter(Boolean).join(' · ');
      const planLine3 = payoff ? `${payoff.buildWeeks} weeks of building, then 1 recovery week` : '';
      return (
        <SafeAreaView key="step-8-building" style={[styles.safe, live.safe]}>
          <View style={styles.seqScroll}>
            <Animated.View style={[styles.seqWrap, { opacity: sequenceFade }]}>
              <View style={styles.brandRow}>
                <VolyumeIcon size={22} />
              </View>
              <View style={[styles.progressTrack, live.progressTrack]}>
                <View style={[styles.progressFill, live.progressFill, { width: '100%' }]} />
              </View>
              {/* D147: one card, one size. The stage content is in flow and
                  complete from the first frame; the payoff is laid out
                  underneath at zero opacity and measured, so the card
                  reserves the taller of the two before anything is seen. */}
              <View style={[styles.seqPanel, live.seqPanel, payoffH ? { minHeight: payoffH + spacing.lg * 2 } : null]}>
                <Animated.View
                  style={{ opacity: stageContentOpacity }}
                  pointerEvents={payoffShown ? 'none' : 'auto'}
                  importantForAccessibility={payoffShown ? 'no-hide-descendants' : 'auto'}
                >
                  <Text style={[styles.seqHeading, live.seqHeading]}>Building your first plan</Text>
                  <Text style={[styles.seqSub, live.seqSub]}>
                    Using your goal, schedule and training setup to build your starting plan.
                  </Text>
                  <View style={styles.seqList} accessibilityLiveRegion="polite">
                    {lines.map((line, i) => (
                      <StageRow key={i} label={line} state={stateFor(i)} reduceMotion={reduceMotion} t={t} live={live} />
                    ))}
                  </View>
                </Animated.View>

                <Animated.View
                  style={[styles.seqPayoff, { opacity: payoffOpacity }]}
                  pointerEvents={payoffShown ? 'auto' : 'none'}
                  importantForAccessibility={payoffShown ? 'auto' : 'no-hide-descendants'}
                  onLayout={(e) => setPayoffH(Math.round(e.nativeEvent.layout.height))}
                >
                  <View style={styles.seqEyebrowRow}>
                    <Icon name="checkmark-circle" role="inline" color={t.colors.textPrimary} />
                    <Text style={[styles.seqEyebrow, live.seqEyebrow]}>Plan ready</Text>
                  </View>
                  <Text style={[styles.seqHeading, live.seqHeading]} accessibilityRole="header">Your plan is ready</Text>
                  {/* Founder device report 2026-09-07: planLine1 joins
                      the competition status and the goal+phase label
                      ("Not competing · Build muscle (lean gain)"), which
                      ellipsised mid-word at 1 line on longer combinations.
                      Raised to 2; the card's height is measured after
                      layout (onLayout above), so a taller line costs
                      nothing. */}
                  <View style={styles.seqPlanLines}>
                    {planLine1 ? <Text style={[styles.seqPlanLine, live.seqPlanLine]} numberOfLines={2}>{planLine1}</Text> : null}
                    {planLine2 ? <Text style={[styles.seqPlanLine, live.seqPlanLine]} numberOfLines={2}>{planLine2}</Text> : null}
                    {planLine3 ? <Text style={[styles.seqPlanLine, live.seqPlanLine]} numberOfLines={1}>{planLine3}</Text> : null}
                  </View>
                  {payoffNotes.map((note, i) => (
                    <Text key={`payoff-note-${i}`} style={[styles.seqSub, live.seqSub]}>{note}</Text>
                  ))}
                  <Text style={[styles.seqSub, live.seqSub]}>Your targets and weekly check-in are ready too.</Text>
                  <View style={styles.seqPayoffCta}>
                    <StepContinue title="See my plan" onPress={seePlan} />
                  </View>
                </Animated.View>
              </View>
            </Animated.View>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView key="step-8" style={[styles.safe, live.safe]}>
        <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, live.scroll]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}>
          <ProOnboardingHeader
            step={step} skipGym={headerSkipGym} coaching={coachingMode}
            title="Your reminders"
            // C5-P36-02 (D96): this screen stated one idea four times in a
            // single scroll; the volume clause was deleted from this sub.
            // D228 Q5-A: the recovery question that owned the volume hint and
            // tooltip is gone from onboarding, and with it the word
            // "Recovery" in this title, which named a question that is no
            // longer here. The coach card, the reminder copy and the
            // write-before-prompt reminder ordering are unchanged.
            sub="Reminders keep coaching consistent."
            onBack={goBack}
          />

          <View style={[styles.coachCard, live.coachCard]}>
            <View style={styles.coachCardHead}>
              <Icon name="git-branch-outline" role="row" color={t.colors.textMuted} />
              <Text style={[styles.coachCardTitle, live.coachCardTitle]}>How your coaching works</Text>
            </View>
            <Text style={[styles.coachCardBody, live.coachCardBody]}>
              Volyume uses your morning weigh-ins and weekly check-in to shape coaching. Food logging helps refine it, and the app stays cautious when data is missing.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={[styles.fieldLabel, live.fieldLabel]}>Coaching reminders</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Would you like reminders?">
              {[
                { value: true, label: 'Yes, remind me' },
                { value: false, label: 'No reminders' },
              ].map((o) => (
                <Chip
                  key={o.label}
                  label={o.label}
                  selected={remindersWanted === o.value}
                  onPress={() => { haptics.selection(); setRemindersWanted(o.value); }}
                  accessibilityRole="radio"
                  accessibilityLabel={o.label}
                  style={styles.planChoiceRow}
                />
              ))}
            </View>
            {/* C5-P27-02 (D96): the tap that leaves this step reads as
                "finish setup", and nothing said the phone was about to ask
                for notification permission. One clause, so the OS dialog
                arrives as the expected consequence of a choice already
                explained above it. */}
            {weightOfferAllowed && remindersWanted !== false ? (
              <Text style={[styles.fieldHint, live.fieldHint]}>Pick a morning time and weekly check-in day. If you say yes, your phone will ask to allow notifications when you continue. Change them any time in your coaching reminder settings.</Text>
            ) : (
              <Text style={[styles.fieldHint, live.fieldHint]}>Pick a weekly check-in day. If you say yes, your phone will ask to allow notifications when you continue. Change it any time in your coaching reminder settings.</Text>
            )}

            {weightOfferAllowed && remindersWanted !== false ? (
            <View style={[styles.notifSection, live.notifSection]}>
              <View style={styles.notifHeader}>
                <Icon name="scale-outline" role="row" color={t.colors.textMuted} />
                <View style={styles.notifCopy}>
                  <Text style={[styles.notifTitle, live.notifTitle]}>Morning weight reminder</Text>
                  {/* C5-P28-03 (D96): a second daily weight prompt (19:30) is
                      laid alongside this one and was named on no screen the
                      user could reach. It is named here, where the morning
                      prompt is chosen. Nothing about what is scheduled
                      changes. */}
                  <Text style={[styles.notifSub, live.notifSub]}>
                    A quick morning weigh-in gives a cleaner trend than occasional scale checks. If the morning gets away from you, a quiet backstop at 7.30 pm offers one more chance that day.
                  </Text>
                  {/* F-144: the reminders are optional now, so the old
                      "Part of your coaching" line (FR-4/D7) is gone. */}
                </View>
              </View>

              <View style={styles.timeRow}>
                <Text style={[styles.timeLabel, live.timeLabel]}>Remind me at</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel="Morning weight reminder time">
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.hourScroll}
                  contentContainerStyle={styles.hourScrollContent}
                >
                  {HOURS.map(h => (
                    <Chip
                      key={h}
                      label={fmt12(h)}
                      selected={morningHour === h}
                      onPress={() => setMorningHour(h)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Remind me at ${fmt12(h)}`}
                    />
                  ))}
                </ScrollView>
                </View>
              </View>
              {/* C5-P28-01 (D96): the effective time, not just the picked one. */}
              {morningShift.shifted ? (
                <Text style={[styles.notifSub, live.notifSub]}>
                  Quiet hours currently run to {fmt12(morningShift.hour)}, so this reminder will arrive then. You can change quiet hours in Settings, Notifications.
                </Text>
              ) : null}
            </View>
            ) : null}

            <View style={[styles.notifSection, live.notifSection]}>
              <View style={styles.notifHeader}>
                <Icon name="calendar-outline" role="row" color={t.colors.textMuted} />
                <View style={styles.notifCopy}>
                  <Text style={[styles.notifTitle, live.notifTitle]}>{holdHyphens('Weekly check-in reminder')}</Text>
                  <Text style={[styles.notifSub, live.notifSub]}>
                    Pick the day you are most likely to review training, food and recovery honestly.
                  </Text>
                </View>
              </View>

              <View style={styles.timeRow}>
                <Text style={[styles.timeLabel, live.timeLabel]}>Check in on</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel="Weekly check-in day">
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.hourScroll}
                  contentContainerStyle={styles.hourScrollContent}
                >
                  {DAYS.map((d, i) => (
                    <Chip
                      key={d}
                      label={d.slice(0, 3)}
                      selected={checkinDay === i}
                      onPress={() => setCheckinDay(i)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Check in on ${d}`}
                    />
                  ))}
                </ScrollView>
                </View>
              </View>
            </View>
          </View>

          {/* Coaching mode (founder brief 2026-10-19): keep the plan the
              person already trains on, or build a new one from these answers.
              An explicit answer; nothing is pre-selected. */}
          {coachingMode ? (
            <View style={styles.section}>
              <Text style={[styles.wpLabel, live.wpLabel]}>Your plan</Text>
              {[
                { value: 'keep', label: 'Keep my current plan and turn on weekly coaching around it' },
                { value: 'rebuild', label: 'Build a new plan from my details' },
              ].map((o) => (
                <Chip
                  key={o.value}
                  label={o.label}
                  selected={planChoice === o.value}
                  onPress={() => { haptics.selection(); setPlanChoice(o.value); }}
                  accessibilityRole="radio"
                  accessibilityLabel={o.label}
                  style={styles.planChoiceRow}
                />
              ))}
              {planChoiceAttempted && !planChoice ? (
                <Text style={[styles.continueHint, live.continueHint]}>Still needed: keep your plan or build a new one.</Text>
              ) : null}
            </View>
          ) : null}

          {reminderChoicesAttempted && Object.keys(validateReminderChoices()).length ? (
            <Text style={[styles.continueHint, live.continueHint]}>
              {`Still needed: ${[validateReminderChoices().hour ? 'a morning reminder time' : null, validateReminderChoices().day ? 'a check-in day' : null].filter(Boolean).join(' and ')}.`}
            </Text>
          ) : null}

          {/* A busy Continue shows the spinner (`loading`), which also stops it
              being pressed twice; `onPress` is withheld while busy as well. */}
          <StepContinue
            title="Continue"
            onPress={!busy && !fitBusy ? advanceFrom8 : undefined}
            loading={busy || fitBusy}
          />
          <FinishLater onPress={coachingMode ? finishCoachingLater : finishLater} />
        </ScrollView>
        {coachingMode ? (
          <PlanPreviewSheet
            userId={user?.id ?? null}
            source="goal"
            visible={!!planPreview}
            preview={planPreview?.preview ?? null}
            currentPlanName={planPreview?.preview?.currentPlanName ?? null}
            otherPlansCount={planPreview?.otherPlansCount ?? 0}
            confirmLabel="Confirm and rebuild"
            onConfirm={() => planPreviewResolveRef.current?.(true)}
            onClose={() => { if (!planCommitting) planPreviewResolveRef.current?.(false); }}
            busy={planCommitting}
          />
        ) : null}
      </SafeAreaView>
    );
  }

  return null;
}

// Spacing, on the scale only (0 1 2 4 6 8 12 16 24 32 48): ONE value from a label
// (or its hint) to its field, `spacing.sm`; ONE value between fields,
// `spacing.xl` (F-034). Type and colour live in buildLiveStyles below, read from
// the design roles, so nothing here names a size, a weight or a colour. A group,
// a card and the build card are the borderless grey panel; the only boxed edges
// left are the ones the shared parts draw (inputs, the selected option).
const styles = StyleSheet.create({
  planChoiceRow: { alignSelf: 'stretch', marginTop: spacing.xs },
  safe: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxxl },

  // Header
  headerBlock: { marginBottom: spacing.lg },
  brandRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    marginBottom: spacing.md,
  },
  progressTrack: {
    height: 3, borderRadius: radius.hair,
    overflow: 'hidden', marginBottom: spacing.sm,
  },
  progressFill: { height: '100%', borderRadius: radius.hair },

  stepCount: { marginBottom: spacing.xs },
  stepTitle: { marginBottom: spacing.sm },
  stepSub: {},
  stepMeta: { marginTop: spacing.sm },

  // COMP-013 plan setup sequence (replaces the step-5 button spinner).
  seqScroll: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  seqWrap: { width: '100%', gap: spacing.lg },
  // D147: a grey panel with no edge; its size is fixed from the first frame
  // (see the render note).
  seqPanel: {
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    padding: spacing.lg,
  },
  seqHeading: { marginBottom: spacing.xs },
  seqSub: {},
  seqList: { gap: spacing.xs, marginTop: spacing.lg },
  seqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 34,
  },
  seqIcon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  seqIconCentre: { alignItems: 'center', justifyContent: 'center' },
  seqDot: { width: 8, height: 8, borderRadius: circle(8) },
  seqLine: { flex: 1 },
  // The payoff sits under the stage content at zero opacity until it is
  // revealed, inside the same padding, so it can never change the card.
  seqPayoff: {
    position: 'absolute', left: spacing.lg, right: spacing.lg, top: spacing.lg,
  },
  seqEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  seqEyebrow: {},
  seqPlanLines: { gap: spacing.xxs, marginTop: spacing.sm, marginBottom: spacing.md },
  seqPlanLine: {},
  seqPayoffCta: { marginTop: spacing.lg },

  // Back affordance, inline at the left of the brand row so it reads as part of
  // the header chrome instead of floating above the logo. Negative left margin
  // pulls the chevron to the content edge so it lines up with the page padding.
  brandBack: { marginLeft: -spacing.xs, marginRight: spacing.xxs },

  // Sections / inputs
  section: { marginBottom: spacing.xl },
  sectionLast: { marginBottom: 0 },
  // Audit #104: a Dropdown already carries its own 24 below, so the section
  // round it adds none (it used to stack to a 48 to 50 px gap between fields).
  dropdownSection: {},
  // Step 5, Your gym (CR-15): the picked-gym row, the four-rules card and
  // the second action, all on theme tokens.
  gymRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  gymRowBody: { flex: 1, minWidth: 0 },
  gymRowName: {},
  rulesCard: {
    padding: spacing.md, borderRadius: radius.md, gap: spacing.xs,
    marginBottom: spacing.md,
  },
  ruleLine: {},
  secondaryAction: { marginTop: spacing.md },
  questionGroup: {
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  questionGroupHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  questionGroupCopy: { flex: 1, minWidth: 0 },
  questionGroupTitle: { marginBottom: spacing.xxs },
  questionGroupSub: {},
  continueHint: {
    textAlign: 'center',
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  fieldLabel: { marginBottom: spacing.sm },
  fieldHint: { marginBottom: spacing.sm },
  // A label with its info control beside it: the row carries the label-to-field
  // gap, so the text inside it carries none.
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, marginBottom: spacing.sm },
  labelRowText: { marginBottom: 0, flexShrink: 1 },
  // A3: provisional energy line under the focus dropdown (step 5).
  measuredRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  // Protein target collapsible (step 3). Collapsed by default, the header
  // shows the chosen tier; expanding reveals the three tiers to pick from.
  proteinHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  proteinCopy: { flex: 1, minWidth: 0 },
  proteinOptions: { marginTop: spacing.sm, gap: spacing.sm },
  // An option row: its box is the shared selected grammar, drawn by ChoiceRow.
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64 },
  choiceCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
  proteinOptTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  proteinOptLabel: {},
  proteinOptRange: {},
  proteinOptDesc: {},
  recNote: {},

  // Weak-point selector (step 3). Chip grid, division-scoped options.
  wpSection: { marginBottom: spacing.xl },
  wpLabel: { marginBottom: spacing.xs },
  wpOptional: {},
  wpHint: { marginBottom: spacing.sm },
  wpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },

  // D146: a unit picker sits above its inputs; paired inputs share the row
  // equally, whichever pair it is, so every box on the step is the same box.
  pairRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  pairHalf: { flex: 1 },
  pairFull: { flex: 1 },

  // Notifications
  notifSection: {
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    padding: spacing.lg, marginBottom: spacing.md,
  },
  notifHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  notifCopy: { flex: 1, minWidth: 0 },
  notifTitle: { marginBottom: spacing.xxs },
  notifSub: {},

  coachCard: {
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    padding: spacing.lg, marginBottom: spacing.xl,
  },
  coachCardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  coachCardTitle: {},
  coachCardBody: {},

  timeRow: { marginTop: spacing.md },
  timeLabel: { marginBottom: spacing.sm },
  hourScroll: { flexGrow: 0 },
  hourScrollContent: { gap: spacing.xs, paddingRight: spacing.sm },

  // The one main action and the quiet one under it.
  cta: { marginBottom: spacing.md },
  finishLater: { marginBottom: spacing.md, alignItems: 'center' },
  finishLaterButton: { minHeight: touchTarget.minimum },
  oauthBusy: { alignItems: 'center', paddingVertical: spacing.lg },
});

// The type and colour of every style above, read from the live theme and the
// design roles (src/styles/designRole.js) so the screen carries no static
// island under a theme change and names no size or weight itself (F-327). The
// role carries its face, size and line height; only the colour is chosen here.
const role = (name, color) => StyleSheet.flatten(designRole(name, color).style);
function buildLiveStyles(t) {
  const c = t.colors;
  return {
    scroll: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: c.background },
    gymRowName: role('labelStrong', c.textPrimary),
    rulesCard: { backgroundColor: c.surface2 },
    ruleLine: role('detail', c.textSecondary),
    // Light (audit T-017): a 6 dp bar on the grey track step, the ink fill clear on it (dark keeps its 3 dp bar).
    progressTrack: { backgroundColor: c.border, ...(t.resolvedTheme === 'light' ? { height: spacing.xs2, backgroundColor: c.surface3 } : null) },
    progressFill: { backgroundColor: c.primary },
    stepCount: role('detail', c.textMuted),
    stepSub: role('sub', c.textSecondary),
    stepMeta: role('detail', c.textMuted),
    seqPanel: { backgroundColor: c.surface },
    seqHeading: role('section', c.textPrimary),
    seqSub: role('sub', c.textSecondary),
    seqLine: role('body', c.textPrimary),
    seqLineCurrent: role('labelStrong', c.textPrimary),
    seqDot: { backgroundColor: c.textMuted },
    seqEyebrow: role('eyebrow', c.textPrimary),
    seqPlanLine: role('body', c.textPrimary),
    questionGroup: { backgroundColor: c.surface },
    questionGroupTitle: role('labelStrong', c.textPrimary),
    questionGroupSub: role('detail', c.textSecondary),
    continueHint: role('detail', c.textSecondary),
    fieldLabel: role('label', c.textPrimary),
    fieldHint: role('detail', c.textMuted),
    proteinOptLabel: role('labelStrong', c.textPrimary),
    proteinOptRange: role('detail', c.textMuted),
    proteinOptDesc: role('detail', c.textSecondary),
    recNote: role('detail', c.textMuted),
    wpLabel: role('label', c.textPrimary),
    wpOptional: role('body', c.textMuted),
    wpHint: role('detail', c.textMuted),
    notifSection: { backgroundColor: c.surface },
    notifTitle: role('labelStrong', c.textPrimary),
    notifSub: role('detail', c.textMuted),
    coachCard: { backgroundColor: c.surface },
    coachCardTitle: role('labelStrong', c.textPrimary),
    coachCardBody: role('sub', c.textSecondary),
    timeLabel: role('detail', c.textMuted),
  };
}
