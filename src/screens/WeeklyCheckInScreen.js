import { MIN_INTAKE_DAYS } from '../lib/coachContext';
import { useState, useEffect, useCallback, useRef } from 'react';
import { formatEnergy, energyUnitLabel } from '../lib/format';
import { appAlert } from '../components/AppAlert';
import { View, ScrollView, StyleSheet, BackHandler, useWindowDimensions } from 'react-native';
import KeyboardAvoid from '../components/KeyboardAvoid';
import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../store/useAppStore';
import { pregnancyIn } from '../lib/bodyAnswers';
import { useShallow } from 'zustand/react/shallow';
import { formatBodyWeightShort } from '../lib/units';
import { computeEWMA, getLatestEwma, getEwmaSevenDaysAgo, parseNoteFlags } from '../lib/weeklyCoach';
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
import {
  formatWeekRange, hasLoggedToday, earliestWeightTs,
  deriveTrainingPerformance, deriveCalsAdherence, finishedLoggedDays, stripAutoNotes,
  everyLoggedDays, deriveCalsAdherenceEveryDay, storedCalsAnswer, prefillCalsAnswer,
  trainingSummarySentence, trainingSummaryPhrase, weightSummaryLine, coverageSentence, thinDiaryEatHint,
} from '../lib/checkinDerive';
import { WEEK_CHANGED_NOTE, WEEK_CHANGED_QUESTION, WEEK_CHANGED_HINT, saidWeekChanged } from '../lib/bestCoach/weekChanged';
import { readWeekChangedDue } from '../lib/bestCoach/reads';
// M4: the submit haptic now rides the Button primitive's success beat
// (audit 03b §3.3b), so this screen no longer calls the vocabulary itself.
import Button, { TextAction } from '../components/Button';
import CoachingSetupCard from '../components/CoachingSetupCard';
import CoachingPausedCard from '../components/CoachingPausedCard';
import WeekDifferentOffer from '../components/checkin/WeekDifferentOffer';
import useCoachingPause, { useResumeCoaching } from '../hooks/useCoachingPause';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import ScreenHeader from '../components/ScreenHeader';
import { PageSideContext, usePageSide } from '../components/Page';
import PromptCard from '../components/PromptCard';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import Type from '../components/Type';
import Icon from '../components/Icon';
import ScalePicker from '../components/ScalePicker';
import Chip from '../components/Chip';
import ChipRow from '../components/ChipRow';
import TextField from '../components/TextField';
import { SkeletonPage } from '../components/States';
import { getRollupsForRange, getPlannedDaysInRange, confirmPlannedDay } from '../lib/food/db';
import { confirmPlannedBeforeEating, allergenTagsOf } from '../lib/food/allergenGuard';
import { getCycleTracking, shouldShowCycleQuestion } from '../lib/cyclePrefs';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { requestNotificationPermissions, getNotificationPermissionStatus, scheduleNextCheckinReminder, scheduleWeeklyCoachReady, scheduleMissedCheckinFollowups } from '../lib/notifications';
import { logError, logWarn } from '../lib/errorLog';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import { audit } from '../lib/observability';
import { useToast } from '../components/Toast';
// LOC-1024 (F-060): the authored plan's legs question asks about training, not about how the body looks. "Yes" is the
// answer that has always meant "add the set" (recordAuthoredLegsAnswer 'yes' -> authoredCoach's +1 quad and hamstring
// set, once a block), so the stored value and the coaching are unchanged; only the words are. The question is asked when
// NEXT week is a Growth week and a "yes" adds the sets to that week (authoredLegsQuestionDue), so it says exactly that.
// What a typed note does (weeklyCoach.js parseNoteFlags and assessDataConfidence); anything else is for the person.
export const NOTE_HINT = 'Optional. Illness or an injury stops your coach adding sets. Any note marks the week as unusual, so your coach reads it with less certainty.';

export const LEGS_QUESTION = 'Do you want more quad and hamstring work in your next Growth week?';
export const LEGS_QUESTION_HINT = 'If you do, your plan adds 1 set each to quads and hamstrings, once a block';

// COMP-023: the first-check-in gate constants live in trialActivation.js as the
// single source of truth, so the day-3 unlock date this screen gates on and the
// date the trial moment promises can never drift apart.
import { FIRST_CHECKIN_MIN_DAYS, MIN_WEIGH_INS } from '../lib/trialActivation';
import { earlyCheckinReason, earlyCheckinNote, recordEarlyCheckin } from '../lib/earlyCheckin';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { trackNow } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
import useScreenReady from '../lib/telemetry/useScreenReady';
import { scalePickerOptions, isNumericScale } from '../lib/checkInChipText';
import { CALORIE_ANSWER_WORDS, CALORIE_CHIP_OPTIONS } from '../lib/coachOutput/checkinVocabulary';
import useHideNumbers from '../hooks/useHideNumbers';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// --- Sub-components -----------------------------------------------------------

// The option sets, written once. A set is either all numeric (a 1 to 5 scale:
// the word on top, the number under it, spoken "Below normal, 2 of 5") or all
// words (the calorie answer's come from coachOutput/checkinVocabulary.js); lib/checkInChipText.js makes both.
const ENERGY_OPTIONS = scalePickerOptions([
  { value: 1, label: 'Low' },
  // Design audit r13 R2 / W-023: "Below normal" wrapped to two and three lines, so the chip prints "Below" (the number
  // 2 sits under it) and the full phrase stays the spoken name. The stored value is unchanged.
  { value: 2, label: 'Below normal', short: 'Below' },
  { value: 3, label: 'Normal' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'High' },
]);
const STRESS_OPTIONS = scalePickerOptions([
  { value: 1, label: 'Low' },
  { value: 2, label: 'Mild' },
  { value: 3, label: 'Moderate', short: 'Medium' },
  { value: 4, label: 'High' },
  // Design audit nine: one short word, so the fifth chip fits its box at 360 with the same padding as the rest.
  { value: 5, label: 'Severe' },
]);
const SORENESS_OPTIONS = scalePickerOptions([
  { value: 1, label: 'None' },
  { value: 2, label: 'Mild' },
  { value: 3, label: 'Moderate', short: 'Medium' },
  { value: 4, label: 'High' },
  // Design audit nine: one short word, so the fifth chip fits its box at 360 with the same padding as the rest.
  { value: 5, label: 'Severe' },
]);
// LOC-872 (F-079): the calorie answer's words come from checkinVocabulary, the
// one place they are written, so the check-in, the quick summary and the
// coaching result's week rows say the same thing.
// Round 7 (2026-12-20, V7-001): the chip PRINTS "On target" so the three answers share one line at 412 and 360; the spoken label and the stored 'yes' are unchanged.
const EAT_OPTIONS = scalePickerOptions(CALORIE_CHIP_OPTIONS.map((o) => (o.value === 'yes' ? { ...o, short: 'On target' } : o)));

// Device-local, per person: the scan offer's "Not now" is remembered for the
// check-in week it was said in, and the daily weight reminder ask is made once.
const scanOfferDismissedKey = (userId) => `@volyume_checkin_scan_offer_dismissed_${userId}`;
const weightReminderAskedKey = (userId) => `@volyume_checkin_weight_reminder_asked_${userId}`;

/** The screen's one solid action: every gate and the form draw it here, so there is one main button in the file. */
function MainAction(props) {
  return <Button {...props} />;
}

/** One scale or choice question: the question, an optional reason, then the choices. */
function Question({ label, hint, required = false, children }) {
  // Design round 6 (V6-001, 2026-12-20): every question group is one filled panel, as the Wellbeing check draws its own.
  return (
    <Card padding="lg" style={styles.question}>
      <Type role="label">{label}</Type>
      {/* Design round 4 (2026-12-20, X-035): "Required" is a muted detail under the label, so a question label always has the
          whole line (it wrapped beside the word at 360). Kit pass 2: a question that holds the main button says so. */}
      {required ? <Type role="detail" tone="muted">Required</Type> : null}
      {hint ? <Type role="sub" tone="muted" style={styles.hint}>{hint}</Type> : null}
      <View style={styles.questionBody}>{children}</View>
    </Card>
  );
}

/**
 * One line of the quick check-in's summary, as the approved check-in draws it (`src/preview/b/coach/CheckIn.js`):
 * the name in the label type, its value one muted line in the detail type beside it, never bold and never in a
 * second column of its own. Two columns with a shared left edge for the values (W-024), the value under its name at large text. A tick, when the row is a good outcome, follows the value (item 12).
 */
function SummaryLine({ label, value, good }) {
  const t = useTheme();
  const stacked = useStackAtLargeText();
  // Design audit r13 W-024 (V-095): name and value are a two-column grid with ONE shared left edge for the values
  // (the name column is one width for both rows), the value left-aligned and wrapping inside its column; at large text
  // the value drops under its name instead. It was a right-aligned value that fell under its name at 360, read as broken.
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={[styles.summaryRow, stacked ? styles.summaryRowStacked : styles.summaryRowGrid]}>
      <View style={stacked ? undefined : styles.summaryName}>
        <Type role="label">{label}</Type>
      </View>
      <View style={styles.summaryValueWrap}>
        <Type role="detail" tone="muted" style={styles.summaryValue}>{value}</Type>
        {/* Item 12: a tick means a good outcome, and only that. */}
        {good ? <Icon name="check" role="inline" color={t.colors.success} /> : null}
      </View>
    </View>
  );
}

