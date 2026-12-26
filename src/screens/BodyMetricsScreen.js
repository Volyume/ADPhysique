/**
 * BodyMetricsScreen: the weigh-ins, the trend and what changed this week.
 *
 * Rebuilt under D214 addendum 4 (Body metrics, lane 7; the spec is
 * docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 04-BODY-METRICS-AUDIT-AND-SPEC.md section 3, the findings are
 * 05-R3-BODY-METRICS-READ.md BM-1 to BM-51). The screen answers one question,
 * "Is my weight doing what the plan wants, and what changed this week?", in
 * this order: the trend weight (the figure, the verdict, the usual day-to-day
 * swing, the weigh-ins this week), the Trend chart with "+ Log weight", This
 * week (two stats), Measurements with "+ Add measurements", History,
 * Maintenance calories, Recomposition, then the doors (photos, units).
 *
 * LOC-867 (piece 10): drawn to the approved frame, on the page in hairline
 * sections and one grey chart panel, with no card around any block. The page
 * parts are shared with Progress home (components/progress/PageParts.js).
 *
 * Withholds. Every withhold on this screen is `policy.show.<section>`, the
 * one pure rule in src/lib/bodyMetricsPolicy.js (ED-A, ED-B, ED-C, ED-E):
 * nothing below the header renders until BOTH safety reads have returned,
 * under an open flag or calm mode every direction word, rate, weekly
 * comparison, swing line, takeaway, maintenance figure, intake line,
 * recomposition card and measurement change line is withheld while the
 * person's own entries stay, and `policy.line` stands in the verdict's slot.
 * The screen never writes a gate of its own; the calm interstitial below
 * ("A gentle pause", once a session) is the existing mechanism and stays.
 *
 * One trend weight: it is the Progress root's reading (the hook's own
 * windowing, `trendWindowRows`, through the SAME deriveWeightTrend), so the
 * two screens print the same figure for the same person.
 */
