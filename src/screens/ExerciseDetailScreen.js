import { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, StyleSheet, Animated,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { safeDate, safeFormatDate, finiteOr } from '../lib/safeFormat';
import VolyumeChart from '../components/VolyumeChart';
import SegmentedControl from '../components/SegmentedControl';
import DisplayFigure from '../components/DisplayFigure';
import {
  TREND_WINDOWS, WEIGHT_WINDOWS, DEFAULT_WINDOW_KEY, windowByKey, filterByWindow,
  pickInitialWindowKey, e1rmTakeaway,
} from '../lib/chartWindows';
import { track } from '../lib/engineTelemetry';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { redesignTokens, motion } from '../styles/theme';
import { designRole } from '../styles/designRole';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import Page, { usePageSide } from '../components/Page';
import ScreenHeader from '../components/ScreenHeader';
import Button from '../components/Button';
import Chip from '../components/Chip';
import Icon from '../components/Icon';
import Press from '../components/Press';
import Type from '../components/Type';
import EmptyState from '../components/EmptyState';
import TextField from '../components/TextField';
import SectionLabel from '../components/SectionLabel';
import { SkeletonPage, AttentionLine } from '../components/States';
import { StatPair, DetailRow, FactRow, Disclosure, RowPanel } from '../components/exercise/DetailParts';
import {
  detailDate, lockupSet, plateauTitle, scoreWords, sentenceCase, chartYTicks, chartSeries,
} from '../components/exercise/detailFormat';
import { GLOSSARY } from '../lib/coachGlossary';
import {
  getExerciseById, getCompletedSetHistoryForExercise, getAllExercises, getExerciseLookup,
  getExerciseGoal, saveExerciseGoal, markGoalAchieved, deleteExerciseGoal,
  deleteExercise, getRoutinesReferencingExercise, getActivePlan, getProgrammePlanFacts,
  getRecordsResets, exerciseIdsFor,
} from '../lib/database';
import { recordsFloor } from '../lib/recordsResets';
import { buildExerciseHistory } from '../lib/exerciseHistory';
import { authoredSwapOptions, authoredPlanState } from '../lib/library/authored';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { calculate1RM, detectPlateau, detectPR, loadMultiplierFor, isEstimatedMaxRow, isTrendEligibleRow, muscleDisplayName } from '../lib/algorithms';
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
import { kg, unitLabel } from '../lib/format';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { gymUnitFor, kgToEntryText, entryTextToStoredKg } from '../lib/gymLoad';
import { formatCount, formatRange } from '../lib/displayFormat';
import { summariseExerciseSets } from '../lib/sessionSetFormat';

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
  { key: 'e1rm', label: 'Estimated max' },
  { key: 'heaviest', label: 'Max weight' },
  { key: 'reps', label: 'Total reps' },
  { key: 'volume', label: 'Total lifted' },
  // F-242: was "Best-set lifted", an orphan of a name.
  { key: 'bestSetVolume', label: 'Top set lifted' },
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
  const { width: windowWidth } = useWindowDimensions();
  const pageSide = usePageSide();
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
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
  // "About this exercise" is closed until asked for (F-236).
  const [aboutOpen, setAboutOpen] = useState(false);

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
      const plateauResult = detectPlateau(sessionArrays, ex?.defaultRepMin ?? 6, ex?.defaultRepMax ?? 12, { loadSemantics: loadSemanticsOf(ex) });
      // Register D227 lane B (spec E2): an exercise of an AUTHORED plan is
      // judged by the plan's own stall rule and offered only its listed
      // substitutions; no rep-range change is suggested on that plan.
      // eslint-disable-next-line global-require
      const authoredStall = await require('../lib/library/authoredCoachIO')
        .loadAuthoredStallForExercise(user?.id, exerciseId).catch(() => undefined);
      if (authoredStall !== undefined) setPlateau(authoredStall ? { message: authoredStall.message } : null);
      else setPlateau(plateauResult.plateau ? plateauResult : null);

      // Personal records: ONE records system (LOC-960 piece 2, plan D2/D10). The figures come from
      // buildExerciseHistory (exerciseHistory.js), the same function the workout's exercise detail, the
      // card's Estimated 1RM and the PR check read, so this card can never disagree with them. Its
      // eligibility is the record system's own (D218 F-14, kept): no warm-up, myo-rep, rest-pause or
      // explosive row, no failed or deleted set, no distance or duration set, no assistance machine's
      // estimated max, a real load and real reps. A records reset (recordsResets.js) moves the floor:
      // only sets since it count; the history and the chart are not filtered.
      const exType = ex.exerciseType ?? ex.exercise_type ?? 'weight_reps';
      const exSemantics = ex.loadSemantics ?? ex.load_semantics ?? 'total';
      const repsAndWeight = exType === 'weight_reps' || exType === 'weighted_bodyweight';
      let computedBest1RM = 0;
      const computedPRs = [];
      if (repsAndWeight) {
        let floorMs = 0;
        try {
          floorMs = recordsFloor(await getRecordsResets(user.id), exerciseIdsFor(exerciseId));
        } catch (e) { logError('ExerciseDetail.recordsFloor', e, { exerciseId }); }
        const built = buildExerciseHistory({ sets: mySets, kind: 'weight_reps', loadSemantics: exSemantics, floorMs });
        const life = built.records.lifetime;
        const topReps = built.repRecords.lifetime[built.repRecords.lifetime.length - 1] ?? null;
        if (exSemantics === 'assisted') {
          // An assistance machine (D107-2): the number entered is the help, so less is stronger and there
          // is no estimated max or heaviest weight. The card shows the LEAST assistance and the most reps.
          if (life.leastAssistance) computedPRs.push({ id: 'pr_assist', record_type: 'least_assistance', value: life.leastAssistance.weight, reps: life.leastAssistance.reps, achieved_date: life.leastAssistance.at });
          if (life.mostRepsInSet) computedPRs.push({ id: 'pr_reps', record_type: 'most_reps', value: life.mostRepsInSet.weight, reps: life.mostRepsInSet.reps, achieved_date: life.mostRepsInSet.at });
        } else {
          if (life.bestEstimatedMax) {
            computedBest1RM = life.bestEstimatedMax.value;
            computedPRs.push({ id: 'pr_1rm', record_type: '1rm_estimate', value: life.bestEstimatedMax.value, reps: life.bestEstimatedMax.reps, achieved_date: life.bestEstimatedMax.at, weight: life.bestEstimatedMax.weight });
          }
          if (life.heaviest) computedPRs.push({ id: 'pr_heavy', record_type: 'heaviest_weight', value: life.heaviest.weight, reps: life.heaviest.reps, achieved_date: life.heaviest.at });
          if (topReps && !(life.heaviest && topReps.weight === life.heaviest.weight && topReps.reps === life.heaviest.reps)) {
            computedPRs.push({ id: 'pr_reps', record_type: 'most_reps', value: topReps.weight, reps: topReps.reps, achieved_date: topReps.createdAt });
          }
        }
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
      setGoalWeightInput(kgToEntryText(goal.targetWeight, gymUnitFor(units)));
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
    // Typed in the gym unit, stored in kilograms (F-174).
    const typed = parseDecimalInput(goalWeightInput);
    const unit = gymUnitFor(units);
    const w = unit === 'kg' ? typed : entryTextToStoredKg(goalWeightInput, unit, goal?.targetWeight);
    if (!w || !(w > 0)) return;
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
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <Page header={<ScreenHeader variant="stack" title="Exercise" onBack={() => navigation.goBack()} />}>
          <View style={styles.loadErrorWrap} accessibilityLiveRegion="polite">
            <EmptyState
              title="Could not load exercise details"
              text="Could not load this on your device. Try again. Your workout history has not been changed."
              actionLabel="Try again"
              onAction={() => loadData()}
              actionAccessibilityLabel="Try loading exercise details again"
              busy={loadingExercise}
            />
          </View>
        </Page>
      </SafeAreaView>
    );
  }

  if (!exercise) {
    // Content-shaped skeleton during the initial DB load, instead of a bare
    // spinner, so it reads as the screen filling in rather than stalling.
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <Page header={<ScreenHeader variant="stack" title="Exercise" onBack={() => navigation.goBack()} />}>
          <SkeletonPage />
        </Page>
      </SafeAreaView>
    );
  }

  const formTip = formTipFor(exercise);
  const adaptedLines = adaptedSetupFor(exercise);
  const primaryMuscle = exercise.primaryMuscle ? muscleDisplayName(String(exercise.primaryMuscle).toLowerCase()) : exercise.primaryMuscle;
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

  // LOC-868 (F-236): the lift's own numbers lead. The best set is the set that
  // gave the estimated max (the one the lifts list calls the best set); an
  // assistance machine's is its least assistance. Every figure below is
  // written once, in one place.
  const bestSetPR = prs.find((p) => p.record_type === '1rm_estimate')
    ?? prs.find((p) => p.record_type === 'least_assistance');
  const bestSetText = bestSetPR
    ? lockupSet(
      { weight: bestSetPR.weight ?? bestSetPR.value, reps: bestSetPR.reps },
      { units, exerciseType: detailType, assisted: bestSetPR.record_type === 'least_assistance' },
    )
    : '';
  const aboutFacts = [
    ['Main muscle', primaryMuscle ? sentenceCase(primaryMuscle) : ''],
    ['Also works', secondaryMuscles.map((m) => {
      const key = m.muscle || m;
      return sentenceCase(muscleDisplayName(key));
    }).join(', ')],
    ['Region', subregionLabel ? sentenceCase(subregionLabel) : ''],
    ['Equipment', equipmentLabel ? sentenceCase(equipmentLabel) : ''],
    ['Type', exercise.compoundIsolation ? sentenceCase(exercise.compoundIsolation) : ''],
    ['Level', difficultyLabel ? sentenceCase(difficultyLabel) : ''],
  ].filter(([, v]) => v);
  const loadNote = exercise.loadSemantics === 'per_hand'
    ? 'Weights are entered per hand, one dumbbell or kettlebell of the pair.'
    : exercise.loadSemantics === 'assisted'
      ? 'The weight entered here is the assistance. Less assistance means a stronger set.'
      : exercise.loadSemantics === 'added_bodyweight'
        ? 'The weight entered here is what you add on top of your own bodyweight.'
        : '';
  const chartData = chartSeries(windowedPoints, activeYKey);
  const chartTicks = chartYTicks(chartData.map((d) => d.value));
  const chartMetricLabel = chartMetrics.find(m => m.key === shownMetric)?.label ?? 'Strength';

  function openSession(workoutId) {
    // F-224: a history row opens that session's summary. The summary reads the
    // rest of the session from the id alone.
    navigation.navigate('WorkoutSummary', { workoutId, readOnly: true });
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <Page header={<ScreenHeader variant="stack" title={exercise.name} onBack={() => navigation.goBack()} />}>
        {/* A stand-in (D218, F-5: sets logged on an exercise the library
            cannot resolve) has no muscle, equipment or ratings to show, so it
            carries one muted line saying why instead of invented placeholders. */}
        {exercise.unresolved ? (
          <Type role="detail" tone="muted">
            This exercise is not in your library on this device. Its logged sets are shown here.
          </Type>
        ) : null}

        {/* Congratulatory banner, shown briefly when goal is auto-detected as achieved */}
        {congratsBanner && (
          <Animated.View style={[styles.congratsBanner, { backgroundColor: t.colors.surface, opacity: congratsOpacity }]}>
            <Icon name="check" role="row" color={t.colors.textPrimary} />
            <Type role="label" style={styles.congratsText}>You have hit your target. Set a new one.</Type>
          </Animated.View>
        )}

        {/* The lift's own numbers first (F-236): the best set, the one
            estimated-max line, and two stats. */}
        {bestSetText ? (
          <View>
            <SectionLabel>Best set</SectionLabel>
            <DisplayFigure role="big" testID="pr-hero-figure" style={styles.heroFigure}>{bestSetText}</DisplayFigure>
            {best1RM > 0 ? (
              <View style={styles.estLine}>
                <Type role="sub" tone="muted" style={styles.estText}>{`Estimated one-rep max ${kg(best1RM, { units, maxDp: 1 })}`}</Type>
                {/* D88: an estimate is never exact; the word says so. */}
                <InfoTooltip text="Your estimated max lift: the most weight you could lift for a single rep, calculated from the sets you have logged. It updates automatically as you get stronger." />
              </View>
            ) : null}
          </View>
        ) : null}

        {allSessions.length > 0 ? (
          <View style={styles.section}>
            <StatPair
              items={[
                ...(bestSetText ? [{ value: bestSetText, label: 'Best set', testID: 'stat-best-set' }] : []),
                { value: formatCount(allSessions.length), label: 'Times logged', testID: 'stat-times-logged' },
              ]}
            />
          </View>
        ) : null}

        {/* F-241: the title says how long, never "stalled"; the body copy is the
            engine's own. */}
        {plateau ? (
          <View style={styles.section}>
            <AttentionLine>{plateau.message ? `${plateauTitle(plateau)}. ${plateau.message}` : plateauTitle(plateau)}</AttentionLine>
          </View>
        ) : null}

        {/* History: the last sessions' sets, above the chart (F-230); each row opens that session (F-224). */}
        {history.length > 0 && (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>History</SectionLabel>
            {allSessions.length > history.length ? (
              <Type role="detail" tone="muted">{`Latest ${history.length} of ${formatCount(allSessions.length)} sessions`}</Type>
            ) : null}
            {/* Design pass round 2 (2026-12-19): the rows sit in one panel (RowPanel), parted by its hairline. */}
            <RowPanel style={styles.rows}>
              {history.map((sessionSets, i) => {
                const workoutId = sessionSets[0]?.workoutId ?? sessionSets[0]?.workout_id ?? null;
                const dateText = detailDate(latestSetDate(sessionSets));
                // Logged order, oldest set first (the read returns newest first).
                const ordered = [...sessionSets].sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
                const setsText = summariseExerciseSets(ordered, { units, exerciseType: detailType });
                return workoutId != null ? (
                  <DetailRow
                    key={workoutId}
                    title={dateText}
                    detail={setsText}
                    label={`${dateText}, open session. ${setsText}`}
                    onPress={() => openSession(workoutId)}
                    testID={`history-row-${i}`}
                  />
                ) : (
                  <FactRow key={`session-${i}`} label={dateText} value={setsText} />
                );
              })}
            </RowPanel>
          </View>
        )}

        {/* History empty state */}
        {history.length === 0 && exercise && (
          <View style={styles.section}>
            <EmptyState
              compact
              icon="time-outline"
              title="You have not logged this exercise yet"
              text="Add it to a session to start tracking your progress."
              actionLabel="Start workout"
              onAction={() => navigateCrossTab(navigation, 'HomeTab', 'BuildWorkout')}
              actionAccessibilityLabel="Start a workout"
            />
          </View>
        )}

        {/* Strength trend chart */}
        {allChartPoints.length >= 2 && (
          <View style={styles.section}>
            <View style={styles.headingLine}>
              <SectionLabel variant="title" heading>Strength trend</SectionLabel>
              {/* T24/O20: plain-English gloss for the total-lifted lenses.
                  Not GLOSSARY.volume -- that entry describes the app's
                  OTHER "Volume" (weekly hard sets), a different concept. */}
              {LOAD_TOTAL_METRICS.has(shownMetric) && (
                <InfoTooltip
                  text={shownMetric === 'volume'
                    ? "Total weight moved: each set's weight times reps, added up."
                    : "Your single heaviest set that session: its weight times reps."}
                />
              )}
            </View>
            {/* The range is a selector with a visible selected state, in words
                (WEIGHT_WINDOWS), over the same windows and keys the choice is stored under. */}
            <SegmentedControl
              options={TREND_WINDOWS.map(w => ({ label: WEIGHT_WINDOWS.find(x => x.key === w.key)?.label ?? w.label, value: w.key }))}
              value={chartWindowKey}
              onChange={selectChartWindow}
              accessibilityLabel="Strength trend window"
            />
            {!!chartTakeaway && <Type role="sub" style={styles.chartTakeaway}>{chartTakeaway}</Type>}
            <View style={styles.chipRow}>
              {chartMetrics.map(m => (
                <Chip
                  key={m.key}
                  label={m.label}
                  selected={shownMetric === m.key}
                  onPress={() => selectChartMetric(m.key)}
                  accessibilityRole="radio"
                  accessibilityLabel={m.label}
                />
              ))}
            </View>
            {windowedPoints.length >= 2 ? (
              <View>
                <View style={[styles.chartPanel, { backgroundColor: t.colors.surface }]}>
                  <VolyumeChart
                    data={chartData}
                    width={windowWidth - pageSide * 2 - redesignTokens.space.lg * 2}
                    height={CHART_HEIGHT}
                    color={t.colors.primary}
                    thickness={2}
                    area
                    areaTopColor={t.colors.chartFill}
                    areaBottomColor={t.colors.chartFill}
                    curved
                    interactive
                    sections={3}
                    yTicks={chartTicks || undefined}
                    highlightIndices={prHighlightIndices}
                    accessibilityLabel={`${chartMetricLabel} trend chart`}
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
                        sub: p.date ? detailDate(p.date) : '',
                      };
                    }}
                  />
                </View>
                {/* F-163: the long press that reads a point is not guessable. */}
                <Type role="detail" tone="muted" style={styles.holdCaption}>Hold to read</Type>
              </View>
            ) : (
              <Type role="detail" tone="muted">Not enough data in this window yet.</Type>
            )}
            {shownMetric === 'e1rm' && (
              <Type role="detail" tone="muted">
                Estimated from your top set using standard strength formulas. Best for rep ranges 2 to 10.
              </Type>
            )}
          </View>
        )}

        {/* Goal section. D218 (F-5, F-14): a target is an estimated max, so it
            is offered and shown only for an exercise that has one (weight and
            reps, not an assistance machine) and a real exercise row: a stand-in
            has none to hang a target on, and a distance or timed exercise or an
            assistance machine would read "- to 100kg, 100kg to go". */}
        {!goal && goalEligible && (
          <View style={styles.section}>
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
          </View>
        )}

        {goal && goalEligible && (
          <View style={styles.section}>
            <View style={styles.headingLine}>
              <SectionLabel variant="title" heading>Target</SectionLabel>
              {/* F-195: a 16 dp glyph in a 48 dp control. */}
              <Press label="Edit target" onPress={openGoalSheet} style={styles.editTarget}>
                <Icon name="pencil-outline" role="inline" color={t.colors.textMuted} />
              </Press>
            </View>
            <RowPanel>
              <FactRow
                label="Target weight"
                value={kg(goal.targetWeight, { units, fallback: '-' })}
                detail={goal.targetDate && safeDate(goal.targetDate) ? `By ${safeFormatDate(goal.targetDate, 'MMM yyyy')}` : undefined}
              />
              <View style={styles.goalBlock}>
                <View style={[styles.goalBarTrack, { backgroundColor: t.colors.surface2 }]}>
                  <View style={[styles.goalBarFill, { backgroundColor: t.colors.primaryFill, width: `${Math.round(goalProgress * 100)}%` }]} />
                </View>
                <Type role="detail" tone="muted" style={styles.goalCaption}>
                  {goalProgress >= 1
                    ? 'Goal reached.'
                    : `${kg(goalKgToGo, { units, maxDp: 1, fallback: '-' })} to go`}
                </Type>
              </View>
            </RowPanel>
          </View>
        )}

        {/* PRs */}
        {prs.length > 0 && (
          <View style={styles.section}>
            {/* D88: was "All-time bests" beside a "Personal records" card on
                the same screen, for one list. One name. D93 (Phase 3): the
                records section carries the PR definition. */}
            <View style={styles.headingLine}>
              <SectionLabel variant="title" heading>Personal records</SectionLabel>
              <InfoTooltip text={GLOSSARY.pr} />
            </View>
            <RowPanel>
            {prs.slice(0, 5).map((pr) => (
              <FactRow
                key={pr.id}
                label={pr.record_type === '1rm_estimate' ? 'Est. max' :
                  pr.record_type === 'heaviest_weight' ? 'Heaviest weight' :
                    pr.record_type === 'least_assistance' ? 'Least assistance' : 'Most reps'}
                detail={detailDate(pr.achieved_date)}
                value={pr.record_type === '1rm_estimate'
                  ? kg(pr.value, { units, maxDp: 1, fallback: '-' })
                  : (lockupSet({ weight: pr.value, reps: pr.reps }, {
                    units,
                    exerciseType: detailType,
                    assisted: pr.record_type === 'least_assistance' || (pr.record_type === 'most_reps' && detailSemantics === 'assisted'),
                    repsWord: true,
                  }) || '-')}
              />
            ))}
            </RowPanel>
          </View>
        )}

        {/* Similar exercises: rows that open that exercise */}
        {substitutes.length > 0 && (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>Similar exercises</SectionLabel>
            <RowPanel>
              {substitutes.map(({ exercise: sub }) => {
                const subPrimary = sub.primaryMuscle ? muscleDisplayName(String(sub.primaryMuscle).toLowerCase()) : sub.primaryMuscle;
                return (
                  <DetailRow
                    key={sub.id}
                    title={sub.name}
                    detail={sentenceCase(sub.equipment || subPrimary || '')}
                    label={`View ${sub.name}`}
                    // Origin-aware hero zoom (D31): pushing to the substitute's
                    // own detail grows it from this row's measured rect;
                    // a null rect falls back to the app's centre zoom.
                    onPressWithLayout={(rect) => navigation.push('ExerciseDetail', { exerciseId: sub.id, exerciseName: sub.name, __heroOrigin: rect || undefined })}
                  />
                );
              })}
            </RowPanel>
          </View>
        )}

        {/* D151: structured instructions from the corpus, the same three
            fields the active-workout sheet shows (Setup / Execution / Watch)
            so the two surfaces never disagree. A custom exercise (no corpus
            row) keeps the numbered-steps rendering of its own notes. */}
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
                <SectionLabel variant="title" heading>How to do it</SectionLabel>
                <RowPanel padded style={styles.prose}>
                  {blocks.map(([label, text]) => (
                    <View key={label}>
                      <Type role="labelStrong" accessibilityRole="header">{label}</Type>
                      <Type role="body" tone="muted" paragraph>{text}</Type>
                    </View>
                  ))}
                </RowPanel>
              </View>
            );
          }
          const instructionText = formTip ?? exercise.notes;
          if (!instructionText) return null;
          const steps = splitInstructionSteps(instructionText);
          return (
            <View style={styles.section}>
              <SectionLabel variant="title" heading>How to do it</SectionLabel>
              <RowPanel padded style={styles.prose}>
                {steps.length >= 2 ? (
                  steps.map((step, i) => (
                    <View key={i} style={styles.stepRow}>
                      <Type role="labelStrong" style={styles.stepNumber}>{`${i + 1}.`}</Type>
                      <Type role="body" tone="muted" paragraph style={styles.stepText}>{step}</Type>
                    </View>
                  ))
                ) : (
                  <Type role="body" tone="muted" paragraph>{instructionText}</Type>
                )}
              </RowPanel>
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
            <SectionLabel variant="title" heading>Ways to set this up</SectionLabel>
            <RowPanel padded style={styles.prose}>
              {adaptedLines.map((line) => (
                <View key={line.context}>
                  <Type role="labelStrong" accessibilityRole="header">{line.label}</Type>
                  <Type role="body" tone="muted" paragraph>{line.text}</Type>
                </View>
              ))}
            </RowPanel>
          </View>
        )}

        {/* About this exercise (F-236): the library's facts about the movement,
            below the lift's own numbers and closed until asked for. A stand-in
            has none to show. */}
        {!exercise.unresolved ? (
          <View style={styles.section}>
            <RowPanel>
            <Disclosure title="About this exercise" open={aboutOpen} onToggle={() => setAboutOpen((o) => !o)}>
              {aboutFacts.map(([label, value]) => <FactRow key={label} label={label} value={value} />)}
              {loadNote ? <Type role="body" tone="muted" paragraph style={styles.loadNote}>{loadNote}</Type> : null}
              <FactRow
                label="Quality"
                value={scoreWords(exercise.stimulusToFatigueRatio || 3)}
                tooltip="Quality: how much growth this exercise produces relative to how tiring it is overall. 5 of 5 means you get a lot of growth for how tiring it is. 3 of 5 is moderate. 1 of 5 means it is very demanding for what you get back."
              />
              <FactRow
                label="Fatigue"
                value={scoreWords(exercise.fatigueCost || 3)}
                tooltip="How much fatigue this exercise creates on your whole body, not just the muscle it works. 5 of 5 is very demanding (deadlift). 1 of 5 is minimal fatigue. High-fatigue exercises need more recovery between sessions."
              />
              <FactRow label="Rep range" value={formatRange(exercise.defaultRepMin || 6, exercise.defaultRepMax || 12)} />
            </Disclosure>
            </RowPanel>
          </View>
        ) : null}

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
      </Page>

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
            <Type role="sheetTitle" accessibilityRole="header">{goal ? 'Edit target' : 'Set a target weight'}</Type>
            <Type role="sub" tone="muted" paragraph>
              Based on your estimated max. Progress will be shown each time you open this exercise.
            </Type>

            <TextField
              label={`Target weight (${unitLabel(units)})`}
              inputStyle={[designRole('big', t.colors.textPrimary).style, styles.weightInput]}
              value={goalWeightInput}
              onChangeText={setGoalWeightInput}
              keyboardType="decimal-pad"
              placeholder={`e.g. 100`}
              placeholderTextColor={t.colors.textMuted}
              accessibilityLabel={`Target weight in ${unitLabel(units)}`}
            />

            <TextField
              label="Target date (optional)"
              inputStyle={designRole('body', t.colors.textPrimary).style}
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
              onPress={handleSaveGoal}
              disabled={goalSaving || !goalWeightInput}
              disabledReason="Enter a target weight"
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