/**
 * A 1 to 5 scale (numbers under the words, the shared ScalePicker) or a word choice (the shared Chip, one pill per
 * answer, wrapping), so the check-in's controls are the same family as every other chip in the app (owner order
 * 19 Dec 2026). Either way a second tap on the chosen answer clears it. What each answer stores is the caller's.
 */
function Choices({ options, value, onChange, label }) {
  const narrow = useWindowDimensions().width < 400;
  if (isNumericScale(options)) {
    return (
      <ScalePicker
        options={options}
        value={value}
        onChange={onChange}
        allowClear
        showValues
        accessibilityLabel={label}
      />
    );
  }
  // Design audit 2026-12-19 (#30, #33): word answers are the one shared ChipRow, equal-width chips, so "No" and
  // "Yes" (or the three calorie answers) share the row evenly instead of hugging their words. Short words share one
  // line; longer answers go two to a line; a sentence-long answer takes the whole line, so no answer is ever cramped.
  const longest = options.reduce((m, o) => Math.max(m, String(o.label != null ? o.label : o.value).length), 0);
  // Design audit r13 R2: three words of up to 15 letters do not share one 360 row (the longest calorie answer wrapped), so on a narrow phone a set whose longest word is over 12 letters stacks one to a line.
  const columns = narrow && options.length >= 3 && longest > 12 ? 1 : longest <= 15 ? options.length : longest <= 24 ? 2 : 1;
  return (
    <ChipRow
      options={options.map((opt) => {
        const word = opt.label != null ? String(opt.label) : String(opt.value);
        return { value: opt.value, label: word, accessibilityLabel: opt.accessibilityLabel || word };
      })}
      value={value}
      onChange={(v) => onChange(v === value ? null : v)}
      columns={columns}
      accessibilityLabel={label}
    />
  );
}