import { memo, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AccessibilityInfo, View, StyleSheet, ScrollView, TouchableOpacity, useWindowDimensions,
} from 'react-native';
import KeyboardAvoid from '../components/KeyboardAvoid';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useShallow } from 'zustand/react/shallow';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import VolyumeChart from '../components/VolyumeChart';
import BackHeader from '../components/BackHeader';
import BottomSheet from '../components/BottomSheet';
import EmptyState from '../components/EmptyState';
import FieldError from '../components/FieldError';
import { PageHeader } from '../components/Page';
import InfoTooltip from '../components/InfoTooltip';
import LegendRow from '../components/LegendRow';
import { NavRow, NavGroup } from '../components/NavRow';
import DisclosedText from '../components/DisclosedText';
import DisplayFigure from '../components/DisplayFigure';
import SectionHeader from '../components/SectionHeader';
import {
  Role, Stat, Stats, HairlineRow,
} from '../components/progress/PageParts';
import Button from '../components/Button';
import SwipeActionsRow from '../components/SwipeActionsRow';
import ButtonPair from '../components/ButtonPair';
import TextField from '../components/TextField';
import SegmentedControl from '../components/SegmentedControl';
import PhotoDatePicker from '../components/PhotoDatePicker';
import { SkeletonCard } from '../components/Skeleton';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { GLOSSARY } from '../lib/coachGlossary';
import { spacing, radius, iconSize, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import usePhotoSuppression from '../hooks/usePhotoSuppression';
import useRaisedSafety from '../hooks/useRaisedSafety';
import useDeficitHold from '../hooks/useDeficitHold';
import { goalNamed } from '../lib/deficitHold';
import useWeightReadOff from '../hooks/useWeightReadOff';
import {
  logBodyMetric, updateBodyMetric, deleteBodyMetric, getBodyMetricLog, getMorningWeights,
  getOpenEdPatternFlag, getWorkoutSetsSince, getExerciseLookup, updateMorningWeightById,
  deleteMorningWeightById, logMorningWeight, getNutritionTargets, getLatestCoachOutput,
} from '../lib/database';
import { holdWeighInDelete, isWeighInDeleteHeld, releaseWeighInDelete } from '../lib/heldWeighInDeletes';
import { keepFigureWithUnit } from '../lib/progress/progressHome';
import { logError } from '../lib/errorLog';
import { deriveRecomp, buildRecompShareParams, recompLines } from '../lib/recompReframe';
import { localDayKey, localWeekStartMs } from '../lib/dayKey';
import {
  WEIGHT_WINDOWS, WEIGHT_CHART_WINDOWS, ALL_WINDOW_KEY, DEFAULT_WINDOW_KEY, windowByKey, pickInitialWindowKey,
  weightTakeaway, thinForDrawing,
} from '../lib/chartWindows';
import { track } from '../lib/engineTelemetry';
import { getRecentIntakeSummary } from '../lib/food/db';
import { coachingIntake } from '../lib/food/fullDays';
import { syncAll } from '../lib/sync';
import { computeEWMA, computeWeeklyWeightChange } from '../lib/nutritionEngine';
import { resolveEffectiveMaintenanceForUser } from '../lib/effectiveMaintenanceService';
import { readMaintenanceInputs } from '../lib/maintenanceInputs';
import { hydrateLoadedTargets } from '../lib/nutritionTargetsView';
import {
  formatBodyWeight, kgToStoneLbsStrings, kgToLbs, lengthUnitFor, cmToLength,
} from '../lib/units';
import { WELLBEING_HELPLINE, WELLBEING_KEY } from '../lib/wellbeing';
import { bodyMetricsPolicy } from '../lib/bodyMetricsPolicy';
import {
  readWeightJumpLine, readWeightJumpLines, firstJumpSaid, JUMP_TOAST_KEY, JUMP_TOAST_MS,
} from '../lib/weightJumpFacts';
import { JUMP_MIN_RISE_KG } from '../lib/weightJump';
// The shared derivation (the Progress root's own), so the verdict, the
// two-week reading and the steady rule are one definition on both screens.
import {
  deriveWeightTrend, twoWeekTrend, typicalDailySwingKg, coachVerdictInsight, lapsedInsight,
} from '../lib/weightTrend';
import {
  weightChartUnitLabel, weightChartValue, weightChartTooltipTitle,
  formatWeightAmount, formatWeightRatePerWeek, shortDate, weekdayDate, shortDateYear, weekdayDateYear,
  morningsCaption, plannedPaceLine, twoWeekVerdictLine, weightVerdictLines, notEnoughForDirectionLine, weekChangeStat, fortnightChangeStat, noiseLine,
  TREND_WEIGHT_INFO, DAY_ZERO_LINE, startingWeightLine, lastWeighInCaption, coachVerdictFromOutput,
  trendTitle, stoneAxisLabel, STONE_AXIS_STEPS, formInUnit, trendInfo, fittedAxis, weeklyTickTimes, niceAxisTicks, axisGutterWidth,
  MAINTENANCE_TITLE, MAINTENANCE_INFO, maintenanceModel, intakeLine,
  weekGroupHeader, noteForDisplay, historyRowTitle, historyRowTitleHidden, historyRowDetail, replaceNotice,
  BODY_FAT_METHOD_LABELS, readingChangeLine, MEASURE_HOW_INFO,
} from '../lib/bodyMetricsDisplay';
import {
  validateBodyMetricForm, keepStoredLengths, weighInPlausibility, plausibilityMessage,
  BODY_FAT_METHODS, DEFAULT_BODY_FAT_METHOD, BODY_FAT_METHOD_CHOICE, CIRCUMFERENCE_FIELDS,
} from '../lib/bodyMetricValidate';
import {
  logRowToEntry, buildDayEntries, weighInsOf, weekAverage, previousWeekStart, morningsThisWeek,
  groupEntriesByWeek, readingsOf, hasEntryBefore, trendWindowRows, plausibilityReference,
  noonOfDay, HISTORY_PAGE_WEEKS, CHART_RANGE_DAYS, READING_FIELDS, ENROLMENT_NOTE,
} from '../lib/bodyMetricsHistoryMerge';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { unitLabel } from '../lib/format';
import useHideNumbers from '../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY, coverFigures, shown } from '../lib/hideNumbers';

const pv = redesignTokens;

const NUTRITION_KEY = '@volyume_nutrition_targets';
// COMP-019: per-chart window persistence.
const WEIGHT_WINDOW_STORE_KEY = '@volyume_chart_window_weight';
const DAY_MS = 86400000;
// The reads are bounded by date, with a row cap far above anything a person
// logs (one weigh-in a day for fifteen years is under 6,000 rows).
const LOG_CAP = 6000;
const MORNING_CAP = 6000;

// Resets when the app process restarts → "re-confirmation each session".
let bodyMetricsSessionConfirmed = false;

// form key  →  logBodyMetric() data field (the legacy AsyncStorage migration)
const FIELD_MAP = {
  body_weight: 'weightKg',
  chest:       'chestCm',
  shoulders:   'shouldersCm',
  arms:        'armCm',
  forearms:    'forearmCm',
  waist:       'waistCm',
  hips:        'hipsCm',
  quads:       'thighCm',
  hamstrings:  'hamCm',
  calves:      'calfCm',
};

const MEASUREMENTS = [
  { key: 'chest',       label: 'Chest' },
  { key: 'shoulders',   label: 'Shoulders' },
  { key: 'arms',        label: 'Arms (flexed)' },
  { key: 'forearms',    label: 'Forearms' },
  { key: 'waist',       label: 'Waist' },
  { key: 'hips',        label: 'Hips' },
  { key: 'quads',       label: 'Quads' },
  { key: 'hamstrings',  label: 'Hamstrings' },
  { key: 'calves',      label: 'Calves' },
];
const SITE_LABELS = Object.fromEntries(MEASUREMENTS.map((m) => [m.key, m.label]));

// D16 (NAV-2): shared blank-form shape, reused for a fresh entry and for
// closing an in-progress edit (never left holding a stale entry's data).
function blankMetricForm(todayKey) {
  return {
    body_weight: '', body_weight_st: '', body_weight_st_lbs: '0',
    body_fat: '', body_fat_source: DEFAULT_BODY_FAT_METHOD,
    chest: '', shoulders: '', arms: '', forearms: '',
    waist: '', hips: '', quads: '', hamstrings: '', calves: '',
    metric_date: todayKey, notes: '',
  };
}

// The form for an existing entry, with the weight turned back into the
// person's own units (mirrors TodayStrip's kg -> st/lb prefill) so editing in
// stones and pounds never shows a raw kilogram figure. The setup marker is
// not a note the person wrote, so it is not put in the note field.
function formFromEntry(entry, bwu, lengthUnit, todayKey) {
  const form = blankMetricForm(todayKey);
  if (entry.body_weight) {
    if (bwu === 'st') {
      const { stoneStr, lbsStr } = kgToStoneLbsStrings(entry.body_weight);
      form.body_weight_st = stoneStr;
      form.body_weight_st_lbs = lbsStr;
    } else if (bwu === 'lbs') {
      form.body_weight = String(Math.round(kgToLbs(entry.body_weight) * 10) / 10);
    } else {
      form.body_weight = String(Math.round(entry.body_weight * 10) / 10);
    }
  }
  if (entry.body_fat != null) {
    form.body_fat = String(entry.body_fat);
    form.body_fat_source = BODY_FAT_METHODS.some((m) => m.value === entry.body_fat_source)
      ? entry.body_fat_source : DEFAULT_BODY_FAT_METHOD;
  }
  for (const m of MEASUREMENTS) form[m.key] = entry[m.key] != null ? String(cmToLength(entry[m.key], lengthUnit)) : '';
  form.metric_date = entry.metric_date || todayKey;
  form.notes = String(entry.notes || '').trim() === 'enrolment' ? '' : (entry.notes || '');
  return form;
}

// Is the weight in the form the one the entry already holds, at the
// precision the form shows? Then the stored figure is kept (a note edit never
// moves a weight by rounding).
function sameTypedWeight(kg, storedKg, bwu) {
  if (!(Number(kg) > 0) || !(Number(storedKg) > 0)) return false;
  if (bwu === 'st') {
    const a = kgToStoneLbsStrings(kg);
    const b = kgToStoneLbsStrings(storedKg);
    return a.stoneStr === b.stoneStr && a.lbsStr === b.lbsStr;
  }
  if (bwu === 'lbs') return Math.round(kgToLbs(kg) * 10) === Math.round(kgToLbs(storedKg) * 10);
  return Math.round(kg * 10) === Math.round(storedKg * 10);
}

const hasMoreThanWeight = (data) => data.bodyFatPercent != null
  || CIRCUMFERENCE_FIELDS.some((f) => data[f.dbField] != null);

// The legacy AsyncStorage migration (unchanged): a person who logged before
// the SQLite table existed has their entries moved over once.
async function migrateFromAsyncStorage(userId) {
  if (!userId) return;
  const MIGRATED_KEY = `@volyume_body_metrics_migrated_${userId}`;
  const STORAGE_KEY = `@volyume_body_metrics_${userId}`;
  try {
    const done = await AsyncStorage.getItem(MIGRATED_KEY);
    if (done === 'true') return;
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const legacy = raw ? JSON.parse(raw) : [];
    // Track per-row failures rather than letting one bad row abort the whole
    // migration: a thrown logBodyMetric (a NaN getting through) used to trip
    // the outer catch, MIGRATED_KEY was never written, and the loop reran the
    // partial migration on every launch, duplicating the rows that succeeded.
    let migrated = 0;
    let failed = 0;
    for (const entry of legacy) {
      try {
        const data = { notes: entry.notes || null };
        const d = entry.metric_date ? new Date(entry.metric_date) : new Date();
        data.loggedAt = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
        for (const [formKey, dbField] of Object.entries(FIELD_MAP)) {
          if (entry[formKey] != null && entry[formKey] !== '') {
            const num = parseDecimalInput(entry[formKey]);
            if (Number.isFinite(num)) data[dbField] = num;
          }
        }
        await logBodyMetric(userId, data);
        migrated++;
      } catch (rowErr) {
        failed++;
        logError('BodyMetricsScreen.migrate', rowErr, { userId });
      }
    }
    // Mark migrated only if we made some forward progress. If every single
    // row failed we leave the flag unset so a later launch can retry.
    if (migrated > 0 || failed === 0) {
      await AsyncStorage.setItem(MIGRATED_KEY, 'true');
    }
  } catch (e) {
    logError('BodyMetricsScreen.migrateFromAsyncStorage', e, { userId });
  }
}

// The start of the range a read covers: the whole chart range (a year), or
// further when the History has been paged back past it.
function rangeStartFor(nowMs, weeks) {
  const chartStart = nowMs - CHART_RANGE_DAYS * DAY_MS;
  const d = new Date(localWeekStartMs(nowMs));
  d.setDate(d.getDate() - 7 * Math.max(0, weeks - 1));
  return Math.min(chartStart, d.getTime());
}

// The house Undo time (components/Toast.js), for the toast and the held delete alike.
const UNDO_MS = 8000;
const readErrorLine = (what) => `Could not load your ${what} just now.`;

// One History row. Drawn again only when its own words change (every prop is a word, a colour or a stable function): the
// page draws itself on each step of a save or a delete, and drawing two months of rows each time held up the chart and
// Undo behind it.
const HistoryRow = memo(function HistoryRow({ id, first, title, detail, note, label, background, onEdit, onDelete }) {
  // Swipe left: Edit and Delete, the row's own routes (the tap opens the form; Delete is the form's Delete, with its
  // Undo). A full swipe only opens the buttons. No haptic here (this weight screen has none).
  const swipeActions = [
    { key: 'edit', label: 'Edit weigh-in', shortLabel: 'Edit', icon: 'create-outline', onPress: () => onEdit(id) },
    { key: 'delete', label: 'Delete entry', shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => onDelete(id) },
  ];
  return (
    <SwipeActionsRow actions={swipeActions} haptic={false} rowBackground={background}>
      {({ accessibilityActions, onAccessibilityAction }) => (
        <HairlineRow
          first={first}
          label={title}
          detail={detail}
          detail2={note}
          onPress={() => onEdit(id)}
          accessibilityLabel={label}
          accessibilityActions={accessibilityActions}
          onAccessibilityAction={onAccessibilityAction}
        />
      )}
    </SwipeActionsRow>
  );
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

// The form's one label column and the note field's three lines, named so no
// raw dp sits in the styles (styling rule; review N9).
const FORM_LABEL_WIDTH = 96;
const WEIGHT_UNIT_OPTIONS = [
  { value: 'kg', label: 'kg', accessibilityLabel: 'Kilograms' },
  { value: 'lbs', label: 'lb', accessibilityLabel: 'Pounds' },
  { value: 'st', label: 'st', accessibilityLabel: 'Stones and pounds' },
];
const NOTE_FIELD_MIN_HEIGHT = 72;

export default function BodyMetricsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user, session, units, bodyWeightUnits, setBodyWeightUnits, userProfile, profileStamps } = useAppStore(useShallow((s) => ({
    setBodyWeightUnits: s.setBodyWeightUnits,
    user: s.user,
    session: s.session,
    units: s.units,
    bodyWeightUnits: s.bodyWeightUnits,
    userProfile: s.userProfile,
    profileStamps: s.userProfileFieldUpdatedAt,
  })));
  // Energy DISPLAY unit (kcal | kj). Display-only: stored intake stays kcal.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  // F-103: the Progress photos door follows the Coach row's law, hidden
  // under calm mode or an open ED flag. FAIL CLOSED: only an explicit false
  // from the shared gate shows it, so a pending or failed read keeps it shut.
  const weightReadOff = useWeightReadOff();
  const hideNumbers = useHideNumbers(); // drawing only: the policy below never sees it
  const photosSuppressed = usePhotoSuppression(user?.id);
  const liveRaise = useRaisedSafety(user?.id);
  // Pregnant or postnatal (bodyAnswers.js) withholds here exactly as an open flag does; the line shown names no reason.
  const raised = { ...liveRaise, edFlag: liveRaise.edFlag || weightReadOff, scoffHeld: liveRaise.scoffHeld || weightReadOff };
  const bwu = bodyWeightUnits || 'st';
  // Tape measurements: inches for stone and pounds, centimetres for kg (stored in cm).
  const lengthUnit = lengthUnitFor(bwu);
  const toast = useToast();
  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef(null);
  // The entry form is far taller than what it replaces, so closing it used to leave the page the form's height further
  // down, among old weigh-ins. The place it was opened from is kept, and the page goes back there as the form closes:
  // nothing above the form changes, so scrolling first means the jump is never seen.
  const scrollYRef = useRef(0);
  const measurementsYRef = useRef(null);
  const openedFromYRef = useRef(null);
  // The weight form opens under the chart, below the fold on most phones: set as it opens, and the page goes to it once
  // it is laid out.
  const showWeightFormRef = useRef(false);
  // Two digits of stone move on to the pounds box, as Today's weigh-in does.
  const poundsRef = useRef(null);
  const siteRefs = useRef({});
  // B18: a weigh-in delete leaves the list at once and an Undo toast holds the real delete for five seconds (the same
  // house rule as food entries and plans: Undo only, no confirm). Closing the screen inside the window commits it.
  const pendingDeletesRef = useRef(new Map());
  const commitDeleteRef = useRef(null);
  useEffect(() => () => {
    for (const [, pendingDelete] of pendingDeletesRef.current) {
      clearTimeout(pendingDelete.timer);
      commitDeleteRef.current?.(pendingDelete.entry);
    }
    pendingDeletesRef.current.clear();
  }, []);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;

  // ── The two safety reads (ED-C). Both stay `undefined` until they return,
  // and nothing below the header renders until then; a failed read counts as
  // an open flag, or as calm mode, never the other way. ──
  const [readFlag, setEdFlag] = useState(undefined);
  // Item 42: a flag opened on this phone since the read counts now (undefined stays: the page is not ready, nothing shows).
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds here exactly as an open flag does.
  const edFlag = (raised.edFlag || raised.scoffHeld) && readFlag === null ? true : readFlag;
  const [wellbeingMode, setWellbeingMode] = useState(undefined);
  const policy = useMemo(() => bodyMetricsPolicy({ edFlag, wellbeingMode }), [edFlag, wellbeingMode]);
  const policyRef = useRef(policy);
  policyRef.current = policy;
  // The weight jump line for a tapped dot: { title, sub, line } while its sheet is open.
  const [jumpPoint, setJumpPoint] = useState(null);
  const jumpTapRef = useRef(0);
  // The same lines by day, for a screen reader on the weigh-in's History row: the chart's dots cannot take focus.
  const [jumpLines, setJumpLines] = useState(() => new Map());
  const shownJumpLines = policy.show.noiseLine ? jumpLines : null;
  // The saved-weight message that carries the line. Raising `current` drops one still being read.
  const jumpSayRef = useRef(0);
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const withdrawJump = useCallback(() => {
    jumpSayRef.current += 1;
    toastRef.current.hide?.(JUMP_TOAST_KEY);
  }, []);
  // It is up only while this page is, where the safety state is live, and goes as soon as that state withholds it.
  const focusedRef = useRef(false);
  useFocusEffect(useCallback(() => {
    focusedRef.current = true;
    return () => { focusedRef.current = false; withdrawJump(); };
  }, [withdrawJump]));
  useEffect(() => {
    if (policy.show.noiseLine) return;
    withdrawJump();
    setJumpPoint(null);
  }, [policy.show.noiseLine, withdrawJump]);
  // B14: Progress's "Log weight" arrives with `openNew: 'weight'` and lands on the entry form itself, the one this
  // screen's own "Log weight" opens. Honoured only when the policy shows the entry actions (calm mode and an open flag
  // keep them away, as they do for the in-page button), then cleared so Back does not reopen it.
  const openNewParam = route?.params?.openNew;
  useEffect(() => {
    if (openNewParam !== 'weight') return;
    if (!policy.show.actions) return;
    navigation.setParams?.({ openNew: undefined });
    openNew('weight');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewParam, policy.show.actions]);
  const [sessionConfirmed, setSessionConfirmed] = useState(bodyMetricsSessionConfirmed);

  // ── The data ──
  const [clock, setClock] = useState(() => Date.now());
  const [entries, setEntries] = useState([]);
  const [morningRows, setMorningRows] = useState([]);
  const [hasOlder, setHasOlder] = useState(false);
  // Log rows from before the loaded range: read only for the "All" chart and the form's last values.
  const [rangeStart, setRangeStart] = useState(null);
  const [olderLogs, setOlderLogs] = useState([]);
  const [showUnits, setShowUnits] = useState(false);
  const [entriesStatus, setEntriesStatus] = useState('loading');
  const [historyWeeks, setHistoryWeeks] = useState(HISTORY_PAGE_WEEKS);
  const historyWeeksRef = useRef(historyWeeks);
  historyWeeksRef.current = historyWeeks;
  const [windowKey, setWindowKey] = useState(DEFAULT_WINDOW_KEY);
  const windowInitRef = useRef(false);
  const [savedVerdict, setCoachVerdict] = useState(null);
  // Under 18 or a low BMI there is no planned loss to judge the trend against, so the measured line stands alone.
  const deficitHeld = useDeficitHold(navigation);
  const coachVerdict = goalNamed(savedVerdict?.goalPhase, deficitHeld) ? savedVerdict : null;
  const [maintenance, setMaintenance] = useState({ status: 'loading', authority: null });
  const [intake, setIntake] = useState(null);
  const [plannedRate, setPlannedRate] = useState(null); // kg a week the saved calorie target was built for
  const [liftSets, setLiftSets] = useState([]);
  const [exercises, setExercises] = useState(null);

  // ── The entry form (new, measurements, or an edit in place) ──
  const [formMode, setFormMode] = useState(null); // null | 'weight' | 'measure' | 'edit'
  const [form, setForm] = useState(() => blankMetricForm(localDayKey()));
  // The box a save was refused at: { field, message }. Any change to the form clears it.
  const [formError, setFormError] = useState(null);
  useEffect(() => { setFormError(null); }, [form]);
  const [editingEntry, setEditingEntry] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const readSafety = useCallback(() => {
    // Fail CLOSED: the RAW wellbeing key (never getWellbeingMode(), which
    // swallows a read error into 'unspecified' and would fail OPEN), a read
    // error becoming the 'read_failed' sentinel that the policy counts as calm.
    AsyncStorage.getItem(WELLBEING_KEY)
      .then((v) => v || 'unspecified')
      .catch(() => 'read_failed')
      .then((mode) => { if (mountedRef.current) setWellbeingMode(mode); });
    // The open ED-pattern flag: a read error becomes the truthy sentinel, which
    // the policy counts as an open flag.
    const flagRead = user?.id
      ? getOpenEdPatternFlag(user.id).catch(() => 'read_failed')
      : Promise.resolve(null);
    flagRead.then((flag) => { if (mountedRef.current) setEdFlag(flag ?? null); });
  }, [user?.id]);

  const loadAll = useCallback(async (weeksArg) => {
    const uid = user?.id;
    if (!uid) {
      setEntriesStatus('ready');
      setMaintenance({ status: 'ready', authority: null });
      return;
    }
    const weeks = weeksArg ?? historyWeeksRef.current;
    const now = Date.now();
    const rangeStartMs = rangeStartFor(now, weeks);
    const asRows = (rows) => (Array.isArray(rows) ? rows : []);
    let morningAll = [];
    try {
      // BM-5: the data for the range the screen shows, by DATE (a year for the
      // chart, further when the History is paged back), never the newest fifty
      // rows. The log table is read by `sinceMs` and probed for anything older;
      // morning_weights is one row a day, read whole and cut to the range here.
      const [logRows, olderProbe, morning, pref] = await Promise.all([
        getBodyMetricLog(uid, LOG_CAP, { sinceMs: rangeStartMs }),
        getBodyMetricLog(uid, 1, { untilMs: rangeStartMs }),
        getMorningWeights(uid, MORNING_CAP),
        AsyncStorage.getItem(WEIGHT_WINDOW_STORE_KEY).catch(() => null),
      ]);
      morningAll = asRows(morning);
      const inRange = morningAll.filter((r) => Number(r?.loggedAt) >= rangeStartMs);
      const dayEntries = buildDayEntries(asRows(logRows).map(logRowToEntry), inRange);
      const older = asRows(olderProbe).length > 0
        || morningAll.some((r) => Number(r?.loggedAt) < rangeStartMs && Number(r?.weightKg) > 0 && r?.deletedAt == null);
      if (!mountedRef.current) return;
      setClock(now);
      setEntries(pendingDeletesRef.current.size ? dayEntries.filter((e) => !pendingDeletesRef.current.has(e.id)) : dayEntries);
      // A held delete is out of the trend weight and the verdict at once, as it is out of the list and the chart.
      const heldRows = new Set([...pendingDeletesRef.current.values()]
        .flatMap(({ entry }) => (Number(entry.body_weight) > 0 ? entry.morningIds : [])));
      setMorningRows(heldRows.size ? morningAll.filter((r) => !heldRows.has(r.id)) : morningAll);
      setHasOlder(older);
      setRangeStart(rangeStartMs);
      if (!windowInitRef.current) {
        // The saved window if it holds two weigh-ins, else the narrowest that
        // does; read with the data so the chart never draws one window and
        // then flips to another (BM-48).
        windowInitRef.current = true;
        setWindowKey(pref === ALL_WINDOW_KEY ? pref : pickInitialWindowKey(
          weighInsOf(dayEntries), (w) => w.ms, WEIGHT_WINDOWS, pref || DEFAULT_WINDOW_KEY, now,
        ));
      }
      setEntriesStatus('ready');
    } catch (e) {
      logError('BodyMetricsScreen.loadEntries', e, { userId: uid });
      if (mountedRef.current) setEntriesStatus('error');
      return;
    }

    // The rest of the page, each read on its own: a failure hides that card's
    // content and says so, and never the weigh-ins above it.
    try {
      // Each secondary read fails on its own and says so in the log (N8).
      const quiet = (label, fallback) => (e) => { logError(`BodyMetricsScreen.loadAll.${label}`, e, { userId: uid }); return fallback; };
      const [summary, dbTargets, mirror, lastCoach, sets, ex] = await Promise.all([
        getRecentIntakeSummary(uid).catch(quiet('intake', null)),
        getNutritionTargets(uid).catch(quiet('targets', null)),
        AsyncStorage.getItem(NUTRITION_KEY).then((raw) => (raw ? JSON.parse(raw) : null)).catch(quiet('nutritionMirror', null)),
        getLatestCoachOutput(uid).catch(quiet('coachOutput', null)),
        // A year of sets is the most the recomposition read can use; a
        // failure just hides the strength line, never the body history.
        getWorkoutSetsSince(uid, now - 365 * DAY_MS).catch(quiet('sets', [])),
        // D218: the shared, unfiltered exercise lookup, as Lift Progress
        // reads it, so the strength line names a lift on a since-deleted
        // custom exercise or a retired id, with its own load rules.
        getExerciseLookup().catch(quiet('exercises', null)),
      ]);
      if (mountedRef.current) {
        setIntake(coachingIntake(summary));
        const saved = dbTargets ?? mirror;
        setPlannedRate(saved ? hydrateLoadedTargets(saved)?.targetRateKgPerWeek ?? null : null);
        setCoachVerdict(coachVerdictFromOutput(lastCoach));
        setLiftSets(asRows(sets));
        setExercises(ex ?? null);
      }
      // BM-14: the resolver's inputs through the ONE mapping every surface
      // uses (maintenanceInputs.js: stored body profile, latest body
      // composition WITH its source, saved targets). The saved targets come
      // from the database as on every other surface, the AsyncStorage mirror
      // only when there is no database row. A display surface never persists a
      // revalidation marker.
      const weights90 = morningAll.slice(-90);
      const inputs = await readMaintenanceInputs(uid, {
        userProfile: userProfileRef.current, weights: weights90, targets: dbTargets ?? mirror,
      });
      const authority = await resolveEffectiveMaintenanceForUser(uid, inputs, {
        weights: weights90, intake: summary ?? undefined, persistRevalidationMarker: false,
      });
      if (mountedRef.current) setMaintenance({ status: 'ready', authority });
    } catch (e) {
      logError('BodyMetricsScreen.loadMaintenance', e, { userId: uid });
      if (mountedRef.current) setMaintenance({ status: 'error', authority: null });
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      readSafety();
      (async () => {
        await migrateFromAsyncStorage(user?.id);
        await loadAll();
      })();
      return undefined;
    }, [readSafety, loadAll, user?.id]),
  );

  const wantsOlder = hasOlder && rangeStart != null && (windowKey === ALL_WINDOW_KEY || !!formMode);
  useEffect(() => {
    if (!wantsOlder || !user?.id) return undefined;
    let cancelled = false;
    getBodyMetricLog(user.id, LOG_CAP, { untilMs: rangeStart })
      .then((rows) => { if (!cancelled) setOlderLogs(Array.isArray(rows) ? rows : []); })
      .catch((e) => logError('BodyMetricsScreen.loadOlder', e, { userId: user.id }));
    return () => { cancelled = true; };
  }, [wantsOlder, rangeStart, user?.id]);
  const olderEntries = useMemo(() => {
    if (!wantsOlder) return [];
    const loaded = new Set(entries.map((e) => e.metric_date));
    return buildDayEntries(olderLogs.map(logRowToEntry), morningRows.filter((r) => Number(r?.loggedAt) < rangeStart))
      .filter((e) => !loaded.has(e.metric_date));
  }, [wantsOlder, olderLogs, morningRows, rangeStart, entries]);

  // ── Derived values ──
  const todayKey = useMemo(() => localDayKey(clock), [clock]);
  const thisWeekStart = useMemo(() => localWeekStartMs(clock), [clock]);
  // Weigh-ins only up to today, oldest first, each anchored at its day's noon.
  const weighIns = useMemo(() => weighInsOf(entries).filter((w) => w.dayKey <= todayKey), [entries, todayKey]);

  // The trend weight is the Progress root's own reading: the hook's windowing
  // (trendWindowRows: the real trailing 90 days, a weigh-in inside 14 days)
  // through the same smoother and the same deriveWeightTrend.
  const trendRead = useMemo(() => {
    const weights90 = morningRows.slice(-90);
    const windowed = trendWindowRows(weights90);
    const ewmaData = computeEWMA(windowed);
    const weeklyChange = computeWeeklyWeightChange(ewmaData);
    const lastWeighInMs = weights90.reduce((m, w) => {
      const at = Number(w?.loggedAt);
      return Number.isFinite(at) && at > m ? at : m;
    }, 0) || null;
    return { ewmaData, weeklyChange, lastWeighInMs };
  // `clock` re-reads the windows against the time of the latest load.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [morningRows, clock]);
  const adaptiveBurn = useMemo(() => {
    const resolved = maintenance.authority?.resolved;
    if (!resolved || resolved.source === 'formula_prior') return null;
    return {
      adjustedTDEE: resolved.effectiveMaintenanceKcal,
      confidence: resolved.status === 'current' ? 'high' : 'low',
      source: resolved.source,
      status: resolved.status,
    };
  }, [maintenance]);
  const weightTrendVm = useMemo(() => deriveWeightTrend({
    ewmaData: trendRead.ewmaData,
    weeklyChange: trendRead.weeklyChange,
    adaptiveBurn,
    edFlagOpen: policy.edFlagOpen,
    coachVerdict,
    lastWeighInMs: trendRead.lastWeighInMs,
    nowMs: clock,
    // No plan is read wherever a verdict is withheld.
    plannedRate: policy.show.verdict && !deficitHeld && !hideNumbers ? plannedRate : null,
  }), [trendRead, adaptiveBurn, policy.edFlagOpen, policy.show.verdict, coachVerdict, clock, deficitHeld, hideNumbers, plannedRate]);
  const twoWeek = useMemo(() => twoWeekTrend(trendRead.ewmaData, clock), [trendRead, clock]);
  // The hero's name (closing review S2): "first weigh-in" only when it is the
  // person's only weigh-in ever; "latest weigh-in" when the trend's own 90-day
  // window holds one point but older weigh-ins exist; else the trend weight.
  const heroLabel = trendRead.ewmaData.length === 1
    ? (weighIns.length === 1 && !hasOlder ? 'First weigh-in' : 'Latest weigh-in')
    : 'Trend weight';

  // This week against last, the mornings weighed, the usual swing: every
  // weekly figure from the one helper over the one day-entry list.
  const week = useMemo(() => ({
    thisWeek: weekAverage(entries, thisWeekStart, { untilKey: todayKey }),
    lastWeek: weekAverage(entries, previousWeekStart(thisWeekStart)),
    mornings: morningsThisWeek(entries, clock),
  }), [entries, thisWeekStart, todayKey, clock]);
  const swing = useMemo(
    () => typicalDailySwingKg(
      weighIns.map((w) => ({ weightKg: w.kg, loggedAt: w.ms })),
      { nowMs: noonOfDay(todayKey) },
    ),
    [weighIns, todayKey],
  );

  // The chart: the trend over the weigh-ins, for the window shown (BM-5).
  const chart = useMemo(() => {
    const win = windowByKey(WEIGHT_CHART_WINDOWS, windowKey) ?? windowByKey(WEIGHT_CHART_WINDOWS, DEFAULT_WINDOW_KEY);
    const all = win.key === ALL_WINDOW_KEY;
    const series = all ? [...weighInsOf(olderEntries), ...weighIns] : weighIns;
    const windowStartKey = localDayKey(clock - win.days * DAY_MS);
    // The smoother is seeded from at least 90 days, so the first point of a
    // short window is already smoothed (and the last point matches the trend
    // weight above whenever both read the same weigh-ins).
    const seedStartKey = localDayKey(Math.min(clock - win.days * DAY_MS, clock - 90 * DAY_MS));
    const seedSet = series.filter((w) => w.dayKey >= seedStartKey);
    // The line's last point IS the trend weight above (closing review S2): the
    // smoother restarts where the hero's own series starts (the trailing 90
    // days, trendWindowRows), so older weigh-ins in a long window are smoothed
    // as their own segment and never carry memory into the figure the Progress
    // root prints.
    const heroStartKey = localDayKey(clock - 90 * DAY_MS);
    const smoothSegment = (segment) => {
      const smoothed = computeEWMA(segment.map((w) => ({ weightKg: w.kg, loggedAt: w.ms })));
      return segment.map((w, i) => ({ ...w, trend: smoothed[i]?.ewma ?? w.kg }));
    };
    const rows = [
      ...smoothSegment(seedSet.filter((w) => w.dayKey < heroStartKey)),
      ...smoothSegment(seedSet.filter((w) => w.dayKey >= heroStartKey)),
    ];
    const inWin = rows.filter((w) => w.dayKey >= windowStartKey);
    const count = inWin.length;
    if (count < 2) return { win, count, ready: false, rows: inWin };
    const first = inWin[0];
    const last = inWin[count - 1];
    // A window that crosses a year names the year, so "1 year" never reads
    // "17 Sep to 17 Sep" (review S2).
    const crossesYear = String(first.dayKey).slice(0, 4) !== String(last.dayKey).slice(0, 4);
    const fmtDate = crossesYear ? shortDateYear : shortDate;
    const fmtDay = crossesYear ? weekdayDateYear : weekdayDate;
    const spanDays = (last.ms - first.ms) / DAY_MS;
    const coversAll = all || !(hasOlder || weighIns.some((w) => w.dayKey < windowStartKey));
    const averageKg = inWin.reduce((s, w) => s + w.kg, 0) / count;
    // A long history is drawn from a sample; every figure and the sentence still come from all of it.
    const drawn = all ? thinForDrawing(inWin) : inWin;
    const midT = (first.ms + last.ms) / 2;
    let midIdx = 0;
    let best = Infinity;
    drawn.forEach((w, i) => {
      const d = Math.abs(w.ms - midT);
      if (d < best) { best = d; midIdx = i; }
    });
    const end = drawn.length - 1;
    const labelIdx = new Set([0, end]);
    if (drawn.length >= 3 && midIdx !== 0 && midIdx !== end) labelIdx.add(midIdx);
    // The axis fits the window's data plus the person's typical swing (never
    // a fixed pad); a stone user's is plotted in pounds and written in stones.
    const axisKg = fittedAxis([...inWin.map((w) => w.kg), ...inWin.map((w) => w.trend)], swing ?? 0);
    const axisMin = weightChartValue(axisKg.min, bwu);
    const axisMax = weightChartValue(axisKg.max, bwu);
    const yTicks = niceAxisTicks(axisMin, axisMax, bwu === 'st' ? STONE_AXIS_STEPS : undefined);
    const gutter = axisGutterWidth(yTicks.map((v) => `${bwu === 'st' ? stoneAxisLabel(v) : v} ${weightChartUnitLabel(bwu)}`));
    const takeawayArgs = {
      coversAll,
      from: first.dayKey,
      to: last.dayKey,
      count,
      averageKg,
      trendStartKg: first.trend,
      trendEndKg: last.trend,
      spanDays,
      formatWeight: (kg) => formatBodyWeight(kg, bwu),
      formatAmount: (kg) => formatWeightAmount(kg, bwu),
      formatRate: (kgPerWeek) => formatWeightRatePerWeek(kgPerWeek, bwu),
      formatDate: fmtDate,
      edFlagOpen: policy.edFlagOpen,
    };
    const takeaway = weightTakeaway(takeawayArgs);
    const takeawayAfterShortfall = weightTakeaway({ ...takeawayArgs, shortfallSaid: true });
    return {
      win,
      count,
      ready: true,
      rows: drawn,
      first,
      last,
      takeaway,
      takeawayAfterShortfall,
      fmtDay,
      axis: { min: axisMin, max: axisMax },
      yTicks,
      gutter,
      data: drawn.map((w, i) => ({
        value: weightChartValue(w.trend, bwu),
        t: w.ms,
        date: fmtDate(w.dayKey),
        label: labelIdx.has(i) ? fmtDate(w.dayKey) : '',
      })),
      data2: drawn.map((w) => ({ value: weightChartValue(w.kg, bwu), t: w.ms })),
      xTicks: weeklyTickTimes(first.ms, last.ms),
    };
  }, [weighIns, olderEntries, windowKey, clock, hasOlder, swing, bwu, policy.edFlagOpen]);

  const readings = useMemo(() => ({
    bodyFat: readingsOf(entries, 'body_fat'),
    sites: MEASUREMENTS
      .map((m) => ({ ...m, ...readingsOf(entries, m.key) }))
      .filter((r) => r.latest),
  }), [entries]);

  // The form's sites: each with the last reading of any age, the sites the person uses first.
  const formSites = useMemo(() => {
    const known = olderEntries.length ? [...entries, ...olderEntries] : entries;
    const rows = MEASUREMENTS.map((m) => ({ ...m, latest: readingsOf(known, m.key).latest }));
    return {
      sites: [...rows.filter((r) => r.latest), ...rows.filter((r) => !r.latest)],
      bodyFat: readingsOf(known, 'body_fat').latest,
    };
  }, [entries, olderEntries]);

  // Recomposition: suppressed by the policy, never by a gate of this screen's.
  const recompVm = useMemo(
    () => deriveRecomp(entries, liftSets, exercises, { suppressed: !policy.show.recomposition, nowMs: clock }),
    [entries, liftSets, exercises, policy.show.recomposition, clock],
  );

  const maintenanceVm = useMemo(
    () => (maintenance.authority ? maintenanceModel(maintenance.authority, { energyUnit, nowMs: clock }) : null),
    [maintenance, energyUnit, clock],
  );
  const intakeText = useMemo(() => intakeLine(intake, energyUnit), [intake, energyUnit]);

  const historyView = useMemo(
    () => groupEntriesByWeek(entries, { nowMs: clock, weeks: historyWeeks }),
    [entries, clock, historyWeeks],
  );
  const firstShownKey = useMemo(() => {
    const d = new Date(thisWeekStart);
    d.setDate(d.getDate() - 7 * Math.max(0, historyWeeks - 1));
    return localDayKey(d.getTime());
  }, [thisWeekStart, historyWeeks]);
  const canShowEarlier = hasOlder || hasEntryBefore(entries, firstShownKey);

  // The newest weigh-in of any kind, for the card when there is no trend weight.
  const lastWeighIn = useMemo(() => {
    const fromEntries = weighIns.length ? weighIns[weighIns.length - 1] : null;
    const newestRow = morningRows.length ? morningRows[morningRows.length - 1] : null;
    const rowMs = Number(newestRow?.loggedAt);
    if (fromEntries && (!Number.isFinite(rowMs) || fromEntries.ms >= rowMs)) {
      return { kg: fromEntries.kg, dayKey: fromEntries.dayKey, ms: fromEntries.entry.loggedAt };
    }
    if (newestRow && Number(newestRow.weightKg) > 0) {
      return { kg: Number(newestRow.weightKg), dayKey: localDayKey(rowMs), ms: rowMs };
    }
    return null;
  }, [weighIns, morningRows]);

  // Day zero is "no weigh-in the person made": the starting weight typed at
  // setup is a point of the series (its row keeps its real date and its note)
  // but not a morning weighed, so on its own it does not make a trend weight.
  // Its figure and date are what the card then shows, as what they are.
  const dayZero = useMemo(() => {
    const realInEntries = weighIns.some((w) => !w.entry.isEnrolmentSeed);
    const realInRows = morningRows.some((r) => r?.deletedAt == null && Number(r?.weightKg) > 0
      && String(r?.notes || '').trim() !== ENROLMENT_NOTE);
    if (realInEntries || realInRows) return null;
    const seeds = weighIns.filter((w) => w.entry.isEnrolmentSeed);
    const seed = seeds.length ? seeds[seeds.length - 1] : null;
    return { seed: seed ? { kg: seed.kg, ms: Number(seed.entry.loggedAt) } : null };
  }, [weighIns, morningRows]);

  // The replace notice, said BEFORE saving: a weigh-in typed for a day that
  // already holds one.
  const replaceText = useMemo(() => {
    if (!formMode) return null;
    const typed = bwu === 'st' ? !!form.body_weight_st : !!form.body_weight;
    if (!typed) return null;
    const existing = entries.find((e) => e.metric_date === form.metric_date
      && (!editingEntry || e.id !== editingEntry.id));
    return coverFigures(hideNumbers, replaceNotice({ existing, todayKey, bwu }));
  }, [formMode, form, bwu, entries, editingEntry, todayKey, hideNumbers]);

  const onboardingWeightKg = userProfile?.weightKg ?? userProfile?.bodyWeightKg ?? null;

  // ── Actions ──
  const syncNow = useCallback(() => {
    if (session?.user?.id && user?.id) {
      syncAll({ userId: session.user.id, localUserId: user.id, triggeredBy: 'write' }).catch(() => {});
    }
  }, [session?.user?.id, user?.id]);

  const closeForm = useCallback(() => {
    if (openedFromYRef.current != null) scrollRef.current?.scrollTo?.({ y: openedFromYRef.current, animated: false });
    openedFromYRef.current = null;
    showWeightFormRef.current = false;
    setFormMode(null);
    setEditingEntry(null);
    setShowUnits(false);
    setShowMore(false);
    setShowDatePicker(false);
    setForm(blankMetricForm(localDayKey()));
  }, []);

  function openNew(mode) {
    setEditingEntry(null);
    setForm(blankMetricForm(localDayKey()));
    setShowMore(mode === 'measure');
    setFormMode(mode);
    // A measurement is written into the panel above the form, so the page goes back no further down than its heading.
    openedFromYRef.current = mode === 'measure' ? Math.min(scrollYRef.current, measurementsYRef.current ?? scrollYRef.current) : scrollYRef.current;
    // The page goes to the weight form (showWeightForm). The measurements form opens where "Add measurements" was, so
    // the page stays put and the first site takes the cursor.
    showWeightFormRef.current = mode === 'weight';
    if (mode === 'measure') setTimeout(() => siteRefs.current[formSites.sites[0].key]?.focus?.(), 150);
  }

  // Opened from Progress the form is laid out before the weigh-ins above it are read, and moves down when they are.
  function showWeightForm(e) {
    if (!showWeightFormRef.current) return;
    if (entriesStatus !== 'loading') showWeightFormRef.current = false;
    scrollRef.current?.scrollTo?.({ y: Math.max(0, e.nativeEvent.layout.y - spacing.lg), animated: true });
  }

  function openEdit(entry) {
    setForm(formFromEntry(entry, bwu, lengthUnit, localDayKey()));
    setEditingEntry(entry);
    setShowMore(entry.source === 'body_metric_log' && READING_FIELDS.some((k) => entry[k] != null));
    setFormMode('edit');
    if (openedFromYRef.current == null) openedFromYRef.current = scrollYRef.current; // not when one row follows another
  }

  // The unit tapped beside a weight box: the same setting Settings > Units writes. Stored figures are not converted.
  function changeWeightUnit(next) {
    setShowUnits(false);
    if (next === bwu) return;
    setForm((f) => formInUnit(f, { from: bwu, to: next, entry: editingEntry, sites: MEASUREMENTS.map((m) => m.key) }));
    setBodyWeightUnits(next);
  }

  function selectWindow(key) {
    setWindowKey(key);
    AsyncStorage.setItem(WEIGHT_WINDOW_STORE_KEY, key).catch(() => {});
    try { track(user?.id, 'chart_window_changed', { chart_id: 'weight', window: key })?.catch?.(() => {}); } catch (_) { /* best-effort telemetry */ }
  }

  function showEarlier() {
    const next = historyWeeks + HISTORY_PAGE_WEEKS;
    setHistoryWeeks(next);
    historyWeeksRef.current = next;
    // The loaded range already covers a year; paging back past it reads more.
    if (rangeStartFor(Date.now(), next) < rangeStartFor(Date.now(), historyWeeks)) loadAll(next);
  }

  function fireFirstWeighIn() {
    // Activation funnel (lead activation ruling, 2026-09-03): a genuine
    // deliberate weigh-in through this form, once per user, count only, never
    // the value. Never fired by the legacy migration or an edit.
    try {
      // eslint-disable-next-line global-require
      const { trackFirst } = require('../lib/telemetry/firsts');
      trackFirst(user.id, 'first_weigh_in').catch(() => {});
    } catch (_) { /* best-effort telemetry */ }
  }

  // A new entry on a day that already holds a log row REPLACES into it (a day
  // holds one weigh-in; the notice said so before saving). The row's other
  // readings stay unless the new entry carries its own.
  function replacementPayload(existing, data) {
    const payload = {
      loggedAt: data.loggedAt,
      weightKg: data.weightKg,
      bodyFatPercent: data.bodyFatPercent ?? existing.body_fat ?? null,
      bodyFatSource: data.bodyFatPercent != null
        ? data.bodyFatSource
        : (existing.body_fat != null ? existing.body_fat_source ?? null : null),
      notes: data.notes ?? (String(existing.notes || '').trim() || null),
    };
    for (const f of CIRCUMFERENCE_FIELDS) payload[f.dbField] = data[f.dbField] ?? existing[f.key] ?? null;
    return payload;
  }

  async function saveNew(data, dayKey) {
    const existing = entries.find((e) => e.metric_date === dayKey) ?? null;
    if (existing && existing.source === 'body_metric_log' && data.weightKg != null) {
      const ok = await updateBodyMetric(user.id, existing.id, replacementPayload(existing, data));
      if (!ok) throw new Error('updateBodyMetric: no live row matched');
    } else {
      await logBodyMetric(user.id, data);
    }
    if (data.weightKg != null) fireFirstWeighIn();
  }

  async function saveEdit(data, entry, newDayKey) {
    const dateChanged = newDayKey !== entry.metric_date;
    if (entry.source === 'body_metric_log') {
      // A body-fat figure left as it was, with the method control untouched,
      // keeps the method it was stored with: a setup-wizard 'dexa' is never
      // overwritten on a note edit, and a 'typed in' row never becomes 'best
      // estimate' because that is the control's seed (N4; D214 addendum 11). A
      // method the person changed on purpose is stored as chosen.
      const sameBodyFat = data.bodyFatPercent != null && Number(data.bodyFatPercent) === Number(entry.body_fat);
      const seededSource = BODY_FAT_METHODS.some((m) => m.value === entry.body_fat_source)
        ? entry.body_fat_source : DEFAULT_BODY_FAT_METHOD;
      const methodUntouched = !BODY_FAT_METHOD_CHOICE || data.bodyFatSource === seededSource;
      const payload = sameBodyFat && methodUntouched
        ? { ...data, bodyFatSource: entry.body_fat_source ?? 'manual' }
        : data;
      const ok = await updateBodyMetric(user.id, entry.id, payload);
      if (!ok) throw new Error('updateBodyMetric: no live row matched');
      if (dateChanged) {
        // The entry moved: the old day's weigh-in and any older rows of it go too.
        for (const id of entry.morningIds) await deleteMorningWeightById(user.id, id);
        for (const id of entry.logIds.filter((i) => i !== entry.id)) await deleteBodyMetric(user.id, id);
      }
      return;
    }
    // A Home weigh-in: it holds a weight, a date and a note.
    if (hasMoreThanWeight(data)) {
      // Adding body fat or measurements makes it the day's full entry.
      await logBodyMetric(user.id, data);
      if (dateChanged) for (const id of entry.morningIds) await deleteMorningWeightById(user.id, id);
      return;
    }
    const originalNote = String(entry.notes || '').trim() === 'enrolment' ? '' : String(entry.notes || '');
    const noteChanged = String(data.notes || '') !== originalNote;
    if (!dateChanged) {
      // BM-1: the weight is `data.weightKg` (the validator's key); the note
      // only when it was edited, so a setup marker is never cleared by a save
      // that did not touch the note.
      const ok = await updateMorningWeightById(user.id, entry.id, {
        weightKg: data.weightKg,
        ...(noteChanged ? { notes: data.notes } : {}),
      });
      if (!ok) throw new Error('updateMorningWeightById: no live row matched');
      return;
    }
    // Moved to another day: write it there first, then retract the old row.
    await logMorningWeight(user.id, {
      weightKg: data.weightKg, loggedAt: data.loggedAt, notes: noteChanged ? data.notes : (entry.notes ?? null),
    });
    for (const id of entry.morningIds) await deleteMorningWeightById(user.id, id);
  }

  // A delete waiting out its Undo holds the day's morning-weight row, and a
  // weigh-in saved for that day would be written onto that same row and then
  // deleted with it. So the delete happens first and the new one is its own row.
  async function commitPendingDeletesOn(dayKey) {
    for (const [id, held] of [...pendingDeletesRef.current]) {
      if (held.entry.metric_date !== dayKey) continue;
      clearTimeout(held.timer);
      pendingDeletesRef.current.delete(id);
      await deleteEntry(held.entry);
    }
  }

  // The one calm line for a weigh-in that jumps up (lib/weightJumpFacts.js, which reads the safety state again and
  // fails closed). It goes with the page's other day-to-day line, so whatever withholds that withholds this.
  async function jumpLineFor(dayKey, weighInRows) {
    if (!policyRef.current.show.noiseLine) return null;
    const jump = await readWeightJumpLine({
      userId: user?.id, weighIns: weighInRows, dayKey, bwu, userProfile: userProfileRef.current,
    });
    return mountedRef.current && policyRef.current.show.noiseLine ? jump?.line ?? null : null;
  }

  // Said once for a weigh-in: not again when it is saved again, and not for one that was edited, deleted or left behind
  // since the save began (`say`, jumpSayRef as it stood then).
  async function sayJumpOnSave(dayKey, say) {
    const rows = await getMorningWeights(user.id, MORNING_CAP).catch(() => []);
    const line = await jumpLineFor(dayKey, rows);
    if (!line || hideNumbers || !focusedRef.current || say !== jumpSayRef.current || !firstJumpSaid(user.id, dayKey)) return;
    toast.show(`Weight saved. ${line}`, { variant: 'success', duration: JUMP_TOAST_MS, key: JUMP_TOAST_KEY, announce: true });
  }

  // The page's weigh-ins as the line reads them.
  function jumpRows() {
    const rowOf = new Map(morningRows.map((r) => [r.id, r]));
    return weighIns.map((r) => ({
      weightKg: r.kg,
      loggedAt: r.entry.loggedAt,
      notes: r.entry.isEnrolmentSeed ? ENROLMENT_NOTE : '',
      createdAt: rowOf.get(r.entry.morningIds[0])?.createdAt,
      updatedAt: rowOf.get(r.entry.morningIds[0])?.updatedAt,
    }));
  }

  useEffect(() => {
    let cancelled = false;
    const risen = weighIns.filter((w, i) => i > 0 && w.dayKey >= firstShownKey
      && w.kg - weighIns[i - 1].kg > JUMP_MIN_RISE_KG - 0.01).map((w) => w.dayKey);
    if (!policy.show.noiseLine || !risen.length) {
      setJumpLines((held) => (held.size ? new Map() : held));
      return undefined;
    }
    readWeightJumpLines({ userId: user?.id, weighIns: jumpRows(), dayKeys: risen, bwu, userProfile })
      .then((lines) => { if (!cancelled) setJumpLines((held) => (held.size || lines.size ? lines : held)); });
    return () => { cancelled = true; };
  // `clock` moves with every load, so a review, a goal or a profile changed elsewhere is read again on return.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weighIns, morningRows, clock, firstShownKey, policy.show.noiseLine, user?.id, userProfile, bwu]);

  // A tap on a dot that was a jump opens the same line under its weight and day. Any other dot does nothing.
  async function openJumpPoint(index) {
    const w = chart.rows[index];
    if (!w) return;
    jumpTapRef.current += 1;
    const tap = jumpTapRef.current;
    const line = await jumpLineFor(w.dayKey, jumpRows());
    if (line && tap === jumpTapRef.current) {
      AccessibilityInfo?.announceForAccessibility?.(line);
      setJumpPoint({ title: weightChartTooltipTitle(w.kg, bwu), sub: (chart.fmtDay ?? weekdayDate)(w.dayKey), line });
    }
  }

  async function runSave(data, entry, sayJump) {
    setSaving(true);
    withdrawJump();
    const say = jumpSayRef.current;
    try {
      const dayKey = localDayKey(data.loggedAt);
      await commitPendingDeletesOn(dayKey);
      if (entry) await saveEdit(data, entry, dayKey);
      else await saveNew(data, dayKey);
      closeForm();
      // The page's own reads first: a sync started here would share the database with them and hold up the chart.
      await loadAll();
      syncNow();
      // A save or delete can raise or clear the ED flag: re-read it (N7).
      readSafety();
      if (sayJump) sayJumpOnSave(dayKey, say);
    } catch (e) {
      logError('BodyMetricsScreen.save', e, { editing: !!entry });
      toast.show('Could not save. Try again.', { variant: 'error' });
      await loadAll();
      // A save or delete can raise or clear the ED flag: re-read it (N7).
      readSafety();
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }

  // Which box the shared save gate refused: it is asked again about one box at a time. A refusal no single box
  // causes ("enter at least...") belongs to the weight.
  function refusedField(message) {
    const nothing = validateBodyMetricForm({}, { bwu, lengthUnit }).message;
    const groups = [
      ['date', ['metric_date']],
      ['weight', ['body_weight', 'body_weight_st', 'body_weight_st_lbs']],
      ['body_fat', ['body_fat']],
      ...MEASUREMENTS.map((m) => [m.key, [m.key]]),
    ];
    const hit = groups.find(([, keys]) => {
      const one = validateBodyMetricForm(Object.fromEntries(keys.map((k) => [k, form[k]])), { bwu, lengthUnit });
      return !one.ok && one.message === message && message !== nothing;
    });
    return hit ? hit[0] : 'weight';
  }

  function saveEntry() {
    // DATA-001: one shared, pure save-gate; impossible values and future dates
    // are refused with a calm toast rather than stored.
    const result = validateBodyMetricForm(form, { bwu, lengthUnit });
    if (!result.ok) {
      setFormError({ field: refusedField(result.message), message: result.message });
      return;
    }
    const entry = formMode === 'edit' ? editingEntry : null;
    const data = keepStoredLengths(result.data, entry, lengthUnit);
    // A weigh-in entry keeps its weight (closing review S3): clearing the field
    // and saving used to leave the morning row behind, so the weigh-in stayed in
    // the history and the trend as if nothing had happened. Removal is the
    // delete path, with its own confirm.
    if (entry && Number(entry.body_weight) > 0 && data.weightKg == null) {
      setFormError({ field: 'weight', message: 'This entry holds a weigh-in, so a weight is needed. To remove the weigh-in, use Delete this entry.' });
      return;
    }
    // A save that leaves the weight as shown keeps the stored figure.
    if (entry && data.weightKg != null && sameTypedWeight(data.weightKg, entry.body_weight, bwu)) {
      data.weightKg = entry.body_weight;
    }
    const weightChanged = !entry || !(Number(entry.body_weight) > 0) || data.weightKg !== entry.body_weight;
    const go = () => runSave(data, entry, !entry && data.weightKg != null);
    // BM-40: a typed weight far from the last weigh-in is asked about first.
    if (data.weightKg != null && weightChanged) {
      const ref = plausibilityReference(entries, localDayKey(data.loggedAt));
      if (ref && weighInPlausibility(data.weightKg, ref.kg).implausible) {
        appAlert(
          'Check this weigh-in',
          plausibilityMessage({ kg: data.weightKg, lastKg: ref.kg, bwu, withholdFigures: policy.withhold || hideNumbers }),
          [
            { text: 'Change it', style: 'cancel' },
            { text: 'Save anyway', onPress: go },
          ],
        );
        return;
      }
    }
    go();
  }

  // What a History row calls, by its entry's id: one function for the life of the page, always acting on the entries and
  // the form as they are now.
  const rowActionsRef = useRef({});
  rowActionsRef.current = { edit: openEdit, del: confirmDelete, entries };
  const editRow = useCallback((id) => {
    const { edit, entries: held } = rowActionsRef.current;
    const entry = held.find((e) => e.id === id);
    if (entry) edit(entry);
  }, []);
  const deleteRow = useCallback((id) => {
    const { del, entries: held } = rowActionsRef.current;
    const entry = held.find((e) => e.id === id);
    if (entry) del(entry);
  }, []);

  function confirmDelete(entry) {
    if (pendingDeletesRef.current.has(entry.id)) return;
    const timer = setTimeout(() => {
      pendingDeletesRef.current.delete(entry.id);
      deleteEntry(entry);
    }, UNDO_MS);
    holdWeighInDelete([...entry.logIds, ...entry.morningIds]);
    pendingDeletesRef.current.set(entry.id, { timer, entry });
    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    // The trend weight and the verdict read the morning rows, so the held one leaves those too (Undo reloads them).
    if (Number(entry.body_weight) > 0) setMorningRows((prev) => prev.filter((r) => !entry.morningIds.includes(r.id)));
    closeForm();
    // Undo is never left waiting behind the line about the weigh-in just deleted.
    withdrawJump();
    toast.show('Entry deleted.', {
      variant: 'undo',
      duration: UNDO_MS,
      action: {
        label: 'Undo',
        onPress: () => {
          const held = pendingDeletesRef.current.get(entry.id);
          if (!held) return;
          clearTimeout(held.timer);
          pendingDeletesRef.current.delete(entry.id);
          releaseWeighInDelete([...entry.logIds, ...entry.morningIds]);
          loadAll();
        },
      },
    });
  }

  async function deleteEntry(entry) {
    try {
      // BM-2: the day's weigh-in leaves the history AND the trend. The log rows
      // are tombstoned (so the delete syncs) and so is the day's morning
      // weight, through the existing deleteMorningWeightById.
      // A row saved again since the delete was asked for (from Today, say)
      // holds a new weigh-in and stays.
      let removed = false;
      for (const id of entry.logIds) {
        if (!isWeighInDeleteHeld(id)) { removed = true; continue; }
        if (await deleteBodyMetric(user.id, id)) removed = true;
      }
      if (Number(entry.body_weight) > 0) {
        for (const id of entry.morningIds) {
          if (!isWeighInDeleteHeld(id)) { removed = true; continue; }
          if (await deleteMorningWeightById(user.id, id)) removed = true;
        }
      }
      if (!removed) throw new Error('delete: no live row matched');
      syncNow();
    } catch (e) {
      logError('BodyMetricsScreen.deleteEntry', e, { entryId: entry.id });
      toast.show('Could not delete. Try again.', { variant: 'error' });
    }
    releaseWeighInDelete([...entry.logIds, ...entry.morningIds]);
    await loadAll();
    // A save or delete can raise or clear the ED flag: re-read it (N7).
    readSafety();
  }

  commitDeleteRef.current = deleteEntry;

  // ── Before the safety reads have returned, nothing below the header (ED-C) ──
  if (!policy.ready) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Body metrics" /></PageHeader>
      </SafeAreaView>
    );
  }

  // Calmer experience: gentle re-confirmation once per app session. The
  // policy's withholds apply after it.
  if (policy.calm && !sessionConfirmed) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Body metrics" /></PageHeader>
        <ScrollView contentContainerStyle={[styles.optInContent, { paddingHorizontal: t.screenPadding }]}>
          <View style={[styles.confirmCard, live.confirmCard]}>
            <Ionicons name="leaf-outline" size={32} color={t.colors.textSecondary} />
            <Text style={[styles.confirmTitle, live.confirmTitle]}>A gentle pause</Text>
            <Text style={[styles.confirmBody, live.confirmBody]}>
              You asked for a calmer experience. Body measurements can be a
              sensitive space. Open it only if it feels right for you today.
            </Text>
            <Button
              title="Continue"
              onPress={() => {
                bodyMetricsSessionConfirmed = true;
                setSessionConfirmed(true);
              }}
              accessibilityLabel="Continue"
              size="lg"
              style={styles.confirmBtn}
            />
            <Text style={[styles.confirmHelpline, live.confirmHelpline]}>{WELLBEING_HELPLINE}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── Render helpers: plain functions, never components declared here, so a
  // TextInput keeps one identity across keystrokes (innerComponentRemount). ──

  // D255: the weigh-ins are one read behind three sections, so its failure is one notice at the top; the trend
  // and history sections draw nothing for it.
  function renderReadError() {
    return (
      <View style={styles.section}>
        <EmptyState
          title="Could not load your weigh-ins"
          text="Your weigh-ins are safe on this phone."
          actionLabel="Try again"
          onAction={() => loadAll()}
          actionAccessibilityLabel="Try loading your weigh-ins again"
        />
      </View>
    );
  }

  // The approved frame's top: "Trend weight" as the eyebrow, the figure, one verdict, one line of context and how
  // many mornings were weighed. It sits on the page, in no card (LOC-867, piece 10).
  // Set by renderHero, which draws above the chart: whether it has already said why there is no direction yet.
  let shortfallSaid = false;
  const saysShortfall = (line) => /to show which way your weight is going/.test(line ?? '');

  function renderHero() {
    if (entriesStatus === 'loading') return <SkeletonCard height={190} />;
    if (entriesStatus === 'error') return renderReadError();

    if (hideNumbers) return <View style={styles.hero}><Role role="body" muted>{policy.line ?? HIDE_NUMBERS_COPY.line}</Role></View>;

    // The verdict's slot: the policy's own line when set, else the coach's
    // fresh sentence, else the two-week direction with its rate, else the
    // denominator that says how far from a direction the person is.
    const coachLine = coachVerdictInsight(coachVerdict, clock);
    const hasTrend = weightTrendVm.render && !weightTrendVm.lapsed && weightTrendVm.ewmaNow != null;
    // With no coach verdict, the plan verdict is the first line (the same
    // sentence the Progress Body row reads).
    const planLine = policy.show.verdict ? weightTrendVm.planLine ?? null : null;
    let verdict = null;
    if (policy.line) verdict = policy.line;
    else if (policy.show.verdict) {
      if (weightTrendVm.lapsed) verdict = weightTrendVm.insight;
      else if (coachLine && weightTrendVm.insight === coachLine) verdict = weightTrendVm.insight;
      else verdict = weightVerdictLines(weightTrendVm, twoWeek, bwu).direction ?? (planLine ? null : notEnoughForDirectionLine(twoWeek));
    }

    let body;
    if (!dayZero && hasTrend) {
      const pace = policy.show.verdict && twoWeekVerdictLine(twoWeek, bwu) ? plannedPaceLine(plannedRate, bwu) : null;
      const noise = policy.show.noiseLine ? noiseLine(swing, bwu) : null;
      shortfallSaid = saysShortfall(verdict) || saysShortfall(planLine);
      body = (
        <>
          {planLine ? <Role role="label">{planLine}</Role> : null}
          {policy.show.trendWeight ? (
            <>
              <View style={styles.eyebrowRow}>
                <Role role="eyebrow" muted>{heroLabel}</Role>
                <InfoTooltip text={TREND_WEIGHT_INFO} size={14} />
              </View>
              <DisplayFigure role="big">{formatBodyWeight(weightTrendVm.ewmaNow, bwu)}</DisplayFigure>
            </>
          ) : null}
          {verdict ? <Role role="body" muted>{verdict}</Role> : null}
          {pace ? <Role role="body" muted>{pace}</Role> : null}
          {noise ? <Role role="body" muted>{noise}</Role> : null}
          {policy.show.trendWeight && policy.show.morningsCount ? <Role role="detail" muted>{morningsCaption(week.mornings)}</Role> : null}
        </>
      );
    } else if (!dayZero && lastWeighIn) {
      // A trend that has lapsed has no figure; the last weigh-in is still the
      // person's own number, named as what it is.
      let lapsed = verdict;
      if (!policy.line && policy.show.verdict && !weightTrendVm.lapsed) {
        lapsed = lastWeighIn.ms < clock - 14 * DAY_MS
          ? lapsedInsight(lastWeighIn.ms, clock)
          : notEnoughForDirectionLine({ count: 0 });
      }
      shortfallSaid = saysShortfall(lapsed);
      body = (
        <>
          {policy.show.trendWeight ? (
            <>
              <Role role="eyebrow" muted>{lastWeighInCaption(lastWeighIn.dayKey)}</Role>
              <DisplayFigure role="big">{formatBodyWeight(lastWeighIn.kg, bwu)}</DisplayFigure>
            </>
          ) : null}
          {lapsed ? <Role role="body" muted>{lapsed}</Role> : null}
        </>
      );
    } else {
      // Day zero: no weigh-in is made up. The setup weight is shown as what it
      // is, from its own row when there is one (its real date), else from the
      // profile it was typed into.
      const starting = dayZero?.seed
        ? startingWeightLine({ kg: dayZero.seed.kg, ms: dayZero.seed.ms, bwu })
        : startingWeightLine({ kg: onboardingWeightKg, ms: Number(profileStamps?.weightKg), bwu });
      body = policy.show.trendWeight ? (
        <>
          <Role role="label">{starting ?? 'No weigh-ins yet.'}</Role>
          <Role role="body" muted>{DAY_ZERO_LINE}</Role>
        </>
      ) : null;
    }
    return <View style={styles.hero}>{body}</View>;
  }

  // "This week": the approved pair of stats. Both are direction figures, so both are withheld with the weekly
  // comparison (`policy.show.weekComparison`), under calm mode and an open flag alike.
  function renderWeekStats() {
    if (entriesStatus !== 'ready' || !policy.show.weekComparison || dayZero || hideNumbers) return null;
    const change = weekChangeStat({ thisWeek: week.thisWeek, lastWeek: week.lastWeek, bwu });
    const fortnight = fortnightChangeStat(twoWeek, bwu);
    if (!change && !fortnight) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title="This week" />
        <View style={[styles.panel, { backgroundColor: t.colors.surface }]}>
          <Stats>
            {change ? <Stat value={keepFigureWithUnit(change.value)} label={change.label} /> : null}
            {fortnight ? <Stat value={keepFigureWithUnit(fortnight.value)} label={fortnight.label} /> : null}
          </Stats>
        </View>
      </View>
    );
  }

  function dateLabelFor(dayKey) {
    if (dayKey === todayKey) return 'Today';
    const sameYear = String(dayKey).slice(0, 4) === todayKey.slice(0, 4);
    return `${weekdayDate(dayKey)}${sameYear ? '' : ` ${String(dayKey).slice(0, 4)}`}`;
  }

  // The label column of a form row: one width, so every field starts at the same edge.
  function rowLabel(text, last = null) {
    return (
      <View style={styles.rowLabel}>
        <Text style={live.formLabel}>{text}</Text>
        {last ? <Role role="detail" muted>{`Last ${last.value}`}</Role> : null}
        {last?.date ? <Role role="detail" muted>{last.date}</Role> : null}
      </View>
    );
  }

  // The last value and its date beside the box it is about to be compared with, in the unit being typed.
  function lastReading(key) {
    if (formMode === 'edit' || hideNumbers) return null;
    const latest = key === 'body_fat' ? formSites.bodyFat : formSites.sites.find((r) => r.key === key)?.latest;
    if (!latest) return null;
    const value = key === 'body_fat'
      ? `${Math.round(latest.value * 10) / 10}%`
      : `${cmToLength(latest.value, lengthUnit)} ${lengthUnit}`;
    const thisYear = String(latest.metric_date).slice(0, 4) === todayKey.slice(0, 4);
    return { value, date: (thisYear ? shortDate : shortDateYear)(latest.metric_date) };
  }

  // The line under a refused row, at the full width of the page.
  function refusal(...fields) {
    return fields.includes(formError?.field) ? <FieldError message={formError.message} /> : null;
  }

  function unitField({ value, onChangeText, label, unit, keyboardType, maxLength, flex = true, field, inputRef, onAccessoryNext, onNext = null, changesUnit = false }) {
    const refused = !!field && formError?.field === field;
    return (
      <View style={[styles.unitField, flex ? styles.unitFieldFlex : null]}>
        <TextField
          ref={inputRef}
          onAccessoryNext={onNext ?? onAccessoryNext}
          {...(onNext ? { returnKeyType: 'next', onSubmitEditing: onNext, blurOnSubmit: false } : null)}
          containerStyle={styles.fieldContainer}
          fieldStyle={[styles.field, refused ? { borderColor: t.colors.error } : null]}
          inputStyle={styles.fieldText}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          maxLength={maxLength}
          accessibilityLabel={label}
        />
        {changesUnit ? (
          <TouchableOpacity
            style={styles.unitButton}
            onPress={() => setShowUnits((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={`Weight unit ${unit}. Change the unit.`}
            accessibilityState={{ expanded: showUnits }}
          >
            <Text style={live.unitText}>{unit}</Text>
            <Ionicons name={showUnits ? 'chevron-up' : 'chevron-down'} size={iconSize.sm} color={t.colors.textSecondary} />
          </TouchableOpacity>
        ) : <Text style={live.unitText}>{unit}</Text>}
      </View>
    );
  }

  function renderEntryForm({ inline = false } = {}) {
    const editing = formMode === 'edit';
    const title = editing ? 'Edit weigh-in' : (formMode === 'measure' ? 'Add measurements' : 'Log weight');
    // Adding measurements asks for them first; the weight and note follow for whoever wants them.
    const measuring = formMode === 'measure';
    const weightRows = (
      <>
        <View style={styles.formRow}>
          {rowLabel('Weight')}
          {bwu === 'st' ? (
            <View style={styles.weightInputs}>
              {unitField({
                value: form.body_weight_st,
                onChangeText: (v) => {
                  const digits = String(v).replace(/[^0-9]/g, '');
                  setForm((f) => ({ ...f, body_weight_st: digits }));
                  if (digits.length >= 2) poundsRef.current?.focus?.();
                },
                onAccessoryNext: () => poundsRef.current?.focus?.(),
                field: 'weight',
                label: 'Weight, stone',
                unit: 'st',
                changesUnit: true,
                keyboardType: 'number-pad',
                maxLength: 3,
              })}
              {unitField({
                value: form.body_weight_st_lbs,
                onChangeText: (v) => setForm((f) => ({ ...f, body_weight_st_lbs: v })),
                label: 'Weight, pounds',
                field: 'weight',
                inputRef: poundsRef,
                unit: 'lb',
                changesUnit: true,
                keyboardType: 'decimal-pad',
                maxLength: 4,
              })}
            </View>
          ) : (
            unitField({
              value: form.body_weight,
              onChangeText: (v) => setForm((f) => ({ ...f, body_weight: v })),
              field: 'weight',
              label: `Weight in ${bwu === 'kg' ? 'kilograms' : 'pounds'}`,
              unit: unitLabel(bwu),
              changesUnit: true,
              keyboardType: 'decimal-pad',
            })
          )}
        </View>

        {showUnits ? (
          <SegmentedControl
            options={WEIGHT_UNIT_OPTIONS}
            value={bwu}
            onChange={changeWeightUnit}
            accessibilityLabel="Body weight unit"
          />
        ) : null}

        {refusal('weight')}

        {replaceText ? <Text style={live.noticeText}>{replaceText}</Text> : null}

        <View style={styles.noteBlock}>
          <Text style={live.formLabel}>Note</Text>
          <TextField
            containerStyle={styles.noteContainer}
            fieldStyle={styles.noteField}
            inputStyle={styles.noteText}
            value={form.notes}
            onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))}
            placeholder="Add a note"
            placeholderTextColor={t.colors.textMuted}
            multiline
            accessibilityLabel="Note"
          />
        </View>
      </>
    );
    const bodyFatRows = (
      <>
            <View style={styles.formRow}>
              {rowLabel('Body fat', lastReading('body_fat'))}
              {unitField({
                value: form.body_fat,
                onChangeText: (v) => setForm((f) => ({ ...f, body_fat: v })),
                label: 'Body fat percentage',
                field: 'body_fat',
                unit: '%',
                keyboardType: 'decimal-pad',
                maxLength: 4,
              })}
            </View>
            {refusal('body_fat')}
            {/* The method row, as the setup wizard asks it (BODY_FAT_METHOD_CHOICE, founder 2026-10-02). */}
            {form.body_fat && BODY_FAT_METHOD_CHOICE ? (
              <View style={styles.methodBlock}>
                <View style={styles.titleRow}>
                  <Text style={live.formLabel}>How it was measured</Text>
                  <InfoTooltip text={GLOSSARY.bodyFatMethod} size={13} />
                </View>
                <SegmentedControl
                  options={BODY_FAT_METHODS}
                  value={form.body_fat_source}
                  onChange={(v) => setForm((f) => ({ ...f, body_fat_source: v }))}
                  accessibilityLabel="Body fat method"
                  equalWidth={false}
                />
              </View>
            ) : null}
      </>
    );
    const siteRows = (
      <>
            <View style={styles.titleRow}>
              <Text style={live.formLabel}>Measurements</Text>
              <InfoTooltip text={MEASURE_HOW_INFO} size={13} />
            </View>
            {formSites.sites.map((m, i) => (
              <View key={m.key}>
                <View style={styles.formRow}>
                  {rowLabel(m.label, lastReading(m.key))}
                  {unitField({
                    value: form[m.key],
                    onChangeText: (v) => setForm((f) => ({ ...f, [m.key]: v })),
                    label: `${m.label} in ${lengthUnit === 'in' ? 'inches' : 'centimetres'}`,
                    unit: lengthUnit,
                    keyboardType: 'decimal-pad',
                    field: m.key,
                    inputRef: (node) => { siteRefs.current[m.key] = node; },
                    onNext: i < formSites.sites.length - 1 ? () => siteRefs.current[formSites.sites[i + 1].key]?.focus?.() : null,
                  })}
                </View>
                {refusal(m.key)}
              </View>
            ))}
      </>
    );
    const content = (
      <View style={styles.formBody}>
        <Text style={live.formTitle}>{title}</Text>

        <View style={styles.formRow}>
          {rowLabel('Date')}
          <TouchableOpacity
            style={[styles.dateField, live.dateField]}
            onPress={() => setShowDatePicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`Date, ${dateLabelFor(form.metric_date)}. Change the date.`}
          >
            <Text style={live.dateText}>{dateLabelFor(form.metric_date)}</Text>
            <Ionicons name="calendar-outline" size={iconSize.sm} color={t.colors.textMuted} />
          </TouchableOpacity>
        </View>
        {refusal('date')}

        {measuring ? null : weightRows}
        {showMore ? (
          <View style={[styles.moreBlock, measuring ? styles.moreBlockFirst : null]}>
            {measuring ? <>{siteRows}{bodyFatRows}</> : <>{bodyFatRows}{siteRows}</>}
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.moreToggle, live.moreToggle]}
            onPress={() => setShowMore(true)}
            accessibilityRole="button"
            accessibilityLabel="Add body fat and measurements"
          >
            <Text style={live.moreToggleText}>Add body fat and measurements</Text>
            <Ionicons name="chevron-down" size={16} color={t.colors.textMuted} />
          </TouchableOpacity>
        )}

        {measuring ? weightRows : null}

        <ButtonPair
          equal
          primary={(
            // sweep-allow disabled-no-reason: Save is disabled only while saving, and its spinner is the reason, in view
            <Button
              title={editing ? 'Save changes' : 'Save'}
              onPress={saveEntry}
              disabled={saving}
              loading={saving}
              accessibilityLabel={editing ? 'Save changes' : 'Save entry'}
            />
          )}
          secondary={(
            <Button
              title="Cancel"
              variant="secondary"
              onPress={closeForm}
              disabled={saving}
              accessibilityLabel="Cancel"
            />
          )}
        />
        {editing && editingEntry ? (
          <Button
            title="Delete this entry"
            variant="secondary"
            size="sm"
            fullWidth={false}
            onPress={() => confirmDelete(editingEntry)}
            disabled={saving}
            accessibilityLabel="Delete this entry"
          />
        ) : null}
      </View>
    );
    if (inline) return content;
    return (
      <View style={[styles.formPanel, { backgroundColor: t.colors.surface }]} onLayout={formMode === 'weight' ? showWeightForm : undefined}>
        {content}
      </View>
    );
  }

  // "+ Log weight" is the approved frame's tertiary action under the chart; the entry form opens in its place.
  function renderLogWeight() {
    if (!policy.show.actions) return null;
    if (formMode === 'weight') return renderEntryForm();
    // Design audit r8 V-072: with the chart drawn, "Log weight" is the last row INSIDE the chart panel (renderTrend), so
    // it is drawn once and never floats. Where there is no chart (calm mode, an open flag, a failed or short read) it is
    // the same action in a panel of its own.
    if (policy.show.chart && chart.ready && !hideNumbers) return null;
    return (
      <NavGroup>
        <NavRow first icon="plus" label="Log weight" chevron={false} onPress={() => openNew('weight')} />
      </NavGroup>
    );
  }

  function renderTrend() {
    if (!policy.show.chart || hideNumbers) return null; // whole: its axis and labels carry the figures too
    // A window is named only once there is a series to window (day zero and a
    // single weigh-in read plain "Trend", never "last year" over nothing).
    const heading = weighIns.length >= 2 ? trendTitle(windowKey) : 'Trend';
    if (entriesStatus === 'loading') return <SkeletonCard height={300} />;
    if (entriesStatus === 'error') return null;
    const unit = weightChartUnitLabel(bwu);
    const chartWidth = windowWidth - t.screenPadding * 2 - pv.space.lg * 2;
    const takeaway = shortfallSaid ? chart.takeawayAfterShortfall : chart.takeaway;
    const summary = chart.ready
      ? (policy.show.takeaway && takeaway
        ? `${heading}. ${takeaway}`
        : `${heading}. ${chart.count} weigh-ins from ${shortDate(chart.first.dayKey)} to ${shortDate(chart.last.dayKey)}.`)
      : heading;
    return (
      <View style={styles.section}>
        <SectionHeader title={heading} info={<InfoTooltip text={trendInfo(bwu, { includeSteady: policy.show.takeaway })} size={14} />} />
        {weighIns.length >= 2 || hasOlder ? (
          // The shared SegmentedControl (a text switch with an underline), not a row of Chips: a selected Chip
          // carries a check, and "check + 3 months" is wider than a quarter of the card at 412, so the label wrapped or
          // was cut to "3..." (seen in the paper render). A segment draws only its words.
          <SegmentedControl
            options={WEIGHT_CHART_WINDOWS.map((w) => ({ value: w.key, label: w.label }))}
            value={windowKey}
            onChange={selectWindow}
            // Five choices: three to a line, so no label wraps inside its chip (V-072).
            columns={3}
            accessibilityLabel="Weight trend window"
          />
        ) : null}
        {chart.ready ? (
          <>
            <View style={[styles.chartPanel, { backgroundColor: t.colors.surface }, policy.show.actions && formMode !== 'weight' ? styles.endsInRow : null]}>
              <VolyumeChart
                data={chart.data}
                data2={chart.data2}
                dots2
                width={chartWidth}
                height={160}
                color={t.colors.textPrimary}
                color2={t.colors.textMuted}
                thickness={2}
                curved={false}
                min={chart.axis.min}
                max={chart.axis.max}
                sections={3}
                yTicks={chart.yTicks}
                yAxisWidth={chart.gutter}
                yAxisSuffix={` ${unit}`}
                formatAxisLabel={bwu === 'st' ? stoneAxisLabel : null}
                xTicks={chart.xTicks}
                showViewData={false}
                backgroundColor={t.colors.surface}
                interactive
                accessibilityLabel={summary}
                formatTooltip={(i) => {
                  const w = chart.rows[i];
                  if (!w) return null;
                  return {
                    title: weightChartTooltipTitle(w.kg, bwu),
                    sub: `${(chart.fmtDay ?? weekdayDate)(w.dayKey)} · trend ${bwu === 'st' ? formatBodyWeight(w.trend, bwu) : `${weightChartValue(w.trend, bwu).toFixed(1)} ${unit}`}`,
                  };
                }}
                onPointPress={policy.show.noiseLine ? openJumpPoint : null}
              />
            <LegendRow
              items={[
                { key: 'trend', label: 'Trend', swatch: { fill: t.colors.textPrimary } },
                { key: 'weighins', label: 'Weigh-ins', swatch: { fill: t.colors.textMuted } },
              ]}
            />
            {/* The chart already says the takeaway, so the printed line is not read a second time. */}
            {policy.show.takeaway && takeaway ? (
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Role role="body" muted>{takeaway}</Role></View>
            ) : null}
            {policy.show.actions && formMode !== 'weight' ? <NavRow inPanel icon="plus" label="Log weight" chevron={false} onPress={() => openNew('weight')} /> : null}
            </View>
          </>
        ) : (
          <Role role="body" muted>
            {weighIns.length < 2
              ? 'The chart starts once you have two weigh-ins.'
              : 'Fewer than two weigh-ins fall in this window.'}
          </Role>
        )}
      </View>
    );
  }

  function renderCalories() {
    if (!policy.show.maintenance || hideNumbers) return null;
    if (maintenance.status === 'loading') return <SkeletonCard height={150} />;
    if (maintenance.status === 'error') {
      return (
        <View style={styles.section}>
          <SectionHeader title={MAINTENANCE_TITLE} info={<InfoTooltip text={MAINTENANCE_INFO} size={14} />} />
          <View style={[styles.panel, { backgroundColor: t.colors.surface }]}>
            <Role role="body" muted>{readErrorLine('maintenance estimate')}</Role>
          </View>
        </View>
      );
    }
    if (!maintenanceVm) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title={MAINTENANCE_TITLE} info={<InfoTooltip text={MAINTENANCE_INFO} size={14} />} />
        <View style={[styles.panel, { backgroundColor: t.colors.surface }]}>
          {maintenanceVm.figure ? (
            <View>
              <DisplayFigure role="stat">{`${maintenanceVm.figure.number} ${maintenanceVm.figure.unit}`}</DisplayFigure>
              <Role role="detail" muted>{maintenanceVm.figure.estimated}</Role>
            </View>
          ) : null}
          {/* Design round 4 (2026-12-20, X-030): three lines at most; the rest (every word) is behind the one quiet "Show more". */}
          <DisclosedText
            text={maintenanceVm.line}
            lines={3}
            role="body"
            more={policy.show.intake && intakeText ? <Role role="body" muted>{intakeText}</Role> : null}
          />
        </View>
      </View>
    );
  }

  function renderRecomposition() {
    if (!policy.show.recomposition || !recompVm.render || hideNumbers) return null;
    const lines = recompLines(recompVm, units, lengthUnit);
    const shareParams = buildRecompShareParams(recompVm, units);
    return (
      <View style={styles.section}>
        <SectionHeader
          title="Recomposition"
          info={<InfoTooltip text={GLOSSARY.recomposition} size={14} />}
        />
        <View style={[styles.panel, { backgroundColor: t.colors.surface }, shareParams ? styles.endsInRow : null]}>
          {lines.map((line, i) => (
            <Role key={line} role="body" muted={i !== 0}>{line}</Role>
          ))}
          {/* Design round 4 (2026-12-20, X-027): the share door is the panel's last row, not a bare link at the heading's end. */}
          {shareParams ? (
            <NavRow inPanel first={false} icon="share-social-outline" label="Create share image" onPress={() => navigation.navigate('ShareCard', { milestoneData: shareParams })} accessibilityLabel="Create share image" />
          ) : null}
        </View>
      </View>
    );
  }

  function readingRow({ key, label, value, unit, latest, previous, detail, changeUnit, first }) {
    const change = policy.show.measurementChange && !hideNumbers ? readingChangeLine(latest, previous, changeUnit) : null;
    return <HairlineRow key={key} first={first} label={label} value={shown(hideNumbers, `${value}${unit}`, HIDE_NUMBERS_COPY.word)} detail={detail} detail2={change} />;
  }

  // "Measurements": the approved frame's hairline rows with "+ Add measurements" under them. Body fat is a reading
  // like the sites, so it is one of the rows; the entry form opens in place of the action.
  function renderMeasurements() {
    if (!policy.show.measurements || entriesStatus !== 'ready') return null;
    const { bodyFat, sites } = readings;
    const has = !!bodyFat.latest || sites.length > 0;
    return (
      <View style={styles.section} onLayout={(e) => { measurementsYRef.current = e.nativeEvent.layout.y; }}>
        <SectionHeader
          title="Measurements"
        />
        {has ? (
          <View style={[styles.historyPanel, { backgroundColor: t.colors.surface }, policy.show.actions && formMode !== 'measure' ? styles.endsInRow : null]}>
            {bodyFat.latest ? readingRow({
              key: 'body_fat',
              first: true,
              label: 'Body fat',
              value: String(Math.round(bodyFat.latest.value * 10) / 10),
              unit: '%',
              latest: bodyFat.latest,
              previous: bodyFat.previous,
              changeUnit: '%',
              detail: [
                shortDate(bodyFat.latest.metric_date),
                BODY_FAT_METHOD_LABELS[bodyFat.latest.entry.body_fat_source] ?? null,
              ].filter(Boolean).join(' · '),
            }) : null}
            {sites.map((s, i) => readingRow({
              key: s.key,
              first: !bodyFat.latest && i === 0,
              label: s.label,
              value: String(cmToLength(s.latest.value, lengthUnit)),
              unit: ` ${lengthUnit}`,
              latest: s.latest,
              previous: s.previous,
              changeUnit: lengthUnit,
              detail: shortDate(s.latest.metric_date),
            }))}
            {/* Design round 4 (2026-12-20, X-027): the add action is the panel's last row. */}
            {policy.show.actions && formMode !== 'measure' ? <NavRow inPanel icon="plus" label="Add measurements" chevron={false} onPress={() => openNew('measure')} accessibilityLabel="Add measurements" /> : null}
          </View>
        ) : (
          <View style={[styles.panel, { backgroundColor: t.colors.surface }, policy.show.actions && formMode !== 'measure' ? styles.endsInRow : null]}>
            <Role role="body" muted>Body fat and tape measurements you add are kept here.</Role>
            {policy.show.actions && formMode !== 'measure' ? <NavRow inPanel icon="plus" label="Add measurements" chevron={false} onPress={() => openNew('measure')} accessibilityLabel="Add measurements" /> : null}
          </View>
        )}
        {policy.show.actions && formMode === 'measure' ? renderEntryForm() : null}
      </View>
    );
  }

  function renderHistoryRow(entry, index) {
    if (formMode === 'edit' && editingEntry?.id === entry.id) {
      return <View key={entry.id} style={styles.inlineForm}>{renderEntryForm({ inline: true })}</View>;
    }
    // LOC-742 Step 6 (review item 60): with the redesign on, a figure keeps its
    // unit ("92.4 kg", "14 st 9 lb") when the row breaks at 2.0x text.
    const rawTitle = hideNumbers ? historyRowTitleHidden(entry) : historyRowTitle(entry, bwu);
    const title = t.redesign ? keepFigureWithUnit(rawTitle) : rawTitle;
    const detail = shown(hideNumbers, historyRowDetail(entry, SITE_LABELS, 3, lengthUnit));
    const note = noteForDisplay(entry);
    const jump = shown(hideNumbers, shownJumpLines?.get(entry.metric_date)?.line);
    return (
      <HistoryRow
        key={entry.id}
        id={entry.id}
        first={index === 0}
        title={title}
        detail={detail}
        note={note}
        label={`Edit weigh-in. ${title.replace(' · ', ', ')}${note ? `. ${note}` : ''}${jump ? `. ${jump}` : ''}`}
        background={t.colors.surface}
        onEdit={editRow}
        onDelete={deleteRow}
      />
    );
  }

  function renderHistory() {
    if (!policy.show.history) return null;
    if (entriesStatus === 'loading') return <SkeletonCard height={220} />;
    if (entriesStatus === 'error') return null;
    const { groups, future } = historyView;
    if (!groups.length && !future.length && !canShowEarlier) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title="History" />
        {future.length ? (
          <View>
            <Role role="detail" muted style={styles.groupHeader}>Future dates</Role>
            <View style={[styles.historyPanel, { backgroundColor: t.colors.surface }]}>{future.map(renderHistoryRow)}</View>
          </View>
        ) : null}
        {groups.map((g) => (
          <View key={g.key}>
            <Role role="detail" muted style={styles.groupHeader}>
              {(t.redesign ? keepFigureWithUnit : (x) => x)(weekGroupHeader({
                weekStartMs: g.weekStartMs, count: g.count, averageKg: g.averageKg, open: g.open, bwu,
                withholdAverage: policy.withhold || hideNumbers,
              }))}
            </Role>
            {/* Design audit 2026-12-19 (#50): each week's weigh-ins are one filled panel, as the doors below. */}
            <View style={[styles.historyPanel, { backgroundColor: t.colors.surface }]}>{g.entries.map(renderHistoryRow)}</View>
          </View>
        ))}
        {!groups.length && !future.length ? (
          <Role role="body" muted>No entries in these weeks.</Role>
        ) : null}
        {canShowEarlier ? (
          <View style={styles.sectionAction}>
            <Button
              title="Show earlier weeks"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={showEarlier}
              accessibilityLabel="Show earlier weeks"
            />
          </View>
        ) : null}
      </View>
    );
  }

  function renderDoors() {
    // Design round 6 (V6-010, 2026-12-20): the closing panel has its heading, like every other panel on the screen.
    return (
      <View style={styles.section}>
      <SectionHeader title="Photos and units" />
      <NavGroup>
        {photosSuppressed === false && !raised.scoffHeld ? (
          <NavRow
            icon="camera-outline"
            label="Progress photos"
            sub="Private to this device"
            onPress={() => navigation.navigate('ProgressPhotos')}
          />
        ) : null}
        <NavRow
          icon="scale-outline"
          label="Weight units"
          sub={`Shown in ${bwu === 'st' ? 'stones and pounds' : (bwu === 'lbs' ? 'pounds' : 'kilograms')}`}
          // B15: opens in this stack when it holds Units (Progress's does), so Back returns to Body metrics;
          // from a stack without it, through the Coach tab as before.
          onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'SettingsUnits')}
        />
      </NavGroup>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Body metrics" /></PageHeader>
      {/* L03-C5 (2026-07-09 design audit): the app's KeyboardAvoidingView
          pattern, so the entry form's fields stay reachable above the keyboard. */}
      <KeyboardAvoid style={styles.keyboardAvoid}>
        <ScrollView
          ref={scrollRef}
          onScroll={(e) => { scrollYRef.current = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}
          // A2 (pre-release sweep 2026-07-27): without this, a tap on a button
          // while a field is focused only dismisses the keyboard.
          keyboardShouldPersistTaps="handled"
        >
          {renderHero()}
          {renderTrend()}
          {renderLogWeight()}
          {renderWeekStats()}
          {renderMeasurements()}
          {/* F-097: the person's own log first, the two estimates after it. */}
          {renderHistory()}
          {renderCalories()}
          {renderRecomposition()}
          {renderDoors()}
        </ScrollView>
      </KeyboardAvoid>
      <PhotoDatePicker
        visible={showDatePicker}
        valueMs={noonOfDay(form.metric_date)}
        onChange={(ms) => setForm((f) => ({ ...f, metric_date: localDayKey(ms) }))}
        onClose={() => setShowDatePicker(false)}
      />
      <BottomSheet visible={!!jumpPoint && policy.show.noiseLine && !hideNumbers} onClose={() => setJumpPoint(null)} accessibilityLabel="Weigh-in">
        {jumpPoint && policy.show.noiseLine && !hideNumbers ? (
          <View style={styles.jumpSheet} testID="weight-jump-sheet">
            <DisplayFigure role="stat">{jumpPoint.title}</DisplayFigure>
            <Role role="detail" muted>{jumpPoint.sub}</Role>
            <Role role="body" muted>{jumpPoint.line}</Role>
          </View>
        ) : null}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  historyPanel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: redesignTokens.space.lg, overflow: 'hidden' },
  safe: { flex: 1 },
  keyboardAvoid: { flex: 1 },
  content: { padding: spacing.lg, gap: pv.space.xl, paddingBottom: spacing.xxl },
  jumpSheet: { gap: pv.space.sm, paddingVertical: pv.space.sm },
  optInContent: { padding: spacing.lg },
  confirmCard: {
    borderRadius: radius.lg, padding: spacing.xl,
    borderWidth: 1, gap: spacing.md, alignItems: 'flex-start',
  },
  confirmTitle: {},
  confirmBody: {},
  confirmBtn: { marginTop: spacing.sm },
  confirmHelpline: { marginTop: spacing.sm },

  // Sections sit on the page, in no box: a heading, then its content, a step apart.
  section: { gap: pv.space.sm },
  sectionAction: { alignSelf: 'flex-start' },
  hero: { gap: pv.space.xs },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.xs },
  // Seen by the founder on the emulator, 23 Dec 2026: the week line sat hard against the panel under it.
  groupHeader: { paddingTop: pv.space.xs, paddingBottom: pv.space.sm },
  // Design pass round 2 (2026-12-19): the kit panel's 16 inset (the chart sat 8 in), and the same panel for every
  // section's body (stats, measurements, maintenance, recomposition), which sat bare on the page.
  chartPanel: { borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.lg, gap: pv.space.md },
  panel: { borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.lg, gap: pv.space.sm },
  // Design round 4 (2026-12-20): a panel whose last child is a NavRow (48 dp tall already) takes no bottom inset of its own.
  endsInRow: { paddingBottom: 0 },
  formPanel: { borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, padding: pv.space.lg },

  formBody: { gap: spacing.md },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // One label column, so every field of the form starts at the same edge.
  rowLabel: { width: FORM_LABEL_WIDTH },
  dateField: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: touchTarget.minimum, paddingHorizontal: spacing.md,
    borderRadius: radius.sm, borderWidth: 1,
  },
  weightInputs: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  unitField: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  unitFieldFlex: { flex: 1 },
  unitButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    minHeight: touchTarget.minimum, minWidth: touchTarget.minimum,
  },
  fieldContainer: { flex: 1 },
  field: { borderRadius: radius.sm, minHeight: touchTarget.minimum },
  fieldText: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  noteBlock: { gap: spacing.xs },
  noteContainer: { gap: 0 },
  noteField: { minHeight: NOTE_FIELD_MIN_HEIGHT },
  noteText: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: NOTE_FIELD_MIN_HEIGHT, textAlignVertical: 'top',
  },
  moreBlock: { gap: spacing.md },
  moreBlockFirst: { marginBottom: spacing.sm },
  methodBlock: { gap: spacing.xs },
  moreToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.sm, borderTopWidth: 1,
  },
  inlineForm: { paddingVertical: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});