/** The newest readable date among a session's sets (null when none reads). */
function latestSetDate(sets) {
  let best = null;
  for (const s of sets) {
    const d = safeDate(s.createdAt ?? s.created_at);
    if (d && (best == null || d.getTime() > best)) best = d.getTime();
  }
  return best;
}

const S = redesignTokens.space;
const CHART_HEIGHT = 140;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  section: { marginTop: S.xl, gap: S.sm },
  rows: { marginTop: S.xs },
  goalBlock: { paddingBottom: S.lg },
  headingLine: { flexDirection: 'row', alignItems: 'center', columnGap: S.xs, minHeight: touchTarget.minimum },
  heroFigure: { marginTop: S.xs },
  estLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: S.xs, marginTop: S.xs },
  estText: { flexShrink: 1 },
  chartTakeaway: { marginTop: S.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.sm, rowGap: S.sm },
  // The kit panel's inset (16), as every panel (it was 12).
  chartPanel: { borderRadius: redesignTokens.round.panel, padding: S.lg },
  holdCaption: { marginTop: S.xs },
  prose: { gap: S.md },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.md },
  stepNumber: { minWidth: S.xl },
  stepText: { flex: 1 },
  loadNote: { paddingVertical: S.sm },
  loadErrorWrap: { marginTop: S.xl },
  skeletonWrap: { marginTop: S.md },
  goalSetLink: { alignSelf: 'flex-start' },
  editTarget: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  goalBarTrack: { height: S.sm, borderRadius: S.xs, overflow: 'hidden' },
  goalBarFill: { height: S.sm, borderRadius: S.xs },
  goalCaption: { marginTop: S.xs },
  congratsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: S.sm,
    borderRadius: redesignTokens.round.panel,
    padding: S.md,
    marginBottom: S.lg,
  },
  congratsText: { flex: 1 },
  weightInput: { textAlign: 'center' },
  removeGoalLink: { alignSelf: 'center' },
});
