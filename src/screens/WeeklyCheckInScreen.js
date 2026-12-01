import { MIN_INTAKE_DAYS } from '../lib/coachContext';
import { useState, useEffect, useCallback, useRef } from 'react';
import { formatEnergy, energyUnitLabel } from '../lib/format';
import { appAlert } from '../components/AppAlert';
import { View, ScrollView, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { formatBodyWeightShort } from '../lib/units';
import { computeEWMA, getLatestEwma, getEwmaSevenDaysAgo } from '../lib/weeklyCoach';
import {
  saveWeeklyCheckin,
  getLatestCheckin,
  getMorningWeightsLast14Days,
  getWeeklySessionStats,
  getWeeklyPRCount,
  getWeeklyVolumeByMuscle,
  getNutritionTargets,
  getUserBodyProfile,
  getLatestCoachOutput,
} from '../lib/database';
// Integration wave (integration-plan.md §5): optional progress-scan evidence
// beside the week's data. Fail-closed via usePhotoSuppression(); never
// persisted; a skipped/absent scan never blocks or delays the check-in.
import usePhotoSuppression from '../hooks/usePhotoSuppression';
// D228 item 2, tier c: the one safety read. Under calm, an open flag, a failed
// read or the unknown state the calorie note drops its "against your target"
// judgement and the Nutrition summary row drops its verdict word; under an
// open flag, a failed read or the unknown state (NOT calm alone) the trend
// weight is dropped too, on the wizard step and on the Fast Check-In row.
import useSafetyState from '../hooks/useSafetyState';
import { withholdsWeightFigures } from '../lib/safetyState';
import { mayPromptWeightReminders } from '../lib/safetyState';
import { getProgressScanCoachSummary } from '../lib/progressScanStore';
import { resolveProgressScanCoachNote } from '../lib/progressScanCoachResolver';
import { composeScanEvidencePacket } from '../lib/progressScanCheckInEvidence';
import { recordScanClassification } from '../lib/progressScanClassificationHistory';
import { confidenceChipLabel } from '../lib/progressScanResultsContract';
import { localDayKey, localWeekStartMs, localWeekEndMs } from '../lib/dayKey';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import {
  formatWeekRange, hasLoggedToday, earliestWeightTs,
  deriveTrainingPerformance, deriveCalsAdherence, stripAutoNotes, PERF_VERDICT_TEXT,
} from '../lib/checkinDerive';
// M4: the submit haptic now rides the Button primitive's success beat
// (audit 03b §3.3b), so this screen no longer calls the vocabulary itself.
import Button from '../components/Button';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import BackHeader from '../components/BackHeader';
import Chip from '../components/Chip';
import TextField from '../components/TextField';
import { getRollupsForRange, getPlannedDaysInRange, confirmPlannedDay } from '../lib/food/db';
import { getCycleTracking, shouldShowCycleQuestion } from '../lib/cyclePrefs';
import { colors, fontSize, fontWeight, spacing, radius, type, withAlpha, circle, alpha, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { requestNotificationPermissions, getNotificationPermissionStatus, scheduleNextCheckinReminder, scheduleWeeklyCoachReady, scheduleMissedCheckinFollowups } from '../lib/notifications';
import { logError, logWarn } from '../lib/errorLog';
import { audit } from '../lib/observability';
import { useToast } from '../components/Toast';
import { SkeletonCard } from '../components/Skeleton';
// COMP-023: the first-check-in gate constants live in trialActivation.js as the
// single source of truth, so the day-3 unlock date this screen gates on and the
// date the trial moment promises can never drift apart.
import { FIRST_CHECKIN_MIN_DAYS, MIN_WEIGH_INS, firstReviewUnlockDate } from '../lib/trialActivation';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { trackNow } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
import { touchTarget } from '../styles/layout';
import useScreenReady from '../lib/telemetry/useScreenReady';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// --- Sub-components -----------------------------------------------------------

function StepBar({ current, total }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={styles.stepBar}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.stepDot,
            i < current && styles.stepDotDone,
            i === current && styles.stepDotActive,
            live.stepDot,
            i < current && live.stepDotDone,
            i === current && live.stepDotActive,
          ]}
        />
      ))}
    </View>
  );
}

function SectionLabel({ children, hint }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={styles.sectionLabelWrap}>
      <Text style={[styles.sectionLabel, live.sectionLabel]}>{children}</Text>
      {hint ? <Text style={[styles.sectionHint, live.sectionHint]}>{hint}</Text> : null}
    </View>
  );
}

function ChipRow({ options, selected, onSelect }) {
  const t = useTheme();
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const isSelected = selected === opt.value;
        // LOC-742 Step 8 (2b trace defect, `Yes yes` / `No no`): the number
        // line and "of 5" belong to the 1-to-5 scales only. A word-valued
        // answer (yes / no / untracked) drew its own stored key under the
        // word. On the redesigned path only the word is drawn and spoken.
        const wordOnly = t.redesign && typeof opt.value !== 'number';
        return (
          <Chip
            key={opt.value}
            // C5-P20-04 (D96): the word leads, the number follows. Leading
            // with the digit made the first check-in read as a clinical
            // intake form rather than coaching. The stored value is
            // unchanged, and the screen reader already spoke the word.
            label={wordOnly ? opt.label : `${opt.label}\n${opt.value}`}
            selected={isSelected}
            onPress={() => onSelect(isSelected ? null : opt.value)}
            accessibilityLabel={wordOnly ? opt.label : `${opt.label}, ${opt.value} of 5`}
            style={styles.ratingChip}
            labelStyle={styles.ratingChipLabel}
            numberOfLines={3}
          />
        );
      })}
    </View>
  );
}

function OptionRow({ options, selected, onSelect }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={styles.optionRow}>
      {options.map((opt) => {
        const isSelected = selected === opt.value;
        return (
          <Chip
            key={opt.value}
            label={opt.label}
            selected={isSelected}
            onPress={() => onSelect(isSelected ? null : opt.value)}
            accessibilityLabel={opt.label}
            style={styles.optionChip}
            labelStyle={[styles.optionChipLabel, live.optionChipLabel]}
            numberOfLines={2}
          />
        );
      })}
    </View>
  );
}

// Optional pre-check-in scan prompt (integration-plan.md §5). Quiet,
// dismissible, never blocking; "Not now" only sets component state, nothing
// persisted, no streaks, no guilt copy.
function ScanPromptCard({ onScan, onDismiss }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={[styles.scanPromptCard, live.scanPromptCard]}>
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <Text style={[styles.scanPromptTitle, live.scanPromptTitle]}>Add a progress scan first?</Text>
        <Text style={[styles.scanPromptBody, live.scanPromptBody]}>
          A recent scan gives this check-in extra information from your photos. It is optional and skipping it changes nothing.
        </Text>
        <View style={styles.scanPromptActions}>
          <TouchableOpacity onPress={onScan} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel="Do a scan">
            <Text style={[styles.scanPromptActionPrimary, live.scanPromptActionPrimary]}>Do a scan</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDismiss} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel="Not now">
            <Text style={[styles.scanPromptActionSecondary, live.scanPromptActionSecondary]}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// Accessibility label for the step-1 evidence block: plain-words status +
// confidence (integration-plan.md §5, "Accessibility").
function scanEvidenceAccessibilityLabel(packet) {
  const confidence = packet.status === 'valid' ? `, ${confidenceChipLabel(packet.confidenceTier)}` : '';
  return `Progress scan: ${packet.receipt.headline}${confidence}`;
}

const TOTAL_STEPS = 4;

// --- Main screen --------------------------------------------------------------

