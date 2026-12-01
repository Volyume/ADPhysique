import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  Animated,
  useWindowDimensions,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { safeDate, safeFormatDate, finiteOr } from '../lib/safeFormat';
import VolyumeChart from '../components/VolyumeChart';
import WindowChips from '../components/WindowChips';
import SegmentedControl from '../components/SegmentedControl';
import DisplayFigure from '../components/DisplayFigure';
import {
  TREND_WINDOWS, WEIGHT_WINDOWS, DEFAULT_WINDOW_KEY, windowByKey, filterByWindow,
  pickInitialWindowKey, e1rmTakeaway,
} from '../lib/chartWindows';
import { track } from '../lib/engineTelemetry';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fontSize, fontWeight, spacing, radius, type, withAlpha, motion, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import TextField from '../components/TextField';
import SectionLabel from '../components/SectionLabel';
import { GLOSSARY } from '../lib/coachGlossary';
import { SkeletonCard } from '../components/Skeleton';
import AnimatedEntrance from '../components/AnimatedEntrance';
import {
  getExerciseById, getCompletedSetHistoryForExercise, getAllExercises, getExerciseLookup,
  getExerciseGoal, saveExerciseGoal, markGoalAchieved, deleteExerciseGoal,
  deleteExercise, getRoutinesReferencingExercise, getActivePlan, getProgrammePlanFacts,
} from '../lib/database';
import { authoredSwapOptions, authoredPlanState } from '../lib/library/authored';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { calculate1RM, MUSCLE_DISPLAY_NAMES, detectPlateau, detectPR, loadMultiplierFor, isE1rmEligibleRow, isEstimatedMaxRow, isBallisticEvidenceRow, isTrendEligibleRow } from '../lib/algorithms';
import { survivorExerciseId } from '../lib/exercise/retiredIds';
import { exerciseNameFor, exerciseTypeOf, loadSemanticsOf } from '../lib/exercise/lookup';
import { buildExerciseMetricSeries } from '../lib/liftProgress';
import { equipmentDisplayLabel, difficultyDisplayLabel, subregionDisplayLabel } from '../lib/exerciseDisplay';
import { rankSwaps } from '../lib/swapEngine';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import { formTipFor } from '../lib/formTips';
import { instructionsFor } from '../lib/exerciseInstructions';
import { adaptedSetupFor } from '../lib/exercise/adaptedSetup';
import InfoTooltip from '../components/InfoTooltip';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import BottomSheet from '../components/BottomSheet';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { DOT_JOIN, kgByReps, kg } from '../lib/format';
import SetLockup from '../components/SetLockup';

// A records-list row keeps its trailing word ("30 kg × 10 reps"): the set is
// written by the one formatter, the word "reps" is this list's own wording.
function prSetWithReps(pr, opts) {
  const set = kgByReps(pr.value, pr.reps, opts);
  if (!set) return '-';
  return pr.reps != null && pr.reps !== '' ? `${set} reps` : set;
}

// Loose date parser, accepts "Dec 2025", "December 2025", "2025-12", "12/2025" etc.
// Returns unix timestamp (ms) for the 1st of the parsed month, or null.

function parseLooseDate(str) {
  if (!str || !str.trim()) return null;
  const s = str.trim();

  // ISO yyyy-mm
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})$/);
  if (isoMatch) {
    const d = new Date(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, 1);
    if (!isNaN(d)) return d.getTime();
  }

  // mm/yyyy or mm-yyyy
  const slashMatch = s.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (slashMatch) {
    const d = new Date(parseInt(slashMatch[2], 10), parseInt(slashMatch[1], 10) - 1, 1);
    if (!isNaN(d)) return d.getTime();
  }

  // "Dec 2025" / "December 2025"
  const d = new Date(`1 ${s}`);
  if (!isNaN(d)) return d.getTime();

  // Full date string fallback
  const d2 = new Date(s);
  if (!isNaN(d2)) return d2.getTime();

  return null;
}

// The five lenses the detail chart can draw. Mirrors LiftProgressScreen's
// metric switcher (best set / heaviest / total reps / volume) and adds best-set
// volume, the heaviest single working set's load × its reps that session, a
// cheap derive from the already-grouped sets. 'heaviest' is the historic
// default ("Max weight"); 'e1rm' is the estimated max. Values come from
// buildExerciseMetricSeries so distance/duration exercises (which reuse the
// weight column) plot nothing rather than nonsense.
// T24/O20 (comprehension-trust-audit-2026-08-06): 'volume' and
// 'bestSetVolume' used to read "Volume"/"Best-set vol" -- but the app
// already defines "Volume" app-wide as weekly hard sets (GLOSSARY.volume),
// a different concept from a session's weight-times-reps total, and
// colliding the two names misled users. Renamed to "Total lifted" language,
// matching LiftProgressScreen's row lens rename; the two stay distinct
// (session sum vs single best set).
const CHART_METRICS = [
  { key: 'e1rm', label: 'Est. max' },
  { key: 'heaviest', label: 'Max weight' },
  { key: 'reps', label: 'Total reps' },
  { key: 'volume', label: 'Total lifted' },
  { key: 'bestSetVolume', label: 'Best-set lifted' },
];

// D218 (founder order 2026-10-03, audit F-9): on an assistance machine the
// number entered is the HELP (D107-2: less is stronger), so there is no
// estimated max, and the help is not weight lifted (the load-semantics spec
// leaves it out of every total). Its chart offers the assistance used and the
// reps; nothing else would be true.
const ASSISTED_CHART_METRICS = [
  { key: 'heaviest', label: 'Assistance' },
  { key: 'reps', label: 'Total reps' },
];

// Whether a metric's values are a weight in the display unit (so the tooltip
// and takeaway append kg/lbs) or a bare count (reps) / derived load.
const WEIGHT_METRICS = new Set(['e1rm', 'heaviest']);

// T24/O20: 'volume' and 'bestSetVolume' are also weights (kg) in the
// display unit, not bare counts -- but they stay OUT of WEIGHT_METRICS
// because that set also gates e1rmTakeaway (the "best X kg, up Y kg" chart
// summary), which is worded for a single best-set trend and would read
// oddly applied to a summed session total. This set only controls the
// tooltip's unit + thousands-separator formatting.
const LOAD_TOTAL_METRICS = new Set(['volume', 'bestSetVolume']);

// Build one dated chart point per session for every lens, oldest -> newest,
// reusing buildExerciseMetricSeries for the e1rm/heaviest/reps/volume arrays so
// distance/duration exercises are skipped exactly as the list sparkline skips
// them. Pure and exported for unit testing. allSessions is the screen's
// per-workout set groups (each an array of sets). bestSetVolume is computed
// here from the same working-set grouping (heaviest working set's load × reps).
// D218 (audit F-13): the optional `loadSemanticsById` map is passed through, so
// an assistance machine's e1RM lens has no points (the number entered is the
// help); every other lens is unchanged.
export function buildDetailMetricPoints(allSessions, exerciseId, exerciseTypeById, loadSemanticsById = null) {
  const flatSets = (allSessions || []).flat();
  const series = buildExerciseMetricSeries(flatSets, exerciseTypeById, loadSemanticsById)?.get(exerciseId);
  if (!series) return [];
  const semanticsOfExercise = loadSemanticsById
    ? (typeof loadSemanticsById.get === 'function' ? loadSemanticsById.get(exerciseId) : loadSemanticsById[exerciseId])
    : 'total';

  // Session dates + best-set volume, grouped with the SAME rules
  // buildExerciseMetricSeries uses (non-warmup working sets), so the arrays
  // line up by index with the series it returns.
  const bySession = new Map();
  for (const s of flatSets) {
    if (!s) continue;
    // EL-7: the chart is a TREND read, so circuit and ballistic sets stay
    // out of it exactly as they stay out of detectPlateau.
    if (!isTrendEligibleRow(s)) continue;
    const exId = s.exerciseId ?? s.exercise_id;
    if (exId !== exerciseId) continue;
    const weight = Number(s.weight) || 0;
    const reps = Number(s.actualReps ?? s.actual_reps) || 0;
    if (weight <= 0 || reps <= 0) continue;
    const at = Number(s.createdAt ?? s.created_at) || 0;
    const sessionId = s.workoutId ?? s.workout_id ?? `t:${at}`;
    if (!bySession.has(sessionId)) bySession.set(sessionId, { at: 0, topWeight: 0, topReps: 0 });
    const sess = bySession.get(sessionId);
    sess.at = Math.max(sess.at, at);
    if (weight > sess.topWeight) { sess.topWeight = weight; sess.topReps = reps; }
  }
  const ordered = [...bySession.values()].sort((a, b) => a.at - b.at);

  return ordered.map((sess, i) => ({
    date: sess.at,
    e1rm: series.e1rm[i] ?? 0,
    heaviest: series.heaviest[i] ?? 0,
    reps: series.reps[i] ?? 0,
    volume: series.volume[i] ?? 0,
    // D218: on the summary's basis, a per-hand set twice (loadMultiplierFor).
    bestSetVolume: Math.round(sess.topWeight * sess.topReps * loadMultiplierFor(semanticsOfExercise)),
  }));
}