function StepBar({ current, total }) {
  const t = useTheme();
  return (
    <View
      style={styles.stepBar}
      accessible
      accessibilityLabel={`Step ${current + 1} of ${total}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.stepDot,
            { backgroundColor: i < current ? t.colors.textPrimary : i === current ? t.colors.marker : t.colors.surface3 },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * The page: the safe area, the header, then a scroller whose side padding is the
 * page token (usePageSide, the same number Page uses). It lays out its own
 * scroller, as the kit allows, because the check-in has text fields and the
 * scroller must keep taps working while the keyboard is up.
 */
function CheckInPage({ header, children, scrollRef }) {
  const t = useTheme();
  const side = usePageSide();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageSideContext.Provider value={side}>
        {header}
        <KeyboardAvoid style={styles.flex} keyboardVerticalOffset={0}>
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, { paddingHorizontal: side }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoid>
      </PageSideContext.Provider>
    </SafeAreaView>
  );
}

/**
 * A screen that says one thing and offers one way on (the gates, the load error).
 * One solid action; an optional quiet one under it as a text action.
 */
function GateView({ title, onBack, icon, heading, children, primary, quiet: quietAction }) {
  const t = useTheme();
  return (
    <CheckInPage header={<ScreenHeader variant="stack" title={title} onBack={onBack} />}>
      <Card padding="lg" style={styles.gateCard}>
        <Icon name={icon} role="feature" color={t.colors.textMuted} />
        <Type role="section" accessibilityRole="header">{heading}</Type>
        {children}
      </Card>
      <View style={styles.gateActions}>
        <MainAction title={primary.title} onPress={primary.onPress} accessibilityLabel={primary.title} />
        {quietAction ? (
          <TextAction label={quietAction.title} onPress={quietAction.onPress} accessibilityLabel={quietAction.title} />
        ) : null}
      </View>
    </CheckInPage>
  );
}

// Optional pre-check-in scan offer (integration-plan.md §5). Quiet, dismissible,
// never blocking, no streaks, no guilt copy. "Not now" is remembered for the
// check-in week (F-080), so it is not offered again that week.
// Design audit 2026-12-19 (round 2): the one dismissible prompt card (PromptCard), as Today's and Nutrition's
// prompts: title, line, the one action, and the cross on the panel's inner edge that says "Not now".
function ScanPromptCard({ onScan, onDismiss }) {
  return (
    <PromptCard
      style={styles.panel}
      title="Add a progress scan first?"
      line="A recent scan gives this check-in extra information from your photos. It is optional and skipping it changes nothing."
      actionKind="button"
      actionLabel="Do a scan"
      onAction={onScan}
      actionAccessibilityLabel="Do a scan"
      onDismiss={onDismiss}
      dismissLabel="Not now"
    />
  );
}

// The daily weight reminder ask (F-068): said once, here, in context, after the
// answers, instead of as an alert between the submit and the coaching decision.
// Shown only when the safety gate passes (see the effect that decides it).
function WeightReminderAsk({ onAccept, onDecline }) {
  return (
    <Card padding="lg" style={styles.panel} testID="weight-reminder-ask">
      <Type role="label">Daily weight reminders</Type>
      <Type role="sub" tone="muted" style={styles.panelBody}>
        Logging your weight each morning makes your coaching more accurate. A 7-day trend is much more reliable than a single reading. Would you like a daily reminder? It is optional and skipping it changes nothing.
      </Type>
      <View style={styles.panelActions}>
        <Button size="sm" variant="secondary" title="Turn on reminders" onPress={onAccept} accessibilityLabel="Turn on daily weight reminders" />
        <Button size="sm" variant="tertiary" title="Not now" onPress={onDecline} accessibilityLabel="Not now, no weight reminders" />
      </View>
    </Card>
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

// The same range the save checks (0 to 24), said under the field as it is typed.
const sleepOutOfRange = (text) => {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return false;
  const n = parseDecimalInput(trimmed);
  return !Number.isFinite(n) || n < 0 || n > 24;
};

export default function WeeklyCheckInScreen({ navigation }) {
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): no weekly check-in until coaching is set up. The card replaces it,
  // returned after the last hook (see "Setup gate" below).
  const coachingSetUp = useCoachingSetUp();
  // Lane F6 (N-027): while coaching is paused this page says so and offers one way on, in place of the form.
  const coachingPause = useCoachingPause();
  const resumeCoaching = useResumeCoaching();
  const t = useTheme();
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, bodyWeightUnits, energyUnit, scoffScore, mealPlanExcludeTags } = useAppStore(useShallow(s => ({
    user: s.user,
    // LOC-1207: the allergens the planned-meals confirm asks about.
    mealPlanExcludeTags: allergenTagsOf(s.userProfile),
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
  const submittingRef = useRef(false);
  useEffect(() => { maxStepRef.current = Math.max(maxStepRef.current, step); }, [step]);
  // Every step, and the move between the quick card and the full form, opens at its top.
  const scrollRef = useRef(null);
  // COMP-008 Fast Check-In: when set, the user has chosen to expand the
  // condensed card into the full four-step wizard. Lets the fast path stay an
  // offer, never a cage. Back from the wizard's first step clears it again
  // (F-084), so going back returns to the quick card instead of leaving.
  const [forceFullWizard, setForceFullWizard] = useState(false);
  useEffect(() => { scrollRef.current?.scrollTo?.({ y: 0, animated: false }); }, [step, forceFullWizard]);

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
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score takes away the same figures and judgement words. It
  // does NOT join `withholdWeight`, which also drops the food question: that answer feeds the safety detector, so a
  // person whose score is concerning is still asked it (with no calorie figure beside it).
  const scoreWithheld = safety.scoffPositive === true;
  // Pregnant or postnatal (bodyAnswers.js): the same for the weight read, and for the same reason not in `withholdWeight`.
  const weightReadOff = safety.weightReadOff === true;
  const pregnancyNow = useAppStore(pregnancyIn);
  const quiet = safety.suppressed || scoreWithheld || weightReadOff;
  const withholdWeight = withholdsWeightFigures(safety);
  const withholdTrend = withholdWeight || scoreWithheld || weightReadOff;
  const scanHidden = photoScanSuppressed || scoreWithheld || weightReadOff;
  const [scanEvidencePacket, setScanEvidencePacket] = useState(null);
  // F-080: "Not now" is remembered for the check-in week it was said in (the
  // week's start time, per person, on this device), so the offer is not shown
  // again that week. Unread until the stored value arrives, so the offer never
  // flashes on and then vanishes. No streaks, no guilt copy.
  const [scanOfferDismissedWeek, setScanOfferDismissedWeek] = useState(null);
  const [scanOfferRead, setScanOfferRead] = useState(false);
  // F-068: the daily weight reminder ask, decided by the safety gate and by
  // whether it was already answered (see the effect below). False until known.
  const [weightReminderAsk, setWeightReminderAsk] = useState(false);

  // --- Gate state --------------------------------------------------------------
  // 'loading' | 'already_done' | 'open' | 'load_error'. No gate page stands between the person and their check-in (F-066).
  const [gateState, setGateState] = useState('loading');
  // OB-7: when the user is exactly one day past their scheduled day, every
  // week window anchors to yesterday so the check-in reviews the week they
  // missed (matters when the scheduled day is Sunday, where "today" would
  // otherwise start a fresh Monday-anchored week).
  const [weekAnchorMs, setWeekAnchorMs] = useState(() => Date.now());
  // PIPE-006: bump to re-run the loader after a load failure, so the error
  // state is recoverable rather than failing open into the form.
  const [reloadKey, setReloadKey] = useState(0);
  // LOC-1205 (F-066): why this check-in is early (see lib/earlyCheckin.js), or null. It never blocks the form.
  const [earlyReason, setEarlyReason] = useState(null);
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
  // True while the answer shown is one the app read from the diary, not one the person gave (storedCalsAnswer).
  const calsFromDiaryRef = useRef(false);
  // The finished-days reading behind a pre-filled answer. The held draft carries this, not the answer shown, so a
  // cautious 'no' shown in the morning is not held to be saved after the day in progress has caught up.
  const calsFinishedRef = useRef(null);
  const chooseCals = useCallback((value) => {
    calsFromDiaryRef.current = false;
    setCalsAdherence(value);
  }, []);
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
  // question gains a hint pointing at Injuries and limitations, so the weekly loop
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
  // Best coach 2.13: the one question the data cannot answer (bestCoach/weekChanged.js). Optional, rarely shown.
  const [weekChangedDue, setWeekChangedDue] = useState(false);
  const [weekChanged, setWeekChanged] = useState(null); // 'yes'|'no'
  const [legsFlat, setLegsFlat] = useState(null); // 'yes'|'no'|null

  // Step 4, Training
  const [trainingPerformance, setTrainingPerformance] = useState(null); // 'exceeded'|'hit'|'struggled'|'dropped'
  // s7 / F-082 (owner answer 11 Dec 2026, register plan decision A): the
  // verdict the screen derives from the session count is a pre-selection for
  // the person to confirm, never their answer. Only a verdict they picked (or
  // one already stored on this week's row) is saved; otherwise null is saved
  // and the coach scores training from session adherence, as it does for
  // any check-in without a verdict. Nothing in the engine changes.
  const [trainingPerfChosen, setTrainingPerfChosen] = useState(false);
  const chooseTrainingPerformance = useCallback((v) => {
    setTrainingPerformance(v);
    setTrainingPerfChosen(true);
  }, []);

  // B5: leaving a check-in part-way with answers entered asks first. The baseline is the form as it stood once it opened
  // (anything stored for this week already filled in), so only what the person changed since counts. This is a confirm
  // on leaving only: the submit, the answers and what the coach reads from them are untouched.
  const signatureOf = (a) => JSON.stringify([
    a.energyScore, a.stressScore, a.sleepHours, a.calsAdherence, a.sorenessScore, a.soreMuscles, a.jointPain, a.notes,
    a.restrictionWeek, a.legsFlat, a.trainingPerformance, a.trainingPerfChosen, a.cycle,
  ]);
  const answersSignature = signatureOf({
    energyScore, stressScore, sleepHours, calsAdherence, sorenessScore, soreMuscles, jointPain, notes,
    restrictionWeek, legsFlat, trainingPerformance, trainingPerfChosen, cycle,
  });
  // The form as this visit opened it, restored draft included: only a change from it asks before leaving.
  const openedSignatureRef = useRef(null);
  const answersBaselineRef = useRef(null);
  // F3-3 (N-021, 2026-12-20; D255): the answers survive a leave, a background or a closed app. They are held in
  // the store (keyed by this week's start, mirrored to the device's secure store), restored silently when the
  // check-in opens, and cleared on submit and on sign-out. Never AsyncStorage or the database: health answers.
  const draftWeekKey = weekStart.getTime();
  const restorePendingRef = useRef(false);
  const signatureRef = useRef(null);
  signatureRef.current = answersSignature;
  useEffect(() => {
    if (!loading && gateState === 'open' && answersBaselineRef.current === null) {
      answersBaselineRef.current = answersSignature;
      openedSignatureRef.current = answersSignature;
      const restore = (draft) => {
        if (!draft || typeof draft !== 'object') return;
        restorePendingRef.current = true;
        // A held answer the app pre-filled is shown as it would be saved against the diary read now.
        const draftCals = draft.calsFromDiary ? storedCalsAnswer({
          answer: draft.calsAdherence ?? null,
          fromDiary: true,
          everyDayAnswer: autoDerived.calsMeta?.everyDayAnswer,
          everyDayCount: autoDerived.calsMeta?.everyDayCount ?? 0,
          minDays: MIN_INTAKE_DAYS,
        }) : draft.calsAdherence ?? null;
        if (draft.calsFromDiary) calsFinishedRef.current = draft.calsAdherence ?? null;
        openedSignatureRef.current = signatureOf({
          energyScore: draft.energyScore ?? null,
          stressScore: draft.stressScore ?? null,
          sleepHours: draft.sleepHours ?? '',
          calsAdherence: draftCals,
          sorenessScore: draft.sorenessScore ?? null,
          soreMuscles: Array.isArray(draft.soreMuscles) ? draft.soreMuscles : [],
          jointPain: draft.jointPain ?? null,
          notes: draft.notes ?? '',
          restrictionWeek: draft.restrictionWeek ?? null,
          legsFlat: draft.legsFlat ?? null,
          trainingPerformance: draft.trainingPerformance ?? null,
          trainingPerfChosen: !!draft.trainingPerfChosen,
          cycle: draft.cycle ?? null,
        });
        setEnergyScore(draft.energyScore ?? null);
        setStressScore(draft.stressScore ?? null);
        setSleepHours(draft.sleepHours ?? '');
        calsFromDiaryRef.current = !!draft.calsFromDiary;
        setCalsAdherence(draftCals);
        setSorenessScore(draft.sorenessScore ?? null);
        setSoreMuscles(Array.isArray(draft.soreMuscles) ? draft.soreMuscles : []);
        setJointPain(draft.jointPain ?? null);
        setNotes(draft.notes ?? '');
        setRestrictionWeek(draft.restrictionWeek ?? null);
        setLegsFlat(draft.legsFlat ?? null);
        setTrainingPerformance(draft.trainingPerformance ?? null);
        setTrainingPerfChosen(!!draft.trainingPerfChosen);
        setCycle(draft.cycle ?? null);
        if (Number.isInteger(draft.step)) setStep(draft.step);
        if (draft.forceFullWizard) setForceFullWizard(true);
      };
      const held = useAppStore.getState?.()?.checkInDrafts?.[String(draftWeekKey)];
      if (held) restore(held);
      else {
        // Nothing in memory (the app was closed): the stored copy, unless the person has started answering.
        useAppStore.getState?.()?.loadCheckInDraft?.(draftWeekKey)?.then((stored) => {
          if (signatureRef.current === answersBaselineRef.current) restore(stored);
        });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, gateState]);
  const checkInDirty = !submitSuccess && !busy && gateState === 'open'
    && openedSignatureRef.current !== null && answersSignature !== openedSignatureRef.current;
  useEffect(() => {
    // A submitted check-in is clean for good: submitSuccess drops again before the screen is left, so the ref decides.
    if (submittedRef.current) return;
    if (submitSuccess || busy || gateState !== 'open' || answersBaselineRef.current === null) return;
    const store = useAppStore.getState?.();
    if (!store?.setCheckInDraft) return;
    if (answersSignature === answersBaselineRef.current) {
      // The restore has not landed yet (or the person put every answer back): never clear a draft before it applies.
      if (restorePendingRef.current) return;
      if (store.checkInDrafts?.[String(draftWeekKey)]) store.clearCheckInDraft(draftWeekKey);
      return;
    }
    restorePendingRef.current = false;
    store.setCheckInDraft(draftWeekKey, {
      energyScore, stressScore, sleepHours, calsAdherence, sorenessScore, soreMuscles, jointPain, notes,
      restrictionWeek, legsFlat, trainingPerformance, trainingPerfChosen, cycle, step, forceFullWizard,
      calsFromDiary: calsFromDiaryRef.current,
      ...(calsFromDiaryRef.current ? { calsAdherence: calsFinishedRef.current } : null),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answersSignature, step, forceFullWizard, submitSuccess, busy, gateState]);
  const { allowLeave } = useUnsavedChangesGuard(navigation, checkInDirty, {
    title: 'Leave this check-in?',
    message: 'Your answers are kept for when you come back.',
    keepLabel: 'Keep editing',
    discardLabel: 'Leave',
  });

  const showCycle = shouldShowCycleQuestion(bioSex, cycleEnabled);
  const hideNumbers = useHideNumbers();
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
        // LOC-1118: the lifter's own count (every session finished), so one ended early is not read as a missed one.
        const sessionsFinished = sessions?.finished ?? sessions?.completed ?? 0;
        const trainingPerf = deriveTrainingPerformance({
          completed: sessionsFinished,
          planned: sessions?.planned ?? 0,
          prs: prCount ?? 0,
          volDeltaPct,
          hasPriorWeek,
        });
        const calsFinished = deriveCalsAdherence({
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

        // The finished days the verdict above is read from, so the shown average matches it.
        const loggedRollups = finishedLoggedDays(rollups);
        // Whether the week can be judged is still counted with today's food in, so four finished days plus
        // today pre-fill as five days always did. The saved answer is read from these days too.
        const everyDayCount = everyLoggedDays(rollups).length;
        const everyDayAnswer = deriveCalsAdherenceEveryDay({ rollups, targetKcal: targets?.targetKcal ?? null });
        // What is pre-selected is what an untouched answer is saved as (the cautious one where the readings differ).
        const calsAdh = prefillCalsAnswer({
          finishedAnswer: calsFinished, everyDayAnswer, everyDayCount, minDays: MIN_INTAKE_DAYS,
        });

        if (!cancelled) {
          setUnconfirmedPlannedDays(plannedDays);
          setAutoDerived({
            trainingPerformance: trainingPerf,
            trainingMeta: { completed: sessionsFinished, planned: sessions?.planned ?? 0, prs: prCount ?? 0, volDeltaPct, volThisWeek, volLastWeek },
            calsAdherence: calsAdh,
            calsMeta: targets?.targetKcal ? {
              daysLogged: loggedRollups.length,
              everyDayCount,
              everyDayAnswer,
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
              || everyDayCount < MIN_INTAKE_DAYS || calsAtLoad != null),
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
            setWeekChanged(saidWeekChanged(existingCheckin.notes) ? 'yes' : null);
            setCycle(existingCheckin.cycleOverride == null
              ? null
              : (existingCheckin.cycleOverride ? 'yes' : 'no'));
            const VALID_CALS = ['yes', 'no', 'untracked'];
            const VALID_PERF = ['exceeded', 'hit', 'struggled', 'dropped'];
            // Item 12: a legacy or empty stored answer falls back to the diary
            // only when it can judge the week (MIN_INTAKE_DAYS), as on a first
            // check-in; otherwise the person answers it themselves.
            const savedCals = VALID_CALS.includes(existingCheckin.calsAdherence)
              ? existingCheckin.calsAdherence : null;
            const diaryCals = (calsAdh && everyDayCount >= MIN_INTAKE_DAYS) ? calsAdh : null;
            calsFinishedRef.current = calsFinished;
            calsFromDiaryRef.current = !savedCals && !!diaryCals;
            setCalsAdherence(savedCals ?? diaryCals);
            // Legacy rows (pre-fix) could hold a session-difficulty string in
            // training_performance, which matches no card. Fall back to the
            // derived verdict so the user never sees a stuck non-selection or
            // resubmits an invalid value to the coach.
            setTrainingPerformance(VALID_PERF.includes(existingCheckin.trainingPerformance)
              ? existingCheckin.trainingPerformance : (trainingPerf ?? null));
            setTrainingPerfChosen(VALID_PERF.includes(existingCheckin.trainingPerformance));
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
            if (calsAdh && everyDayCount >= MIN_INTAKE_DAYS) {
              calsFromDiaryRef.current = true;
              setCalsAdherence(calsAdh);
              calsFinishedRef.current = calsFinished;
            }
          }
        }

        // No gate page (F-066, LOC-1205). The only states left are 'already_done' (a one-day-late visit to a week
        // that is already reviewed) and 'open'. When the check-in is early (off its day, a first week, thin weights)
        // the form opens with a calm note and the reason is stored for the week on submit. The coach is untouched:
        // weeklyCoach.js still holds the calorie target on fewer than three weigh-in days and the first review still
        // sets a baseline. A load failure still lands in 'load_error' below, never open.
        setEarlyReason(earlyCheckinReason({
          todayDay, scheduledDay, dayLate, daysToWait, distinctMornings, minWeighIns: MIN_WEIGH_INS,
          weightReadOff: !!pregnancyNow,
        }));
        if (dayLate && alreadyDone) {
          // Founder device report 2026-08-03 (audit X10): checked in on Sunday, opened this screen on Monday, and
          // was told "You're one day late". A completed cycle reads as done, not as a late review.
          setGateState('already_done');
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
  }, [user?.id, reloadKey, pregnancyNow]);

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
    if (scanHidden) {
      setScanEvidencePacket(null);
      return undefined;
    }
    (async () => {
      try {
        const [scan, lastOutput, recentWeights] = await Promise.all([
          getProgressScanCoachSummary(user.id, { suppressed: scanHidden }),
          getLatestCoachOutput(user.id).catch(() => null),
          getMorningWeightsLast14Days(user.id).catch(() => []),
        ]);
        const note = resolveProgressScanCoachNote({ scan, suppressed: scanHidden });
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
  }, [user?.id, scanHidden]);

  // F-080: read which week's scan offer was dismissed. Best effort: a failed
  // read leaves the offer showing (it is optional and harmless), never blocks.
  useEffect(() => {
    let cancelled = false;
    if (!user?.id) return undefined;
    AsyncStorage.getItem(scanOfferDismissedKey(user.id))
      .then((v) => { if (!cancelled) setScanOfferDismissedWeek(v); })
      .catch(() => {}) // best effort: a failed read just shows the optional offer
      .then(() => { if (!cancelled) setScanOfferRead(true); });
    return () => { cancelled = true; };
  }, [user?.id]);

  // F-068: whether the "Daily weight reminders" ask is shown on this screen.
  // The same gate the alert used after the submit, now read when the open form
  // is up: the phone's notification permission is still undetermined AND the
  // shared safety composition allows it (not calm, no open eating-concern flag,
  // no positive screening score, no failed read; src/lib/safetyState.js), AND it
  // has not been answered before, so it is asked once. Any failed read means
  // "do not ask" (fail closed). Re-run when the person's safety state changes.
  useEffect(() => {
    let cancelled = false;
    if (gateState !== 'open' || !user?.id) {
      setWeightReminderAsk(false);
      return undefined;
    }
    (async () => {
      let show = false;
      try {
        const alreadyAsked = await AsyncStorage.getItem(weightReminderAskedKey(user.id));
        if (!alreadyAsked) {
          const permStatus = await getNotificationPermissionStatus();
          show = permStatus === 'undetermined' && await mayPromptWeightReminders(user?.id, { scoffScore });
        }
      } catch (_) { show = false; }
      if (!cancelled) setWeightReminderAsk(show);
    })();
    return () => { cancelled = true; };
  }, [gateState, user?.id, scoffScore, quiet, safety.known]);

  // Best coach 2.13: decided by the saved reviews and the diary; never asked where weight and food figures are withheld.
  useEffect(() => {
    let cancelled = false;
    setWeekChangedDue(false);
    const withheld = safety.known !== true || quiet || withholdWeight || (scoffScore ?? 0) >= 2;
    if (gateState === 'open' && user?.id && !withheld) {
      readWeekChangedDue(user.id, { weekStart: localWeekStartMs(weekAnchorMs), withheld })
        .then((due) => { if (!cancelled) setWeekChangedDue(due === true); });
    }
    return () => { cancelled = true; };
  }, [gateState, user?.id, weekAnchorMs, scoffScore, quiet, withholdWeight, safety.known]);

  // Guidance, never a nag: the prompt shows only when there is NO recent
  // scan at all for this window. A recent attempt that landed baseline /
  // low-confidence / non-comparable already carries its own receipt and
  // retake guidance on the scan surfaces; re-prompting here would push a
  // second capture at someone who just did one. Suppressed fail-closed
  // (packet is null while suppression is unresolved or active); waits for
  // the packet to resolve so the prompt cannot flash on then vanish once a
  // valid scan is discovered.
  const scanOfferDismissed = scanOfferDismissedWeek === String(weekStart.getTime());
  const showScanPrompt = !scanHidden && scanOfferRead && !scanOfferDismissed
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
    && (autoDerived.calsMeta?.everyDayCount ?? 0) < MIN_INTAKE_DAYS;
  const calsAsk = calsLowCoverage && !withholdWeight;
  // `quickCardReady`: the answers the screen arrived with qualify for the quick
  // card. `fastEligible` also needs the person not to have opened the full form.
  // Back from the full form's first step returns to the quick card exactly when
  // it is ready (F-084), so Back never turns into a press that does nothing.
  const quickCardReady =
    gateState === 'open' &&
    fastPrefilled &&
    trainingPerformance != null &&
    (!hasNutritionTarget || calsAdherence != null || calsLowCoverage);
  const fastEligible = quickCardReady && !forceFullWizard;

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
      // LOC-1207 (F-260): one allergen ask covers every planned day about to count as eaten.
      if (!(await confirmPlannedBeforeEating(user.id, unconfirmedPlannedDays, mealPlanExcludeTags))) {
        setConfirmingPlanned(false);
        return;
      }
      for (const day of unconfirmedPlannedDays) {
        // eslint-disable-next-line no-await-in-loop
        await confirmPlannedDay(user.id, day);
      }
      const weekStartMs = localWeekStartMs(weekAnchorMs);
      const startIso = localDayKey(weekStartMs);
      const endIso = localDayKey(localWeekEndMs(weekStartMs) - 1);
      const rollups = await getRollupsForRange(user.id, startIso, endIso).catch(() => []);
      const targetKcal = autoDerived.calsMeta?.target ?? null;
      const calsFinished = deriveCalsAdherence({ rollups, targetKcal });
      const loggedRollups = finishedLoggedDays(rollups);
      const everyDayCount = everyLoggedDays(rollups).length;
      const everyDayAnswer = deriveCalsAdherenceEveryDay({ rollups, targetKcal });
      const calsAdh = prefillCalsAnswer({
        finishedAnswer: calsFinished, everyDayAnswer, everyDayCount, minDays: MIN_INTAKE_DAYS,
      });
      if (calsAdh && everyDayCount >= MIN_INTAKE_DAYS) {
        calsFromDiaryRef.current = true;
        setCalsAdherence(calsAdh);
        calsFinishedRef.current = calsFinished;
      }
      setAutoDerived((prev) => ({
        ...prev,
        calsAdherence: calsAdh,
        calsMeta: prev.calsMeta ? {
          ...prev.calsMeta,
          daysLogged: loggedRollups.length,
          everyDayCount,
          everyDayAnswer,
          avgKcal: loggedRollups.length ? Math.round(loggedRollups.reduce((a, r) => a + r.kcal_total, 0) / loggedRollups.length) : 0,
        } : prev.calsMeta,
      }));
      setUnconfirmedPlannedDays([]);
    } catch (_) { /* leave the prompt up so it can be retried */ }
    setConfirmingPlanned(false);
  }, [user?.id, confirmingPlanned, unconfirmedPlannedDays, autoDerived.calsMeta, weekAnchorMs, mealPlanExcludeTags]);

  const handleSubmit = useCallback(async () => {
    // `busy` is state, so two taps inside one frame both read it as false.
    // The ref closes that gap: the second tap returns before anything is saved.
    if (busy || submitSuccess || submittingRef.current) return;
    submittingRef.current = true;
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
        calsAdherence: storedCalsAnswer({
          answer: calsAdherence,
          fromDiary: calsFromDiaryRef.current,
          everyDayAnswer: autoDerived.calsMeta?.everyDayAnswer,
          everyDayCount: autoDerived.calsMeta?.everyDayCount ?? 0,
          minDays: MIN_INTAKE_DAYS,
        }),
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
        trainingPerformance: trainingPerfChosen ? (trainingPerformance ?? null) : null,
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
          weekChanged === 'yes' ? WEEK_CHANGED_NOTE : '',
          soreMuscles.length > 0 ? `Sore: ${soreMuscles.join(', ')}.` : '',
        ].filter(Boolean).join(' ') || null,
      });

      // F-066: store why this check-in was early (or clear it on a re-save that is no longer early). Best effort.
      await recordEarlyCheckin(userId, weekStart.getTime(), earlyReason);

      // Growth telemetry: the check-in landed. `first` = no coach review has
      // ever been produced (hasPriorReview === false, read by this screen
      // already); unread (null) or true counts as not first. Duration is
      // bucketed minutes since the screen opened.
      try {
        submittedRef.current = true;
        allowLeave();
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
      // F-068: the daily weight reminder ask is no longer made here. It is asked
      // once, on the form, before the submit (WeightReminderAsk), so the save goes
      // straight on to the coaching decision.
      submitContinuationRef.current = () => navigation.navigate('CoachOutput', { weekStart: weekStart.getTime() });
      useAppStore.getState?.()?.clearCheckInDraft?.(weekStart.getTime()); // F3-3: saved, so the draft is done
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
      submittingRef.current = false;
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    busy, submitSuccess, user?.id, energyScore, sorenessScore, stressScore, sleepHours,
    calsAdherence, stepsAdherence, trainingPerformance, trainingPerfChosen, jointPain, notes, weekStart, navigation,
    hasActiveEpisode, restrictionWeek, legsQuestionDue, legsFlat, hasPriorReview, earlyReason, weekChanged,
    autoDerived.calsMeta,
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

  // F-084: Back goes one level up inside the form, then out. Step 1 to 3 of the
  // full form go to the step before; the full form's first step, reached from
  // "Add more detail", returns to the quick card; the quick card (or a full form
  // that never had the quick card) goes back out, as before. The header's Back
  // and the Android hardware Back are the same function. Leaving the screen
  // unsubmitted still ends in the unmount effect above, which sends the
  // abandonment telemetry. During the submit beat Back is held (the same lock
  // the header had), so the beat's continuation cannot fire into a left screen.
  // Returns true when it handled the press itself.
  const stepBack = () => {
    if (busy || submitSuccess) return true;
    if (gateState !== 'open') return false;
    if (!fastEligible && step > 0) { setStep((s) => s - 1); return true; }
    if (forceFullWizard && quickCardReady) { setForceFullWizard(false); return true; }
    return false;
  };
  const stepBackRef = useRef(stepBack);
  stepBackRef.current = stepBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => stepBackRef.current());
    return () => sub.remove();
  }, []);
  const handleHeaderBack = () => { if (!stepBack()) navigation.goBack(); };

  // F-080: "Not now" on the scan offer is remembered for this check-in week.
  const dismissScanOffer = () => {
    const wk = String(weekStart.getTime());
    setScanOfferDismissedWeek(wk);
    if (user?.id) {
      // Best effort: if the write fails the offer simply returns next visit.
      AsyncStorage.setItem(scanOfferDismissedKey(user.id), wk).catch(() => {});
    }
  };

  // F-068: either answer to the weight reminder ask ends it for good.
  const answerWeightReminderAsk = async (turnOn) => {
    setWeightReminderAsk(false);
    if (user?.id) {
      // Best effort: if the write fails the ask may be made once more, which is harmless.
      AsyncStorage.setItem(weightReminderAskedKey(user.id), '1').catch(() => {});
    }
    if (turnOn) {
      try { await requestNotificationPermissions(); } catch (_) { /* the ask is over either way */ }
    }
  };


  const weekChangedQuestion = weekChangedDue ? (
    <Question label={WEEK_CHANGED_QUESTION} hint={`${WEEK_CHANGED_HINT} Yes can hold off a calorie cut for one week.`}>
      <Choices
        options={[
          { value: 'no', label: 'No' },
          { value: 'yes', label: 'Yes' },
        ]}
        value={weekChanged}
        onChange={setWeekChanged}
        label={WEEK_CHANGED_QUESTION}
      />
    </Question>
  ) : null;

  function renderStep0() {
    return (
      <>
        <Type role="section" accessibilityRole="header" style={styles.stepHeading}>How are you feeling?</Type>
        <Type role="sub" tone="muted" style={styles.stepSubtitle}>These answers help your coach understand your week, not just the numbers.</Type>

        <Question required label="Energy and motivation this week">
          <Choices options={ENERGY_OPTIONS} value={energyScore} onChange={setEnergyScore} label="Energy and motivation this week" />
        </Question>

        <Question label="Stress level this week" hint="Work, life, family, anything outside the gym. High stress can stop your coach adding sets.">
          <Choices options={STRESS_OPTIONS} value={stressScore} onChange={setStressScore} label="Stress level this week" />
        </Question>

        <Question label="Average sleep hours" hint="Optional. Short sleep can stop your coach adding sets.">
          <TextField
            containerStyle={styles.shortFieldContainer}
            value={sleepHours}
            onChangeText={setSleepHours}
            error={sleepOutOfRange(sleepHours) ? 'Enter 0 to 24 hours.' : null}
            accessibilityLabel="Average sleep hours"
            keyboardType="decimal-pad"
            placeholder="e.g. 7.5"
            placeholderTextColor={t.colors.textMuted}
            returnKeyType="done"
            maxLength={4}
          />
        </Question>
      </>
    );
  }

  function renderStep1() {
    return (
      <>
        <Type role="section" accessibilityRole="header" style={styles.stepHeading}>This week's data</Type>
        {/* C5-P20-03 (D96): the consequence, in step 2's register (the model
            the audit names). This step described its mechanics only. */}
        <Type role="sub" tone="muted" style={styles.stepSubtitle}>We fill in what we can from what you have logged. Correct anything that does not match your week, because this is what the weekly decision is based on.</Type>

        {/* Weight trend, read-only */}
        {!loading && !weightReadOff && (
          <Question
            label="Morning weight trend"
            hint="Your weight averaged over 7 days, which evens out daily ups and downs. More reliable than a single reading."
          >
            {weighInsThisWeek > 0 ? (
              <Card padding="lg" elevated>
                {/* C5-P22-02: distinct mornings, never raw rows - the label
                    promises days and the engine credits one weigh-in per
                    local day. */}
                <Type role="body">
                  {weightSummaryLine({ days: weighInsThisWeek, trendText: trendKg && !withholdTrend && !hideNumbers ? formatBodyWeightShort(trendKg, bwu) : null })}
                </Type>
                {!alreadyLoggedToday && (
                  <Type role="detail" tone="muted" style={styles.hint}>Not yet today</Type>
                )}
              </Card>
            ) : (
              <Type role="sub" tone="muted">
                No morning weights logged this week. Log each morning from the Today tab. One reading per day makes the trend far more accurate.
              </Type>
            )}
          </Question>
        )}

        {/* Progress scan evidence (integration-plan.md §5). Absent while
            loading or on any read failure (fail closed, same idiom as the
            weight-trend block above: nothing renders until data is ready).
            A skipped/absent scan renders only the quiet, neutral line below;
            never negative, never a block on the check-in. */}
        {!loading && scanEvidencePacket && (
          <Question label="Progress scan">
            {(scanEvidencePacket.status === 'no_scan_ever' || scanEvidencePacket.status === 'no_recent_scan') ? (
              <Type role="sub" tone="muted">No photo set this period.</Type>
            ) : (
              <View accessible accessibilityLabel={scanEvidenceAccessibilityLabel(scanEvidencePacket)}>
                <Type role="body">{scanEvidencePacket.receipt.headline}</Type>
                {scanEvidencePacket.receipt.detail ? (
                  <Type role="sub" tone="muted" style={styles.hint}>{scanEvidencePacket.receipt.detail}</Type>
                ) : null}
                <Type role="sub" tone="muted" style={styles.hint}>{scanEvidencePacket.receipt.usedSentence}</Type>
                {scanEvidencePacket.status === 'valid' && (
                  <Type role="detail" tone="muted" style={styles.hint}>{confidenceChipLabel(scanEvidencePacket.confidenceTier)}</Type>
                )}
              </View>
            )}
          </Question>
        )}

        {/* Cycle (GAP row 15). Only shown when the user opted in from
            Settings and their recorded biological sex is female. Sits
            with the weight question because that's what it qualifies:
            a flagged week tells the coach to hold weight-based changes. */}
        {showCycle && (
          <Question
            label="Cycle"
            hint="If your period could be moving the scale this week, flag it. Your coach then makes no weight-based changes, so a normal rise or dip is not mistaken for fat gain or loss."
          >
            <Choices
              options={[
                { value: 'yes', label: 'Affecting the scale' },
                { value: 'no', label: 'Not this week' },
              ]}
              value={cycle}
              onChange={setCycle}
              label="Cycle"
            />
          </Question>
        )}

        {/* Nutrition adherence. s2 / F-085 (owner answer 11 Dec 2026): the full
            form follows the quick card. An open flag, a failed read or the
            unknown state (withholdWeight, never calm alone) asks nothing
            food-adjacent and shows no calorie average; the answer stays as
            the screen derived it, exactly as on the quick card. */}
        {hasNutritionTarget && withholdWeight ? null : hasNutritionTarget ? (
          <Question label="Calorie target: how did you get on?">
            {autoDerived.calsMeta && !scoreWithheld ? (
              autoDerived.calsMeta.daysLogged > 0 ? (
                <Type role="sub" tone="muted" style={styles.note}>
                  From your diary: {autoDerived.calsMeta.daysLogged} of 7 days logged{hideNumbers ? null : <>,
                  averaging {formatEnergy(autoDerived.calsMeta.avgKcal, energyUnit)} {energyUnitLabel(energyUnit)} a day</>}
                  {quiet || hideNumbers ? null : (
                    <>
                      {' '}against your {formatEnergy(autoDerived.calsMeta.target, energyUnit)} target ({
                        autoDerived.calsMeta.avgKcal <= autoDerived.calsMeta.target * 0.9 ? 'under target'
                        : autoDerived.calsMeta.avgKcal >= autoDerived.calsMeta.target * 1.1 ? 'over target'
                        : 'on target'
                      })
                    </>
                  )}. Adjust below only if your logging was off, for example you tracked in another app.
                </Type>
              ) : (
                <Type role="sub" tone="muted" style={styles.note}>
                  No finished days of food yet this week. If you tracked elsewhere, set it below.
                </Type>
              )
            ) : null}
            {unconfirmedPlannedDays.length > 0 ? (
              <Card padding="lg" elevated style={styles.note}>
                <Type role="sub">
                  You had a meal plan on {unconfirmedPlannedDays.length} {unconfirmedPlannedDays.length === 1 ? 'day' : 'days'} this
                  week but did not confirm eating {unconfirmedPlannedDays.length === 1 ? 'it' : 'them'}, so {unconfirmedPlannedDays.length === 1 ? 'it is not' : 'they are not'} counted
                  above. If you stuck to your plan, confirm so it counts.
                </Type>
                <Button
                  title={confirmingPlanned ? 'Confirming' : 'I ate as planned'}
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  style={styles.backstopAction}
                  onPress={handleConfirmPlannedWeek}
                  disabled={confirmingPlanned}
                  loading={confirmingPlanned}
                  accessibilityLabel="Confirm I ate as planned on those days"
                />
              </Card>
            ) : null}
            <Choices
              options={EAT_OPTIONS}
              value={calsAdherence}
              onChange={chooseCals}
              label="Calorie target: how did you get on?"
            />
          </Question>
        ) : (
          <Question label="Calorie target">
            <Card padding="lg" elevated onPress={() => navigation.navigate('NutritionTargets')} accessibilityLabel="Set up nutrition targets">
              <Type role="sub">
                Nutrition targets not set. Tap to set them up and turn on calorie coaching.
              </Type>
            </Card>
          </Question>
        )}
      </>
    );
  }

  function renderStep2() {
    return (
      <>
        <Type role="section" accessibilityRole="header" style={styles.stepHeading}>Recovery and issues</Type>
        <Type role="sub" tone="muted" style={styles.stepSubtitle}>Helps your coach decide whether to keep your training the same, add to it or ease it back.</Type>

        <Question required label="Overall muscle soreness this week">
          <Choices options={SORENESS_OPTIONS} value={sorenessScore} onChange={setSorenessScore} label="Overall muscle soreness this week" />
        </Question>

        {sorenessScore !== null && sorenessScore >= 2 && (
          <Question label="Which muscles?" hint="Tap any that feel sore or fatigued (optional). Your coach adds no sets to the ones you pick.">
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
                    accessibilityRole="checkbox"
                    accessibilityLabel={muscle}
                    style={styles.muscleChip}
                  />
                );
              })}
            </View>
          </Question>
        )}

        {hasActiveEpisode ? (
          <Question
            label={episodeSubject
              ? `How did you get on training without ${episodeSubject}?`
              : 'How did you get on training around your temporary change?'}
            hint={episodeOverdue
              ? (episodeSubject
                ? `You thought you would be back to ${episodeSubject} by about now. When you are ready, you can end this under Injuries and limitations and everything comes back. Your answer here does not change your plan.`
                : 'This has been going longer than you expected. If you are done with it, you can end it under Injuries and limitations. Your answer here does not change your plan.')
              : 'Your answer changes what your coach says about it, not your plan.'}
          >
            <Choices
              options={[
                { value: 'fine', label: 'Fine' },
                { value: 'in_the_way', label: 'It got in the way more than expected' },
                { value: 'not_relevant', label: 'Mostly didn\'t come up' },
              ]}
              value={restrictionWeek}
              onChange={setRestrictionWeek}
              label="How did you get on training this week?"
            />
          </Question>
        ) : (
          <Question label="Any joint or tendon pain?" hint="Joints and tendons, not normal muscle soreness. Yes stops your coach adding sets.">
            <Choices
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Yes' },
              ]}
              value={jointPain}
              onChange={setJointPain}
              label="Any joint or tendon pain?"
            />
          </Question>
        )}

        {weekChangedQuestion}
        {legsQuestionDue ? (
          <Question label={LEGS_QUESTION} hint={LEGS_QUESTION_HINT}>
            <Choices
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Yes' },
              ]}
              value={legsFlat}
              onChange={setLegsFlat}
              label={LEGS_QUESTION}
            />
          </Question>
        ) : null}

        <Question label="Anything else to flag?" hint={withholdWeight || quiet ? NOTE_HINT : `${NOTE_HINT} Illness also holds off a calorie cut, and with fewer than 5 morning weights any note keeps your calorie target the same.`}>
          <TextField
            containerStyle={styles.notesFieldContainer}
            fieldStyle={styles.notesField}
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
          <Type role="detailSmall" tone="muted" style={styles.charCount}>{notes.length}/280</Type>
          {parseNoteFlags(notes).travel ? <WeekDifferentOffer navigation={navigation} /> : null}
        </Question>
      </>
    );
  }

  function renderStep3() {
    const m = autoDerived.trainingMeta;
    const sessionsNote = m ? (trainingSummarySentence({ completed: m.completed, planned: m.planned, performance: autoDerived.trainingPerformance }) ?? '') : '';
    return (
      <>
        <Type role="section" accessibilityRole="header" style={styles.stepHeading}>Training performance</Type>
        <Type role="sub" tone="muted" style={styles.stepSubtitle}>
          {/* C5-P20-03 (D96): both variants now name the consequence. */}
          {autoDerived.trainingPerformance
            ? 'Pre-filled from your logged workouts. Tap a different option if it feels wrong. This tells your coach whether the current amount of training suits you.'
            : 'How did your workouts go compared to what you expected? This tells your coach whether the current amount of training suits you.'}
        </Type>

        <Question required label="This week's training felt like">
          {m && m.completed > 0 ? (
            <Type role="sub" tone="muted" style={styles.note}>
              {/* F-078: the count names what it is a share of, as the quick card does. */}
              From your logged workouts: {sessionsNote.charAt(0).toLowerCase() + sessionsNote.slice(1)}
              {' '}{m.prs} PR{m.prs === 1 ? '' : 's'} this week
              {m.volDeltaPct != null
                ? `, with training volume ${
                    m.volDeltaPct >= 0.05 ? `up ${Math.round(m.volDeltaPct * 100)}%`
                    : m.volDeltaPct <= -0.10 ? `down ${Math.abs(Math.round(m.volDeltaPct * 100))}%`
                    : 'about level'
                  } on last week`
                : ''}.
              {' '}Tap an option to change it.
            </Type>
          ) : (
            <Type role="sub" tone="muted" style={styles.note}>
              No workouts logged in the app this week. Pick how training went below.
            </Type>
          )}
          <Choices
            options={[
              { value: 'exceeded', label: 'Beat my targets' },
              { value: 'hit', label: 'Hit targets as planned' },
              { value: 'struggled', label: 'Struggled to hit targets' },
              { value: 'dropped', label: 'Performance dropped' },
            ]}
            value={trainingPerformance}
            onChange={chooseTrainingPerformance}
            label="This week's training felt like"
          />
        </Question>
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
    const meta = autoDerived.trainingMeta;
    const summaryRows = [
      {
        key: 'training',
        label: 'Training',
        // F-080: the verdict as one short phrase, one muted line (approved CHECKIN.summary); the
        // counts it rests on are in the footnote under the panel.
        value: trainingSummaryPhrase({ completed: meta?.completed, planned: meta?.planned, performance: trainingPerformance }),
        // Item 12: a tick only for a good outcome.
        good: !quiet && (trainingPerformance === 'hit' || trainingPerformance === 'exceeded'),
      },
      hasNutritionTarget && {
        key: 'cals',
        label: 'Nutrition',
        // Quiet: the verdict word (from checkinVocabulary) goes and, with no value,
        // the row is left out below. Nothing is said in its place.
        // Item 12: under five logged days the row says it cannot judge (the
        // quick path stays; the stored answer is unchanged, see D2.md Q).
        // Below MIN_INTAKE_DAYS the row is the one-tap question below, not a
        // verdict, so it is not listed here.
        value: (calsAdherence && !quiet && !calsLowCoverage) ? CALORIE_ANSWER_WORDS[calsAdherence] : null,
        good: !quiet && !calsLowCoverage && calsAdherence === 'yes',
      },
      {
        key: 'weight',
        label: 'Weight',
        // F-080: one line, days logged and the trend once each; the trend is
        // dropped when withholdWeight holds, exactly as before.
        value: weightSummaryLine({ days: weighInsThisWeek, trendText: trendKg && !withholdTrend && !hideNumbers ? formatBodyWeightShort(trendKg, bwu) : null }),
      },
      // Progress scan context row (integration-plan.md §5): read-only,
      // shown only when a valid packet exists for this window; absent
      // otherwise (no nagging, no negative copy in the fast path).
      scanEvidencePacket?.status === 'valid' && {
        key: 'scan',
        label: 'Progress scan',
        value: confidenceChipLabel(scanEvidencePacket.confidenceTier),
      },
    ].filter(Boolean).filter(r => r.value != null);

    return (
      <>
        <Type role="section" accessibilityRole="header" style={[styles.stepHeading, showScanPrompt && styles.headingAfterPanel]}>Quick check-in</Type>
        <Type role="sub" tone="muted" style={styles.stepSubtitle}>
          Volyume has filled in your week from what you have logged. Confirm energy and recovery, then submit.
        </Type>

        <Card padding="lg" style={styles.summary}>
          {summaryRows.map(row => (
            <SummaryLine key={row.key} label={row.label} value={row.value} good={row.good} />
          ))}
          {/* Wave A B6, F-078: the fastest path was the least transparent. One
              plain sentence says what the figures above cover. */}
          <Type role="detailSmall" tone="muted" style={styles.provenance}>
            {coverageSentence({
              completed: autoDerived.trainingMeta?.completed,
              planned: autoDerived.trainingMeta?.planned,
              diaryDays: autoDerived.calsMeta?.daysLogged,
            })}
          </Type>
          {/* F3-2 (N-020, 2026-12-20): the word "trend" is said once, here where the quick card first shows a trend
              figure. Not drawn when the figure is withheld (withholdWeight) or there is none. */}
          {trendKg && !withholdTrend && weighInsThisWeek > 0 ? (
            <Type role="detailSmall" tone="muted" style={styles.provenance} testID="trend-explained">
              Trend is your weight with the daily ups and downs smoothed out.
            </Type>
          ) : null}
        </Card>

        <Question required label="Energy and motivation this week">
          <Choices options={ENERGY_OPTIONS} value={energyScore} onChange={setEnergyScore} label="Energy and motivation this week" />
        </Question>

        <Question required label="Overall muscle soreness this week">
          <Choices options={SORENESS_OPTIONS} value={sorenessScore} onChange={setSorenessScore} label="Overall muscle soreness this week" />
        </Question>

        {/* s7 / F-083 (owner answer 11 Dec 2026): the quick card asks the
            joint-pain question too, so the coach's joint-pain safety hold can
            fire from it. Same wording and the same optional answer as the
            full form; skipped during an active injury episode, exactly as
            the full form replaces it there. */}
        {!hasActiveEpisode && (
          <Question label="Any joint or tendon pain?" hint="Joints and tendons, not normal muscle soreness. Yes stops your coach adding sets.">
            <Choices
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Yes' },
              ]}
              value={jointPain}
              onChange={setJointPain}
              label="Any joint or tendon pain?"
            />
          </Question>
        )}

        {weekChangedQuestion}

        {/* C5-P20-01 (D96): the fast path's own contract is that it condenses
            fields that are ALREADY confidently auto-derived. The cycle answer
            is not derived at all and cannot be, so it is asked here too rather
            than being dropped. Same single row, same wording as the wizard. */}
        {calsAsk && (
          <Question required label="Did you mostly eat to your target this week?" hint={thinDiaryEatHint(autoDerived.calsMeta?.daysLogged)}>
            <Choices
              options={EAT_OPTIONS}
              value={calsAdherence}
              onChange={chooseCals}
              label="Did you mostly eat to your target this week?"
            />
          </Question>
        )}

        {showCycle && (
          <Question
            label="Cycle"
            hint="If your period could be moving the scale this week, flag it. Your coach then makes no weight-based changes, so a normal rise or dip is not mistaken for fat gain or loss."
          >
            <Choices
              options={[
                { value: 'yes', label: 'Affecting the scale' },
                { value: 'no', label: 'Not this week' },
              ]}
              value={cycle}
              onChange={setCycle}
              label="Cycle"
            />
          </Question>
        )}
      </>
    );
  }

  // --- Setup gate (founder brief 2026-10-19) ---------------------------------
  // F-262: the page says plainly that coaching is not set up, with a title and a way back, so it is not a bare line.
  if (!coachingSetUp) {
    return (
      <CheckInPage header={<ScreenHeader variant="stack" title="Weekly check-in" onBack={() => navigation.goBack()} />}>
        <CoachingSetupCard surface="checkin" onPress={() => navigation.navigate('CoachingSetup')} />
      </CheckInPage>
    );
  }

  // --- Paused (lane F6, N-027) ----------------------------------------------
  // Opened by a deep link or an old reminder while coaching is paused: the same line and button as the Coach tab,
  // not the form. The pause stands down by itself for an open flag or a fast weight fall (coachingPause.js), in
  // which case `paused` is false here and the form below opens as it always did. Until that read settles the
  // page waits, so the form never shows for a person who has paused and never hides for one who has not.
  if (coachingPause.flagged && !coachingPause.ready) {
    return (
      <CheckInPage header={<ScreenHeader variant="stack" title="Weekly check-in" onBack={() => navigation.goBack()} />}>
        <SkeletonPage />
      </CheckInPage>
    );
  }
  if (coachingPause.paused) {
    return (
      <CheckInPage header={<ScreenHeader variant="stack" title="Weekly check-in" onBack={() => navigation.goBack()} />}>
        <CoachingPausedCard pausedAt={coachingPause.pausedAt} onResume={resumeCoaching} testID="checkin-paused" />
      </CheckInPage>
    );
  }

  // --- Gate screens ----------------------------------------------------------
  const checkinDayLabel = 'Weekly check-in';
  const leave = () => navigation.goBack();

  if (loading || gateState === 'loading') {
    return (
      <CheckInPage>
        <SkeletonPage />
      </CheckInPage>
    );
  }

  // A one-day-late visit to a week that is already reviewed: nothing to do here.
  if (gateState === 'already_done') {
    const dayName = DAYS_FULL[checkinDayNum];
    return (
      <GateView
        title={checkinDayLabel}
        onBack={leave}
        icon="check"
        heading="You're all caught up"
        primary={{ title: 'View coaching decision', onPress: () => navigation.navigate('CoachOutput', { weekStart: localWeekStartMs(weekAnchorMs) }) }}
      >
        <Type role="body" tone="muted">
          Your {dayName} check-in went in and your coach has reviewed the week. There&apos;s nothing you need to do here.
        </Type>
        <Type role="body" tone="muted">
          Your next check-in is on {dayName} as normal.
        </Type>
      </GateView>
    );
  }

  if (gateState === 'load_error') {
    return (
      <CheckInPage header={<ScreenHeader variant="stack" title={checkinDayLabel} onBack={leave} />}>
        <EmptyState
          icon="cloudOff"
          title="Could not load your week"
          text="We could not load this week's data, so the check-in is paused to keep the coaching accurate."
          actionLabel="Try again"
          onAction={() => { setLoading(true); setGateState('loading'); setReloadKey(k => k + 1); }}
        />
      </CheckInPage>
    );
  }

  // --- Main check-in screen --------------------------------------------------

  // The main action: the last step (or the quick card) submits, every step before
  // it goes on. When it cannot be pressed yet, its reason sits directly under it
  // (F-077); "Add more detail" is a quiet text action below, never a second button.
  const submitTitle = hasPriorReview === false ? 'See my first review' : "See this week's coaching";
  const isSubmitStep = fastEligible || step === TOTAL_STEPS - 1;
  const canProceed = fastEligible ? fastCanSubmit : stepCanAdvance(step);
  let ctaReason;
  if (fastEligible) {
    ctaReason = calsAsk && calsAdherence == null && energyScore !== null && sorenessScore !== null
      ? 'Answer the question about your eating to continue.'
      : energyScore !== null ? 'Rate your soreness to continue.'
        : sorenessScore !== null ? 'Rate your energy to continue.'
          : 'Rate your energy and soreness to continue.';
  } else if (step === 0) ctaReason = 'Rate your energy to continue.';
  else if (step === 2) ctaReason = 'Rate your soreness to continue.';
  else ctaReason = 'Pick how training felt to continue.';
  const showReminderAsk = weightReminderAsk && !quiet && isSubmitStep;

  return (
    <CheckInPage scrollRef={scrollRef} header={<ScreenHeader variant="stack" title={checkinDayLabel} onBack={handleHeaderBack} />}>
      {/* F-076: the header says "Weekly check-in" once; the quick card's own
          heading ("Quick check-in") sits once in the body. */}
      {!fastEligible && <StepBar current={step} total={TOTAL_STEPS} />}

      {/* LOC-1205 (F-066): an early check-in is allowed, said once and calmly; there is no gate page and no second tap. */}
      {earlyReason ? (
        <Type role="body" tone="muted" style={styles.earlyNote} testID="checkin-early-note">
          {earlyCheckinNote(earlyReason, { dayName: DAYS_FULL[checkinDayNum], minWeighIns: MIN_WEIGH_INS, firstCheckinMinDays: FIRST_CHECKIN_MIN_DAYS, afterDay: (new Date().getDay() + 6) % 7 > (checkinDayNum + 6) % 7 })}
        </Type>
      ) : null}

      {/* Ritual intro, only on the wizard's first step */}
      {!fastEligible && step === 0 && (
        /* C5-P20-02 (D96): before this, a first-timer answered four
           sections under a promise of "the weekly coaching decision
           straight away" and landed on "Building your baseline". The
           first-run line names the baseline outcome BEFORE the work,
           reusing the wording already approved on the hold receipt
           (coachLedger: "the first review sets your baseline"). It
           does not promise a hold either: on most enrolment days the
           first review is a real decision, so the line says the
           targets may hold rather than that they will. */
        <Type role="sub" tone="muted" style={styles.intro}>
          {hasPriorReview === false
            // The early first-week note above already says both things, so neither is said twice.
            ? `Four short sections. Volyume combines them with what you have logged, then shows what your coach makes of the week.${earlyReason === 'first_week' ? '' : ' Your first review sets the starting point future weeks are measured against, so your coach may keep your targets the same rather than change them.'}`
            : "Four short sections. Volyume combines them with what you have logged, then shows the weekly coaching decision straight away."}
        </Type>
      )}

      {/* Week label */}
      <Type role="label" tone="muted">{weekLabel}</Type>

      {/* Optional scan offer (integration-plan.md §5). K1 (render pass 2): first on the page under the week,
          where the approved check-in draws it (`CheckIn.js`: week, scan offer, then the heading), not below
          the answers as LOC-866 (F-080) had it. Still quiet, dismissible, never blocking, not shown again
          for this week after "Not now", and never rendered on later wizard steps. */}
      {showScanPrompt && (fastEligible || step === 0) && (
        <ScanPromptCard
          onScan={() => navigation.navigate('ProgressPhotos')}
          onDismiss={dismissScanOffer}
        />
      )}

      {alreadyCheckedIn && (fastEligible || step === 0) && (
        <Card padding="lg" style={styles.panel}>
          <View style={styles.tickRow}>
            <Icon name="check" role="inline" color={t.colors.success} />
            <Type role="sub" style={styles.flexText}>
              You have checked in this week. Your answers are loaded. Edit them and resubmit to update.
            </Type>
          </View>
        </Card>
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

      {/* F-068: the daily weight reminder ask, once, in context, after the answers. */}
      {showReminderAsk && (
        <WeightReminderAsk
          onAccept={() => answerWeightReminderAsk(true)}
          onDecline={() => answerWeightReminderAsk(false)}
        />
      )}

      {/* Navigation CTA: the one solid button. */}
      <View style={styles.cta}>
        <MainAction
          title={isSubmitStep ? submitTitle : 'Next'}
          trailingIcon={isSubmitStep ? undefined : 'arrow-forward'}
          onPress={isSubmitStep ? handleSubmit : () => setStep(s => s + 1)}
          disabled={!canProceed}
          disabledReason={ctaReason}
          state={submitSuccess ? 'success' : busy ? 'loading' : 'idle'}
          onSettled={handleSubmitSettled}
          accessibilityLabel={isSubmitStep ? undefined : 'Next'}
        />
      </View>

      {/* COMP-008: escape from the fast card into the full wizard, a quiet text
          action under the main one (F-077). */}
      {fastEligible && (
        <View style={styles.addMore}>
          <Button
            variant="secondary"
            title="Add more detail"
            onPress={() => { setForceFullWizard(true); setStep(0); }}
            // M4 review: do not let the fast card jump into the wizard
            // mid-submit-beat and strand the success marker.
            disabled={busy || submitSuccess}
            accessibilityLabel="Add more detail"
          />
        </View>
      )}

      <View style={styles.bottomPad} />
    </CheckInPage>
  );
}

// --- Styles -------------------------------------------------------------------

const S = redesignTokens.space;
const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { paddingTop: S.md, paddingBottom: S.xl },
  earlyNote: { marginBottom: S.md },

  // -- Gate screens ------------------------------------------------------------
  gateCard: { alignItems: 'flex-start', gap: S.md, marginTop: S.md },
  gateActions: { marginTop: S.lg, gap: S.sm, alignItems: 'stretch' },

  stepBar: { flexDirection: 'row', gap: S.xs, marginBottom: S.md },
  stepDot: { width: 24, height: 4, borderRadius: 2 },

  intro: { marginBottom: S.md },
  stepHeading: { marginTop: S.md },
  // #33: a heading under the scan offer's panel starts a new section, so it sits 24 below it, not 12.
  headingAfterPanel: { marginTop: S.xl },
  stepSubtitle: { marginTop: S.xs },

  question: { marginTop: S.lg },
  // Design audit 2026-12-19 (#31): "Required" sits in one place on every question, at the row's end; a long
  // question wraps in its own column instead of pushing the word onto a line of its own.
  requiredRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: S.sm },
  requiredLabel: { flex: 1, minWidth: 0 },
  hint: { marginTop: S.xs },
  // #33: 8 from a question to its control, 24 between sections.
  questionBody: { marginTop: S.sm },
  note: { marginBottom: S.sm },

  panel: { marginTop: S.xl },
  panelBody: { marginTop: S.xs },
  // Design audit 2026-12-19 (#29): the offer's answers are compact kit buttons, as on Today, not bare text.
  panelActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.sm, marginTop: S.md },
  tickRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  flexText: { flex: 1 },

  summary: { marginTop: S.xl },
  summaryRow: { paddingVertical: S.xs },
  summaryRowGrid: { flexDirection: 'row', alignItems: 'baseline', columnGap: S.md },
  summaryRowStacked: { gap: S.xxs },
  // The name column is one width for every row, so the values share a left edge.
  summaryName: { width: 88 },
  summaryValueWrap: { flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'baseline', columnGap: S.xs },
  // Figures in the value keep their width from row to row (P107: a value column draws its figures tabular).
  summaryValue: { flexShrink: 1, textAlign: 'left', fontVariant: ['tabular-nums'] },
  provenance: { paddingTop: S.xs, paddingBottom: S.sm },

  backstopAction: { alignSelf: 'flex-start', marginTop: S.sm },

  shortFieldContainer: { width: 120 },
  notesFieldContainer: { gap: 0 },
  notesField: { minHeight: 96 },
  charCount: { textAlign: 'right', marginTop: S.xs },
  muscleChipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  muscleChip: { paddingVertical: S.xs },

  cta: { marginTop: S.xl },
  addMore: { marginTop: S.sm, alignItems: 'center' },
  bottomPad: { height: S.xl },
});