export default function WeeklyCheckInScreen({ navigation }) {
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): no weekly check-in until coaching is set up. The card replaces it,
  // returned after the last hook (see "Setup gate" below).
  const coachingSetUp = useCoachingSetUp();
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, bodyWeightUnits, energyUnit, scoffScore } = useAppStore(useShallow(s => ({
    user: s.user,
    // LOC-787: the screening score the weight-reminder prompt is gated on.
    scoffScore: s.userProfile?.scoffScore,
    bodyWeightUnits: s.bodyWeightUnits,
    // NU-6: kJ display preference, same read as the food-domain screens.
    energyUnit: s.accessibility?.energyUnit ?? 'kcal',
  })));
  const [nutritionTargets, setNutritionTargets] = useState(null);
  const [bioSex, setBioSex] = useState(null);          // 'male' | 'female' | null
  const [cycleEnabled, setCycleEnabled] = useState(false);
  const [cycle, setCycle] = useState(null);            // 'yes' | 'no' | null (GAP row 15)
  const [step, setStep] = useState(0); // 0-3
  // Growth telemetry (checkin_completed / checkin_abandoned): when the screen
  // opened, the furthest wizard step reached, whether the form was ever shown
  // (gate screens are not an abandon) and whether the check-in was submitted.
  const openedAtRef = useRef(Date.now());
  const maxStepRef = useRef(0);
  const formShownRef = useRef(false);
  const submittedRef = useRef(false);
  useEffect(() => { maxStepRef.current = Math.max(maxStepRef.current, step); }, [step]);
  // COMP-008 Fast Check-In: when set, the user has chosen to expand the
  // condensed card into the full four-step wizard. Lets the fast path stay an
  // offer, never a cage.
  const [forceFullWizard, setForceFullWizard] = useState(false);

  // Optional progress-scan evidence (integration-plan.md §5). Fail-closed:
  // usePhotoSuppression() defaults suppressed until both its reads resolve.
  // scanEvidencePacket stays null while loading/on any read failure, so the
  // whole evidence block and the prompt card render nothing until a real
  // status is known (see renderStep1 and showScanPrompt below).
  const photoScanSuppressed = usePhotoSuppression(user?.id);
  // D228 item 2, tier c. `quiet` (calm, an open flag, a failed read, not yet
  // known) removes the judgement words; `withholdWeight` (an open flag, a
  // failed read, not yet known; never calm alone) removes the trend weight.
  const safety = useSafetyState(user?.id);
  const quiet = safety.suppressed;
  const withholdWeight = withholdsWeightFigures(safety);
  const [scanEvidencePacket, setScanEvidencePacket] = useState(null);
  // "Not now" dismisses the prompt for this visit only; component state,
  // nothing persisted, no streaks, no guilt copy.
  const [scanPromptDismissed, setScanPromptDismissed] = useState(false);

  // --- Gate state --------------------------------------------------------------
  // 'loading' | 'wrong_day' | 'day_late' | 'too_soon' | 'need_weights' | 'open' | 'load_error'
  const [gateState, setGateState] = useState('loading');
  // OB-7: when the user is exactly one day past their scheduled day, every
  // week window anchors to yesterday so the check-in reviews the week they
  // missed (matters when the scheduled day is Sunday, where "today" would
  // otherwise start a fresh Monday-anchored week).
  const [weekAnchorMs, setWeekAnchorMs] = useState(() => Date.now());
  // PIPE-006: bump to re-run the loader after a load failure, so the error
  // state is recoverable rather than failing open into the form.
  const [reloadKey, setReloadKey] = useState(0);
  // For 'too_soon': how much baseline data is missing, plus the first
  // scheduled check-in day after that baseline is ready. These are different
  // dates when the data floor clears mid-week, so keep them separate.
  const [tooSoonCtx, setTooSoonCtx] = useState({
    daysToWait: 0,
    firstCheckinLabel: null,
    scheduledDayName: DAYS_FULL[0],
    hasStartedBaseline: false,
  });
  // Auto-derivation context: PR count, planned/completed sessions,
  // and the food-rollup-derived calorie adherence verdict. Populated
  // in the same load() that runs the gate evaluation so step 1 and
  // step 3 can pre-select sensible defaults without a second fetch.
  const [autoDerived, setAutoDerived] = useState({
    trainingPerformance: null,
    trainingMeta: null, // { completed, planned, prs }
    calsAdherence: null,
    calsMeta: null,     // { daysLogged, avgKcal, target, withinPct }
  });
  const [checkinDayNum, setCheckinDayNum] = useState(0); // 0=Sunday
  const [weighInsThisWeek, setWeighInsThisWeek] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    getNutritionTargets(user.id).then(t => setNutritionTargets(t ?? null)).catch(() => {});
    getUserBodyProfile(user.id).then(p => setBioSex(p?.sex ?? null)).catch(() => {});
    getCycleTracking().then(setCycleEnabled).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, weekAnchorMs]);

  // OB-7: anchored, so a day-late check-in saves against (and labels) the
  // week it reviews, not a week that started this morning.
  const weekStart = new Date(localWeekStartMs(weekAnchorMs));
  const weekLabel = formatWeekRange(weekStart);
  const bwu = bodyWeightUnits || 'st';

  const [loading, setLoading] = useState(true);
  useScreenReady('WeeklyCheckIn', !loading);
  const [busy, setBusy] = useState(false);
  // M4 (audit 03b §3.3b): the submit CTA's success beat. The save has already
  // landed when this is true; the stashed continuation (navigate to the
  // coach, or the weight-reminder prompt first) runs on the Button's
  // onSettled so the checkmark is seen before the screen moves on.
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const submitContinuationRef = useRef(null);
  // True when a weekly check-in already exists for this week, so the form is
  // prefilled for editing rather than shown blank.
  const [alreadyCheckedIn, setAlreadyCheckedIn] = useState(false);

  // Weight data
  const [weekWeights, setWeekWeights] = useState([]);
  // C5-P20-02 (D96): has any weekly review ever been produced for this user?
  // Null while unread, so the first-run copy never flashes on a returning
  // user. A saved coach output is the only durable record that a review has
  // happened, and it is what YouScreen and Home already read.
  const [hasPriorReview, setHasPriorReview] = useState(null);
  // COMP-008 eligibility is decided ONCE, from the answers the screen ARRIVED
  // with (auto-derived, or restored on re-entry). It used to be recomputed
  // from the live answer state, so a user working through the wizard who
  // tapped a training option on step 3 flipped the whole screen into the
  // condensed card mid-flow. C5-P19-01 makes the wizard the normal week-1
  // path, which made that reachable, so the decision is pinned here.
  const [fastPrefilled, setFastPrefilled] = useState(false);
  const [alreadyLoggedToday, setAlreadyLoggedToday] = useState(false);

  // Step 1, How are you?
  const [energyScore, setEnergyScore] = useState(null);   // 1-5
  const [stressScore, setStressScore] = useState(null);   // 1-5
  const [sleepHours, setSleepHours] = useState('');

  // Step 2, This week
  const [calsAdherence, setCalsAdherence] = useState(null);
  // Days in the review week that still hold unconfirmed planned meals, so the
  // user can retroactively confirm "I ate as planned" (adherence backstop).
  const [unconfirmedPlannedDays, setUnconfirmedPlannedDays] = useState([]);
  const [confirmingPlanned, setConfirmingPlanned] = useState(false);
  const [stepsAdherence] = useState(null); // legacy field, no longer collected; steps_avg replaces it

  // Step 3, Recovery
  const [sorenessScore, setSorenessScore] = useState(null); // 1-5
  const [soreMuscles, setSoreMuscles] = useState([]);       // muscle group keys
  const [jointPain, setJointPain] = useState(null);         // 'yes'|'no'
  const [notes, setNotes] = useState('');
  // CC31 (section 19): conditional question replaces joint-pain when user has
  // an active episode-role capability constraint. episodeOverdue marks a
  // restriction past its expected end (founder order 2026-08-21): the
  // question gains a hint pointing at Injuries & limitations, so the weekly loop
  // surfaces an overdue restriction without the user opening Settings.
  // Wording only - the rules stay in force until the user acts (fail safe).
  const [hasActiveEpisode, setHasActiveEpisode] = useState(false);
  const [episodeOverdue, setEpisodeOverdue] = useState(false);
  // The short honest name for what the active temporary change covers
  // (natural coach-language order, 2026-08-21), or null for the generic
  // wording. Display only; never stored, never sent anywhere.
  const [episodeSubject, setEpisodeSubject] = useState(null);
  const [restrictionWeek, setRestrictionWeek] = useState(null); // 'fine'|'in_the_way'|'not_relevant'
  // Register D227 lane B (D4): the authored plan's legs question, and its answer.
  const [legsQuestionDue, setLegsQuestionDue] = useState(false);
  const [legsFlat, setLegsFlat] = useState(null); // 'yes'|'no'|null

  // Step 4, Training
  const [trainingPerformance, setTrainingPerformance] = useState(null); // 'exceeded'|'hit'|'struggled'|'dropped'

  const showCycle = shouldShowCycleQuestion(bioSex, cycleEnabled);
  const hasNutritionTarget = Boolean(nutritionTargets?.targetKcal);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (!user?.id) return;

        // Load check-in day from notification prefs
        let scheduledDay = 0; // default Sunday
        try {
          const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
          if (raw) {
            const prefs = JSON.parse(raw);
            const parsedCheckinDay = Number(prefs.checkinDay);
            if (Number.isInteger(parsedCheckinDay) && parsedCheckinDay >= 0 && parsedCheckinDay <= 6) {
              scheduledDay = parsedCheckinDay;
            }
          }
        } catch (_) {}
        if (!cancelled) setCheckinDayNum(scheduledDay);

        // Today's day of week (0=Sunday)
        const todayDay = new Date().getDay();

        // OB-7: exactly one day past the scheduled day still reviews the same
        // coaching week, so travel or illness doesn't cost a whole cycle. Any
        // later and the user waits for the next cycle as before. When a day
        // late, every week window below anchors to yesterday so the review
        // covers the week that was missed.
        const dayLate = (todayDay - scheduledDay + 7) % 7 === 1;
        const anchorMs = dayLate ? Date.now() - 86400000 : Date.now();
        if (dayLate && !cancelled) setWeekAnchorMs(anchorMs);

        // Wrong-day gate resolved FIRST, before any throwable data load.
        // The day check needs no data, so settling it up front means a
        // later read that throws (e.g. the morning-weights query) can't
        // skip to the catch below and fail OPEN, which previously let a
        // user check in on a day that wasn't their scheduled one.
        if (todayDay !== scheduledDay && !dayLate) {
          if (!cancelled) setGateState('wrong_day');
          return;
        }

        const weights = await getMorningWeightsLast14Days(user.id);
        if (cancelled) return;
        setAlreadyLoggedToday(hasLoggedToday(weights));

        // CC31 (section 19): load whether user has an ACTIVE episode-role
        // capability constraint, and whether any of it has run past its
        // expected end (awaiting confirmation). Best-effort; any error
        // reads as false.
        try {
          // eslint-disable-next-line global-require
          const { getCapabilityConstraints, getAllExercises } = require('../lib/database');
          // eslint-disable-next-line global-require
          const { constraintStatus, EPISODE_STATUS } = require('../lib/capability/model');
          const rows = await getCapabilityConstraints(user.id, { includeEnded: false });
          // Round 3 (R3-5): RESTRICTIONS only - raw DB rows include the
          // per-line Keep's exercise_allow rows (D113 ruling 3), and
          // counting or naming those here asked "how did you get on
          // training without X?" about the exercise the user explicitly
          // kept in, and asserted an active episode off a keep alone.
          // Every other subjectPhrase caller reads the resolver's
          // restrictions, where allowances are already split out.
          const episodeRows = rows.filter(r => r.role === 'episode' && r.ruleKind !== 'exercise_allow');
          const overdue = episodeRows.some(
            r => constraintStatus(r, Date.now()) === EPISODE_STATUS.AWAITING_CONFIRMATION,
          );
          // Natural coach-language order (2026-08-21): name what the
          // temporary change actually covers when it has a short honest
          // name; null keeps the generic question. Naming only.
          let subject = null;
          try {
            // eslint-disable-next-line global-require
            const { subjectPhrase } = require('../lib/capability/phrase');
            const needsNames = episodeRows.some(r => r.ruleKind === 'exercise');
            const lib = needsNames ? await getAllExercises() : [];
            subject = subjectPhrase(episodeRows, {
              nameOf: (id) => lib.find(e => e.id === id)?.name ?? null,
            });
          } catch (_) { subject = null; }
          if (!cancelled) {
            setHasActiveEpisode(episodeRows.length > 0);
            setEpisodeOverdue(overdue);
            setEpisodeSubject(subject);
          }
        } catch (_) {
          if (!cancelled) {
            setHasActiveEpisode(false);
            setEpisodeOverdue(false);
            setEpisodeSubject(null);
          }
        }
        // Register D227 lane B (spec D4): on the authored off-season plan the
        // check-in asks one extra question, once a block, before a Growth
        // week. Best effort: false on any other plan or a failed read.
        try {
          // eslint-disable-next-line global-require
          const { authoredLegsQuestionDue } = require('../lib/library/authoredCoachIO');
          const due = await authoredLegsQuestionDue(user.id);
          if (!cancelled) setLegsQuestionDue(due);
        } catch (_) {
          if (!cancelled) setLegsQuestionDue(false);
        }
        // X11 (cross-surface audit 2026-07-30), RULED after review: this count
        // stays a TRAILING 7-DAY window, deliberately.
        //
        // It is not a display figure. `thisWeek.length < MIN_WEIGH_INS` below
        // is a real eligibility GATE (gateState 'need_weights') that blocks the
        // check-in, and MIN_WEIGH_INS is defined as "weigh-ins required in the
        // trailing 7 days" (trialActivation.js) -- that is the published
        // contract. Monday-anchoring it would mean an established daily logger
        // opening this screen on a Monday or Tuesday has only one or two
        // readings inside the calendar week and is refused a check-in they have
        // clearly earned. Tightening a gate to win a consistency argument would
        // be a worse defect than the inconsistency.
        //
        // The real fault was the COPY: a trailing-7-day figure was labelled
        // "this week". The label is what changed, not the window. The session
        // and PR counts further down are genuinely weekly and stay
        // Monday-anchored via weekStartMs; these are two different facts and no
        // longer share one name.
        //
        // C5-P22-02 (D96): the WINDOW is unchanged; what changed is the UNIT.
        // This counted raw rows, so cloud-synced duplicates of the SAME
        // morning (a weight logged on a phone and a tablet arrives as two
        // rows for one local day, database.js pulls by row id) let two
        // mornings pass a gate that promises three. The engine
        // (weeklyCoach F10/EN-8) and Home (D93) already count DISTINCT local
        // days for exactly this reason; this gate and its labels were the
        // ones left behind. Deduping can only ever hold MORE than before,
        // never adjust more. computeEWMA below keeps every row: the trend
        // read already handles same-day points.
        const trailing7Ms = anchorMs - 7 * 86400000;
        const last7Days = weights.filter(w => (w.loggedAt ?? 0) >= trailing7Ms);
        // Every row in the window still feeds computeEWMA below: the trend
        // read already handles same-day points. Only the COUNT is deduped.
        setWeekWeights(last7Days);
        const distinctMornings = new Set(
          last7Days
            .filter(w => Number.isFinite(Number(w.loggedAt)))
            .map(w => localDayKey(Number(w.loggedAt)))
        ).size + last7Days.filter(w => !Number.isFinite(Number(w.loggedAt))).length;
        setWeighInsThisWeek(distinctMornings);

        // Compute days since the user first logged a morning weight.
        // Stand-in for "days since they started using the coaching
        // flow": fresh enrolment yields 0 days (enrolment now seeds
        // a morning weight), a returning user who's been logging for
        // months yields a large number. Used to gate the first
        // check-in until at least FIRST_CHECKIN_MIN_DAYS have passed.
        const earliestTs = earliestWeightTs(weights);
        const daysSinceStart = earliestTs
          ? Math.floor((Date.now() - earliestTs) / 86400000)
          : 0;
        const daysToWait = Math.max(0, FIRST_CHECKIN_MIN_DAYS - daysSinceStart);

        // Auto-derive context. Loaded in parallel with the gate
        // evaluation so the screen is fully populated when it lands.
        // The genuinely WEEKLY facts (sessions, PRs, the rollup range) anchor to
        // the local Monday. Kept separate from the trailing-7-day weigh-in gate
        // above on purpose: two different windows, two different names, so
        // neither can be mistaken for the other again.
        const weekStartMs = localWeekStartMs(anchorMs);
        // weekStartMs is epoch milliseconds (local Monday 00:00), NOT a Date
        // (hoisted above, alongside the weigh-in count window, so every count
        // on this screen shares one boundary). getWeeklySessionStats /
        // getWeeklyPRCount and localDayKey all require ms. Passing a Date (the
        // old bug) made weekEnd a string and made localDayKey fall back to
        // now, collapsing the week window to today, so sessions read 0 and
        // the rollup range covered a single day and nothing was ever derived:
        // the form showed only blind buttons.
        const [sessions, prCount, targets, priorOutput] = await Promise.all([
          getWeeklySessionStats(user.id, weekStartMs).catch(() => ({ completed: 0, planned: 0 })),
          getWeeklyPRCount(user.id, weekStartMs).catch(() => 0),
          getNutritionTargets(user.id).catch(() => null),
          getLatestCoachOutput(user.id).catch(() => null),
        ]);
        if (!cancelled) setHasPriorReview(!!priorOutput);
        let rollups = [];
        let plannedDays = [];
        if (targets?.targetKcal) {
          const startIso = localDayKey(weekStartMs); // local-day bounds match the rollup keys
          const endIso = localDayKey(localWeekEndMs(weekStartMs) - 1);
          rollups = await getRollupsForRange(user.id, startIso, endIso).catch(() => []);
          plannedDays = await getPlannedDaysInRange(user.id, startIso, endIso).catch(() => []);
        }
        // Week-over-week working-set volume, so the verdict reflects whether
        // training is improving, holding or falling away, not just whether
        // sessions happened. getWeeklyVolumeByMuscle returns [lastWeek, thisWeek]
        // with the same allocation the heatmap uses. ALGO-001: anchor the
        // windows to the END of this Monday-anchored check-in week
        // (localWeekEndMs, the next local Monday), so "this week" is the week being submitted and
        // "last week" is the full prior Mon-Sun week, not a rolling 7-day
        // window read off the wall clock.
        let volDeltaPct = null;
        let volThisWeek = null;
        let volLastWeek = null;
        try {
          const vol = await getWeeklyVolumeByMuscle(user.id, 2, localWeekEndMs(weekStartMs));
          if (Array.isArray(vol) && vol.length === 2) {
            const sumSets = (w) => Object.values(w?.volumeByMuscle ?? {}).reduce((a, n) => a + (Number(n) || 0), 0);
            volLastWeek = Math.round(sumSets(vol[0]));
            volThisWeek = Math.round(sumSets(vol[1]));
            if (volLastWeek > 0) volDeltaPct = (volThisWeek - volLastWeek) / volLastWeek;
          }
        } catch (_) { /* volume trend optional */ }

        // C5-P19-01 (D96): whether there is an earlier week to be measured
        // against at all. volLastWeek is this week's Mon-Sun predecessor's
        // working-set volume, so > 0 means the user genuinely trained in a
        // prior week. Without one, the derivation refuses the comparative
        // verdicts rather than pre-selecting a downgrade the user cannot have
        // earned.
        const hasPriorWeek = Number.isFinite(volLastWeek) && volLastWeek > 0;
        const trainingPerf = deriveTrainingPerformance({
          completed: sessions?.completed ?? 0,
          planned: sessions?.planned ?? 0,
          prs: prCount ?? 0,
          volDeltaPct,
          hasPriorWeek,
        });
        const calsAdh = deriveCalsAdherence({
          rollups,
          targetKcal: targets?.targetKcal ?? null,
        });
        // Has the user already completed THIS week's check-in? A row can exist
        // from a completed workout (which now writes only sleep_quality), so
        // presence alone is not enough: a real weekly check-in always sets an
        // energy score (step 0 is required). energyScore != null is therefore
        // the reliable "already checked in this week" signal.
        const existingCheckin = await getLatestCheckin(user.id, weekStartMs).catch(() => null);
        const alreadyDone = !!(existingCheckin && existingCheckin.energyScore != null);

        // Days with a finite, positive logged intake (NaN/null/0 excluded), so
        // the shown average can never render NaN.
        const loggedRollups = rollups.filter(r => Number.isFinite(r.kcal_total) && r.kcal_total > 0);

        if (!cancelled) {
          setUnconfirmedPlannedDays(plannedDays);
          setAutoDerived({
            trainingPerformance: trainingPerf,
            trainingMeta: { completed: sessions?.completed ?? 0, planned: sessions?.planned ?? 0, prs: prCount ?? 0, volDeltaPct, volThisWeek, volLastWeek },
            calsAdherence: calsAdh,
            calsMeta: targets?.targetKcal ? {
              daysLogged: loggedRollups.length,
              avgKcal: loggedRollups.length ? Math.round(loggedRollups.reduce((a, r) => a + r.kcal_total, 0) / loggedRollups.length) : 0,
              target: targets.targetKcal,
            } : null,
          });
          const VALID_PERF_AT_LOAD = ['exceeded', 'hit', 'struggled', 'dropped'];
          const perfAtLoad = alreadyDone && VALID_PERF_AT_LOAD.includes(existingCheckin.trainingPerformance)
            ? existingCheckin.trainingPerformance
            : trainingPerf;
          const calsAtLoad = alreadyDone && ['yes', 'no', 'untracked'].includes(existingCheckin.calsAdherence)
            ? existingCheckin.calsAdherence
            : calsAdh;
          setFastPrefilled(
            perfAtLoad != null && (!targets?.targetKcal
              || loggedRollups.length < MIN_INTAKE_DAYS || calsAtLoad != null),
          );
          if (alreadyDone) {
            // Re-entry: prefill the user's saved answers so they edit, not
            // restart, and the derived figures above still show the intelligence.
            setAlreadyCheckedIn(true);
            setEnergyScore(existingCheckin.energyScore ?? null);
            setStressScore(existingCheckin.stressScore ?? null);
            setSleepHours(existingCheckin.sleepHours != null ? String(existingCheckin.sleepHours) : '');
            setSorenessScore(existingCheckin.sorenessScore ?? null);
            setSoreMuscles(existingCheckin.soreMuscles
              ? String(existingCheckin.soreMuscles).split(',').map(s => s.trim()).filter(Boolean)
              : []);
            // Campaign 1 P0-4: null = the user never answered; the picker
            // must NOT manufacture an explicit 'no' on reload (which the
            // save below would then persist as genuine negative evidence).
            // Legacy rows saved 0 for unanswered before the tri-state fix;
            // those still reload as 'no' - the truth is unrecoverable.
            setJointPain(existingCheckin.jointPain == null
              ? null
              : (existingCheckin.jointPain ? 'yes' : 'no'));
            // C5-P20-01: an unanswered cycle question reloads as unanswered,
            // the same tri-state the joint-pain restore above uses.
            setCycle(existingCheckin.cycleOverride == null
              ? null
              : (existingCheckin.cycleOverride ? 'yes' : 'no'));
            const VALID_CALS = ['yes', 'no', 'untracked'];
            const VALID_PERF = ['exceeded', 'hit', 'struggled', 'dropped'];
            // Item 12: a legacy or empty stored answer falls back to the diary
            // only when it can judge the week (MIN_INTAKE_DAYS), as on a first
            // check-in; otherwise the person answers it themselves.
            setCalsAdherence(VALID_CALS.includes(existingCheckin.calsAdherence)
              ? existingCheckin.calsAdherence
              : ((calsAdh && loggedRollups.length >= MIN_INTAKE_DAYS) ? calsAdh : null));
            // Legacy rows (pre-fix) could hold a session-difficulty string in
            // training_performance, which matches no card. Fall back to the
            // derived verdict so the user never sees a stuck non-selection or
            // resubmits an invalid value to the coach.
            setTrainingPerformance(VALID_PERF.includes(existingCheckin.trainingPerformance)
              ? existingCheckin.trainingPerformance : (trainingPerf ?? null));
            // Restore the user's free-text note, stripping the auto-appended
            // joint/sore lines so resubmitting can't duplicate them.
            setNotes(stripAutoNotes(existingCheckin.notes));
          } else {
            // First check-in this week: pre-select the derived values so the
            // user only overrides when the data is wrong, not pick from scratch.
            if (trainingPerf) setTrainingPerformance(trainingPerf);
            // Item 12 (owner 2026-10-20): under MIN_INTAKE_DAYS logged days the
            // diary cannot judge the week, so nothing is derived and stored
            // from 1 to 4 days. The quick check-in asks one tap instead.
            if (calsAdh && loggedRollups.length >= MIN_INTAKE_DAYS) setCalsAdherence(calsAdh);
          }
        }

        // Gate evaluation. Order: wrong day -> first check-in too
        // soon (< 5 days since first weight log) -> need more weight
        // readings -> open. The too_soon gate sits between wrong_day
        // and need_weights because a brand-new user without any
        // weights still satisfies "today is chosen day" but hasn't
        // earned enough rhythm to check in yet.
        if (todayDay !== scheduledDay && !dayLate) {
          setGateState('wrong_day');
        } else if (dayLate && alreadyDone) {
          // Founder device report 2026-08-03 (audit X10): checked in on Sunday,
          // opened this screen on Monday, and was told "You're one day late...
          // Check in anyway". alreadyDone was computed above but the ladder
          // never consulted it, so a completed cycle fell through to
          // 'day_late' -- or even 'need_weights' -- for a review that already
          // exists. Resolved BEFORE the data gates: none of them can apply to
          // a check-in that has already been submitted. Same-day re-entry is
          // untouched -- on the scheduled day this stays false for dayLate and
          // the ladder still opens the form in edit mode.
          setGateState('already_done');
        } else if (daysToWait > 0) {
          const firstCheckinDate = earliestTs
            ? firstReviewUnlockDate(earliestTs, scheduledDay, Date.now())
            : null;
          setTooSoonCtx({
            daysToWait,
            firstCheckinLabel: firstCheckinDate
              ? firstCheckinDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
              : null,
            scheduledDayName: DAYS_FULL[scheduledDay],
            hasStartedBaseline: !!earliestTs,
          });
          setGateState('too_soon');
        } else if (distinctMornings < MIN_WEIGH_INS) {
          setGateState('need_weights');
        } else if (dayLate) {
          // OB-7: the stricter data gates above still win; a day-late user
          // with enough data must still explicitly choose "Check in anyway".
          setGateState('day_late');
        } else {
          setGateState('open');
          // Activation funnel (lead activation ruling, 2026-09-03): the form
          // actually opened, not a gate screen. `first` reuses the same
          // getLatestCoachOutput read this screen already makes (priorOutput,
          // above) rather than a second query or a new seen-key scheme.
          if (user?.id) {
            try {
              // eslint-disable-next-line global-require
              const { track } = require('../lib/telemetry');
              track(user.id, 'checkin_started', { first: !priorOutput }).catch(() => {});
            } catch (_) { /* best-effort telemetry */ }
          }
        }
      } catch (e) {
        // PIPE-006: do NOT fail open. A load failure means the weight, session
        // and food context that gates the check-in could not be read, so
        // opening the form would let the user submit against missing data and
        // hand the coach a less reliable read. Surface a recoverable error with
        // a retry instead.
        logWarn('WeeklyCheckIn.load', e?.message);
        if (!cancelled) setGateState('load_error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [user?.id, reloadKey]);

  // Compute EMA trend weight from this week's weigh-ins
  const ewmaSeries = weekWeights.length > 0 ? computeEWMA(weekWeights) : [];
  const trendKg = ewmaSeries.length ? ewmaSeries[ewmaSeries.length - 1].ewmaKg : null;

  // Optional progress-scan evidence (integration-plan.md §5). Resolved
  // best-effort, entirely absent on any read failure (fail closed). Mirrors
  // the same v1 producer chain CoachOutputScreen already uses
  // (getProgressScanCoachSummary + resolveProgressScanCoachNote), composed
  // into the v2 packet via composeScanEvidencePacket. runWeeklyCoach has not
  // run for this week yet (check-in comes before the coach run), so the
  // week-over-week delta is computed here with the engine's OWN exported
  // helpers (getLatestEwma / getEwmaSevenDaysAgo, the exact formula
  // runWeeklyCoach uses for trend.delta) over the last 14 days of morning
  // weights. The shorter warm-up window can differ from the engine's value
  // by a rounding hair, never in kind; the alternative, a first-to-last move
  // across this week's few readings, reads as 'flat' most weeks and would
  // bias the classification toward the recomposition message for someone
  // genuinely losing on target. goalPhase comes from the last SAVED coach
  // output when one exists; otherwise the packet defaults to 'maint'.
  // Nothing here is persisted; a skipped/absent scan never blocks or delays
  // submit (proven by the submit tests). Under photo suppression the packet
  // is null, so every scan surface on this screen is entirely absent, not
  // a neutral placeholder (fail closed, same contract as the coach card).
  useEffect(() => {
    let cancelled = false;
    if (!user?.id) return undefined;
    if (photoScanSuppressed) {
      setScanEvidencePacket(null);
      return undefined;
    }
    (async () => {
      try {
        const [scan, lastOutput, recentWeights] = await Promise.all([
          getProgressScanCoachSummary(user.id, { suppressed: photoScanSuppressed }),
          getLatestCoachOutput(user.id).catch(() => null),
          getMorningWeightsLast14Days(user.id).catch(() => []),
        ]);
        const note = resolveProgressScanCoachNote({ scan, suppressed: photoScanSuppressed });
        // Engine formula (weeklyCoach.js): ewma now vs ewma seven days ago,
        // >= 3 readings, rounded to 2 dp; null (classifier: 'unknown',
        // assessment 'inconclusive') when there is not enough weight data.
        const ewmaNow = recentWeights.length >= 3 ? getLatestEwma(recentWeights) : null;
        const ewmaPrior = recentWeights.length >= 3 ? getEwmaSevenDaysAgo(recentWeights, 0.1, Date.now()) : null;
        const weightTrendDelta = (ewmaNow != null && ewmaPrior != null)
          ? Math.round((ewmaNow - ewmaPrior) * 100) / 100
          : null;
        const packet = composeScanEvidencePacket({
          scan,
          note,
          weightTrend: { delta: weightTrendDelta },
          goalPhase: lastOutput?.goalPhase,
          nowMs: Date.now(),
        });
        if (!cancelled) setScanEvidencePacket(packet);
      } catch (_) {
        // Fail closed: absent, never blocks the check-in.
        if (!cancelled) setScanEvidencePacket(null);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, photoScanSuppressed]);

  // Guidance, never a nag: the prompt shows only when there is NO recent
  // scan at all for this window. A recent attempt that landed baseline /
  // low-confidence / non-comparable already carries its own receipt and
  // retake guidance on the scan surfaces; re-prompting here would push a
  // second capture at someone who just did one. Suppressed fail-closed
  // (packet is null while suppression is unresolved or active); waits for
  // the packet to resolve so the prompt cannot flash on then vanish once a
  // valid scan is discovered.
  const showScanPrompt = !photoScanSuppressed && !scanPromptDismissed
    && !!scanEvidencePacket
    && (scanEvidencePacket.status === 'no_scan_ever' || scanEvidencePacket.status === 'no_recent_scan');

  // COMP-008 Fast Check-In eligibility: every field the wizard would ask is
  // already confidently auto-derived for this week, so the only things left to
  // gather are energy and soreness, the two inputs we deliberately never
  // derive, because they feed the recovery score and the rapid-loss safety
  // calorie-raise and must stay a conscious tap. When that holds, the condensed
  // card replaces the four-step flow (with an "Add more detail" escape into the
  // full wizard via forceFullWizard). These gate on the to-be-saved state, so a
  // value the user couldn't auto-fill (e.g. no food logged) falls back to the
  // wizard rather than silently saving a guess. Weight is already covered:
  // gateState only reaches 'open' once MIN_WEIGH_INS is met.
  // Item 12: fewer than MIN_INTAKE_DAYS logged days is too few to judge the
  // week. The quick check-in then asks the person instead of storing an
  // answer derived from 1 to 4 days. Founder 2026-10-21: calm mode still
  // asks (the question carries no figure and no verdict), so a calm week is
  // not held for want of an answer. An open flag, a failed read or the
  // unknown state (the same tier that withholds weight figures, never calm
  // alone) asks nothing food-adjacent; the answer stays unset.
  const calsLowCoverage = hasNutritionTarget
    && (autoDerived.calsMeta?.daysLogged ?? 0) < MIN_INTAKE_DAYS;
  const calsAsk = calsLowCoverage && !withholdWeight;
  const fastEligible =
    gateState === 'open' &&
    !forceFullWizard &&
    fastPrefilled &&
    trainingPerformance != null &&
    (!hasNutritionTarget || calsAdherence != null || calsLowCoverage);

  // The fast card's required inputs: the two we never derive, plus the one
  // calorie tap when the diary is too thin to answer it (item 12).
  const fastCanSubmit = energyScore !== null && sorenessScore !== null
    && (!calsAsk || calsAdherence != null);

  function stepCanAdvance(s) {
    if (s === 0) return energyScore !== null;
    if (s === 1) return true;
    if (s === 2) return sorenessScore !== null;
    if (s === 3) return trainingPerformance !== null;
    return false;
  }

  // Adherence backstop: the user confirms they ate the plan on days they never
  // confirmed in the diary. Flips those days' planned meals to actuals, then
  // re-derives calorie adherence so it reflects the now-counted intake.
  const handleConfirmPlannedWeek = useCallback(async () => {
    if (!user?.id || confirmingPlanned || unconfirmedPlannedDays.length === 0) return;
    setConfirmingPlanned(true);
    try {
      for (const day of unconfirmedPlannedDays) {
        // eslint-disable-next-line no-await-in-loop
        await confirmPlannedDay(user.id, day);
      }
      const weekStartMs = localWeekStartMs(weekAnchorMs);
      const startIso = localDayKey(weekStartMs);
      const endIso = localDayKey(localWeekEndMs(weekStartMs) - 1);
      const rollups = await getRollupsForRange(user.id, startIso, endIso).catch(() => []);
      const targetKcal = autoDerived.calsMeta?.target ?? null;
      const calsAdh = deriveCalsAdherence({ rollups, targetKcal });
      const loggedRollups = rollups.filter((r) => Number.isFinite(r.kcal_total) && r.kcal_total > 0);
      if (calsAdh && loggedRollups.length >= MIN_INTAKE_DAYS) setCalsAdherence(calsAdh);
      setAutoDerived((prev) => ({
        ...prev,
        calsAdherence: calsAdh,
        calsMeta: prev.calsMeta ? {
          ...prev.calsMeta,
          daysLogged: loggedRollups.length,
          avgKcal: loggedRollups.length ? Math.round(loggedRollups.reduce((a, r) => a + r.kcal_total, 0) / loggedRollups.length) : 0,
        } : prev.calsMeta,
      }));
      setUnconfirmedPlannedDays([]);
    } catch (_) { /* leave the prompt up so it can be retried */ }
    setConfirmingPlanned(false);
  }, [user?.id, confirmingPlanned, unconfirmedPlannedDays, autoDerived.calsMeta, weekAnchorMs]);

  const handleSubmit = useCallback(async () => {
    if (busy || submitSuccess) return;
    audit('checkin.weekly.submit');
    // M4 (audit 03b §3.3b): the commit beat moved from tap time into the
    // Button primitive's success phase, so the week's one deliberate
    // commitment buzzes when the save has actually landed (and no longer
    // buzzes on a save that then fails). Haptic and checkmark share one beat.
    setBusy(true);
    try {
      const userId = user?.id;
      if (!userId) return;

      // AC-15 (Codex adversarial audit, 2026-07-12): sleepHours was parseFloat'd
      // and written unchanged, so a negative/NaN/impossible figure (-1, 99,
      // a stray letter) reached saveWeeklyCheckin and then the coaching
      // engine, which rendered things like "sleep averaged -1.0 hours".
      // Validate at this input boundary: reject non-finite or outside a
      // realistic 0-24h range rather than coercing/clamping, so nothing
      // impossible is ever persisted.
      const sleepTrimmed = sleepHours.trim();
      const sleepNum = sleepTrimmed ? parseDecimalInput(sleepHours) : null;
      if (sleepNum != null && (!Number.isFinite(sleepNum) || sleepNum < 0 || sleepNum > 24)) {
        toast.show('That doesn\'t look like a realistic number of sleep hours. Enter a value between 0 and 24.', { variant: 'error' });
        return;
      }

      await saveWeeklyCheckin(userId, {
        weekStart: weekStart.getTime(),
        energyScore,
        sorenessScore,
        stressScore,
        sleepHours: sleepNum,
        calsAdherence: calsAdherence ?? null,
        stepsAdherence: stepsAdherence ?? null,
        stepsAvg: null,
        // cardio_adherence is deliberately OMITTED, not nulled: the write is
        // preserving (explicit null CLEARS a column, undefined leaves it), and
        // stored answers from the cardio era are retained history (D95 H5).
        // A same-day re-entry re-save must never destroy them (Review B, F1).
        // C5-P20-01 (D96): Campaign 1's null law applied to the cycle answer.
        // `showCycle && cycle === 'yes'` collapsed "never asked" and "not this
        // week" into the same stored FALSE, and false is the PERMISSIVE
        // direction in the engine (every calorie branch is gated on
        // !cycleOverride). The Fast Check-In never renders the question at
        // all, so a user who opts into cycle tracking was silently recorded
        // as having said no. Unanswered now persists as null; the engine's
        // own read (!!checkin.cycleOverride) treats null exactly as it
        // treats false, so nothing about the coaching changes for a user who
        // genuinely answered. The question's wording is untouched.
        cycleOverride: !showCycle || cycle == null ? null : cycle === 'yes',
        trainingPerformance: trainingPerformance ?? null,
        // Campaign 1 P0-4 tri-state: unanswered persists as null, never as
        // an explicit "no" the user did not give.
        // CC31 (section 19): when hasActiveEpisode, joint-pain question is
        // replaced by restriction question, so store jointPain as null.
        jointPain: hasActiveEpisode ? null : (jointPain === 'yes' ? true : (jointPain === 'no' ? false : null)),
        soreMuscles: soreMuscles.length > 0 ? soreMuscles.join(',') : null,
        notes: [
          notes.trim(),
          // CC31: only append joint-pain sentence when question was shown
          !hasActiveEpisode && jointPain === 'yes' ? 'Joint pain flagged this week.' : '',
          soreMuscles.length > 0 ? `Sore: ${soreMuscles.join(', ')}.` : '',
        ].filter(Boolean).join(' ') || null,
      });

      // Growth telemetry: the check-in landed. `first` = no coach review has
      // ever been produced (hasPriorReview === false, read by this screen
      // already); unread (null) or true counts as not first. Duration is
      // bucketed minutes since the screen opened.
      try {
        submittedRef.current = true;
        trackNow('checkin_completed', {
          first: hasPriorReview === false,
          duration: toBucket('minutes', (Date.now() - openedAtRef.current) / 60000),
        });
      } catch (_) { /* telemetry never blocks the check-in */ }

      // Activation funnel (lead activation ruling, 2026-09-03): anchored on
      // the audit('checkin.weekly.submit') call above, but fired only once
      // saveWeeklyCheckin has actually landed -- a genuine successful submit,
      // not the tap. trackFirst's own durable seen-key gates "first".
      try {
        // eslint-disable-next-line global-require
        const { trackFirst } = require('../lib/telemetry/firsts');
        trackFirst(userId, 'first_checkin_completed').catch(() => {});
      } catch (_) { /* best-effort telemetry */ }

      // D18 (plan-F §4.3): record the deterministic scan classification for
      // this check-in into the device-local history (assessment + status enums
      // + timestamp only — never a photo, raw score or free text). Best-effort,
      // AFTER the check-in has saved; never read by any coaching engine and
      // never synced. Absent when the packet is null (photo suppression / no
      // scan this period), matching every other scan surface's fail-closed gate.
      if (scanEvidencePacket?.assessment && scanEvidencePacket?.status) {
        await recordScanClassification(userId, {
          assessment: scanEvidencePacket.assessment,
          status: scanEvidencePacket.status,
        }).catch(() => {});
      }

      // Register D227 lane B (D4): the legs answer, read by this week's
      // check-in card. Best effort, never blocks submit.
      if (legsQuestionDue && legsFlat != null) {
        try {
          // eslint-disable-next-line global-require
          const { recordAuthoredLegsAnswer } = require('../lib/library/authoredCoachIO');
          await recordAuthoredLegsAnswer(userId, legsFlat);
        } catch (_) {}
      }

      // CC31 (section 19): store the weekly restriction answer if provided.
      // Best-effort, never blocks submit.
      if (restrictionWeek != null) {
        try {
          // eslint-disable-next-line global-require
          const { setCapabilityWeekNote } = require('../lib/capability/weekNote');
          await setCapabilityWeekNote(userId, { weekStart: weekStart.getTime(), answer: restrictionWeek });
        } catch (_) {}
      }

      // Reschedule the check-in reminder so we don't bug them again this week.
      // The prefs blob is FLAT (checkinEnabled, checkinDay, checkinHour,
      // checkinMinute), the shape CoachingRemindersScreen,
      // NotificationSettingsScreen and ProOnboardingScreen write and
      // restoreNotifications reads. This used to read a nested
      // prefs.checkin.enabled shape that nothing writes, so the post-submit
      // reschedule never fired.
      try {
        const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
        const prefs = raw ? JSON.parse(raw) : null;
        if (prefs?.checkinEnabled) {
          await scheduleNextCheckinReminder(
            userId,
            prefs.checkinDay ?? 0,
            prefs.checkinHour ?? 12,
            prefs.checkinMinute ?? 0,
          );
        }
        // A check-in just landed, so next week's coach output computes
        // overnight. Lay (or refresh) the recurring Monday 09:00 "plan
        // ready" reminder unless the user disabled it. Default on.
        if (prefs?.coachReady?.enabled !== false) {
          // PM-01(b) (D96): the push is about THIS week's review, so it
          // carries this week's weekStart. Without it the Monday tap opened
          // CoachOutput's default (the current week), which by then is a week
          // nine hours old with no check-in in it.
          await scheduleWeeklyCoachReady(
            prefs?.coachReady?.hour ?? 9,
            prefs?.coachReady?.minute ?? 0,
            { weekStart: weekStart.getTime() },
          );
          // RB-2 (D96, Review B): stamp what was just laid into the blob,
          // so restoreNotifications (which cancels everything) can re-lay
          // this push with its week intact after a quiet-hours edit or a
          // DST reschedule. Without the stamp the push died silently until
          // the next check-in.
          // eslint-disable-next-line global-require
          try { require('../lib/sync').notePrefWrite(NOTIF_PREFS_KEY); } catch (_) {} // C6 S-2 (D97-23)
          await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({
            ...(prefs || {}),
            coachReady: { ...(prefs?.coachReady || {}), weekStart: weekStart.getTime() },
          })).catch(() => {});
        }
      } catch (_) {}

      // OPP-C03: this check-in resolved any pending missed-check-in episode.
      // Re-lay the follow-up pair against the NEXT expected occurrence (the
      // helper self-guards: Pro-only, toggle, ED flag).
      try { await scheduleMissedCheckinFollowups(userId); } catch (_) {}

      // M4: the outcome is resolved NOW (data first, fit rule 5) but runs
      // after the Button's success beat settles, so the checkmark is seen
      // before the screen moves on. Unmounting mid-beat cancels onSettled
      // inside the Button, so the stashed continuation can never fire into
      // a screen the user already left.
      const goCoach = () => navigation.navigate('CoachOutput', { weekStart: weekStart.getTime() });
      const permStatus = await getNotificationPermissionStatus();
      // LOC-787 (founder 2026-11-29, LOC-784): the daily weight reminder ask
      // is not made in calm mode, under an open eating-concern flag, on a
      // positive screening score, or when any of those reads fails. One
      // fresh read through the shared composition (src/lib/safetyState.js);
      // the check-in itself may have just raised a flag, so a render-time
      // hook value is not trusted here. Withheld means straight to Coach.
      const mayAskWeightReminders = permStatus === 'undetermined'
        && await mayPromptWeightReminders(user?.id, { scoffScore });
      submitContinuationRef.current = mayAskWeightReminders
        ? () => {
          appAlert(
            'Daily weight reminders',
            'Logging your weight each morning makes your coaching more accurate. A 7-day trend is much more reliable than a single reading. Enable a daily nudge?',
            [
              { text: 'Not now', style: 'cancel', onPress: goCoach },
              {
                text: 'Yes please',
                onPress: async () => {
                  await requestNotificationPermissions().catch(() => {});
                  goCoach();
                },
              },
            ],
            { cancelable: false },
          );
        }
        : goCoach;
      setSubmitSuccess(true);
    } catch (e) {
      // Certification finding: the raw exception message used to be the
      // alert body, so a technical string reached the user. The diagnostic
      // survives in the log with the message in context (the same posture
      // as PlanUpdateScreen's REBUILD_FAILED_MESSAGE); the alert says one
      // calm fixed line.
      logError('WeeklyCheckInScreen.submit', e, { userId: user?.id, message: e?.message ?? null });
      appAlert(
        'Could not save your check-in',
        'Nothing has been lost. Please try again in a moment.',
      );
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    busy, submitSuccess, user?.id, energyScore, sorenessScore, stressScore, sleepHours,
    calsAdherence, stepsAdherence, trainingPerformance, jointPain, notes, weekStart, navigation,
    hasActiveEpisode, restrictionWeek, legsQuestionDue, legsFlat, hasPriorReview, scoffScore,
  ]);

  // Growth telemetry: leaving the open form without submitting is an abandon.
  useEffect(() => { if (gateState === 'open') formShownRef.current = true; }, [gateState]);
  useEffect(() => () => {
    try {
      if (formShownRef.current && !submittedRef.current) {
        trackNow('checkin_abandoned', { step_reached: Math.min(12, maxStepRef.current) });
      }
    } catch (_) { /* telemetry never blocks leaving */ }
  }, []);

  // M4: the Button's success beat finished; run the stashed outcome.
  const handleSubmitSettled = useCallback(() => {
    setSubmitSuccess(false);
    const go = submitContinuationRef.current;
    submitContinuationRef.current = null;
    if (go) go();
  }, []);

  // --- Step views -------------------------------------------------------------

  function renderStep0() {
    return (
      <>
        <Text style={[styles.stepHeading, live.stepHeading]}>How are you feeling?</Text>
        <Text style={[styles.stepSubtitle, live.stepSubtitle]}>These answers help your coach understand your week, not just the numbers.</Text>

        <View style={styles.section}>
          <SectionLabel>Energy and motivation this week</SectionLabel>
          <ChipRow
            options={[
              { value: 1, label: 'Low' },
              { value: 2, label: 'Below normal' },
              { value: 3, label: 'Normal' },
              { value: 4, label: 'Good' },
              { value: 5, label: 'High' },
            ]}
            selected={energyScore}
            onSelect={setEnergyScore}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel hint="Work, life, family, anything outside the gym">Stress level this week</SectionLabel>
          <ChipRow
            options={[
              { value: 1, label: 'Low' },
              { value: 2, label: 'Mild' },
              { value: 3, label: 'Moderate' },
              { value: 4, label: 'High' },
              { value: 5, label: 'Very high' },
            ]}
            selected={stressScore}
            onSelect={setStressScore}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel hint="Optional">Average sleep hours</SectionLabel>
          <TextField
            containerStyle={styles.shortFieldContainer}
            fieldStyle={styles.shortField}
            inputStyle={[styles.shortFieldInput, live.shortFieldInput]}
            value={sleepHours}
            onChangeText={setSleepHours}
            accessibilityLabel="Average sleep hours"
            keyboardType="decimal-pad"
            placeholder="7.5"
            placeholderTextColor={t.colors.textMuted}
            returnKeyType="done"
            maxLength={4}
          />
        </View>
      </>
    );
  }

  function renderStep1() {
    return (
      <>
        <Text style={[styles.stepHeading, live.stepHeading]}>This week's data</Text>
        {/* C5-P20-03 (D96): the consequence, in step 2's register (the model
            the audit names). This step described its mechanics only. */}
        <Text style={[styles.stepSubtitle, live.stepSubtitle]}>We fill in what we can from what you have logged. Correct anything that does not match your week, because this is what the weekly decision is based on.</Text>

        {/* Weight trend, read-only */}
        {!loading && (
          <View style={styles.section}>
            <SectionLabel
              hint="Your weight averaged over 7 days, which evens out daily ups and downs. More reliable than a single reading."
            >
              Morning weight trend
            </SectionLabel>
            {weighInsThisWeek > 0 ? (
              <View style={[styles.weightSummaryRow, live.weightSummaryRow]}>
                <Ionicons name="checkmark-circle" size={16} color={t.colors.success} />
                <Text style={[styles.weightSummaryText, live.weightSummaryText]}>
                  {/* C5-P22-02: distinct mornings, never raw rows - the label
                      promises days and the engine credits one weigh-in per
                      local day. */}
                  {weighInsThisWeek} {weighInsThisWeek === 1 ? 'day' : 'days'} logged
                  {trendKg && !withholdWeight ? ` - trend ${formatBodyWeightShort(trendKg, bwu)}` : ''}
                </Text>
                {!alreadyLoggedToday && (
                  <Text style={[styles.weightSummaryMissed, live.weightSummaryMissed]}>Not yet today</Text>
                )}
              </View>
            ) : (
              <Text style={[styles.skipNote, live.skipNote]}>
                No morning weights logged this week. Log each morning from the Today tab. One reading per day makes the trend far more accurate.
              </Text>
            )}
          </View>
        )}

        {/* Progress scan evidence (integration-plan.md §5). Absent while
            loading or on any read failure (fail closed, same idiom as the
            weight-trend block above: nothing renders until data is ready).
            A skipped/absent scan renders only the quiet, neutral line below;
            never negative, never a block on the check-in. */}
        {!loading && scanEvidencePacket && (
          <View style={styles.section}>
            <SectionLabel>Progress scan</SectionLabel>
            {(scanEvidencePacket.status === 'no_scan_ever' || scanEvidencePacket.status === 'no_recent_scan') ? (
              <Text style={[styles.skipNote, live.skipNote]}>No photo set this period.</Text>
            ) : (
              <View accessible accessibilityLabel={scanEvidenceAccessibilityLabel(scanEvidencePacket)}>
                <Text style={[styles.scanEvidenceHeadline, live.scanEvidenceHeadline]}>{scanEvidencePacket.receipt.headline}</Text>
                {scanEvidencePacket.receipt.detail ? (
                  <Text style={[styles.scanEvidenceDetail, live.scanEvidenceDetail]}>{scanEvidencePacket.receipt.detail}</Text>
                ) : null}
                <Text style={[styles.scanEvidenceDetail, live.scanEvidenceDetail]}>{scanEvidencePacket.receipt.usedSentence}</Text>
                {scanEvidencePacket.status === 'valid' && (
                  <Text style={[styles.scanEvidenceConfidence, live.scanEvidenceConfidence]}>{confidenceChipLabel(scanEvidencePacket.confidenceTier)}</Text>
                )}
              </View>
            )}
          </View>
        )}

        {/* Cycle (GAP row 15). Only shown when the user opted in from
            Settings and their recorded biological sex is female. Sits
            with the weight question because that's what it qualifies:
            a flagged week tells the coach to hold weight-based changes. */}
        {showCycle && (
          <View style={styles.section}>
            <SectionLabel
              hint="If your period could be moving the scale this week, flag it. Your coach then makes no weight-based changes, so a normal rise or dip is not mistaken for fat gain or loss."
            >
              Cycle
            </SectionLabel>
            <OptionRow
              options={[
                { value: 'yes', label: 'Affecting the scale' },
                { value: 'no', label: 'Not this week' },
              ]}
              selected={cycle}
              onSelect={setCycle}
            />
          </View>
        )}

        {/* Nutrition adherence */}
        {hasNutritionTarget ? (
          <View style={styles.section}>
            <SectionLabel>Calorie target: how did you get on?</SectionLabel>
            {autoDerived.calsMeta ? (
              autoDerived.calsMeta.daysLogged > 0 ? (
                <Text style={[styles.autoDerivedNote, live.autoDerivedNote]}>
                  From your diary: {autoDerived.calsMeta.daysLogged} of 7 days logged,
                  averaging {formatEnergy(autoDerived.calsMeta.avgKcal, energyUnit)} {energyUnitLabel(energyUnit)} a day
                  {quiet ? null : (
                    <>
                      {' '}against your {formatEnergy(autoDerived.calsMeta.target, energyUnit)} target ({
                        autoDerived.calsMeta.avgKcal <= autoDerived.calsMeta.target * 0.9 ? 'under target'
                        : autoDerived.calsMeta.avgKcal >= autoDerived.calsMeta.target * 1.1 ? 'over target'
                        : 'on target'
                      })
                    </>
                  )}. Adjust below only if your logging was off, for example you tracked in another app.
                </Text>
              ) : (
                <Text style={[styles.autoDerivedNote, live.autoDerivedNote]}>
                  No food logged in your diary this week. If you tracked elsewhere, set it below.
                </Text>
              )
            ) : null}
            {unconfirmedPlannedDays.length > 0 ? (
              <View style={[styles.plannedBackstop, live.plannedBackstop]}>
                <Text style={[styles.plannedBackstopText, live.plannedBackstopText]}>
                  You had a meal plan on {unconfirmedPlannedDays.length} {unconfirmedPlannedDays.length === 1 ? 'day' : 'days'} this
                  week but did not confirm eating {unconfirmedPlannedDays.length === 1 ? 'it' : 'them'}, so {unconfirmedPlannedDays.length === 1 ? 'it is not' : 'they are not'} counted
                  above. If you stuck to your plan, confirm so it counts.
                </Text>
                <Button
                  title={confirmingPlanned ? 'Confirming' : 'I ate as planned'}
                  size="sm"
                  style={styles.plannedBackstopBtn}
                  textStyle={[styles.plannedBackstopBtnText, live.plannedBackstopBtnText]}
                  onPress={handleConfirmPlannedWeek}
                  disabled={confirmingPlanned}
                  loading={confirmingPlanned}
                  accessibilityLabel="Confirm I ate as planned on those days"
                />
              </View>
            ) : null}
            <OptionRow
              options={[
                { value: 'yes', label: 'Hit it' },
                { value: 'no', label: 'Off target' },
                { value: 'untracked', label: 'Did not track' },
              ]}
              selected={calsAdherence}
              onSelect={setCalsAdherence}
            />
          </View>
        ) : (
          <View style={styles.section}>
            <SectionLabel>Calorie target</SectionLabel>
            <TouchableOpacity onPress={() => navigation.navigate('NutritionTargets')} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel="Set up nutrition targets">
              <Text style={[styles.skipNoteTappable, live.skipNoteTappable]}>
                Nutrition targets not set. Tap to set them up and turn on calorie coaching.
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </>
    );
  }

  function renderStep2() {
    return (
      <>
        <Text style={[styles.stepHeading, live.stepHeading]}>Recovery and issues</Text>
        <Text style={[styles.stepSubtitle, live.stepSubtitle]}>Helps your coach decide whether to keep your training the same, add to it or ease it back.</Text>

        <View style={styles.section}>
          <SectionLabel>Overall muscle soreness this week</SectionLabel>
          <ChipRow
            options={[
              { value: 1, label: 'None' },
              { value: 2, label: 'Mild' },
              { value: 3, label: 'Moderate' },
              { value: 4, label: 'High' },
              { value: 5, label: 'Very high' },
            ]}
            selected={sorenessScore}
            onSelect={setSorenessScore}
          />
        </View>

        {sorenessScore !== null && sorenessScore >= 2 && (
          <View style={styles.section}>
            <SectionLabel hint="Tap any that feel sore or fatigued (optional)">Which muscles?</SectionLabel>
            <View style={styles.muscleChipGrid}>
              {[
                'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
                'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core',
              ].map(muscle => {
                const sel = soreMuscles.includes(muscle);
                return (
                  <Chip
                    key={muscle}
                    label={muscle}
                    selected={sel}
                    onPress={() =>
                      setSoreMuscles(prev =>
                        prev.includes(muscle) ? prev.filter(m => m !== muscle) : [...prev, muscle],
                      )
                    }
                    accessibilityLabel={muscle}
                    style={styles.muscleChip}
                  />
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.section}>
          {hasActiveEpisode ? (
            <>
              <SectionLabel
                hint={episodeOverdue
                  ? (episodeSubject
                    ? `You thought you would be back to ${episodeSubject} by about now. When you are ready, you can end this under Injuries & limitations and everything comes back.`
                    : 'This has been going longer than you expected. If you are done with it, you can end it under Injuries & limitations.')
                  : undefined}
              >{episodeSubject
                  ? `How did you get on training without ${episodeSubject}?`
                  : 'How did you get on training around your temporary change?'}</SectionLabel>
              <OptionRow
                options={[
                  { value: 'fine', label: 'Fine' },
                  { value: 'in_the_way', label: 'It got in the way more than expected' },
                  { value: 'not_relevant', label: 'Mostly didn\'t come up' },
                ]}
                selected={restrictionWeek}
                onSelect={setRestrictionWeek}
              />
            </>
          ) : (
            <>
              <SectionLabel hint="Joints and tendons, not normal muscle soreness">Any joint or tendon pain?</SectionLabel>
              <OptionRow
                options={[
                  { value: 'no', label: 'No' },
                  { value: 'yes', label: 'Yes' },
                ]}
                selected={jointPain}
                onSelect={setJointPain}
              />
            </>
          )}
        </View>

        {legsQuestionDue ? (
          <View style={styles.section}>
            <SectionLabel hint="If they do, your plan adds 1 set each to quads and hamstrings, once a block">Do your legs look flat in your shorts?</SectionLabel>
            <OptionRow
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Yes' },
              ]}
              selected={legsFlat}
              onSelect={setLegsFlat}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionLabel hint="Illness, travel, big life stress, anything unusual (optional)">Anything else to flag?</SectionLabel>
          <TextField
            containerStyle={styles.notesFieldContainer}
            fieldStyle={styles.notesField}
            inputStyle={styles.notesFieldInput}
            value={notes}
            onChangeText={setNotes}
            multiline
            accessibilityLabel="Anything else to flag?"
            placeholder="Anything Volyume should take into account this week..."
            placeholderTextColor={t.colors.textMuted}
            maxLength={280}
            textAlignVertical="top"
            returnKeyType="default"
          />
          <Text style={[styles.charCount, live.charCount]}>{notes.length}/280</Text>
        </View>
      </>
    );
  }

  function renderStep3() {
    return (
      <>
        <Text style={[styles.stepHeading, live.stepHeading]}>Training performance</Text>
        <Text style={[styles.stepSubtitle, live.stepSubtitle]}>
          {/* C5-P20-03 (D96): both variants now name the consequence. */}
          {autoDerived.trainingPerformance
            ? 'Pre-filled from your logged sessions. Tap a different option if it feels wrong. This tells your coach whether the current amount of training suits you.'
            : 'How did your sessions go compared to what you expected? This tells your coach whether the current amount of training suits you.'}
        </Text>

        <View style={styles.section}>
          <SectionLabel>This week's training felt like</SectionLabel>
          {autoDerived.trainingMeta && autoDerived.trainingMeta.completed > 0 ? (
            <Text style={[styles.autoDerivedNote, live.autoDerivedNote]}>
              From your logged sessions: {autoDerived.trainingMeta.completed} session{autoDerived.trainingMeta.completed === 1 ? '' : 's'} this
              week, {autoDerived.trainingMeta.prs} PR{autoDerived.trainingMeta.prs === 1 ? '' : 's'}
              {autoDerived.trainingMeta.volDeltaPct != null
                ? `, training volume ${
                    autoDerived.trainingMeta.volDeltaPct >= 0.05 ? `up ${Math.round(autoDerived.trainingMeta.volDeltaPct * 100)}%`
                    : autoDerived.trainingMeta.volDeltaPct <= -0.10 ? `down ${Math.abs(Math.round(autoDerived.trainingMeta.volDeltaPct * 100))}%`
                    : 'about level'
                  } on last week`
                : ''}
              {autoDerived.trainingPerformance ? `, ${PERF_VERDICT_TEXT[autoDerived.trainingPerformance]}` : ''}.
              Tap an option to change it.
            </Text>
          ) : (
            <Text style={[styles.autoDerivedNote, live.autoDerivedNote]}>
              No sessions logged in the app this week. Pick how training went below.
            </Text>
          )}
          <View style={styles.perfGrid}>
            {[
              { value: 'exceeded', label: 'Beat my targets', icon: 'trending-up' },
              { value: 'hit', label: 'Hit targets as planned', icon: 'checkmark-circle-outline' },
              { value: 'struggled', label: 'Struggled to hit targets', icon: 'remove-circle-outline' },
              { value: 'dropped', label: 'Performance dropped', icon: 'trending-down' },
            ].map(opt => {
              const isSelected = trainingPerformance === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.perfCard, isSelected && styles.perfCardSelected, live.perfCard, isSelected && live.perfCardSelected]}
                  onPress={() => setTrainingPerformance(isSelected ? null : opt.value)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={opt.label}
                >
                  <Ionicons
                    name={opt.icon}
                    size={22}
                    color={isSelected ? t.colors.primary : t.colors.textSecondary}
                  />
                  <Text style={[styles.perfCardText, isSelected && styles.perfCardTextSelected, live.perfCardText, isSelected && live.perfCardTextSelected]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </>
    );
  }

  // --- Fast Check-In -----------------------------------------------------------
  // The condensed card shown when fastEligible holds. The derived facts are
  // read-only confirmations; energy and soreness are the only two inputs. It
  // reuses the same energyScore/sorenessScore state and the same handleSubmit
  // as the wizard, so submitting here is identical to a wizard run where the
  // user accepted every pre-filled value and answered only the two required
  // recovery questions.
  function renderFastCheckIn() {
    const CALS_TEXT = { yes: 'Hit your target', no: 'Off your target', untracked: 'Did not track' };
    const summaryRows = [
      {
        key: 'training',
        icon: 'barbell-outline',
        label: 'Training',
        value: trainingPerformance ? PERF_VERDICT_TEXT[trainingPerformance] : null,
        // Item 12: a tick only for a good outcome.
        good: !quiet && (trainingPerformance === 'hit' || trainingPerformance === 'exceeded'),
      },
      hasNutritionTarget && {
        key: 'cals',
        icon: 'restaurant-outline',
        label: 'Nutrition',
        // Quiet: the verdict word ("Off your target") goes and, with no value,
        // the row is left out below. Nothing is said in its place.
        // Item 12: under five logged days the row says it cannot judge (the
        // quick path stays; the stored answer is unchanged, see D2.md Q).
        // Below MIN_INTAKE_DAYS the row is the one-tap question below, not a
        // verdict, so it is not listed here.
        value: (calsAdherence && !quiet && !calsLowCoverage) ? CALS_TEXT[calsAdherence] : null,
        good: !quiet && !calsLowCoverage && calsAdherence === 'yes',
      },
      {
        key: 'weight',
        icon: 'scale-outline',
        label: 'Weight',
        value: `${weighInsThisWeek} ${weighInsThisWeek === 1 ? 'day' : 'days'} logged${trendKg && !withholdWeight ? ` - trend ${formatBodyWeightShort(trendKg, bwu)}` : ''}`,
      },
      // Progress scan context row (integration-plan.md §5): read-only,
      // shown only when a valid packet exists for this window; absent
      // otherwise (no nagging, no negative copy in the fast path).
      scanEvidencePacket?.status === 'valid' && {
        key: 'scan',
        icon: 'body-outline',
        label: 'Progress scan',
        value: confidenceChipLabel(scanEvidencePacket.confidenceTier),
      },
    ].filter(Boolean).filter(r => r.value != null);

    return (
      <>
        <Text style={[styles.stepHeading, live.stepHeading]}>Quick check-in</Text>
        <Text style={[styles.stepSubtitle, live.stepSubtitle]}>
          Volyume has filled in your week from what you have logged. Confirm energy and recovery, then submit.
        </Text>

        <View style={[styles.fastSummaryCard, live.fastSummaryCard]}>
          {summaryRows.map(row => (
            <View key={row.key} style={styles.fastSummaryRow}>
              <Ionicons name={row.icon} size={16} color={t.colors.textSecondary} style={styles.fastSummaryIcon} />
              <Text style={[styles.fastSummaryLabel, live.fastSummaryLabel]} numberOfLines={1}>{row.label}</Text>
              <Text style={[styles.fastSummaryValue, live.fastSummaryValue]} numberOfLines={1}>{row.value}</Text>
              {/* Item 12: tick = good outcome; a quiet dot = filled in from logs. */}
              {row.good
                ? <Ionicons name="checkmark-circle" size={16} color={t.colors.success} />
                : <Ionicons name="ellipse" size={8} color={t.colors.textMuted} style={{ width: 16, textAlign: 'center' }} />}
            </View>
          ))}
          {/* Wave A B6: the fastest path was the least transparent, one
              muted provenance line so the confirm-not-recall promise is
              visibly grounded in the user's own logs. */}
          <Text style={[styles.fastSummaryProvenance, live.fastSummaryProvenance]}>
            {[
              autoDerived.trainingMeta
                ? `From your logged sessions: ${autoDerived.trainingMeta.completed} of ${autoDerived.trainingMeta.planned}`
                : null,
              autoDerived.calsMeta
                ? `from your diary: ${autoDerived.calsMeta.daysLogged} of 7 days logged`
                : null,
            ].filter(Boolean).join(', ') || 'Filled in from what you have logged this week.'}
          </Text>
        </View>

        <View style={styles.section}>
          <SectionLabel>Energy and motivation this week</SectionLabel>
          <ChipRow
            options={[
              { value: 1, label: 'Low' },
              { value: 2, label: 'Below normal' },
              { value: 3, label: 'Normal' },
              { value: 4, label: 'Good' },
              { value: 5, label: 'High' },
            ]}
            selected={energyScore}
            onSelect={setEnergyScore}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel>Overall muscle soreness this week</SectionLabel>
          <ChipRow
            options={[
              { value: 1, label: 'None' },
              { value: 2, label: 'Mild' },
              { value: 3, label: 'Moderate' },
              { value: 4, label: 'High' },
              { value: 5, label: 'Very high' },
            ]}
            selected={sorenessScore}
            onSelect={setSorenessScore}
          />
        </View>

        {/* C5-P20-01 (D96): the fast path's own contract is that it condenses
            fields that are ALREADY confidently auto-derived. The cycle answer
            is not derived at all and cannot be, so it is asked here too rather
            than being dropped. Same single row, same wording as the wizard. */}
        {calsAsk && (
          <View style={styles.section}>
            <SectionLabel
              hint={`Your diary has ${autoDerived.calsMeta?.daysLogged ?? 0} of the last 7 days, which is too few to judge your week. Your answer is what your coach reads.`}
            >
              Did you mostly eat to your target this week?
            </SectionLabel>
            <ChipRow
              options={[
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
                { value: 'untracked', label: "Didn't track" },
              ]}
              selected={calsAdherence}
              onSelect={setCalsAdherence}
            />
          </View>
        )}

        {showCycle && (
          <View style={styles.section}>
            <SectionLabel
              hint="If your period could be moving the scale this week, flag it. Your coach then makes no weight-based changes, so a normal rise or dip is not mistaken for fat gain or loss."
            >
              Cycle
            </SectionLabel>
            <OptionRow
              options={[
                { value: 'yes', label: 'Affecting the scale' },
                { value: 'no', label: 'Not this week' },
              ]}
              selected={cycle}
              onSelect={setCycle}
            />
          </View>
        )}
      </>
    );
  }

  // --- Setup gate (founder brief 2026-10-19) ---------------------------------
  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingHorizontal: t.screenPadding }}>
          <CoachingSetupCard surface="checkin" onPress={() => navigation.navigate('CoachingSetup')} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- Gate screens ----------------------------------------------------------
  if (loading || gateState === 'loading') {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingHorizontal: t.screenPadding }}>
          <SkeletonCard height={72} />
          <SkeletonCard height={160} />
          <SkeletonCard height={120} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gateState === 'wrong_day') {
    const dayName = DAYS_FULL[checkinDayNum];
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34 (comprehension-trust-audit-2026-08-06): the shared BackHeader
            replaces the hand-rolled back-chevron header this gate used to
            draw locally (styling.md "Header trio" - no fourth hand-rolled
            shape). onBack is explicit so this keeps calling the SAME
            navigation prop the old handler used, not whatever BackHeader's
            own useNavigation() resolves. Empty card style below mirrors the
            BodyMetrics empty state for visual consistency. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={[styles.gateScroll, live.gateScroll]}>
          <View style={[styles.gateCard, live.gateCard]}>
            <Ionicons name="calendar-outline" size={40} color={t.colors.surface3} />
            <Text style={[styles.gateTitle, live.gateTitle]}>Come back on {dayName}</Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              Your check-in day is {dayName}. Coaching runs on a weekly rhythm tied to that day, so the numbers compare like for like each time.
            </Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              You can change the day in your coaching reminder settings. In the meantime, log your weight each morning from the Today tab. Every reading makes the trend more accurate.
            </Text>
          </View>
          <Button
            title="Change check-in day"
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={() => navigation.navigate('CoachingReminders')}
            accessibilityLabel="Change check-in day"
            style={styles.gateDefer}
          />
          <Button
            title="Got it"
            onPress={() => navigation.goBack()}
            accessibilityLabel="Got it"
            style={styles.gateCta}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // OB-7: exactly one day late. The same week is still reviewable, so offer
  // the override with the same softer-accuracy framing the weights gate uses,
  // rather than costing the user a whole coaching cycle.
  if (gateState === 'already_done') {
    const dayName = DAYS_FULL[checkinDayNum];
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34 (comprehension-trust-audit-2026-08-06): the shared BackHeader
            replaces the hand-rolled back-chevron header this gate used to
            draw locally (styling.md "Header trio" - no fourth hand-rolled
            shape). onBack is explicit so this keeps calling the SAME
            navigation prop the old handler used, not whatever BackHeader's
            own useNavigation() resolves. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={[styles.gateScroll, live.gateScroll]}>
          <View style={[styles.gateCard, live.gateCard]}>
            <Ionicons name="checkmark-circle-outline" size={40} color={t.colors.success} />
            <Text style={[styles.gateTitle, live.gateTitle]}>You&apos;re all caught up</Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              Your {dayName} check-in went in and your coach has reviewed the week. There&apos;s nothing you need to do here.
            </Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              Your next check-in is on {dayName} as normal.
            </Text>
          </View>
          <Button
            title="View your coach review"
            onPress={() => navigation.navigate('CoachOutput', { weekStart: localWeekStartMs(weekAnchorMs) })}
            accessibilityLabel="View your coach review"
            style={styles.gateCta}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gateState === 'day_late') {
    const dayName = DAYS_FULL[checkinDayNum];
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34 (comprehension-trust-audit-2026-08-06): the shared BackHeader
            replaces the hand-rolled back-chevron header this gate used to
            draw locally (styling.md "Header trio" - no fourth hand-rolled
            shape). onBack is explicit so this keeps calling the SAME
            navigation prop the old handler used, not whatever BackHeader's
            own useNavigation() resolves. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={[styles.gateScroll, live.gateScroll]}>
          <View style={[styles.gateCard, live.gateCard]}>
            <Ionicons name="calendar-outline" size={40} color={t.colors.surface3} />
            <Text style={[styles.gateTitle, live.gateTitle]}>Your check-in day was {dayName}</Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              You&apos;re one day late, so the week you missed can still be reviewed. If travel or illness pushed you off your day, check in now rather than lose the week.
            </Text>
            <Text style={[styles.gateBody, live.gateBody]}>
              A day&apos;s delay makes this check-in slightly less accurate than checking in on {dayName}. Your next check-in is back on {dayName} as normal.
            </Text>
          </View>
          <Button
            title="Check in anyway"
            onPress={() => setGateState('open')}
            accessibilityLabel="Check in anyway"
            style={styles.gateCta}
          />
          <Button
            title={`Wait for ${dayName}`}
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={() => navigation.goBack()}
            style={styles.gateDefer}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gateState === 'too_soon') {
    const { daysToWait, firstCheckinLabel, scheduledDayName, hasStartedBaseline } = tooSoonCtx;
    const safeFirstCheckinLabel = firstCheckinLabel?.startsWith(scheduledDayName)
      ? firstCheckinLabel
      : `your next ${scheduledDayName}`;
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34: same BackHeader swap as the header above - these gates never
            showed a title, so this keeps the same "Weekly check-in" title
            the other gate states now carry, per the audit ruling. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={styles.gateCenterScroll}>
          <View style={[styles.gateIconWrap, live.gateIconWrap]}>
            <Ionicons name="time-outline" size={32} color={t.colors.primary} />
          </View>
          <Text style={[styles.gateTitle, live.gateTitle]}>First check-in needs more data</Text>
          {hasStartedBaseline ? (
            <Text style={[styles.gateBody, live.gateBody]}>
              Your coach needs at least {FIRST_CHECKIN_MIN_DAYS} days of data before the first weekly check-in. Right now there {daysToWait === 1 ? 'is 1 day' : `are ${daysToWait} days`} to go.
              {'\n\n'}
              Volyume waits for your next {scheduledDayName} after that, so each check-in compares like for like. Keep logging your morning weight each day, and food if you use the food diary. Your first check-in opens on {safeFirstCheckinLabel}.
              {'\n\n'}
              {/* PM-07 (D96): "the first review sets your baseline" was true,
                  honest and said only AFTER the first check-in, inside the
                  hold receipt. Said here too, before the work. */}
              That first review sets your starting point, so your coach may keep your targets the same rather than change them.
            </Text>
          ) : (
            <Text style={[styles.gateBody, live.gateBody]}>
              Your coach needs at least {FIRST_CHECKIN_MIN_DAYS} days of data before the first weekly check-in.
              {'\n\n'}
              Log your first morning weight from the Today tab to get started. Once there are enough days of data, your first check-in opens on your scheduled day: {scheduledDayName}.
              {'\n\n'}
              That first review sets your starting point, so your coach may keep your targets the same rather than change them.
            </Text>
          )}
          <Button
            title="Got it"
            onPress={() => navigation.goBack()}
            accessibilityLabel="Got it"
            style={styles.gateCta}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gateState === 'need_weights') {
    const dayName = DAYS_FULL[checkinDayNum];
    const remaining = MIN_WEIGH_INS - weighInsThisWeek;
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34: same BackHeader swap as the header above - these gates never
            showed a title, so this keeps the same "Weekly check-in" title
            the other gate states now carry, per the audit ruling. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={styles.gateCenterScroll}>
          <View style={[styles.gateIconWrap, live.gateIconWrap]}>
            <Ionicons name="scale-outline" size={32} color={t.colors.warning} />
          </View>
          <Text style={[styles.gateTitle, live.gateTitle]}>A few more weight readings needed</Text>
          <Text style={[styles.gateBody, live.gateBody]}>
            You have logged {weighInsThisWeek} {weighInsThisWeek === 1 ? 'morning' : 'mornings'} in the last 7 days. Your coach needs at least {MIN_WEIGH_INS} to calculate a reliable trend.
            {'\n\n'}
            Body weight shifts naturally each day due to fluid, food, and hormones. Logging every other day gives enough readings to smooth out those daily ups and downs and see what is actually changing. With fewer readings, the coaching adjustments will not be as accurate.
            {'\n\n'}
            Log {remaining} more {remaining === 1 ? 'morning' : 'mornings'} from the Today tab and come back on {dayName}.
          </Text>
          {/* OB-8: the label promises an action, so perform it. Deep-link to
              the Today tab's weight cell (TodayStrip) and pop its input open.
              This screen lives in ProfileStack, so a bare navigate('Home')
              would be silently dropped in production (the F4 bug class);
              route via the parent tab navigator. The fresh param value means
              a repeat visit re-opens the input. */}
          <Button
            title="Log my weight first"
            onPress={() => navigateCrossTab(navigation, 'HomeTab', 'Home', { openWeightLog: Date.now() })}
            accessibilityLabel="Log my weight first"
            style={styles.gateCta}
          />
          <Button
            title="Check in anyway"
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={() => setGateState('open')}
            accessibilityLabel="Check in anyway"
            style={styles.gateDefer}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (gateState === 'load_error') {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {/* O34: same BackHeader swap as the header above - these gates never
            showed a title, so this keeps the same "Weekly check-in" title
            the other gate states now carry, per the audit ruling. */}
        <BackHeader title="Weekly check-in" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={styles.gateCenterScroll}>
          <View style={[styles.gateIconWrap, live.gateIconWrap]}>
            <Ionicons name="cloud-offline-outline" size={32} color={t.colors.warning} />
          </View>
          <Text style={[styles.gateTitle, live.gateTitle]}>Could not load your week</Text>
          <Text style={[styles.gateBody, live.gateBody]}>
            We could not load this week's data, so the check-in is paused to keep the coaching accurate.
          </Text>
          <Button
            title="Try again"
            onPress={() => { setLoading(true); setGateState('loading'); setReloadKey(k => k + 1); }}
            accessibilityLabel="Try again"
            style={styles.gateCta}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- Main check-in screen --------------------------------------------------

  // COPY-002: plain visible header. The Precision Coaching branding stays in
  // the supporting copy (gate and intro text), it does not need to lead here.
  const checkinDayLabel = 'Weekly check-in';

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {/* Header. O34 (comprehension-trust-audit-2026-08-06) reviewed this
          site too: NOT migrated to BackHeader, a justified wizard exception
          (styling.md "Header trio") rather than an oversight. BackHeader
          only takes a plain title, no room for the StepBar/"Quick check-in"
          tag under it, and its back action has no disabled/busy slot -
          this one locks navigation mid-submit-beat (busy || submitSuccess,
          see M4 comment below) and steps back through the wizard before
          it ever calls navigation.goBack(). The six gate screens above
          carried none of that and are the real drift this finding fixes. */}
      <View style={[styles.headerBar, live.headerBar]}>
        <TouchableOpacity
          onPress={() => (!fastEligible && step > 0) ? setStep(s => s - 1) : navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={(!fastEligible && step > 0) ? 'Previous step' : 'Back'}
          // M4 review: leaving the step mid-submit-beat unmounts the submit
          // Button and strands its success marker, so the stashed post-save
          // continuation would later fire without a tap. Lock navigation for
          // the brief beat (busy = saving, submitSuccess = checkmark showing).
          disabled={busy || submitSuccess}
          accessibilityState={{ disabled: busy || submitSuccess }}
        >
          <Ionicons name="chevron-back" size={24} color={t.colors.textPrimary} />
        </TouchableOpacity>
        <View
          style={styles.headerCenter}
          accessible
          accessibilityLabel={fastEligible ? `${checkinDayLabel}, quick check-in` : `${checkinDayLabel}, step ${step + 1} of ${TOTAL_STEPS}`}
        >
          <Text style={[styles.headerTitle, live.headerTitle]}>{checkinDayLabel}</Text>
          {fastEligible
            ? <Text style={[styles.headerQuickTag, live.headerQuickTag]}>Quick check-in</Text>
            : <StepBar current={step} total={TOTAL_STEPS} />}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, live.scrollContent]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Optional pre-check-in scan prompt (integration-plan.md §5): at
              the top, above both the wizard's first step and the Fast
              Check-In card. Never rendered on later wizard steps. */}
          {showScanPrompt && (fastEligible || step === 0) && (
            <ScanPromptCard
              onScan={() => navigation.navigate('ProgressPhotos')}
              onDismiss={() => setScanPromptDismissed(true)}
            />
          )}

          {/* Ritual intro, only on the wizard's first step */}
          {!fastEligible && step === 0 && (
            <View style={styles.ritualIntro}>
              <Text style={[styles.ritualIntroTitle, live.ritualIntroTitle]}>{checkinDayLabel}</Text>
              {/* C5-P20-02 (D96): before this, a first-timer answered four
                  sections under a promise of "the weekly coaching decision
                  straight away" and landed on "Building your baseline". The
                  first-run line names the baseline outcome BEFORE the work,
                  reusing the wording already approved on the hold receipt
                  (coachLedger: "the first review sets your baseline"). It
                  does not promise a hold either: on most enrolment days the
                  first review is a real decision, so the line says the
                  targets may hold rather than that they will. */}
              <Text style={[styles.ritualIntroSub, live.ritualIntroSub]}>
                {hasPriorReview === false
                  ? "Four short sections. Volyume combines them with what you have logged, then shows what your coach makes of the week. Your first review sets the starting point future weeks are measured against, so your coach may keep your targets the same rather than change them."
                  : "Four short sections. Volyume combines them with what you have logged, then shows the weekly coaching decision straight away."}
              </Text>
            </View>
          )}

          {/* Week label */}
          <Text style={[styles.weekLabel, live.weekLabel]}>{weekLabel}</Text>

          {alreadyCheckedIn && (fastEligible || step === 0) && (
            <View style={[styles.alreadyInRow, live.alreadyInRow]}>
              <Ionicons name="checkmark-circle" size={16} color={t.colors.success} />
              <Text style={[styles.alreadyInText, live.alreadyInText]}>
                You have checked in this week. Your answers are loaded. Edit them and resubmit to update.
              </Text>
            </View>
          )}

          {/* Content: condensed fast card, or the four-step wizard */}
          {fastEligible ? renderFastCheckIn() : (
            <>
              {step === 0 && renderStep0()}
              {step === 1 && renderStep1()}
              {step === 2 && renderStep2()}
              {step === 3 && renderStep3()}
            </>
          )}

          {/* Navigation CTA */}
          <View style={styles.ctaRow}>
            {fastEligible ? (
              <Button
                title={hasPriorReview === false ? 'See my first review' : "See this week's coaching"}
                onPress={handleSubmit}
                disabled={!fastCanSubmit}
                state={submitSuccess ? 'success' : busy ? 'loading' : 'idle'}
                onSettled={handleSubmitSettled}
              />
            ) : step < TOTAL_STEPS - 1 ? (
              <Button
                title="Next"
                trailingIcon="arrow-forward"
                onPress={() => setStep(s => s + 1)}
                disabled={!stepCanAdvance(step)}
                accessibilityState={{ disabled: !stepCanAdvance(step) }}
                accessibilityLabel="Next"
              />
            ) : (
              <Button
                title={hasPriorReview === false ? 'See my first review' : "See this week's coaching"}
                onPress={handleSubmit}
                disabled={!stepCanAdvance(step)}
                state={submitSuccess ? 'success' : busy ? 'loading' : 'idle'}
                onSettled={handleSubmitSettled}
              />
            )}
          </View>

          {/* COMP-008: escape from the fast card into the full wizard. */}
          {fastEligible && (
            <TouchableOpacity
              style={[styles.fastExpandBtn, live.fastExpandBtn]}
              onPress={() => { setForceFullWizard(true); setStep(0); }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Add more detail"
              // M4 review: same as the back chevron, do not let the fast card
              // jump into the wizard mid-submit-beat and strand the marker.
              disabled={busy || submitSuccess}
              accessibilityState={{ disabled: busy || submitSuccess }}
            >
              <Ionicons name="create-outline" size={16} color={t.colors.textSecondary} />
              <Text style={[styles.fastExpandText, live.fastExpandText]}>Add more detail</Text>
            </TouchableOpacity>
          )}

          {fastEligible && !fastCanSubmit && (
            <Text style={[styles.ctaHint, live.ctaHint]}>
              {calsAsk && calsAdherence == null && energyScore !== null && sorenessScore !== null
                ? 'Answer the question about your eating to continue.'
                : 'Rate your energy and soreness to continue.'}
            </Text>
          )}

          {!fastEligible && !stepCanAdvance(step) && step !== 1 && (
            <Text style={[styles.ctaHint, live.ctaHint]}>
              {step === 0 ? 'Rate your energy to continue.' : step === 2 ? 'Rate your soreness to continue.' : 'Pick how training felt to continue.'}
            </Text>
          )}

          <View style={styles.bottomPad} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// --- Styles -------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },

  // -- Gate screens ------------------------------------------------------------
  // gateHeader/gateHeaderTitle removed (O34, comprehension-trust-audit-
  // 2026-08-06): the six gate states now render the shared BackHeader
  // instead of a hand-rolled back-chevron header.
  // Centred wrapper kept for the other gate states (loading / etc.) that
  // still use it elsewhere on this screen.
  gateCenter: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: spacing.xxl, gap: spacing.lg,
  },
  gateCenterScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xxl,
    gap: spacing.lg,
  },
  gateIconWrap: {
    width: 72, height: 72, borderRadius: circle(72),
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm,
  },
  // Empty-state card matches BodyMetricsScreen.emptyCard so the visual
  // language is consistent across info screens.
  gateScroll: {
    padding: spacing.lg, gap: spacing.lg,
  },
  gateCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xxl,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', gap: spacing.md,
  },
  gateTitle: {
    ...type.title, color: colors.textSecondary,
    textAlign: 'center',
  },
  gateBody: {
    ...type.bodySm, color: colors.textMuted,
    textAlign: 'center',
  },
  // 2026-08-06 (founder device report, quiet-action convergence): the gate
  // CTAs render the shared Button now; only layout crumbs stay local.
  gateCta: { marginTop: spacing.md },
  gateDefer: { alignSelf: 'center', marginTop: spacing.sm },

  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  backBtn: { width: 32, alignItems: 'flex-start' },
  headerCenter: { flex: 1, alignItems: 'center', gap: spacing.xs },
  headerTitle: {
    fontSize: fontSize.md,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  headerSpacer: { width: 32 },

  stepBar: { flexDirection: 'row', gap: spacing.xs },
  stepDot: {
    width: 20, height: 4, borderRadius: radius.hair,
    backgroundColor: colors.surface3,
  },
  stepDotDone: { backgroundColor: withAlpha(colors.primary, alpha.strong) },
  stepDotActive: { backgroundColor: colors.primary },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },

  weekLabel: {
    ...type.label,
    color: colors.primary,
    marginBottom: spacing.lg,
  },
  alreadyInRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
    backgroundColor: colors.surface2, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  alreadyInText: { ...type.bodySm, flex: 1, color: colors.textSecondary },
  stepHeading: {
    ...type.h3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  stepSubtitle: {
    ...type.bodySm,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },

  section: { marginBottom: spacing.xl },
  sectionLabelWrap: { marginBottom: spacing.sm, gap: spacing.xxs },
  sectionLabel: {
    ...type.label,
    color: colors.textSecondary,
  },
  sectionHint: {
    ...type.caption,
    color: colors.textMuted,
  },

  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  ratingChip: {
    flex: 1,
    minWidth: 52,
    minHeight: 58,
    alignSelf: 'stretch',
    justifyContent: 'center',
    borderRadius: radius.md,
    paddingHorizontal: spacing.xs,
  },
  ratingChipLabel: { textAlign: 'center', lineHeight: 16 },

  optionRow: { flexDirection: 'row', gap: spacing.sm },
  optionChip: {
    flex: 1,
    minHeight: 48,
    alignSelf: 'stretch',
    justifyContent: 'center',
    borderRadius: radius.md,
    paddingHorizontal: spacing.xs,
  },
  optionChipLabel: { ...type.label, textAlign: 'center' },

  weightSummaryRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface2, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
  },
  weightSummaryText: { flex: 1, fontSize: fontSize.sm, color: colors.textSecondary },
  weightSummaryMissed: { ...type.caption, color: colors.textMuted, fontStyle: 'italic' },

  skipNote: {
    ...type.bodySm, color: colors.textMuted, fontStyle: 'italic',
    paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
    backgroundColor: colors.surface2, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  skipNoteTappable: {
    fontSize: fontSize.sm, color: colors.primary,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
    backgroundColor: colors.primaryBg, borderRadius: radius.md,
    borderWidth: 1, borderColor: withAlpha(colors.primary, alpha.edge),
  },

  // -- Progress scan evidence (integration-plan.md §5) ------------------------
  scanEvidenceHeadline: { ...type.bodySm, color: colors.textPrimary },
  scanEvidenceDetail: { ...type.caption, color: colors.textSecondary, marginTop: spacing.xxs },
  scanEvidenceConfidence: { ...type.caption, color: colors.textMuted, marginTop: spacing.xxs },
  scanPromptCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: spacing.lg,
  },
  scanPromptTitle: { ...type.label, color: colors.textPrimary },
  scanPromptBody: { ...type.captionTight, color: colors.textSecondary },
  scanPromptActions: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs,
  },
  scanPromptActionPrimary: {
    fontSize: fontSize.sm, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: colors.primary,
  },
  scanPromptActionSecondary: {
    fontSize: fontSize.sm, color: colors.textMuted,
  },
  autoDerivedNote: {
    ...type.caption, color: colors.textSecondary,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
    fontStyle: 'italic',
  },
  plannedBackstop: {
    backgroundColor: colors.surface2,
    borderWidth: 1, borderColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  plannedBackstopText: { ...type.caption, color: colors.textPrimary },
  plannedBackstopBtn: { alignSelf: 'flex-start', borderRadius: radius.md },
  plannedBackstopBtnText: { fontSize: fontSize.sm },

  shortFieldContainer: { width: 120 },
  shortField: {
    borderRadius: radius.md,
    minHeight: 52,
  },
  shortFieldInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.lg,
    fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
  },
  notesFieldContainer: { gap: 0 },
  notesField: {
    borderRadius: radius.md,
    minHeight: 96,
  },
  notesFieldInput: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    minHeight: 96,
    lineHeight: 22,
  },
  charCount: { ...type.num('caption'), color: colors.textMuted, textAlign: 'right', marginTop: spacing.xs },

  perfGrid: { gap: spacing.sm },
  perfCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md, paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface2, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.borderSubtle,
  },
  perfCardSelected: { backgroundColor: colors.primaryBg, borderColor: colors.primary },
  perfCardText: { ...type.label, color: colors.textSecondary, flex: 1 },
  perfCardTextSelected: { color: colors.primary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },

  ctaRow: { marginTop: spacing.lg },
  ctaHint: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted, marginTop: spacing.sm },

  // -- COMP-008 Fast Check-In ------------------------------------------------
  headerQuickTag: { fontSize: fontSize.xs, color: colors.textMuted },
  fastSummaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xl,
  },
  fastSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  fastSummaryIcon: { width: 18 },
  fastSummaryLabel: { fontSize: fontSize.sm, color: colors.textSecondary, width: 76 },
  fastSummaryValue: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary },
  // Wave A B6: muted provenance line under the fast summary rows.
  fastSummaryProvenance: { ...type.caption, color: colors.textMuted, marginTop: spacing.xs },
  fastExpandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: touchTarget.minimum,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    // Founder, 2026-09-26: this sat flush against the submit button above it
    // (the scroll content has no gap of its own); one step of air between
    // two stacked controls.
    marginTop: spacing.sm,
  },
  fastExpandText: { ...type.label, color: colors.textPrimary },

  bottomPad: { height: spacing.xxl },

  ritualIntro: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  muscleChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  muscleChip: {
    paddingVertical: spacing.xs,
  },

  ritualIntroTitle: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.black,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  ritualIntroSub: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

// CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): buildLiveStyles
// is the shared "frozen base + live override" map for this screen's function-
// component scopes (StepBar, SectionLabel, OptionRow, ScanPromptCard,
// WeeklyCheckInScreen) -- each calls `const t = useTheme(); const live =
// buildLiveStyles(t);` and appends `live.KEY` after `styles.KEY` in every
// style array, same pattern as WorkoutSummaryScreen.js's buildLiveStyles.
// Extracted to one function so the scopes can never drift out of step with
// each other or with the frozen `styles` block above -- every key here
// mirrors only the colour/fontSize/type-bearing sub-properties of the
// matching frozen style, at identical rest values; pure layout keys (flex/
// gap/padding/width, no token) are correctly omitted, there is nothing to
// unfreeze for them. ChipRow has no colour/fontSize/type tokens at all in
// its own styles, so it stays untouched -- there is nothing for it to
// unfreeze.
function buildLiveStyles(t) {
  return {
    scrollContent: { paddingHorizontal: t.screenPadding },
    gateScroll: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    gateIconWrap: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    gateCard: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    gateTitle: { ...t.type.title, color: t.colors.textSecondary },
    gateBody: { ...t.type.bodySm, color: t.colors.textMuted },
    headerBar: { paddingHorizontal: t.screenPadding, borderBottomColor: t.colors.border, backgroundColor: t.colors.background },
    headerTitle: { fontSize: t.fontSize.md, color: t.colors.textPrimary },
    stepDot: { backgroundColor: t.colors.surface3 },
    stepDotDone: { backgroundColor: withAlpha(t.colors.primary, alpha.strong) },
    stepDotActive: { backgroundColor: t.colors.primary },
    weekLabel: { ...t.type.label, color: t.colors.primary },
    alreadyInRow: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    alreadyInText: { ...t.type.bodySm, color: t.colors.textSecondary },
    stepHeading: { ...t.type.h3, color: t.colors.textPrimary },
    stepSubtitle: { ...t.type.bodySm, color: t.colors.textSecondary },
    sectionLabel: { ...t.type.label, color: t.colors.textSecondary },
    sectionHint: { ...t.type.caption, color: t.colors.textMuted },
    optionChipLabel: { ...t.type.label },
    weightSummaryRow: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    weightSummaryText: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    weightSummaryMissed: { ...t.type.caption, color: t.colors.textMuted },
    skipNote: { ...t.type.bodySm, color: t.colors.textMuted, backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    skipNoteTappable: { fontSize: t.fontSize.sm, color: t.colors.primary, backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, alpha.edge) },
    scanEvidenceHeadline: { ...t.type.bodySm, color: t.colors.textPrimary },
    scanEvidenceDetail: { ...t.type.caption, color: t.colors.textSecondary },
    scanEvidenceConfidence: { ...t.type.caption, color: t.colors.textMuted },
    scanPromptCard: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    scanPromptTitle: { ...t.type.label, color: t.colors.textPrimary },
    scanPromptBody: { ...t.type.captionTight, color: t.colors.textSecondary },
    scanPromptActionPrimary: { fontSize: t.fontSize.sm, color: t.colors.primary },
    scanPromptActionSecondary: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    autoDerivedNote: { ...t.type.caption, color: t.colors.textSecondary },
    plannedBackstop: { backgroundColor: t.colors.surface2, borderColor: t.colors.primary },
    plannedBackstopText: { ...t.type.caption, color: t.colors.textPrimary },
    plannedBackstopBtnText: { fontSize: t.fontSize.sm },
    shortFieldInput: { fontSize: t.fontSize.lg },
    charCount: { ...t.type.num('caption'), color: t.colors.textMuted },
    perfCard: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    perfCardSelected: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    perfCardText: { ...t.type.label, color: t.colors.textSecondary },
    perfCardTextSelected: { color: t.colors.primary },
    ctaHint: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    headerQuickTag: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    fastSummaryCard: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    fastSummaryLabel: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    fastSummaryValue: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    fastSummaryProvenance: { ...t.type.caption, color: t.colors.textMuted },
    fastExpandBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    fastExpandText: { ...t.type.label, color: t.colors.textPrimary },
    ritualIntroTitle: { fontSize: t.fontSize.xl, color: t.colors.textPrimary },
    ritualIntroSub: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
  };
}