// CP-5 (scorecard): which sessions earned a personal best, for the trend
// chart's PR markers. Reuses `detectPR` — the SAME per-set PR engine
// ActiveWorkoutScreen calls at log time — rather than a second set of PR
// rules; this just replays it over history instead of inventing new logic.
// Working sets are replayed oldest -> newest, each compared against every
// set logged strictly before it (all-time, mirrors ActiveWorkoutScreen's
// prHistory), and grouped into sessions the same way buildDetailMetricPoints
// does. A session counts as a PR session only when detectPR fires AND the
// history it fired against was non-empty; the very first-ever set for an
// exercise always "beats" the empty history (detectPR's baseline
// heaviest_weight entry) but the app already treats that honestly as a
// first-lift acknowledgement, not a personal record (Wave A A1, see
// ActiveWorkoutScreen's `prs.length > 0 && prHistory.length === 0` gate and
// src/lib/__tests__/detectPR.firstLift.test.js) - this mirrors that exact
// gate rather than re-deciding it. Mirrors ActiveWorkoutScreen's
// isWeightReps check too: distance/duration exercises (which reuse the
// weight column for metres/seconds) never produce a marker. Pure and
// exported for unit testing. Returns a Set of session timestamps (the same
// `date` buildDetailMetricPoints assigns each point), so a caller can match
// markers to whichever window is currently shown without re-deriving
// indices per window.
export function derivePRSessionDates(allSessions, exercise, exerciseTypeById) {
  const dates = new Set();
  const exerciseId = exercise?.id;
  if (exerciseId == null) return dates;
  const exerciseType = exerciseTypeById?.get(exerciseId) ?? exercise?.exerciseType ?? 'weight_reps';
  if (exerciseType === 'distance' || exerciseType === 'duration') return dates;

  const workingSets = (allSessions || []).flat().filter(s => (
    s
    && isTrendEligibleRow(s)
    && (s.exerciseId ?? s.exercise_id) === exerciseId
    && (Number(s.weight) || 0) > 0
    && (Number(s.actualReps ?? s.actual_reps) || 0) > 0
  ));
  workingSets.sort((a, b) => (
    (Number(a.createdAt ?? a.created_at) || 0) - (Number(b.createdAt ?? b.created_at) || 0)
  ));

  // Group into sessions (workoutId) purely to report the session's own `at`
  // (max createdAt among its sets), identical to buildDetailMetricPoints, so
  // a marker can be matched to a chart point by date.
  const bySession = new Map();
  for (const s of workingSets) {
    const at = Number(s.createdAt ?? s.created_at) || 0;
    const sessionId = s.workoutId ?? s.workout_id ?? `t:${at}`;
    if (!bySession.has(sessionId)) bySession.set(sessionId, { at: 0, sets: [] });
    const sess = bySession.get(sessionId);
    sess.at = Math.max(sess.at, at);
    sess.sets.push(s);
  }
  const orderedSessions = [...bySession.values()].sort((a, b) => a.at - b.at);

  const history = [];
  for (const sess of orderedSessions) {
    let sessionHasPR = false;
    for (const s of sess.sets) {
      const prs = detectPR(s, history, exercise, 'kg');
      // Same gate as ActiveWorkoutScreen: a hit against empty history is the
      // honest "first lift", not a personal record.
      if (prs.length > 0 && history.length > 0) sessionHasPR = true;
      history.push(s);
    }
    if (sessionHasPR) dates.add(sess.at);
  }
  return dates;
}

// Split form-tip / notes prose into ordered steps for numbered rendering.
// FORM_TIPS entries are 3–4 instruction sentences; rendering them as numbered
// steps (Hevy-style) reads as a how-to rather than a wall of text. Pure and
// exported for testing. Splits on explicit newlines first; otherwise on
// sentence boundaries (". " before a capital / digit), which leaves decimal
// ranges (written with en-dashes, e.g. "30–45°", "2–10") untouched. Returns
// the trimmed steps; a caller showing fewer than 2 should fall back to the
// paragraph, since one "step" is just the original text.
export function splitInstructionSteps(text) {
  if (!text || typeof text !== 'string') return [];
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Explicit line breaks win, already author-segmented.
  const lines = trimmed.split(/\r?\n+/).map(l => l.trim()).filter(Boolean);
  if (lines.length > 1) return lines;

  // Otherwise split into sentences. Keep the terminating punctuation; only
  // break when the next sentence starts with a capital letter or digit, so an
  // abbreviation mid-sentence does not split a step.
  const sentences = trimmed
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map(s => s.trim())
    .filter(Boolean);
  return sentences;
}