// CP-10 batch G lane 1 (2026-07-11): the frozen `styles` block above carries
// layout and spacing at rest; every colour and type role is read from the live
// theme here, so the screen follows dark, light, higher-contrast and
// colour-blind-safe without a restart. Amber appears once on this screen, on
// the "Log weight" action (Button's own primary treatment); facts are ink.
function buildLiveStyles(t) {
  const c = t.colors;
  const ty = t.type;
  return {
    safe: { backgroundColor: c.background },
    confirmCard: { backgroundColor: c.surface, borderColor: c.border },
    confirmTitle: { ...ty.h3, color: c.textPrimary },
    confirmBody: { ...ty.bodySm, color: c.textSecondary },
    confirmHelpline: { ...ty.caption, color: c.textMuted },

    formTitle: { ...ty.title, color: c.textPrimary },
    formLabel: { ...ty.bodySm, color: c.textSecondary },
    unitText: { ...ty.bodySm, color: c.textSecondary },
    noticeText: { ...ty.bodySm, color: c.textPrimary },
    dateField: { backgroundColor: c.surface2, borderColor: c.border },
    dateText: { ...ty.bodyStrong, color: c.textPrimary },
    moreToggle: { borderTopColor: c.border },
    moreToggleText: { ...ty.bodySm, color: c.textSecondary },
  };
}