export default function ExerciseDetailScreen({ navigation, route }) {
  const { exerciseId: routeExerciseId } = route.params || {};
  // D218 (founder order 2026-10-03, audit F-6): a retired exercise id in the
  // route (a stale link, a stored reference) is read as the exercise it
  // became, for the exercise, its history and its goal alike; every other id
  // is unchanged. The name `exerciseId` stays the one every read below uses.
  const exerciseId = survivorExerciseId(routeExerciseId);
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, units } = useAppStore(useShallow(s => ({
    user: s.user,
    units: s.units,
  })));
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  // Live-subscribing so a resize (e.g. Android split-screen/freeform) picks
  // up the correct chart width, matching RestTimer.js's useWindowDimensions
  // pattern rather than a frozen module-scope Dimensions.get().
  const { width: windowWidth, fontScale } = useWindowDimensions();
  // Stacking rule (L13): at 1.3x text and above a records-list row stacks its
  // icon, set and date, so the set has the full width instead of the narrow
  // column left beside the date (the same threshold ShareCardScreen and
  // ArchetypePicker use).
  const prRowStacked = (Number(fontScale) || 1) >= 1.3;
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [exercise, setExercise] = useState(null);
  const [loadingExercise, setLoadingExercise] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [history, setHistory] = useState([]);
  // COMP-019: all sessions (uncapped) feed the windowed chart; history stays
  // the last-8 view for the History list and all-time best below.
  const [allSessions, setAllSessions] = useState([]);
  const [chartWindowKey, setChartWindowKey] = useState(DEFAULT_WINDOW_KEY);
  const [prs, setPRs] = useState([]);
  const [substitutes, setSubstitutes] = useState([]);
  const [plateau, setPlateau] = useState(null);
  // Detail-chart lens. Defaults to 'heaviest' to preserve the historic "Max
  // weight" default; persisted so the choice survives a reopen (mirrors how the
  // window key is persisted). The other lenses recompute from the same sets.
  const [chartMetric, setChartMetric] = useState('heaviest');

  // Goal state
  const [goal, setGoal] = useState(null);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [goalWeightInput, setGoalWeightInput] = useState('');
  const [goalDateInput, setGoalDateInput] = useState('');
  const [goalSaving, setGoalSaving] = useState(false);
  const [congratsBanner, setCongratusBanner] = useState(false);
  const congratsOpacity = useRef(new Animated.Value(0)).current;
  // EL-18: deleting a CUSTOM exercise, from its own detail screen only.
  const [deletingExercise, setDeletingExercise] = useState(false);
  const toast = useToast();

  // C6: reload on every focus (a set logged or edited elsewhere shows when the
  // person comes back), as AnalyticsScreen does. Only the first load shows the
  // loading state; a later one is quiet and keeps what is on screen if it fails.
  const loadedOnceRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (exerciseId) {
        loadData({ quiet: loadedOnceRef.current });
        loadedOnceRef.current = true;
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exerciseId]),
  );

  // COMP-019: pick the chart's initial window, persisted choice if it holds
  // enough sessions, else widen to the narrowest window with >=2 (never dead).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let pref = DEFAULT_WINDOW_KEY;
      try { const v = await AsyncStorage.getItem('@volyume_chart_window_e1rm'); if (v) pref = v; } catch (_) {}
      if (cancelled) return;
      const pts = allSessions.map(s => ({ date: s[0]?.createdAt ?? 0 })).filter(p => p.date);
      setChartWindowKey(pickInitialWindowKey(pts, p => p.date, TREND_WINDOWS, pref));
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSessions.length]);

  // Restore the persisted chart lens, if any (mirrors the window-key restore).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const v = await AsyncStorage.getItem('@volyume_chart_metric_detail');
        if (!cancelled && v && CHART_METRICS.some(m => m.key === v)) setChartMetric(v);
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, []);

  async function loadData({ quiet = false } = {}) {
    if (!quiet) {
      setLoadingExercise(true);
      setLoadError(null);
    }
    try {
      let ex = await getExerciseById(exerciseId);
      let mySets = null;
      if (!ex) {
        // D218 (founder order 2026-10-03, audit F-5): the app links here from
        // a History row and a Lift Progress row for an exercise the library
        // cannot resolve (an id from another device, a row that was never
        // seeded), and this used to be a not-found card although the sets
        // were right there. When the sets exist, render from a STAND-IN
        // named by the shared lookup (the sets' own name snapshot, a retired
        // name read as its survivor, else "Exercise"): the header, the
        // history, the chart and the records, with no goal, substitutes,
        // edit or delete (there is no row to attach them to) and one muted
        // line saying why. A name that does resolve in the library (a
        // snapshot match) lends its type and load semantics, so its sets are
        // judged exactly as History and Lift Progress judge them. Only with no
        // sets either does the not-found card show.
        mySets = await getCompletedSetHistoryForExercise(exerciseId, user.id);
        if (!Array.isArray(mySets) || mySets.length === 0) {
          setExercise(null);
          setLoadError('not_found');
          return;
        }
        let lookup = null;
        try { lookup = await getExerciseLookup(); } catch (_) { lookup = null; } // naming aid only: a failed read leaves the snapshot name
        const byName = lookup?.resolve(mySets[0]) ?? null;
        ex = {
          id: exerciseId,
          name: exerciseNameFor(lookup, mySets[0]),
          exerciseType: exerciseTypeOf(byName),
          loadSemantics: loadSemanticsOf(byName),
          isCustom: 0,
          unresolved: true,
        };
      }
      setExercise(ex);

      // History, group by workout, last 8 sessions
      // C6 P10-1 (D97-18): all completed history - a records wall may
      // never derive from a rolling window.
      if (!mySets) mySets = await getCompletedSetHistoryForExercise(exerciseId, user.id);

      const byWorkout = {};
      for (const s of mySets) {
        if (!byWorkout[s.workoutId]) byWorkout[s.workoutId] = [];
        byWorkout[s.workoutId].push(s);
      }
      const sessions = Object.values(byWorkout);
      setAllSessions(sessions);
      setHistory(sessions.slice(0, 8));

      // Plateau detection
      const sessionArrays = sessions.map(s => s.sets ?? s); // newest-first already
      const plateauResult = detectPlateau(sessionArrays, ex?.defaultRepMin ?? 6, ex?.defaultRepMax ?? 12);
      // Register D227 lane B (spec E2): an exercise of an AUTHORED plan is
      // judged by the plan's own stall rule and offered only its listed
      // substitutions; no rep-range change is suggested on that plan.
      // eslint-disable-next-line global-require
      const authoredStall = await require('../lib/library/authoredCoachIO')
        .loadAuthoredStallForExercise(user?.id, exerciseId).catch(() => undefined);
      if (authoredStall !== undefined) setPlateau(authoredStall ? { message: authoredStall.message } : null);
      else setPlateau(plateauResult.plateau ? plateauResult : null);

      // Compute local PRs from working sets.
      // D218 (founder order 2026-10-03, audit F-14): the records read ONLY rows
      // isEstimatedMaxRow accepts (algorithms.js, the one gate every
      // estimated-max and record read shares with the live detector): no
      // warm-up, myo-reps, rest-pause or explosive row (their reps are summed
      // efforts or not maximal; EL-7 kept a PR a PR for a circuit set), no
      // distance or duration set (metres and seconds in the weight and reps
      // columns), no assistance machine, and a real load and real reps. Est.
      // max, Heaviest weight and Most reps all come from those rows, so a
      // myo-reps set can no longer inflate "Most reps" or mark the person's
      // own goal achieved.
      const exType = ex.exerciseType ?? ex.exercise_type ?? 'weight_reps';
      const exSemantics = ex.loadSemantics ?? ex.load_semantics ?? 'total';
      const repsAndWeight = exType === 'weight_reps' || exType === 'weighted_bodyweight';
      // EL-7's own pre-filter stays as it was (pinned by
      // el7EvidenceClasses.test.js: warm-ups and ballistic rows out, a real
      // load and real reps); isEstimatedMaxRow then adds the e1RM-eligibility,
      // exercise-type and load-semantics rules on top of it.
      const workingSets = mySets.filter(
        s => (s.setType ?? s.set_type) !== 'warmup' && !isBallisticEvidenceRow(s) && (s.weight || 0) > 0 && (s.actualReps || 0) > 0,
      );
      const estimatedRows = workingSets.filter((s) => isEstimatedMaxRow(s, exType, exSemantics));
      let computedBest1RM = 0;
      const computedPRs = [];
      if (estimatedRows.length > 0) {
        let best1RMVal = 0, best1RMSet = null, heaviest = null, mostReps = null;
        for (const s of estimatedRows) {
          const est = calculate1RM(s.weight, s.actualReps);
          if (est > best1RMVal) { best1RMVal = est; best1RMSet = s; }
          if (!heaviest || s.weight > heaviest.weight) heaviest = s;
          if (!mostReps || s.actualReps > mostReps.actualReps) mostReps = s;
        }
        computedBest1RM = best1RMVal;
        if (best1RMSet) computedPRs.push({ id: 'pr_1rm', record_type: '1rm_estimate', value: best1RMVal, reps: best1RMSet.actualReps, achieved_date: best1RMSet.createdAt });
        if (heaviest)   computedPRs.push({ id: 'pr_heavy', record_type: 'heaviest_weight', value: heaviest.weight, reps: heaviest.actualReps, achieved_date: heaviest.createdAt });
        if (mostReps && mostReps !== heaviest) computedPRs.push({ id: 'pr_reps', record_type: 'most_reps', value: mostReps.weight, reps: mostReps.actualReps, achieved_date: mostReps.createdAt });
      } else if (exSemantics === 'assisted' && repsAndWeight) {
        // An assistance machine (D107-2): the number entered is the help, so
        // less is stronger and there is no estimated max or heaviest weight.
        // The card shows the LEAST assistance (ties to more reps) and the most
        // reps at any assistance, from the same e1RM-eligible rows with a real
        // load and real reps.
        let least = null, mostReps = null;
        for (const s of workingSets) {
          if (!isE1rmEligibleRow(s)) continue;
          if (!least || s.weight < least.weight || (s.weight === least.weight && s.actualReps > least.actualReps)) least = s;
          if (!mostReps || s.actualReps > mostReps.actualReps) mostReps = s;
        }
        if (least) computedPRs.push({ id: 'pr_assist', record_type: 'least_assistance', value: least.weight, reps: least.actualReps, achieved_date: least.createdAt });
        if (mostReps) computedPRs.push({ id: 'pr_reps', record_type: 'most_reps', value: mostReps.weight, reps: mostReps.actualReps, achieved_date: mostReps.createdAt });
      }
      setPRs(computedPRs);

      // F-5: a stand-in has no row to hang a goal or substitutes on (and keeps
      // none from an exercise this screen showed before).
      if (ex.unresolved) {
        setGoal(null);
        setSubstitutes([]);
        return;
      }

      // Load goal and auto-detect achievement
      const loadedGoal = await getExerciseGoal(user.id, exerciseId);
      // D218 (audit F-14): auto-achievement runs only for weight-and-reps
      // exercises that are not assistance machines, on the gated best above.
      const goalCheckEligible = repsAndWeight && exSemantics !== 'assisted';
      if (goalCheckEligible && loadedGoal && !loadedGoal.achievedAt && computedBest1RM >= loadedGoal.targetWeight) {
        await markGoalAchieved(loadedGoal.id);
        const updatedGoal = { ...loadedGoal, achievedAt: Date.now() };
        setGoal(updatedGoal);
        showCongratsBanner();
      } else {
        setGoal(loadedGoal);
      }

      // Substitutes, ranked by SFR score and similarity
      const allExercises = await getAllExercises();
      try {
        // `equipment: []` matched NOTHING: an empty array made the array
        // branch of the filter reject every row, so this section could only
        // ever have been empty. Pass the athlete's real profile (null when
        // unset, which means no filter) so substitutes are both present and
        // actually performable with their kit.
        const swapEquipment = useAppStore.getState().userProfile?.equipment ?? null;
        // D112 R2 (CC33 audit T2-10): this was the only automatic
        // suggestion surface ranking the RAW library - it offered
        // movements the user's active rules exclude, unmarked. The
        // resolver is the only door: candidates now pass the standard
        // capability question (allowance-aware, clinician-ranked) before
        // ranking. A failed read serves the unfiltered list unchanged -
        // this surface is navigation-only (each card opens a detail
        // page, it cannot write a plan or session), so the serve-class
        // posture applies.
        let pool = allExercises;
        try {
          // eslint-disable-next-line global-require
          const { loadCapabilityResolveState, isCapabilityEligible, capabilityKnown } = require('../lib/capability/resolve');
          const userId = useAppStore.getState().user?.id ?? null;
          if (userId) {
            const capState = await loadCapabilityResolveState(userId, {});
            // CC33 census (D132): stale-known is knowledge (D130 ruling 1),
            // and the user's own rules - even from earlier this session -
            // filter better than no filter (CAP-17, the same reasoning
            // FreeStarter already applied). The old `!unavailable` guard
            // fell back to the UNFILTERED pool, so these swap suggestions
            // could offer a movement the user's rules exclude.
            if (!capState.empty && capabilityKnown(capState)) {
              pool = allExercises.filter((row) => isCapabilityEligible(capState, row));
            }
          }
        } catch (_) { pool = allExercises; }
        // Register D227 (spec F1, review fix 3): on an AUTHORED plan the
        // substitutes are only the options its slot lists, as in the swap
        // sheet. A plan that is not authored is unchanged; a plan whose kind
        // cannot be read lists none (fail closed).
        try {
          const uidForPlan = useAppStore.getState().user?.id ?? null;
          const activePlan = uidForPlan ? await getActivePlan(uidForPlan) : null;
          const planState = authoredPlanState(activePlan);
          if (planState === 'authored') {
            const options = authoredSwapOptions(
              await getProgrammePlanFacts(activePlan.id), ex.id, { muscle: ex.primaryMuscle ?? null },
            );
            pool = options ? pool.filter((row) => options.has(row?.id)) : [];
          } else if (planState === 'unknown') pool = [];
        } catch (_) { pool = []; }
        const swaps = rankSwaps(ex, pool, { equipment: swapEquipment });
        setSubstitutes(swaps.slice(0, 4));
      } catch (_) {
        // swapEngine unavailable, hide section silently
      }
    } catch (e) {
      logError('ExerciseDetailScreen.loadData', e);
      if (!quiet) {
        setExercise(null);
        setLoadError('read_failed');
      }
    } finally {
      setLoadingExercise(false);
    }
  }

  function showCongratsBanner() {
    setCongratusBanner(true);
    if (reduceMotion) {
      congratsOpacity.setValue(1);
      setTimeout(() => {
        congratsOpacity.setValue(0);
        setCongratusBanner(false);
      }, 3500);
      return;
    }
    Animated.sequence([
      Animated.timing(congratsOpacity, { toValue: 1, duration: motion.enter, useNativeDriver: true }),
      Animated.delay(3500),
      Animated.timing(congratsOpacity, { toValue: 0, duration: motion.exit, useNativeDriver: true }),
    ]).start(() => setCongratusBanner(false));
  }

  function openGoalSheet() {
    if (goal) {
      setGoalWeightInput(String(goal.targetWeight));
      setGoalDateInput(
        goal.targetDate
          ? safeFormatDate(goal.targetDate, 'MMM yyyy', '')
          : '',
      );
    } else {
      setGoalWeightInput('');
      setGoalDateInput('');
    }
    setGoalModalVisible(true);
  }

  async function handleSaveGoal() {
    const w = parseDecimalInput(goalWeightInput);
    if (!w || w <= 0) return;
    const targetDate = parseLooseDate(goalDateInput);
    setGoalSaving(true);
    try {
      await saveExerciseGoal(user.id, exerciseId, { targetWeight: w, targetDate });
      const updated = await getExerciseGoal(user.id, exerciseId);
      setGoal(updated);
      setGoalModalVisible(false);
    } finally {
      setGoalSaving(false);
    }
  }

  async function handleRemoveGoal() {
    await deleteExerciseGoal(user.id, exerciseId);
    setGoal(null);
    setGoalModalVisible(false);
  }

  // EL-18 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
  // custom exercises gain a delete affordance from their own detail
  // screen. Soft delete (database.deleteExercise) - past workout history
  // keeps showing this exercise exactly as logged (workout_sets and
  // routine_exercises carry their own exercise_name snapshot, and
  // getRoutineExercisesWithDetails' LEFT JOIN falls back to it), so the
  // confirm can say so plainly. Chosen behaviour for a routine that still
  // references it (the calmer, honest option over silently stripping the
  // exercise out of the routine, or blocking the delete until the user
  // hunts it down themselves): DISCLOSE, do not block or auto-remove -
  // the routine keeps showing it exactly as before (the soft-deleted row
  // still carries its full equipment/muscle metadata for that join), the
  // user just will not be able to add it to a routine again afterwards.
  async function handleDeleteExercise() {
    if (!exercise?.isCustom) return;
    const routines = await getRoutinesReferencingExercise(user.id, exercise.id).catch(() => []);
    const routineNames = routines.map(r => r.name).filter(Boolean);
    let usageLine = '';
    if (routineNames.length === 1) {
      usageLine = ` It's still used in "${routineNames[0]}". That keeps showing it as before, but you will not be able to add it to a routine again.`;
    } else if (routineNames.length > 1) {
      const shown = routineNames.slice(0, 3).join('", "');
      const more = routineNames.length > 3 ? ` and ${routineNames.length - 3} more` : '';
      usageLine = ` It's still used in "${shown}"${more}. Those keep showing it as before, but you will not be able to add it to a routine again.`;
    }
    appAlert(
      `Delete ${exercise.name}?`,
      `This removes it from your exercises.${usageLine} Your past workout history is not affected. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingExercise(true);
            try {
              await deleteExercise(exercise.id);
              toast.show(`${exercise.name} deleted`, { variant: 'success' });
              navigation.goBack();
            } catch (e) {
              logError('ExerciseDetailScreen.deleteExercise', e, { exerciseId: exercise.id });
              toast.show('Could not delete that exercise. Please try again.', { variant: 'error' });
            } finally {
              setDeletingExercise(false);
            }
          },
        },
      ],
    );
  }

  if (!exercise && loadError) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Exercise" />
        <View style={[styles.loadErrorWrap, { paddingHorizontal: t.screenPadding }]}>
          <Card padding="xl" style={styles.loadErrorCard} accessibilityRole="alert" accessibilityLabel="Exercise details could not be loaded">
            <View style={[styles.loadErrorIcon, live.loadErrorIcon]}>
              <Ionicons name="alert-circle-outline" size={22} color={t.colors.warning} />
            </View>
            <Text style={[styles.loadErrorTitle, live.loadErrorTitle]}>Could not load exercise details</Text>
            <Text style={[styles.loadErrorText, live.loadErrorText]}>
              Could not load this on your device. Try again. Your workout history has not been changed.
            </Text>
            <Button
              title="Try again"
              onPress={loadData}
              loading={loadingExercise}
              disabled={loadingExercise}
              accessibilityLabel="Try loading exercise details again"
              style={styles.loadErrorButton}
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  if (!exercise) {
    // Content-shaped skeletons during the initial DB load, instead of a bare
    // spinner, so it reads as the screen filling in rather than stalling.
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Exercise" />
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <SkeletonCard height={120} />
          <SkeletonCard height={180} />
          <SkeletonCard height={92} />
        </View>
      </SafeAreaView>
    );
  }

  const formTip = formTipFor(exercise);
  const adaptedLines = adaptedSetupFor(exercise);
  const primaryMuscle = MUSCLE_DISPLAY_NAMES[(exercise.primaryMuscle || '').toLowerCase()] || exercise.primaryMuscle;
  const secondaryMuscles = exercise.secondaryMuscles || [];
  const equipmentLabel = equipmentDisplayLabel(exercise);
  const difficultyLabel = difficultyDisplayLabel(exercise);
  const subregionLabel = subregionDisplayLabel(exercise.subregion);

  // B5 (progress-tab audit 2026-09-24): this used to flatten `history`,
  // which is capped to the last 8 sessions (setHistory(sessions.slice(0,
  // 8)) above), so "Estimated max" and the goal progress below it read the
  // best of only the last 8 sessions while the uncapped "Personal records"
  // card (built from `prs`, sourced from the full `mySets`) could show a
  // higher figure inches away. `allSessions` is the uncapped state (COMP-019)
  // -- flattening THAT instead makes best1RM genuinely all-time, and the name
  // now says what it is.
  //
  // D218 (founder order 2026-10-03, audit F-14): the same estimated-max rows
  // as the Personal records card (isEstimatedMaxRow), so the overview line,
  // the goal card's progress and the records card can never show two
  // different bests (the rule B5 pinned) and a myo-reps row, a distance
  // exercise's metres or an assistance machine's assistance never reads as
  // an estimated max here either.
  const detailType = exercise.exerciseType ?? exercise.exercise_type ?? 'weight_reps';
  const detailSemantics = exercise.loadSemantics ?? exercise.load_semantics ?? 'total';
  const allSets = allSessions.flat();
  const best1RM = allSets.reduce((best, s) => {
    if (!isEstimatedMaxRow(s, detailType, detailSemantics)) return best;
    const est = calculate1RM(s.weight || 0, s.actualReps || 0);
    return est > best ? est : best;
  }, 0);

  // Goal progress derived values. A malformed/legacy goal.targetWeight (e.g.
  // 0 or non-numeric after a bad restore) can turn the division below into
  // NaN/Infinity; finiteOr keeps the progress bar width and "to go" caption
  // from ever rendering "NaN%"/"NaNkg to go" (EP-23/UI-11).
  const goalEligible = !exercise.unresolved
    && (detailType === 'weight_reps' || detailType === 'weighted_bodyweight')
    && detailSemantics !== 'assisted';
  const rawGoalProgress = goal && !goal.achievedAt
    ? Math.min(1, best1RM / goal.targetWeight)
    : goal && goal.achievedAt
      ? 1
      : 0;
  const goalProgress = finiteOr(rawGoalProgress, 0);
  const goalKgToGo = goal && !goal.achievedAt
    ? Math.max(0, goal.targetWeight - best1RM)
    : 0;

  // COMP-019: one chart point per session, oldest → newest, each carrying its
  // session date so the window chips slice by date (not by count). Built from
  // ALL sessions; the window controls what's shown. Each point now carries
  // every lens (e1rm / heaviest / total reps / volume / best-set volume) so the
  // metric switcher redraws without reloading. Built via the shared
  // buildExerciseMetricSeries, so a distance/duration exercise yields no points.
  const exerciseTypeById = new Map([[exerciseId, exercise.exerciseType ?? 'weight_reps']]);
  const loadSemanticsById = new Map([[exerciseId, detailSemantics]]);
  const allChartPoints = buildDetailMetricPoints(allSessions, exerciseId, exerciseTypeById, loadSemanticsById);

  const e1rmDateOf = (p) => p.date;
  const chartWin = windowByKey(TREND_WINDOWS, chartWindowKey) ?? windowByKey(TREND_WINDOWS, DEFAULT_WINDOW_KEY);
  const windowedPoints = filterByWindow(allChartPoints, e1rmDateOf, chartWin.days);
  const chartCoversAll = windowedPoints.length === allChartPoints.length;
  // D218 (audit F-9): the lenses this exercise can truthfully show; a stored
  // choice of a lens it does not offer reads its first lens.
  const chartMetrics = detailSemantics === 'assisted' ? ASSISTED_CHART_METRICS : CHART_METRICS;
  const shownMetric = chartMetrics.some(m => m.key === chartMetric) ? chartMetric : chartMetrics[0].key;
  const activeYKey = shownMetric;
  const activeMetricIsWeight = WEIGHT_METRICS.has(shownMetric);

  // CP-5: sessions that earned a personal best, mapped onto the CURRENTLY
  // windowed points so the chart's highlightIndices always match what's on
  // screen (derived from all-time history, independent of the window/metric).
  const prSessionDates = derivePRSessionDates(allSessions, exercise, exerciseTypeById);
  const prHighlightIndices = windowedPoints.reduce((acc, p, i) => {
    if (prSessionDates.has(p.date)) acc.push(i);
    return acc;
  }, []);
  // An assistance machine's takeaway would call the most help its "best".
  const chartTakeaway = (windowedPoints.length >= 2 && activeMetricIsWeight && detailSemantics !== 'assisted')
    ? e1rmTakeaway({
        windowKey: chartWindowKey, coversAll: chartCoversAll, points: windowedPoints,
        dateOf: e1rmDateOf, values: windowedPoints.map(p => p[activeYKey]), unit: units,
      })
    : '';

  function selectChartWindow(key) {
    setChartWindowKey(key);
    AsyncStorage.setItem('@volyume_chart_window_e1rm', key).catch(() => {});
    try { track(user?.id, 'chart_window_changed', { chart_id: 'e1rm', window: key })?.catch?.(() => {}); } catch (_) {}
  }

  function selectChartMetric(key) {
    setChartMetric(key);
    AsyncStorage.setItem('@volyume_chart_metric_detail', key).catch(() => {});
    // No telemetry here on purpose. This used to emit 'chart_metric_changed',
    // a name on no allow-list: neither the client catalogue nor any
    // record_engine_telemetry CHECK list carried it, so every metric switch
    // was dropped at transport.js and logged a telemetry.transport.unknownEvent
    // warning. Cataloguing it would have started NEW transmission, which is
    // forbidden, so the emitter was removed instead (D95, T-2). The sibling
    // control's chart_window_changed above IS catalogued and still sends.
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title={exercise.name} />
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}>
        {/* Overview. A stand-in (D218, F-5: sets logged on an exercise the
            library cannot resolve) has no muscle, equipment or ratings to show,
            so it carries one muted line saying why instead of invented
            placeholders. */}
        {exercise.unresolved ? (
          <Text style={[styles.secMuscleLabel, live.secMuscleLabel]}>
            This exercise is not in your library on this device. Its logged sets are shown here.
          </Text>
        ) : (
        <AnimatedEntrance index={0}>
        <Card style={styles.overviewCard}>
          <View style={styles.tags}>
            <View style={[styles.tag, live.tag]}><Text style={[styles.tagText, live.tagText]}>{primaryMuscle}</Text></View>
            {subregionLabel && (
              <View style={[styles.tag, live.tag, styles.tagSecondary, live.tagSecondary]}>
                <Text style={[styles.tagText, live.tagText, styles.tagTextSecondary, live.tagTextSecondary]}>{subregionLabel}</Text>
              </View>
            )}
            {equipmentLabel && (
              <View style={[styles.tag, live.tag, styles.tagSecondary, live.tagSecondary]}>
                <Text style={[styles.tagText, live.tagText, styles.tagTextSecondary, live.tagTextSecondary]}>{equipmentLabel}</Text>
              </View>
            )}
            {exercise.compoundIsolation && (
              <View style={[styles.tag, live.tag, styles.tagSecondary, live.tagSecondary]}>
                <Text style={[styles.tagText, live.tagText, styles.tagTextSecondary, live.tagTextSecondary]}>
                  {exercise.compoundIsolation.charAt(0).toUpperCase() + exercise.compoundIsolation.slice(1)}
                </Text>
              </View>
            )}
            {difficultyLabel && (
              <View style={[styles.tag, live.tag, styles.tagSecondary, live.tagSecondary]}>
                <Text style={[styles.tagText, live.tagText, styles.tagTextSecondary, live.tagTextSecondary]}>{difficultyLabel}</Text>
              </View>
            )}
          </View>

          {secondaryMuscles.length > 0 && (
            <View style={styles.secMuscles}>
              <Text style={[styles.secMuscleLabel, live.secMuscleLabel]}>Also works</Text>
              {secondaryMuscles.map((m, i) => {
                const key = m.muscle || m;
                const label = MUSCLE_DISPLAY_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
                return (
                  <View key={i} style={[styles.tag, live.tag, styles.tagSecondary, live.tagSecondary]}>
                    <Text style={[styles.tagText, live.tagText, styles.tagTextSecondary, live.tagTextSecondary]}>{label}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* D107-2: the weight-entry convention, stated in one sentence for
              any exercise whose entered number is not simply the total load.
              Neutral copy - "assistance", never anything body-referencing. */}
          {(exercise.loadSemantics === 'per_hand' || exercise.loadSemantics === 'assisted' || exercise.loadSemantics === 'added_bodyweight') && (
            <Text style={[styles.secMuscleLabel, live.secMuscleLabel]}>
              {exercise.loadSemantics === 'per_hand'
                ? 'Weights are entered per hand, one dumbbell or kettlebell of the pair.'
                : exercise.loadSemantics === 'assisted'
                  ? 'The weight entered here is the assistance. Less assistance means a stronger set.'
                  : 'The weight entered here is what you add on top of your own bodyweight.'}
            </Text>
          )}

          {best1RM > 0 && (
            <View style={[styles.est1RM, live.est1RM]}>
              <Ionicons name="trophy-outline" size={16} color={t.colors.gold} />
              {/* D88: an estimate is never exact. One convention everywhere:
                  hedged and whole, matching the session rows below. */}
              <Text style={[styles.est1RMText, live.est1RMText]}>Estimated max: ~{kg(Math.round(best1RM), { units })}</Text>
              <InfoTooltip text="Your estimated max lift: the most weight you could lift for a single rep, calculated from the sets you have logged. It updates automatically as you get stronger." size={12} />
            </View>
          )}

          <View style={[styles.sfrRow, live.sfrRow]}>
            <View style={styles.sfrItem}>
              <Text style={[styles.sfrValue, live.sfrValue]}>{exercise.stimulusToFatigueRatio || 3}/5</Text>
              <View style={styles.sfrLabelRow}>
                <Text style={[styles.sfrLabel, live.sfrLabel]}>Quality</Text>
                <InfoTooltip text="Quality: how much growth this exercise produces relative to how tiring it is overall. 5/5 means you get a lot of growth for how tiring it is. 3/5 is moderate. 1/5 means it is very demanding for what you get back." size={11} />
              </View>
            </View>
            <View style={[styles.sfrDivider, live.sfrDivider]} />
            <View style={styles.sfrItem}>
              <Text style={[styles.sfrValue, live.sfrValue]}>{exercise.fatigueCost || 3}/5</Text>
              <View style={styles.sfrLabelRow}>
                <Text style={[styles.sfrLabel, live.sfrLabel]}>Fatigue</Text>
                <InfoTooltip text="How much fatigue this exercise creates on your whole body, not just the muscle it works. 5/5 = very demanding (deadlift). 1/5 = minimal fatigue. High-fatigue exercises need more recovery between sessions." size={11} />
              </View>
            </View>
            <View style={[styles.sfrDivider, live.sfrDivider]} />
            <View style={styles.sfrItem}>
              <Text style={[styles.sfrValue, live.sfrValue]}>{exercise.defaultRepMin || 6}-{exercise.defaultRepMax || 12}</Text>
              <Text style={[styles.sfrLabel, live.sfrLabel]}>Rep range</Text>
            </View>
          </View>
        </Card>
        </AnimatedEntrance>
        )}

        {/* Personal Record highlight card */}
        {prs.length > 0 && (() => {
          const pr1rm   = prs.find(p => p.record_type === '1rm_estimate');
          const prHeavy = prs.find(p => p.record_type === 'heaviest_weight');
          // D218 (F-14): an assistance machine's headline is the LEAST
          // assistance (D107-2: less is stronger), never an estimated max.
          const prAssist = prs.find(p => p.record_type === 'least_assistance');
          const prReps  = prs.find(p => p.record_type === 'most_reps');
          const displayPR = pr1rm || prHeavy || prAssist;
          if (!displayPR) return null;
          return (
            <Card tone="primary" style={styles.prHighlightCard}>
              <View style={styles.prHighlightHeader}>
                <Ionicons name="trophy" size={18} color={t.colors.primary} />
                <SectionLabel tone="muted">Personal records</SectionLabel>
                {/* D93 (Campaign 2, Phase 3): the records surfaces carry the
                    PR definition; the celebration toast stays clean. */}
                <InfoTooltip text={GLOSSARY.pr} size={12} />
              </View>
              {/* The headline record is the screen's hero number. It used to
                  sit as one of up to three flex:1 cells in the row below,
                  where a ~104dp cell caps the type at `title` (17px) before
                  "142.5 kg × 8" wraps -- so the one figure this whole screen
                  exists to report rendered at list size. It now takes its own
                  full-width line at `display`, which DESIGN_SYSTEM.md reserves
                  for exactly this ("the one hero number on a screen", one per
                  screen, and this screen had none). The supporting records
                  keep the compact row underneath, so the hierarchy reads
                  headline first, detail second. */}
              {displayPR && (
                <View style={styles.prHeroStat}>
                  {t.redesign ? (
                    // LOC-742 Step 6 (review items 3, 60, 61): the hero figure is a wrapping row of whole
                    // pieces ("100.5" then "kg"), grown with the text size and never shrunk to fit.
                    <DisplayFigure role="big" testID="pr-hero-figure">{kg(displayPR.value, { units, maxDp: 1, fallback: '-' })}</DisplayFigure>
                  ) : (
                    <Text style={[styles.prHeroValue, live.prHeroValue]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {kg(displayPR.value, { units, maxDp: 1, fallback: '-' })}
                    </Text>
                  )}
                  <Text style={[styles.prHighlightStatLabel, live.prHighlightStatLabel]}>
                    {displayPR.record_type === '1rm_estimate' ? 'Est. max'
                      : displayPR.record_type === 'least_assistance' ? 'Least assistance' : 'Heaviest weight'}
                  </Text>
                </View>
              )}
              <View style={styles.prHighlightRow}>
                {prHeavy && displayPR !== prHeavy && (
                  <View style={[styles.prHighlightStat, live.prHighlightStatBordered]}>
                    <Text style={[styles.prHighlightStatValue, live.prHighlightStatValue]}>
                      {kgByReps(prHeavy.value, prHeavy.reps, { units }) ? <SetLockup weight={prHeavy.value} reps={prHeavy.reps} units={units} style={[styles.prHighlightStatValue, live.prHighlightStatValue]} /> : '-'}
                    </Text>
                    <Text style={[styles.prHighlightStatLabel, live.prHighlightStatLabel]}>Heaviest weight</Text>
                  </View>
                )}
                {prReps && (
                  <View style={[styles.prHighlightStat, prHeavy && displayPR !== prHeavy ? styles.prHighlightStatBordered : null, live.prHighlightStatBordered]}>
                    {/* Review of D218 (NIT 13): on an assistance machine the
                        number is the help, so it says so; "50 kg × 12" read as
                        a load. */}
                    <Text style={[styles.prHighlightStatValue, live.prHighlightStatValue]}>
                      {kgByReps(prReps.value, prReps.reps, { units, assisted: detailSemantics === 'assisted' })
                        ? <SetLockup weight={prReps.value} reps={prReps.reps} units={units} assisted={detailSemantics === 'assisted'} style={[styles.prHighlightStatValue, live.prHighlightStatValue]} />
                        : '-'}
                    </Text>
                    <Text style={[styles.prHighlightStatLabel, live.prHighlightStatLabel]}>Most reps</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.prHighlightDate, live.prHighlightDate]}>
                Achieved {safeFormatDate(displayPR.achieved_date, 'MMM d yyyy')}
              </Text>
            </Card>
          );
        })()}

        {/* Congratulatory banner, shown briefly when goal is auto-detected as achieved */}
        {congratsBanner && (
          <Animated.View style={[styles.congratsBanner, live.congratsBanner, { opacity: congratsOpacity }]}>
            <Ionicons name="checkmark-circle" size={18} color={t.colors.primary} />
            <Text style={[styles.congratsText, live.congratsText]}>You have hit your target. Set a new one.</Text>
          </Animated.View>
        )}

        {/* Goal section. D218 (F-5, F-14): a target is an estimated max, so it
            is offered and shown only for an exercise that has one (weight and
            reps, not an assistance machine) and a real exercise row: a stand-in
            has none to hang a target on, and a distance or timed exercise or an
            assistance machine would read "- to 100kg, 100kg to go". */}
        {!goal && goalEligible && (
          <Button
            title="Set a target weight"
            icon="flag-outline"
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={openGoalSheet}
            style={styles.goalSetLink}
            accessibilityLabel="Set a target weight"
          />
        )}

        {goal && goalEligible && (
          <Card style={styles.goalCard}>
            <View style={styles.goalCardHeader}>
              <View style={styles.goalCardLeft}>
                <Ionicons name="flag" size={14} color={t.colors.primary} />
                <SectionLabel tone="muted">Target</SectionLabel>
              </View>
              <TouchableOpacity onPress={openGoalSheet} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Edit target">
                <Ionicons name="pencil-outline" size={14} color={t.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.goalWeightRow}>
              <View style={styles.goalWeightItem}>
                <Text style={[styles.goalWeightValue, live.goalWeightValue]}>{best1RM > 0 ? kg(best1RM, { units, maxDp: 1 }) : '-'}</Text>
                <Text style={[styles.goalWeightLabel, live.goalWeightLabel]}>Current est. max</Text>
              </View>
              <Ionicons name="arrow-forward" size={14} color={t.colors.textMuted} />
              <View style={styles.goalWeightItem}>
                <Text style={[styles.goalWeightValue, live.goalWeightValue, { color: t.colors.primary }]}>
                  {kg(goal.targetWeight, { units, fallback: '-' })}
                </Text>
                <Text style={[styles.goalWeightLabel, live.goalWeightLabel]}>
                  Target{goal.targetDate && safeDate(goal.targetDate) ? `${DOT_JOIN}by ${safeFormatDate(goal.targetDate, 'MMM yyyy')}` : ''}
                </Text>
              </View>
            </View>

            <View style={[styles.goalBarTrack, live.goalBarTrack]}>
              <View style={[styles.goalBarFill, live.goalBarFill, { width: `${Math.round(goalProgress * 100)}%` }]} />
            </View>

            <Text style={[
              styles.goalBarCaption,
              live.goalBarCaption,
              goalProgress >= 1 && { color: t.colors.primary },
            ]}>
              {goalProgress >= 1
                ? 'Goal reached.'
                : `${kg(goalKgToGo, { units, maxDp: 1, fallback: '-' })} to go`}
            </Text>
          </Card>
        )}

        {plateau && (
          <View style={[styles.plateauBanner, live.plateauBanner]}>
            <Ionicons name="analytics-outline" size={18} color={t.colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.plateauTitle, live.plateauTitle]}>Progress has stalled</Text>
              <Text style={[styles.plateauBody, live.plateauBody]}>{plateau.message}</Text>
            </View>
          </View>
        )}

        {/* Strength trend chart */}
        {allChartPoints.length >= 2 && (
          <View style={styles.chartSection}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Text style={[styles.chartLabel, live.chartLabel]}>Strength trend</Text>
              {/* T24/O20: plain-English gloss for the total-lifted lenses.
                  Not GLOSSARY.volume -- that entry describes the app's
                  OTHER "Volume" (weekly hard sets), a different concept. */}
              {LOAD_TOTAL_METRICS.has(shownMetric) && (
                <InfoTooltip
                  text={shownMetric === 'volume'
                    ? "Total weight moved: each set's weight times reps, added up."
                    : "Your single heaviest set that session: its weight times reps."}
                  size={11}
                />
              )}
            </View>
            {t.redesign ? (
              // LOC-742 Step 6 (review item 49): the time range is a selector with a
              // visible selected state (the Step 2 SegmentedControl), not a bar that
              // reads as progress. Same windows and keys, same handler; the labels are
              // the words the weight chart already uses (WEIGHT_WINDOWS), not "1M 3M 6M Y".
              <SegmentedControl
                options={TREND_WINDOWS.map(w => ({ label: WEIGHT_WINDOWS.find(x => x.key === w.key)?.label ?? w.label, value: w.key }))}
                value={chartWindowKey}
                onChange={selectChartWindow}
                accessibilityLabel="Strength trend window"
              />
            ) : (
              <WindowChips windows={TREND_WINDOWS} selectedKey={chartWindowKey} onSelect={selectChartWindow}
                accessibilityPrefix="strength trend window" />
            )}
            {!!chartTakeaway && <Text style={[styles.chartTakeaway, live.chartTakeaway]}>{chartTakeaway}</Text>}
            <View style={styles.chartToggle}>
              {chartMetrics.map(m => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.chartToggleBtn, live.chartToggleBtn, shownMetric === m.key && [styles.chartToggleBtnActive, live.chartToggleBtnActive]]}
                  onPress={() => selectChartMetric(m.key)}
                  accessibilityRole="button"
                  accessibilityLabel={m.label}
                  accessibilityState={{ selected: shownMetric === m.key }}
                >
                  <Text style={[styles.chartToggleBtnText, live.chartToggleBtnText, shownMetric === m.key && [styles.chartToggleBtnTextActive, live.chartToggleBtnTextActive]]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {windowedPoints.length >= 2 ? (
              <View style={[styles.chartContainer, live.chartContainer]}>
                <VolyumeChart
                  data={windowedPoints.map(d => ({ value: d[activeYKey] }))}
                  width={windowWidth - spacing.lg * 2 - spacing.md * 2}
                  height={96}
                  color={t.colors.primary}
                  thickness={2}
                  area
                  areaTopColor={t.colors.chartFill}
                  areaBottomColor={t.colors.chartFill}
                  curved
                  interactive
                  highlightIndices={prHighlightIndices}
                  accessibilityLabel={`${chartMetrics.find(m => m.key === shownMetric)?.label ?? 'Strength'} trend chart`}
                  formatTooltip={(i) => {
                    const p = windowedPoints[i];
                    if (!p) return null;
                    // T24/O20: volume/bestSetVolume are kg totals that can
                    // run into five figures, so they get the unit AND an
                    // en-GB thousands separator, same as the
                    // LiftProgressScreen headline for the equivalent lens.
                    const raw = p[activeYKey];
                    const showsLoad = activeMetricIsWeight || LOAD_TOTAL_METRICS.has(shownMetric);
                    const title = showsLoad ? kg(Math.round(raw), { units }) : `${Math.round(raw)}`;
                    return {
                      title,
                      sub: p.date ? safeFormatDate(p.date, 'MMM d', '') : '',
                    };
                  }}
                />
              </View>
            ) : (
              <Text style={[styles.chartEmptyHint, live.chartEmptyHint]}>Not enough data in this window yet.</Text>
            )}
            {shownMetric === 'e1rm' && (
              <Text style={[styles.e1rmNote, live.e1rmNote]}>
                Estimated from your top set using standard strength formulas. Best for rep ranges 2 to 10.
              </Text>
            )}
          </View>
        )}

        {/* History */}
        {history.length > 0 && (
          <View style={styles.section}>
            <SectionLabel>History (last {history.length} sessions)</SectionLabel>
            {history.map((sessionSets, i) => {
              const firstSet = sessionSets[0];
              // EL-7: ballistic sets never estimate a one-rep max. D218 (F-14):
              // nor does any row isEstimatedMaxRow refuses (warm-up, myo-reps,
              // rest-pause, a distance or duration set, an assistance machine),
              // the rows the records card and the overview read.
              const e1rmSets = sessionSets.filter(s => !isBallisticEvidenceRow(s));
              const estSets = e1rmSets.filter(s => isEstimatedMaxRow(s, detailType, detailSemantics));
              const sessionEst1RM = estSets.length ? Math.max(...estSets.map(s => calculate1RM(s.weight || 0, s.actualReps || 0))) : 0;
              return (
                <Card radius="md" style={styles.historyCard} key={i}>
                  <Text style={[styles.historyDate, live.historyDate]}>{safeFormatDate(firstSet.createdAt, 'MMM d')}</Text>
                  <View style={styles.historySets}>
                    {sessionSets.map((s, j) => (
                      <Text key={j} style={[styles.historySetText, live.historySetText]}>
                        <SetLockup weight={s.weight} reps={s.actualReps} units={units} style={[styles.historySetText, live.historySetText]} />
                        {s.set_type === 'warmup' || s.setType === 'warmup' ? ', Warm-up' : ''}
                        {s.set_type === 'dropset' || s.setType === 'dropset' ? ', Drop set' : ''}
                        {/* EL-7: truthful label only, same mechanism as warm-up/drop-set above. */}
                        {(s.evidenceClass ?? s.evidence_class) === 'circuit_ballistic' ? ', Circuit, Ballistic'
                          : (s.evidenceClass ?? s.evidence_class) === 'circuit' ? ', Circuit'
                          : (s.evidenceClass ?? s.evidence_class) === 'ballistic' ? ', Ballistic' : ''}
                      </Text>
                    ))}
                  </View>
                  {sessionEst1RM > 0 && (
                    <Text style={[styles.historyEst, live.historyEst]}>Est. max: ~{kg(sessionEst1RM, { units, maxDp: 0 })}</Text>
                  )}
                </Card>
              );
            })}
          </View>
        )}

        {/* History empty state */}
        {history.length === 0 && exercise && (
          <EmptyState
            compact
            icon="time-outline"
            title="You have not logged this exercise yet"
            text="Add it to a session to start tracking your progress."
            actionLabel="Start workout"
            onAction={() => navigateCrossTab(navigation, 'HomeTab', 'BuildWorkout')}
            actionAccessibilityLabel="Start a workout"
          />
        )}

        {/* PRs */}
        {prs.length > 0 && (
          <View style={styles.section}>
            {/* D88: was "All-time bests" beside a "Personal records" card on
                the same screen, for one list. One name. D93 (Phase 3): both
                records sections carry the same PR definition. */}
            <View style={styles.prListHeader}>
              <SectionLabel>Personal records</SectionLabel>
              <InfoTooltip text={GLOSSARY.pr} size={12} />
            </View>
            {prs.slice(0, 5).map((pr) => (
              // LOC-742 Step 6 (no clipping at 2.0x): with the redesign on the date drops under the record
              // when the row is too narrow for both, instead of squeezing "100.5kg" past its box.
              <Card radius="md" style={[styles.prRow, t.redesign && styles.prRowWrap, !t.redesign && prRowStacked && styles.prRowStacked]} key={pr.id}>
                <Ionicons
                  name={pr.record_type === '1rm_estimate' ? 'trophy-outline' :
                   pr.record_type === 'heaviest_weight' || pr.record_type === 'least_assistance' ? 'barbell-outline' : 'repeat-outline'}
                  size={22}
                  color={t.colors.gold}
                />
                <View style={[styles.prInfo, t.redesign && styles.prInfoWrap, !t.redesign && prRowStacked && styles.prInfoStacked]}>
                  <Text style={[styles.prLabel, live.prLabel]}>
                    {pr.record_type === '1rm_estimate' ? 'Est. max' :
                     pr.record_type === 'heaviest_weight' ? 'Heaviest weight' :
                     pr.record_type === 'least_assistance' ? 'Least assistance' : 'Most reps'}
                  </Text>
                  <Text style={[styles.prValue, live.prValue]}>
                    {pr.record_type === '1rm_estimate' ? kg(pr.value, { units, maxDp: 1, fallback: '-' }) :
                     pr.record_type === 'most_reps' && detailSemantics === 'assisted'
                       ? prSetWithReps(pr, { units, assisted: true })
                       : prSetWithReps(pr, { units })}
                  </Text>
                </View>
                <Text style={[styles.prDate, live.prDate]}>{safeFormatDate(pr.achieved_date, 'MMM d yyyy')}</Text>
              </Card>
            ))}
          </View>
        )}

        {/* Similar exercises, horizontal scroll of small cards */}
        {substitutes.length > 0 && (
          <View style={styles.section}>
            <SectionLabel>Similar exercises</SectionLabel>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subScrollContent}
            >
              {substitutes.map(({ exercise: sub }) => {
                const subPrimary = MUSCLE_DISPLAY_NAMES[(sub.primaryMuscle || '').toLowerCase()] || sub.primaryMuscle;
                return (
                  <Card
                    key={sub.id}
                    // Origin-aware hero zoom (D31): pushing to the substitute's
                    // own detail grows it from this small card's measured rect;
                    // a null rect falls back to the app's centre zoom.
                    onPressWithLayout={(rect) => navigation.push('ExerciseDetail', { exerciseId: sub.id, exerciseName: sub.name, __heroOrigin: rect || undefined })}
                    surface="surface2"
                    radius="md"
                    padding="md"
                    style={styles.subCard}
                    accessibilityLabel={`View ${sub.name}`}
                  >
                    <Text style={[styles.subCardName, live.subCardName]} numberOfLines={2}>{sub.name}</Text>
                    <View style={styles.subCardFooter}>
                      {sub.equipment ? (
                        <Ionicons name="barbell-outline" size={11} color={t.colors.textMuted} />
                      ) : null}
                      <Text style={[styles.subCardEquipment, live.subCardEquipment]} numberOfLines={1}>
                        {sub.equipment || subPrimary || ''}
                      </Text>
                    </View>
                  </Card>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* D151: structured instructions from the corpus, the same three
            fields the active-workout sheet shows (Setup / Execution / Watch)
            so the two surfaces never disagree. A custom exercise (no corpus
            row) keeps the numbered-steps rendering of its own notes. The
            separate amber "cue" card is gone: it repeated this text. */}
        {(() => {
          const instructions = instructionsFor(exercise);
          if (instructions) {
            const blocks = [
              ['Setup', instructions.setup],
              ['Execution', instructions.execution],
              instructions.watch ? ['Watch', instructions.watch] : null,
            ].filter(Boolean);
            return (
              <View style={styles.section}>
                <SectionLabel>How to do it</SectionLabel>
                <Card radius="md" style={styles.notesCard}>
                  {blocks.map(([label, text], i) => (
                    <View key={label} style={i > 0 ? styles.stepRowSpaced : null}>
                      <Text style={[styles.adaptedLabel, live.adaptedLabel]} accessibilityRole="header">{label}</Text>
                      <Text style={[styles.stepText, live.stepText]}>{text}</Text>
                    </View>
                  ))}
                </Card>
              </View>
            );
          }
          const instructionText = formTip ?? exercise.notes;
          if (!instructionText) return null;
          const steps = splitInstructionSteps(instructionText);
          return (
            <View style={styles.section}>
              <SectionLabel>How to do it</SectionLabel>
              <Card radius="md" style={styles.notesCard}>
                {steps.length >= 2 ? (
                  steps.map((step, i) => (
                    <View key={i} style={[styles.stepRow, i > 0 && styles.stepRowSpaced]}>
                      <View style={[styles.stepNumber, live.stepNumber]}>
                        <Text style={[styles.stepNumberText, live.stepNumberText]}>{i + 1}</Text>
                      </View>
                      <Text style={[styles.stepText, live.stepText]}>{step}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.notesText, live.notesText]}>{instructionText}</Text>
                )}
              </Card>
            </View>
          );
        })()}

        {/* Gap-closure Phase G (order section 23; GC-D9): adapted setup
            guidance where the setup materially differs for a way of
            training. Setup and accessibility content only - never
            technique coaching, never clinical. Plain text, screen-reader
            first-class. */}
        {adaptedLines.length > 0 && (
          <View style={styles.section}>
            <SectionLabel>Ways to set this up</SectionLabel>
            <Card radius="md" style={styles.notesCard}>
              {adaptedLines.map((line, i) => (
                <View key={line.context} style={i > 0 ? styles.stepRowSpaced : null}>
                  <Text
                    style={[styles.adaptedLabel, live.adaptedLabel]}
                    accessibilityRole="header"
                  >
                    {line.label}
                  </Text>
                  <Text style={[styles.notesText, live.notesText]}>{line.text}</Text>
                </View>
              ))}
            </Card>
          </View>
        )}

        {/* EL-18: delete is only ever reachable for a CUSTOM exercise, from
            its own detail screen - never for a canonical/built-in row. */}
        {exercise?.isCustom ? (
          <View style={styles.section}>
            <Button
              title="Delete exercise"
              variant="destructive"
              icon="trash-outline"
              onPress={handleDeleteExercise}
              loading={deletingExercise}
              disabled={deletingExercise}
              accessibilityLabel={`Delete ${exercise.name}`}
            />
          </View>
        ) : null}
      </ScrollView>

      {/* Goal-setting bottom sheet.
          D36a (item 17 modal tails, 2026-07-10): migrated off a hand-rolled
          Modal onto the shared BottomSheet chrome, same choice as item 4
          (RoutineDetail's edit-exercise modal) rather than a bare inset
          patch -- this modal is the same content class (bottom-anchored
          form, several TextFields), so the same product-consistency and
          gesture-dismiss gains apply, and it fixes the genuine inset bug
          (modalSheet had no safe-area padding) in the same motion.
          `keyboardAvoiding` replaces the KeyboardAvoidingView wrapper;
          BottomSheet's own keyboardBehavior handles the lift and TextField
          already swaps to BottomSheetTextInput inside a sheet. */}
      <BottomSheet
        visible={goalModalVisible}
        onClose={() => setGoalModalVisible(false)}
        keyboardAvoiding
        accessibilityLabel={goal ? 'Edit target' : 'Set a target weight'}
      >
            <Text style={[styles.modalTitle, live.modalTitle]}>{goal ? 'Edit target' : 'Set a target weight'}</Text>
            <Text style={[styles.modalSubtitle, live.modalSubtitle]}>
              Based on your estimated max. Progress will be shown each time you open this exercise.
            </Text>

            <TextField
              label={`Target weight (${units})`}
              fieldStyle={styles.weightField}
              inputStyle={[styles.weightInput, live.weightInput]}
              value={goalWeightInput}
              onChangeText={setGoalWeightInput}
              keyboardType="decimal-pad"
              placeholder={`e.g. 100`}
              placeholderTextColor={t.colors.textMuted}
              accessibilityLabel={`Target weight in ${units}`}
            />

            <TextField
              label="Target date (optional)"
              fieldStyle={styles.dateField}
              inputStyle={[styles.dateInput, live.dateInput]}
              value={goalDateInput}
              onChangeText={setGoalDateInput}
              placeholder="e.g. Dec 2025"
              placeholderTextColor={t.colors.textMuted}
              returnKeyType="done"
              autoCapitalize="words"
              accessibilityLabel="Target date, optional"
            />

            <Button
              title="Save goal"
              style={styles.saveGoalBtn}
              textStyle={[styles.saveGoalBtnText, live.saveGoalBtnText]}
              onPress={handleSaveGoal}
              disabled={goalSaving || !goalWeightInput}
              loading={goalSaving}
              accessibilityLabel="Save goal"
              accessibilityState={{ disabled: goalSaving || !goalWeightInput }}
            />

            {goal && (
              <Button
                title="Remove goal"
                icon="trash-outline"
                variant="outline"
                size="sm"
                fullWidth={false}
                onPress={handleRemoveGoal}
                style={styles.removeGoalLink}
                accessibilityLabel="Remove goal"
              />
            )}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  overviewCard: {
    gap: spacing.md,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  tagText: { ...type.label, color: colors.primary },
  tagSecondary: { backgroundColor: colors.surface2 },
  tagTextSecondary: { color: colors.textSecondary },
  secMuscles: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  secMuscleLabel: { ...type.label, color: colors.textMuted },
  est1RM: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: withAlpha(colors.gold, 0.082),
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  est1RMText: { ...type.bodyStrong, color: colors.gold },
  sfrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  sfrItem: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  sfrValue: { ...type.num('title'), color: colors.textPrimary },
  sfrLabel: { ...type.caption, color: colors.textMuted },
  sfrLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  sfrDivider: { width: 1, height: 36, backgroundColor: colors.border },
  chartSection: { gap: spacing.sm },
  chartTakeaway: { ...type.bodySm, color: colors.textSecondary },
  chartEmptyHint: { ...type.caption, color: colors.textMuted, fontStyle: 'italic', paddingVertical: spacing.md },
  chartLabel: {
    ...type.captionStrong,
    color: colors.textMuted,
  },
  chartToggle: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignSelf: 'flex-start' },
  loadErrorWrap: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  loadErrorCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadErrorIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(colors.warning, 0.12),
    marginBottom: spacing.xs,
  },
  loadErrorTitle: { ...type.title, color: colors.textPrimary, textAlign: 'center' },
  loadErrorText: { ...type.bodySm, color: colors.textSecondary, textAlign: 'center' },
  loadErrorButton: { marginTop: spacing.md, alignSelf: 'stretch' },
  chartToggleBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chartToggleBtnActive: { backgroundColor: colors.primaryBg, borderColor: colors.primary },
  chartToggleBtnText: { fontSize: fontSize.xs, color: colors.textSecondary, fontFamily: fontFamily.medium, fontWeight: fontWeight.medium },
  chartToggleBtnTextActive: { color: colors.primary },
  e1rmNote: { ...type.caption, color: colors.textMuted, marginTop: spacing.xs, fontStyle: 'italic' },
  chartContainer: {
    height: 120,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  section: { gap: spacing.md },
  historyCard: {
    gap: spacing.sm,
  },
  historyDate: { fontSize: fontSize.sm, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary },
  historySets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  historySetText: { fontSize: fontSize.sm, color: colors.textSecondary },
  historyEst: { ...type.num('caption'), color: colors.textMuted },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  prRowStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  prInfo: { flex: 1 },
  prRowWrap: { flexWrap: 'wrap' },
  prInfoWrap: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  // Legacy look, 1.3x text and up: the column has no height to share out, so the info block sizes to its content and takes the full width.
  prInfoStacked: { flex: 0, alignSelf: 'stretch' },
  prLabel: { fontSize: fontSize.sm, color: colors.textMuted },
  prValue: { ...type.num('bodyStrong'), color: colors.textPrimary },
  prDate: { ...type.num('caption'), color: colors.textMuted },
  // Similar exercises, horizontal scroll cards
  subScrollContent: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  subCard: {
    width: 140,
    height: 72,
    justifyContent: 'space-between',
  },
  subCardName: {
    fontSize: fontSize.sm,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    lineHeight: 17,
  },
  subCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  subCardEquipment: {
    ...type.caption,
    color: colors.textMuted,
    flex: 1,
  },
  // PR highlight card
  prHighlightCard: {
    gap: spacing.sm,
  },
  prHighlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  prListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  prHighlightRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  prHighlightStat: {
    flex: 1,
    gap: spacing.xxs,
  },
  prHighlightStatBordered: {
    paddingLeft: spacing.md,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  // The hero record: full width, so it is not capped by a flex:1 cell.
  prHeroStat: { gap: spacing.xxs, marginBottom: spacing.sm },
  prHeroValue: {
    ...type.num('display'),
    color: colors.primary,
  },
  prHighlightStatValue: {
    ...type.num('title'),
    color: colors.primary,
  },
  prHighlightStatLabel: {
    ...type.caption,
    color: colors.textMuted,
  },
  prHighlightDate: {
    ...type.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  notesCard: {},
  notesText: { ...type.bodySm, color: colors.textSecondary },
  adaptedLabel: { ...type.captionStrong, color: colors.textPrimary, marginBottom: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  stepRowSpaced: { marginTop: spacing.md },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.hair,
  },
  stepNumberText: { fontSize: fontSize.xs, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.primary },
  stepText: { ...type.bodySm, flex: 1, color: colors.textSecondary },
  plateauBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  plateauTitle: {
    ...type.label,
    color: colors.warning,
    marginBottom: spacing.xxs,
  },
  plateauBody: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  // Goal section
  goalSetLink: {
    alignSelf: 'flex-start',
  },
  goalCard: {
    gap: spacing.sm,
  },
  goalCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  goalWeightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  goalWeightItem: {
    flex: 1,
    gap: spacing.xxs,
  },
  goalWeightValue: {
    ...type.num('title'),
    color: colors.textPrimary,
  },
  goalWeightLabel: {
    ...type.caption,
    color: colors.textMuted,
  },
  goalBarTrack: {
    height: 6,
    backgroundColor: colors.surface2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  goalBarFill: {
    height: 6,
    backgroundColor: colors.primaryFill,
    borderRadius: radius.sm,
  },
  goalBarCaption: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
  },
  // Congrats banner
  congratsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.251),
  },
  congratsText: {
    ...type.label,
    flex: 1,
    color: colors.primary,
  },
  // Goal modal. BottomSheet supplies the backdrop, panel chrome and drag
  // handle now (D36a migration) -- only the content-level styles remain.
  modalTitle: {
    ...type.title,
    color: colors.textPrimary,
  },
  modalSubtitle: {
    ...type.bodySm,
    color: colors.textMuted,
  },
  weightField: {
    borderRadius: radius.md,
  },
  weightInput: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.xxl,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    textAlign: 'center',
  },
  dateField: {
    borderRadius: radius.md,
  },
  dateInput: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
  },
  saveGoalBtn: {
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  saveGoalBtnText: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  removeGoalLink: {
    alignSelf: 'center',
  },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/width/height/overflow/borderWidth, no token) are
// correctly omitted -- there is nothing to unfreeze for them. Same pattern
// as AddCustomFoodScreen.js's buildLiveStyles (batch D).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    tag: { backgroundColor: t.colors.primaryBg },
    tagText: { ...t.type.label, color: t.colors.primary },
    tagSecondary: { backgroundColor: t.colors.surface2 },
    tagTextSecondary: { color: t.colors.textSecondary },
    secMuscleLabel: { ...t.type.label, color: t.colors.textMuted },
    est1RM: { backgroundColor: withAlpha(t.colors.gold, 0.082) },
    est1RMText: { ...t.type.bodyStrong, color: t.colors.gold },
    sfrRow: { borderTopColor: t.colors.borderSubtle },
    sfrValue: { ...t.type.num('title'), color: t.colors.textPrimary },
    sfrLabel: { ...t.type.caption, color: t.colors.textMuted },
    sfrDivider: { backgroundColor: t.colors.border },
    chartTakeaway: { ...t.type.bodySm, color: t.colors.textSecondary },
    chartEmptyHint: { ...t.type.caption, color: t.colors.textMuted },
    chartLabel: { ...t.type.captionStrong, color: t.colors.textMuted },
    loadErrorIcon: { backgroundColor: withAlpha(t.colors.warning, 0.12) },
    loadErrorTitle: { ...t.type.title, color: t.colors.textPrimary },
    loadErrorText: { ...t.type.bodySm, color: t.colors.textSecondary },
    chartToggleBtn: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    chartToggleBtnActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    chartToggleBtnText: { fontSize: t.fontSize.xs, color: t.colors.textSecondary },
    chartToggleBtnTextActive: { color: t.colors.primary },
    e1rmNote: { ...t.type.caption, color: t.colors.textMuted },
    chartContainer: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    historyDate: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    historySetText: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    historyEst: { ...t.type.num('caption'), color: t.colors.textMuted },
    prLabel: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    prValue: { ...t.type.num('bodyStrong'), color: t.colors.textPrimary },
    prDate: { ...t.type.num('caption'), color: t.colors.textMuted },
    subCardName: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    subCardEquipment: { ...t.type.caption, color: t.colors.textMuted },
    prHighlightStatBordered: { borderLeftColor: t.colors.border },
    prHeroValue: { ...t.type.num('display'), color: t.colors.primary },
    prHighlightStatValue: { ...t.type.num('title'), color: t.colors.primary },
    prHighlightStatLabel: { ...t.type.caption, color: t.colors.textMuted },
    prHighlightDate: { ...t.type.caption, color: t.colors.textMuted },
    notesText: { ...t.type.bodySm, color: t.colors.textSecondary },
    adaptedLabel: { ...t.type.captionStrong, color: t.colors.textPrimary },
    stepNumber: { backgroundColor: t.colors.primaryBg },
    stepNumberText: { fontSize: t.fontSize.xs, color: t.colors.primary },
    stepText: { ...t.type.bodySm, color: t.colors.textSecondary },
    plateauBanner: { backgroundColor: t.colors.warningBg },
    plateauTitle: { ...t.type.label, color: t.colors.warning },
    plateauBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    goalWeightValue: { ...t.type.num('title'), color: t.colors.textPrimary },
    goalWeightLabel: { ...t.type.caption, color: t.colors.textMuted },
    goalBarTrack: { backgroundColor: t.colors.surface2 },
    goalBarFill: { backgroundColor: t.colors.primaryFill },
    goalBarCaption: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    congratsBanner: { backgroundColor: t.colors.primaryBg, borderColor: withAlpha(t.colors.primary, 0.251) },
    congratsText: { ...t.type.label, color: t.colors.primary },
    modalTitle: { ...t.type.title, color: t.colors.textPrimary },
    modalSubtitle: { ...t.type.bodySm, color: t.colors.textMuted },
    weightInput: { fontSize: t.fontSize.xxl },
    dateInput: { fontSize: t.fontSize.md },
    saveGoalBtnText: { ...t.type.bodyStrong, color: t.colors.textPrimary },
  };
}
