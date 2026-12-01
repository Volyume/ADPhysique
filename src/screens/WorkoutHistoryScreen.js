import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import Text from '../components/Text';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { format } from 'date-fns/format';
import { startOfMonth } from 'date-fns/startOfMonth';
import { getDaysInMonth } from 'date-fns/getDaysInMonth';
import { getDay } from 'date-fns/getDay';
import { addMonths } from 'date-fns/addMonths';
import { subMonths } from 'date-fns/subMonths';
import { isSameDay } from 'date-fns/isSameDay';
import { colors, fontSize, fontWeight, spacing, radius, type, circle, iconSize, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import PressableCard from '../components/PressableCard';
import Button from '../components/Button';
import Card from '../components/Card';
import Chip from '../components/Chip';
import EmptyState from '../components/EmptyState';
import SearchBar from '../components/SearchBar';
import { getRecentCompletedWorkouts, getCompletedWorkoutCount, getCompletedWorkoutsBetween, getWorkoutSetsForWorkoutIds, getExerciseLookup, createWorkout, getWorkoutSetsForWorkout, getRoutineExercisesWithDetails, deleteWorkoutAndSets, uid } from '../lib/database';
// D229 addendum 5 (video shares): the workout's clips, always viewable and deletable here.
import HistoryClipsRow from '../components/clips/HistoryClipsRow';
import { enqueueSyncOp } from '../lib/syncQueue';
import { logError } from '../lib/errorLog';
import { buildSessionReport, groupSessionExercises } from '../lib/sessionReport';
import { formatNumber, formatWithUnit, DOT_JOIN, kg, TIMES } from '../lib/format';
import { workoutDayMs, workoutDayKey, calendarRelativeLabel } from '../lib/workoutDate';
import { formatLoggedSet } from '../lib/workoutHelpers';
import useAppStore from '../store/useAppStore';
import { SkeletonRow } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import PeekMenu from '../components/PeekMenu';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import AnimatedEntrance from '../components/AnimatedEntrance';
import { useShallow } from 'zustand/react/shallow';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'month', label: 'This month' },
  { key: 'upper', label: 'Upper' },
  { key: 'lower', label: 'Lower' },
  { key: 'full', label: 'Full body' },
];

// O4 (comprehension-trust-audit-2026-08-06): the Upper/Lower/Full body chips
// used to substring-match workout/exercise NAMES, so a user who named a
// session "Push"/"Pull"/"Legs" got empty results. Classified on the
// session's actual logged muscle groups instead (real primaryMuscle keys
// from algorithms.js's VOLUME_LANDMARKS/MUSCLE_DISPLAY_NAMES). A session
// with muscles in both sets is "full"; one with neither (or no resolvable
// muscle at all) matches only "All", same as before.
const UPPER_MUSCLES = new Set(['chest', 'back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms']);
const LOWER_MUSCLES = new Set(['quads', 'hamstrings', 'glutes', 'calves']);

function classifyMuscleGroup(primaryMuscles) {
  const hasUpper = primaryMuscles.some(m => UPPER_MUSCLES.has(m));
  const hasLower = primaryMuscles.some(m => LOWER_MUSCLES.has(m));
  if (hasUpper && hasLower) return 'full';
  if (hasUpper) return 'upper';
  if (hasLower) return 'lower';
  return null;
}

// A3(b)/A4 (progress-tab audit 2026-09-24, second pass): the per-workout row
// derivation, shared by the first page (loadWorkouts), every "Show more" page
// (handleShowMore) and the calendar month, so paging can never drift from the
// first page's shape.
//
// D218 (founder order 2026-10-03, audit F-2): every figure on a row now comes
// from ONE session report (src/lib/sessionReport.js, the builder the Progress
// "Recent sessions" entries and "Rate your last session" share) over the
// shared exercise lookup (database.getExerciseLookup: UNFILTERED, so a
// soft-deleted custom exercise still names its sets; survivor-aware, so a
// retired id reads as the exercise it became; a set's own name snapshot is
// the fallback). Names and muscles used to come from the filtered library, so
// a session whose exercises did not resolve read "27 sets" beside "No
// exercises logged" and was missing from search and from the Upper / Lower
// chips. The tonnage basis (A4: distance and duration sets are not load) is
// the report's own, with per-hand counting twice and assistance counting
// nothing (D107-2). A null lookup (a failed read) still names every set from
// its own snapshot.
function buildHistoryRows(page, pageSets, lookup) {
  const setsByWorkout = new Map();
  for (const s of pageSets) {
    const arr = setsByWorkout.get(s.workoutId);
    if (arr) arr.push(s); else setsByWorkout.set(s.workoutId, [s]);
  }
  return page.map(w => {
    const report = buildSessionReport(setsByWorkout.get(w.id) || [], lookup);
    return {
      workout: w,
      setCount: report.setCount,
      workingSetCount: report.workingSetCount,
      exerciseCount: report.exerciseCount,
      tonnage: report.tonnage,
      // allExerciseNames is the FULL list (search needs every exercise in
      // the session); exerciseNames stays capped at 4 for the card summary
      // line, unchanged from before.
      exerciseNames: report.exerciseNames,
      allExerciseNames: report.allExerciseNames,
      // O4: derived from the same lookup, no extra query.
      muscleGroup: classifyMuscleGroup(report.primaryMuscles),
    };
  });
}

const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function hasSetValue(value) {
  return value !== null && value !== undefined && value !== '';
}

function formatLoadValue(value, units = 'kg') {
  return kg(value, { units });
}

export function formatHistoryExerciseSummary(sets = [], exerciseType = 'weight_reps', units = 'kg') {
  const workingSets = sets.filter(s => (s.setType ?? s.set_type ?? 'straight') !== 'warmup');
  if (workingSets.length === 0) {
    return `${sets.length} set${sets.length !== 1 ? 's' : ''} (warm-ups only)`;
  }
  if (exerciseType === 'duration' || exerciseType === 'distance' || exerciseType === 'reps_only') {
    const details = workingSets
      .map(s => formatLoggedSet(s, units, exerciseType).text)
      .filter(Boolean)
      .join(', ');
    return `${workingSets.length} working set${workingSets.length !== 1 ? 's' : ''}${details ? `${DOT_JOIN}${details}` : ''}`;
  }
  const repsStr = workingSets
    .map(s => s.actualReps ?? s.actual_reps ?? s.reps)
    .filter(hasSetValue)
    .join(', ');
  const weights = [...new Set(workingSets.map(s => s.weight).filter(hasSetValue))];
  const weightStr = weights.length === 0
    ? 'bodyweight'
    : weights.length === 1
      ? formatLoadValue(weights[0], units)
      : weights.map(w => formatLoadValue(w, units)).join('/');
  return `${workingSets.length}${TIMES}${weightStr}${TIMES}${repsStr || 'reps not logged'}`;
}

export default function WorkoutHistoryScreen({ navigation }) {
  const { user, startWorkout, session, units = 'kg' } = useAppStore(useShallow(s => ({ user: s.user, startWorkout: s.startWorkout, session: s.session, units: s.units })));
  // Campaign 2026-07-10 item 8 (history + cardio theme migration): live
  // theme (src/hooks/useTheme.js), same "frozen base + live override"
  // pattern as WorkoutSummaryScreen's buildLiveStyles. Memoised because this
  // is a list-heavy screen (renderItem runs once per FlashList row).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const toast = useToast();
  const peekRef = useRef(null);
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedSets, setExpandedSets] = useState({}); // workoutId -> grouped exercise data
  const loadRequestRef = useRef(0);
  // A3(a)/(b) (progress-tab audit 2026-09-24, second pass): the TRUE
  // completed-session count (getCompletedWorkoutCount), independent of the
  // bounded page in `workouts`. null while unloaded/unavailable -- the
  // header falls back to workouts.length so a transient read failure never
  // shows "undefined sessions".
  const [completedCount, setCompletedCount] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Filter + view state
  const [filter, setFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null); // Date | null
  // A3(c) (progress-tab audit 2026-09-24, second pass; reworked per lead
  // review): full row data for the VISIBLE calendar month only, from the
  // dedicated ranged read -- correct for any month, never just the loaded
  // page. Both the calendar's trained-day dots AND the card list under it
  // read from this SAME data (never a dot with no matching card). null
  // while unloaded/unavailable; both fall back to the loaded page
  // (`workouts`) in that case, exactly the pre-fix behaviour.
  const [monthRows, setMonthRows] = useState(null);
  // Bumped to force the visible month to refetch outside its own deps
  // (viewMode/month/user.id) -- specifically after a delete, so a session
  // removed while its month is open drops both its dot and its card.
  const [monthReloadKey, setMonthReloadKey] = useState(0);
  // L07-F11: find a past workout by workout name, routine name, or exercise
  // name. Filters the list already loaded by loadWorkouts, no extra query -
  // routineName already comes back on each row from the getRecentCompletedWorkouts
  // JOIN in database.js, so no new database read is needed here.
  const [search, setSearch] = useState('');

  // C6: reload on every focus (a session finished, edited or deleted elsewhere
  // shows when the person comes back), as AnalyticsScreen does. Only the first
  // load shows the spinner; a later one is quiet and leaves the list in place
  // if it fails.
  const loadedOnceRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      loadWorkouts({ quiet: loadedOnceRef.current });
      loadedOnceRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]),
  );

  async function loadWorkouts({ quiet = false } = {}) {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;
    if (!user?.id) {
      setLoading(false);
      return;
    }
    if (!quiet) {
      setLoading(true);
      setLoadError(false);
    }
    try {
      // LB-7: the list renders only the most recent 50 completed sessions, so
      // the database query and set fan-out are both bounded to that page.
      const recentCompleted = await getRecentCompletedWorkouts(user.id, 50);
      if (!isCurrentRequest()) return;
      const page = recentCompleted.slice(0, 50);
      const [pageSets, lookup] = await Promise.all([
        getWorkoutSetsForWorkoutIds(page.map(w => w.id)),
        getExerciseLookup(),
      ]);
      if (!isCurrentRequest()) return;
      setWorkouts(buildHistoryRows(page, pageSets, lookup));

      // A3(a): the TRUE completed-session count, for the header and for
      // deciding whether "Show more" has anything left to load. Read
      // defensively (await tolerates a plain non-promise return from an
      // unmocked test double; the try/catch tolerates a genuine rejection)
      // so a failure here never blanks the history that DID load.
      let totalCount = null;
      try {
        const n = await getCompletedWorkoutCount(user.id);
        totalCount = Number.isFinite(n) ? n : null;
      } catch (_e) { totalCount = null; }
      if (!isCurrentRequest()) return;
      setCompletedCount(totalCount);
    } catch (e) {
      if (!isCurrentRequest()) return;
      logError('WorkoutHistoryScreen.loadWorkouts', e, { userId: user?.id });
      if (!quiet) setLoadError(true);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }

  // A3(b): "Show more" pages forward from the last-loaded row's own
  // attributed timestamp (the same COALESCE(ended_at, started_at,
  // created_at) getRecentCompletedWorkouts sorts and pages on) AND its id --
  // a plain timestamp cursor would skip a session sharing that exact
  // millisecond with the boundary row (imported/restored history can carry
  // identical timestamps), so the id breaks the tie the same way the read's
  // own ORDER BY does. Appends to the existing page rather than replacing
  // it. Guards against a concurrent refresh (loadRequestRef, same pattern
  // as loadWorkouts' isCurrentRequest) so a pull-to-refresh that lands
  // mid-fetch can never have a stale older page appended onto a fresh list.
  async function handleShowMore() {
    if (!user?.id || loadingMore) return;
    const last = workouts[workouts.length - 1]?.workout;
    const attributedAt = last ? (last.endedAt ?? last.startedAt ?? last.createdAt ?? null) : null;
    if (attributedAt == null || last?.id == null) return;
    const requestId = loadRequestRef.current;
    setLoadingMore(true);
    try {
      const nextPage = await getRecentCompletedWorkouts(user.id, 50, { attributedAt, id: last.id });
      if (loadRequestRef.current !== requestId) return;
      if (!nextPage.length) {
        // The count read said there was more but nothing came back (a race
        // with a delete, most likely) -- correct the count down so "Show
        // more" disappears instead of retrying forever.
        setCompletedCount(workouts.length);
        return;
      }
      const [pageSets, lookup] = await Promise.all([
        getWorkoutSetsForWorkoutIds(nextPage.map(w => w.id)),
        getExerciseLookup(),
      ]);
      if (loadRequestRef.current !== requestId) return;
      const nextRows = buildHistoryRows(nextPage, pageSets, lookup);
      setWorkouts(prev => [...prev, ...nextRows]);
    } catch (e) {
      logError('WorkoutHistoryScreen.handleShowMore', e, { userId: user?.id });
      toast.show('Could not load more sessions. Please try again.', { variant: 'error' });
    } finally {
      if (loadRequestRef.current === requestId) setLoadingMore(false);
    }
  }

  // A3(c) (reworked per lead review): re-fetch the visible calendar month's
  // full rows whenever the month changes, the calendar is opened, or
  // monthReloadKey is bumped (a delete while this month is open). monthRows
  // is cleared to null the moment the visible month changes, BEFORE the
  // fetch starts, so a previous month's rows never linger under the new
  // grid while the read is in flight -- trainedDatesSet and
  // filteredWorkouts both fall back to the loaded page (`workouts`) during
  // that gap and whenever the read is unavailable, exactly the pre-fix
  // behaviour. Depends on the month's year/month (not the calendarDate
  // object reference) so it never refetches for a reason other than an
  // actual visible-month change, the view opening, or an explicit reload.
  const calendarYear = calendarDate.getFullYear();
  const calendarMonth = calendarDate.getMonth();
  useEffect(() => {
    if (viewMode !== 'calendar' || !user?.id) return;
    let cancelled = false;
    setMonthRows(null);
    const monthStart = new Date(calendarYear, calendarMonth, 1).getTime();
    const monthEnd = new Date(calendarYear, calendarMonth + 1, 1).getTime();
    (async () => {
      try {
        const rows = await getCompletedWorkoutsBetween(user.id, monthStart, monthEnd);
        if (cancelled) return;
        const [pageSets, lookup] = await Promise.all([
          getWorkoutSetsForWorkoutIds(rows.map(w => w.id)),
          getExerciseLookup(),
        ]);
        if (cancelled) return;
        setMonthRows(buildHistoryRows(rows, pageSets, lookup));
      } catch (_e) {
        if (!cancelled) setMonthRows(null);
      }
    })();
    return () => { cancelled = true; };
  }, [viewMode, calendarYear, calendarMonth, user?.id, monthReloadKey]);

  async function handleRepeatAsIs(workout) {
    try {
      const newWorkout = await createWorkout(user.id, workout.routineId || null);
      // Repeat-as-is should open with the same exercises as the original
      // session, not a blank workout. Pull them from the routine if linked;
      // otherwise pull from the session's logged sets so the user still
      // sees the exercises they actually did.
      let initialExercises = [];
      if (workout.routineId) {
        const withExercises = await getRoutineExercisesWithDetails(workout.routineId);
        initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
          exercise, routineExercise, sets: [],
          supersetGroupId: routineExercise?.supersetGroupId ?? null,
          // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
          // hydrate the circuit stamp + round rest alongside the superset id.
          groupKind: routineExercise?.groupKind ?? null,
          roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
        }));
      } else {
        // T3 (comprehension-trust-audit-2026-08-06): no routine to read a
        // plan from, so rebuild the exercise list from the ORIGINAL
        // session's logged sets instead - the same grouping the expanded
        // card breakdown already does in handleToggleExpand above. Each
        // entry matches the shape startWorkout/withSetsArrays consumes
        // ({ exercise, routineExercise, sets: [] }, the same contract the
        // routine branch above produces and mid-workout "Add exercise"
        // already uses with routineExercise: null elsewhere) - here
        // routineExercise carries a synthetic recommendedSets so
        // ActiveWorkoutScreen's "Target: N sets" line still reflects what
        // was actually done last time, per routineExercise.recommendedSets
        // (ActiveWorkoutScreen.js targetSets chain).
        //
        // D218 (founder order 2026-10-03, audit F-2): each exercise is
        // resolved through the shared lookup (unfiltered and survivor-aware,
        // with the set's own name snapshot as the fallback), the same one
        // the card and the summary read, so a soft-deleted custom exercise,
        // a retired id and a snapshot match all repeat, and sets on a
        // retired id and on its survivor are one exercise. This path used
        // to read the filtered library and drop all three without a word.
        const [originalSets, lookup] = await Promise.all([
          getWorkoutSetsForWorkout(workout.id),
          getExerciseLookup(),
        ]);
        // A lookup that could not be read is a failed repeat (the catch
        // below says so), never "every exercise is missing".
        if (!lookup) throw new Error('exercise lookup unavailable');
        let leftOut = 0;
        initialExercises = groupSessionExercises(originalSets, lookup)
          .map((g) => {
            const exercise = lookup.resolve(g.rows[0]);
            // Nothing resolves it (an id this device has no row for and no
            // name snapshot to match): a set-logging row needs an exercise
            // row to open against, so it cannot be repeated. It is counted
            // and said below instead of being dropped without a word.
            if (!exercise) { leftOut += 1; return null; }
            return {
              exercise,
              // Round 11 (R11-2): id minted at construction - the effects
              // record keys per slot, and this repeat-as-is literal
              // carried none, so duplicate slots collapsed in the record.
              routineExercise: { id: uid(), recommendedSets: g.workingSetCount || g.rows.length || 3 },
              sets: [],
            };
          })
          .filter(Boolean);
        if (leftOut > 0) {
          toast.show(
            leftOut === 1
              ? 'One exercise from that session is not on this device, so it was left out.'
              : `${leftOut} exercises from that session are not on this device, so they were left out.`,
            { variant: 'info' },
          );
        }
      }
      startWorkout(newWorkout, initialExercises);
      navigateCrossTab(navigation, 'HomeTab', 'ActiveWorkout');
    } catch (e) {
      logError('WorkoutHistoryScreen.handleRepeatAsIs', e, {
        userId: user?.id, workoutId: workout?.id, routineId: workout?.routineId,
      });
      toast.show('Could not repeat that workout. Please try again.', { variant: 'error' });
    }
  }

  // R9 (D70): a native alert as a choose-an-action menu diverged from the
  // house options idiom - PlansScreen answers the identical "choose an
  // action" moment on this same tab with PeekMenu, so this does too.
  // Swipe/backdrop/back dismiss replaces the Cancel row.
  function handleRepeatWorkout(workout) {
    peekRef.current?.open({
      title: 'Repeat workout',
      items: [
        { icon: 'repeat-outline', label: 'Repeat as-is', onPress: () => handleRepeatAsIs(workout) },
        { icon: 'albums-outline', label: 'View in Plans', onPress: () => navigateCrossTab(navigation, 'PlansTab') },
      ],
    });
  }

  // Founder request 2026-06-12: delete a workout from history (a half-logged
  // session restarted, or a fresh start). Local rows go immediately and every
  // derived stat recomputes from local data; the cloud copy is removed too so
  // a restore cannot resurrect it (failure path: queued 'workout_delete' op,
  // retried with backoff on app foreground).
  function handleDeleteWorkout(workout) {
    appAlert(
      'Delete this workout?',
      'The workout and all its sets are removed from your history, and your stats recalculate. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const ok = await deleteWorkoutAndSets(user.id, workout.id);
              if (!ok) { toast.show('Could not delete that workout. Please try again.', { variant: 'error' }); return; }
              const supabaseUserId = session?.user?.id;
              if (supabaseUserId) {
                // eslint-disable-next-line global-require
                const { deleteWorkoutFromCloud } = require('../lib/sync');
                deleteWorkoutFromCloud(supabaseUserId, workout.id)
                  .then((cloudOk) => { if (!cloudOk) return enqueueSyncOp('workout_delete', workout.id, supabaseUserId); })
                  .catch(() => enqueueSyncOp('workout_delete', workout.id, supabaseUserId));
              }
              // X7/X13 (cross-surface consistency audit 2026-07-30): the
              // home-screen widget was only ever refreshed on workout FINISH
              // (ActiveWorkoutScreen), never on delete, so deleting a
              // duplicate left it reading a stale, too-high count. Same
              // fire-and-forget, best-effort pattern as the finish path: it
              // can never break a delete.
              try {
                // eslint-disable-next-line global-require
                require('../lib/widgets/writer').writeWidgetSnapshot(user.id).catch(() => {});
              } catch (_) { /* best-effort, never blocks the delete */ }
              if (expandedId === workout.id) setExpandedId(null);
              toast.show('Workout deleted.', { variant: 'success' });
              loadWorkouts();
              // A3(c): the visible calendar month's own deps (viewMode,
              // month, user.id) do not change on a delete, so without this
              // an open month would keep showing the deleted session's dot
              // and card until the month or view changed again.
              setMonthReloadKey(k => k + 1);
            } catch (e) {
              logError('WorkoutHistory.delete', e, { workoutId: workout.id });
              toast.show('Could not delete that workout. Please try again.', { variant: 'error' });
            }
          },
        },
      ],
    );
  }

  const handleToggleExpand = useCallback(async (workoutId) => {
    if (expandedId === workoutId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(workoutId);
    if (expandedSets[workoutId]) return; // already loaded

    try {
      const [sets, lookup] = await Promise.all([
        getWorkoutSetsForWorkout(workoutId),
        getExerciseLookup(),
      ]);

      // D218 (founder order 2026-10-03, audit F-2): the same grouping the
      // card, the summary and the repeat read (src/lib/sessionReport.js):
      // exercises in the order they were first logged, named through the
      // shared lookup, so a row is never "Unknown" (a deleted custom
      // exercise, a retired id and a snapshot-only set all carry a name; an
      // exercise nothing resolves is "Exercise"), and a retired id and its
      // survivor are one row. `exerciseId` is the RESOLVED id, so the row
      // opens an Exercise Detail that finds its sets.
      const grouped = groupSessionExercises(sets, lookup).map(g => ({
        exerciseId: g.exerciseId,
        name: g.name,
        summary: formatHistoryExerciseSummary(g.rows, g.exerciseType, units || 'kg'),
        workingSetCount: g.workingSetCount,
      }));

      setExpandedSets(prev => ({ ...prev, [workoutId]: grouped }));
    } catch (_) {
      // silently fail, expanded view just won't show exercise breakdown
    }
  }, [expandedId, expandedSets, units]);

  // ─── Filtering logic ────────────────────────────────────────────────────────
  const filteredWorkouts = useMemo(() => {
    // A3(c) (reworked per lead review): calendar mode filters over the
    // visible month's own rows (monthRows) once they've loaded, falling
    // back to the loaded page exactly as before while they haven't -- so
    // the grid's dots (trainedDatesSet, below) and the list under it are
    // always built from the SAME source (never a dot with no card, or a
    // card whose day has no dot). List mode is unchanged: it always
    // filters the loaded page and pages further with "Show more".
    let result = viewMode === 'calendar' ? (monthRows ?? workouts) : workouts;

    // L07-F11: text search runs first, so it composes with the calendar day/
    // month narrowing and filter chips below rather than being bypassed by
    // them (a search should still narrow a selected calendar day).
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(item =>
        item.workout.name?.toLowerCase().includes(q) ||
        item.workout.routineName?.toLowerCase().includes(q) ||
        item.allExerciseNames.some(n => n.toLowerCase().includes(q)),
      );
    }

    // Calendar day selection takes priority in calendar mode
    if (viewMode === 'calendar' && selectedDay) {
      return result.filter(item => isSameDay(new Date(workoutDayMs(item.workout)), selectedDay));
    }

    const now = new Date();
    const monthStart = startOfMonth(now);

    switch (filter) {
      case 'month':
        result = result.filter(item => new Date(workoutDayMs(item.workout)) >= monthStart);
        break;
      case 'upper':
        result = result.filter(item => item.muscleGroup === 'upper');
        break;
      case 'lower':
        result = result.filter(item => item.muscleGroup === 'lower');
        break;
      case 'full':
        result = result.filter(item => item.muscleGroup === 'full');
        break;
      default:
        break;
    }

    // In calendar mode with no day selected, show only sessions in the displayed month
    if (viewMode === 'calendar') {
      const calMonthStart = startOfMonth(calendarDate);
      const calMonthEnd = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0, 23, 59, 59, 999);
      result = result.filter(item => {
        const d = new Date(workoutDayMs(item.workout));
        return d >= calMonthStart && d <= calMonthEnd;
      });
    }

    return result;
  }, [workouts, monthRows, filter, viewMode, calendarDate, selectedDay, search]);

  // ─── Calendar helpers ────────────────────────────────────────────────────────
  // A3(c) (reworked per lead review): the SAME source as filteredWorkouts
  // above (monthRows once loaded, else the loaded page) -- so a dotted day
  // always has a matching card, and a card's day is always dotted. Fall
  // back to the loaded page's own derivation only while the month read is
  // still in flight or unavailable (e.g. offline), so the grid never
  // regresses to fully blank for the months it WOULD already get right
  // from the loaded page (the current/most recent months).
  const trainedDatesSet = useMemo(() => {
    const source = viewMode === 'calendar' ? (monthRows ?? workouts) : workouts;
    return new Set(source.map(item => workoutDayKey(item.workout)));
  }, [workouts, viewMode, monthRows]);

  function buildCalendarCells() {
    const firstOfMonth = startOfMonth(calendarDate);
    // getDay returns 0=Sun..6=Sat; convert to Mon-first (0=Mon..6=Sun)
    const rawDay = getDay(firstOfMonth);
    const startOffset = rawDay === 0 ? 6 : rawDay - 1;
    const totalDays = getDaysInMonth(calendarDate);
    const cells = [];
    // Leading empty cells
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }

  // ─── Render helpers ──────────────────────────────────────────────────────────
  function renderItem({ item, index }) {
    const { workout, setCount, workingSetCount, exerciseCount, tonnage, exerciseNames } = item;
    const date = new Date(workoutDayMs(workout));
    const isExpanded = expandedId === workout.id;
    const exerciseDetail = expandedSets[workout.id];

    return (
      <AnimatedEntrance index={index}>
      <Card style={styles.card}>
        {/* Tappable header row, toggles expansion */}
        <PressableCard
          onPress={() => handleToggleExpand(workout.id)}
          style={styles.cardHeaderTouchable}
          // A5 (progress-tab audit 2026-09-24, second pass): the visible
          // duration and set-count chips (cardMeta, just below) were
          // collapsed away from screen readers -- the label now carries the
          // same two facts, in the same wording, before the expand state.
          accessibilityLabel={`Workout on ${format(date, 'd MMM yyyy')}, ${workout.durationMinutes || 0} min, ${workingSetCount} set${workingSetCount !== 1 ? 's' : ''}, ${isExpanded ? 'expanded' : 'collapsed'}`}
          accessibilityHint="Double-tap to show or hide the exercise breakdown"
          accessibilityState={{ expanded: isExpanded }}
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Text style={[styles.cardDate, live.cardDate]}>{format(date, 'd MMM yyyy')}</Text>
              <Text style={[styles.cardTime, live.cardTime]}>{calendarRelativeLabel(workoutDayMs(workout))}</Text>
            </View>
            <View style={styles.cardHeaderRight}>
              <View style={styles.cardMeta}>
                <Ionicons name="time-outline" size={14} color={t.colors.textMuted} />
                {/* D88: was "45m" here and "45 min" once expanded, same value. */}
                <Text style={[styles.cardMetaText, live.cardMetaText]}>{workout.durationMinutes || 0} min</Text>
                <Text style={[styles.cardMetaDivider, live.cardMetaDivider]}>-</Text>
                <Ionicons name="layers-outline" size={14} color={t.colors.textMuted} />
                <Text style={[styles.cardMetaText, live.cardMetaText]}>{workingSetCount} set{workingSetCount !== 1 ? 's' : ''}</Text>
              </View>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={t.colors.textMuted}
                style={{ marginTop: spacing.xs }}
              />
            </View>
          </View>
          <Text style={[styles.exerciseList, live.exerciseList]} numberOfLines={isExpanded ? undefined : 2}>
            {exerciseNames.join(', ') || 'No exercises logged'}
          </Text>
        </PressableCard>

        {/* Expanded detail */}
        {isExpanded && (
          <View style={[styles.expandedContent, live.expandedContent]}>
            {/* Stat chips */}
            <View style={styles.statChipRow}>
              {!!workout.durationMinutes && (
                <View style={[styles.statChip, live.statChip]}>
                  <Text style={[styles.statChipText, live.statChipText]}>{workout.durationMinutes} min</Text>
                </View>
              )}
              <View style={[styles.statChip, live.statChip]}>
                <Text style={[styles.statChipText, live.statChipText]}>{workingSetCount} working set{workingSetCount !== 1 ? 's' : ''}</Text>
              </View>
              {tonnage > 0 && (
                <View style={[styles.statChip, live.statChip]}>
                  <Text style={[styles.statChipText, live.statChipText]}>{formatWithUnit(formatNumber(Math.round(tonnage)), units)} lifted</Text>
                </View>
              )}
            </View>

            {/* Exercise breakdown */}
            {exerciseDetail ? (
              <View style={styles.exerciseBreakdown}>
                {exerciseDetail.map((ex, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.exerciseBreakdownRow}
                    onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'ExerciseDetail', { exerciseId: ex.exerciseId })}
                    accessibilityRole="button"
                    accessibilityLabel={`See progress for ${ex.name}`}
                  >
                    <Text style={[styles.exerciseBreakdownName, live.exerciseBreakdownName]} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <Text style={[styles.exerciseBreakdownSummary, live.exerciseBreakdownSummary]} numberOfLines={1}>
                      {ex.summary}
                    </Text>
                    <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              // DD111 (design-consistency-audit-2026-08-06, lead-landed): the
              // expanded breakdown is a known row shape, so it takes
              // SkeletonRow like the screen's own first load, not a plain
              // "Loading exercises" text line.
              <View style={styles.exerciseBreakdown}>
                <SkeletonRow />
                <SkeletonRow />
              </View>
            )}

            {/* Session notes */}
            {!!workout.notes && (
              <View style={[styles.notesRow, live.notesRow]}>
                <Ionicons name="document-text-outline" size={13} color={t.colors.textMuted} />
                <Text style={[styles.notesText, live.notesText]}>{workout.notes}</Text>
              </View>
            )}

            {/* D229 addendum 5: this workout's clips. Shown only when it has
                any, and in EVERY state: calm mode and an open ED flag hide the
                places clips are recorded and shared from, never a person's own
                clips or the way to delete them (so no suppression read here). */}
            <HistoryClipsRow userId={user?.id} workoutId={workout.id} />

            {/* View summary */}
            <Button
              title="View summary"
              trailingIcon="arrow-forward"
              variant="secondary"
              size="sm"
              onPress={() =>
                navigation.navigate('WorkoutSummary', {
                  workoutId: workout.id,
                  durationMinutes: workout.durationMinutes,
                  exerciseCount,
                  setCount,
                  workingSetCount,
                  tonnage,
                  exerciseNames,
                  startedAt: workout.startedAt,
                  endedAt: workout.endedAt,
                  // Founder device report 2026-08-24: the history route
                  // carried no routine at all, so the summary had nothing
                  // to title the session with and its share card fell back
                  // to a join of the first two exercise names. Both already
                  // ride on the row (getRecentCompletedWorkouts returns
                  // routineName), so pass them.
                  routineId: workout.routineId ?? null,
                  routineName: workout.routineName ?? null,
                  readOnly: true,
                })
              }
              style={[styles.fullSummaryBtn, live.fullSummaryBtn]}
              textStyle={[styles.fullSummaryBtnText, live.fullSummaryBtnText]}
              accessibilityLabel="View summary"
            />
          </View>
        )}

        {/* Card actions */}
        <View style={[styles.cardActions, live.cardActions]}>
          {!isExpanded && (
            <Button
              title="View summary"
              variant="secondary"
              size="sm"
              onPress={() =>
                navigation.navigate('WorkoutSummary', {
                  workoutId: workout.id,
                  durationMinutes: workout.durationMinutes,
                  exerciseCount,
                  setCount,
                  workingSetCount,
                  tonnage,
                  exerciseNames,
                  startedAt: workout.startedAt,
                  endedAt: workout.endedAt,
                  // Founder device report 2026-08-24: the history route
                  // carried no routine at all, so the summary had nothing
                  // to title the session with and its share card fell back
                  // to a join of the first two exercise names. Both already
                  // ride on the row (getRecentCompletedWorkouts returns
                  // routineName), so pass them.
                  routineId: workout.routineId ?? null,
                  routineName: workout.routineName ?? null,
                  readOnly: true,
                })
              }
              // Campaign item 8 (2026-07-10): pinned by
              // WorkoutHistoryScreen.loadState.test.js's "history cards
              // expose expansion state..." guard, which was updated in the
              // same change to expect this array form.
              style={[styles.viewBtn, live.viewBtn]}
              textStyle={[styles.viewBtnText, live.viewBtnText]}
              accessibilityLabel="View summary"
            />
          )}
          <Button
            title="Repeat"
            icon="refresh-outline"
            variant="secondary"
            size="sm"
            onPress={() => handleRepeatWorkout(workout)}
            style={[styles.repeatBtn, live.repeatBtn, isExpanded && styles.repeatBtnFull]}
            textStyle={[styles.repeatBtnText, live.repeatBtnText]}
            accessibilityLabel="Repeat workout"
          />
          <TouchableOpacity
            style={[styles.deleteBtn, live.deleteBtn]}
            onPress={() => handleDeleteWorkout(workout)}
            accessibilityRole="button"
            accessibilityLabel="Delete workout"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="trash-outline" size={16} color={t.colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </Card>
      </AnimatedEntrance>
    );
  }

  const calendarCells = viewMode === 'calendar' ? buildCalendarCells() : [];
  const today = new Date();
  const hasNarrowedEmpty = !loading && !loadError && workouts.length > 0 && filteredWorkouts.length === 0;
  const activeFilterLabel = FILTERS.find(f => f.key === filter)?.label || 'selected';
  const narrowedEmptyTitle = (() => {
    if (search.trim()) return `No matches for "${search.trim()}"`;
    if (viewMode === 'calendar' && selectedDay) return `No session on ${format(selectedDay, 'd MMM')}`;
    if (filter === 'month') return 'No sessions this month';
    if (filter !== 'all') return `No ${activeFilterLabel.toLowerCase()} sessions found`;
    if (viewMode === 'calendar') return `No sessions in ${format(calendarDate, 'MMMM')}`;
    return 'No sessions match this view';
  })();
  const narrowedEmptyText = (() => {
    if (search.trim()) {
      return 'Try a different exercise or workout name, or clear the search to see everything.';
    }
    if (viewMode === 'calendar' && selectedDay) {
      return 'That day has no completed workout. Show all sessions to get back to your full history.';
    }
    if (filter !== 'all') {
      return 'Your workouts are still saved. This filter just does not match any completed sessions yet.';
    }
    return 'Your workouts are still saved. This calendar month just has no completed sessions.';
  })();

  function showAllSessions() {
    setFilter('all');
    setSelectedDay(null);
    setViewMode('list');
    setSearch('');
  }

  function renderCalendarHeader() {
    return (
      <View style={styles.calendarHeader}>
        <TouchableOpacity
          onPress={() => {
            setCalendarDate(prev => subMonths(prev, 1));
            setSelectedDay(null);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={20} color={t.colors.textSecondary} />
        </TouchableOpacity>
        <Text style={[styles.calendarMonthTitle, live.calendarMonthTitle]}>{format(calendarDate, 'MMMM yyyy')}</Text>
        <TouchableOpacity
          onPress={() => {
            setCalendarDate(prev => addMonths(prev, 1));
            setSelectedDay(null);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          <Ionicons name="chevron-forward" size={20} color={t.colors.textSecondary} />
        </TouchableOpacity>
      </View>
    );
  }

  function renderCalendarGrid() {
    const rows = [];
    let row = [];

    for (let i = 0; i < calendarCells.length; i++) {
      const dayNum = calendarCells[i];
      row.push(dayNum);
      if (row.length === 7 || i === calendarCells.length - 1) {
        // Pad last row
        while (row.length < 7) row.push(null);
        rows.push([...row]);
        row = [];
      }
    }

    return rows.map((week, wi) => (
      <View key={wi} style={styles.calendarRow}>
        {week.map((dayNum, di) => {
          if (dayNum === null) {
            return <View key={di} style={styles.calendarCell} />;
          }
          const cellDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), dayNum);
          const dateStr = format(cellDate, 'yyyy-MM-dd');
          const trained = trainedDatesSet.has(dateStr);
          const isToday = isSameDay(cellDate, today);
          const isSelected = selectedDay && isSameDay(cellDate, selectedDay);

          return (
            <TouchableOpacity
              key={di}
              style={styles.calendarCell}
              onPress={() => {
                if (!trained) return;
                setSelectedDay(prev => (prev && isSameDay(prev, cellDate) ? null : cellDate));
              }}
              activeOpacity={trained ? 0.7 : 1}
              accessibilityRole="button"
              accessibilityLabel={`${format(cellDate, 'd MMMM')}${trained ? ', trained' : ''}`}
              accessibilityState={{ selected: !!isSelected, disabled: !trained }}
            >
              <View style={[
                styles.dayCircle,
                trained && [styles.dayCircleTrained, live.dayCircleTrained],
                isToday && [styles.dayCircleToday, live.dayCircleToday],
                isSelected && [styles.dayCircleSelected, live.dayCircleSelected],
              ]}>
                <Text style={[
                  styles.dayNum,
                  live.dayNum,
                  trained && [styles.dayNumTrained, live.dayNumTrained],
                  isSelected && [styles.dayNumSelected, live.dayNumSelected],
                ]}>
                  {dayNum}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    ));
  }

  // A3(a): the TRUE completed-session count when it loaded successfully;
  // falls back to the loaded page's length (the old behaviour) while the
  // count is still unloaded or failed, so a transient read failure never
  // shows "undefined sessions".
  const headerSessionCount = completedCount ?? workouts.length;
  // A3(b): more sessions exist beyond the loaded page(s) -- offer "Show
  // more" (list view only; calendar view pages by month instead).
  const canShowMore = viewMode === 'list' && completedCount != null && workouts.length < completedCount;

  const listHeader = (
    <View style={styles.listHeaderWrap}>
      {/* Top bar: title + toggle */}
      <View style={styles.topBar}>
        <Text style={[styles.topBarTitle, live.topBarTitle]}>
          {headerSessionCount} session{headerSessionCount !== 1 ? 's' : ''}
        </Text>
        <TouchableOpacity
          style={[styles.toggleBtn, live.toggleBtn, viewMode === 'calendar' && [styles.toggleBtnActive, live.toggleBtnActive]]}
          onPress={() => {
            setViewMode(prev => (prev === 'list' ? 'calendar' : 'list'));
            setSelectedDay(null);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={viewMode === 'calendar' ? 'Switch to list view' : 'Switch to calendar view'}
        >
          <Ionicons
            name={viewMode === 'calendar' ? 'list-outline' : 'calendar-outline'}
            size={18}
            color={viewMode === 'calendar' ? t.colors.primary : t.colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* L07-F11: search past workouts by exercise or workout name */}
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search by exercise or workout name"
        accessibilityLabel="Search workout history by exercise or workout name"
      />

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => {
          const active = filter === f.key;
          return (
            <Chip
              key={f.key}
              label={f.label}
              selected={active}
              onPress={() => {
                setFilter(f.key);
                setSelectedDay(null);
              }}
              accessibilityRole="radio"
              accessibilityLabel={`Filter: ${f.label}`}
              style={styles.filterChip}
              labelStyle={[styles.filterChipText, live.filterChipText]}
              selectedLabelStyle={[styles.filterChipTextActive, live.filterChipTextActive]}
            />
          );
        })}
      </View>

      {/* Calendar grid */}
      {viewMode === 'calendar' && (
        <Card padding="md" style={styles.calendarCard}>
          {renderCalendarHeader()}
          {/* Day-of-week headers */}
          <View style={styles.calendarRow}>
            {DAY_HEADERS.map((h, i) => (
              <View key={i} style={styles.calendarCell}>
                <Text style={[styles.dayHeader, live.dayHeader]}>{h}</Text>
              </View>
            ))}
          </View>
          {renderCalendarGrid()}
          {selectedDay && (
            <Button
              title="Show all this month"
              icon="calendar-clear-outline"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => setSelectedDay(null)}
              style={[styles.clearDayBtn, live.clearDayBtn]}
              textStyle={[styles.clearDayText, live.clearDayText]}
              accessibilityLabel="Show all this month"
            />
          )}
        </Card>
      )}
    </View>
  );

  // A3(b): a calm, factual line naming exactly how many of the total are
  // showing, plus the control that loads the next page and appends it.
  const listFooter = canShowMore ? (
    <View style={styles.showMoreWrap}>
      <Text style={[styles.showMoreText, live.showMoreText]}>
        {`Showing the latest ${workouts.length} of ${completedCount} sessions`}
      </Text>
      <Button
        title="Show more"
        variant="secondary"
        size="sm"
        loading={loadingMore}
        onPress={handleShowMore}
        accessibilityLabel="Show more sessions"
      />
    </View>
  ) : null;

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title="Workout history" />
      <FlashList
        data={filteredWorkouts}
        keyExtractor={item => item.workout.id}
        renderItem={renderItem}
        contentContainerStyle={[styles.list, live.list]}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try { await loadWorkouts(); } finally { setRefreshing(false); }
            }}
            tintColor={t.colors.textMuted}
            colors={[t.colors.primary]}
          />
        }
        ListEmptyComponent={
          loading ? (
            // Skeleton rows instead of a blank screen while SQLite reads.
            // Local reads are fast but the placeholder makes the load
            // window feel instant even on a fresh database.
            <View style={{ gap: spacing.md }}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : loadError ? (
            <EmptyState
              icon="alert-circle-outline"
              title="Could not load workout history"
              text="Could not load this on your device. Try again. Your saved sessions have not been changed."
              actionLabel="Try again"
              onAction={loadWorkouts}
              actionAccessibilityLabel="Try loading workout history again"
            />
          ) : hasNarrowedEmpty ? (
            <EmptyState
              icon={viewMode === 'calendar' ? 'calendar-outline' : 'filter-outline'}
              title={narrowedEmptyTitle}
              text={narrowedEmptyText}
              actionLabel="Show all sessions"
              onAction={showAllSessions}
              actionAccessibilityLabel="Show all workout sessions"
            />
          ) : (
            <EmptyState
              icon="barbell-outline"
              title="Your workouts will appear here"
              text="Completed workouts appear here, saved automatically when you finish."
            />
          )
        }
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      />
      <PeekMenu ref={peekRef} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl },

  // ── Header ─────────────────────────────────────────────────────────────────
  listHeaderWrap: { gap: spacing.md, marginBottom: spacing.md },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarTitle: {
    ...type.label,
    color: colors.textMuted,
  },
  toggleBtn: {
    padding: spacing.xs,
    // R2 (2026-07-11): control class -> radius.md (control/input/icon-backing,
    // FOOD-DESIGN-STANDARD.md section 4). Was radius.sm.
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toggleBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryBg,
  },

  // ── Filter chips ───────────────────────────────────────────────────────────
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  filterChip: {
    paddingVertical: spacing.xs,
  },
  filterChipText: {
    ...type.label,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.primary,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },

  // ── Calendar ───────────────────────────────────────────────────────────────
  calendarCard: {
    gap: spacing.xs,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  calendarMonthTitle: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  calendarRow: {
    flexDirection: 'row',
  },
  calendarCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xxs,
  },
  dayHeader: {
    ...type.captionStrong,
    color: colors.textMuted,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: circle(30),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  dayCircleTrained: {
    backgroundColor: colors.primaryBg,
  },
  dayCircleToday: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dayCircleSelected: {
    backgroundColor: colors.primaryFill,
  },
  dayNum: {
    ...type.num('caption'),
    color: colors.textMuted,
  },
  dayNumTrained: {
    color: colors.primary,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },
  dayNumSelected: {
    color: colors.onPrimary,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
  },
  clearDayBtn: {
    marginTop: spacing.xs,
    alignSelf: 'center',
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  clearDayText: {
    ...type.label,
    color: colors.textPrimary,
  },

  // ── Cards ──────────────────────────────────────────────────────────────────
  card: {
    gap: spacing.md,
  },
  cardHeaderTouchable: {
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardHeaderLeft: {
    flex: 1,
  },
  cardHeaderRight: {
    alignItems: 'flex-end',
    gap: spacing.xxs,
  },
  cardDate: {
    // Theme gap: no md+bold type role exists; the raw pair stays (weight
    // preserved) pending a role. R2 (2026-07-11): this is a date readout
    // ("7 Jul 2026"), so it gains tabular figures like every other numeral
    // readout on this screen (FOOD-DESIGN-STANDARD.md section 7.2 table date).
    fontSize: fontSize.md,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cardTime: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: spacing.xxs,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cardMetaText: {
    ...type.num('caption'),
    color: colors.textMuted,
  },
  cardMetaDivider: {
    color: colors.border,
  },
  exerciseList: {
    ...type.bodySm,
    color: colors.textSecondary,
  },

  // ── Expanded content ───────────────────────────────────────────────────────
  expandedContent: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
  },
  statChipText: {
    ...type.captionStrong,
    color: colors.textSecondary,
    // R9 (D70): stat chip numerals ("45 min"/"12 sets"/tonnage) are data,
    // so they get tabular numerals like every other numeral readout.
    fontVariant: ['tabular-nums'],
  },
  exerciseBreakdown: {
    gap: spacing.sm,
  },
  exerciseBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  exerciseBreakdownName: {
    ...type.label,
    color: colors.textPrimary,
    flex: 1,
  },
  exerciseBreakdownSummary: {
    ...type.num('caption'),
    color: colors.textSecondary,
    flex: 2,
    textAlign: 'right',
  },
  notesRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  notesText: {
    ...type.captionTight,
    color: colors.textSecondary,
    flex: 1,
  },
  fullSummaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  fullSummaryBtnText: {
    ...type.label,
    color: colors.textPrimary,
  },

  cardActions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  viewBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
    alignItems: 'center',
  },
  viewBtnText: {
    ...type.label,
    color: colors.textSecondary,
  },
  repeatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  repeatBtnFull: {
    flex: 1,
    justifyContent: 'center',
  },
  // Quiet destructive affordance: neutral until the confirm dialog, matching
  // the row's secondary-button treatment rather than shouting red.
  deleteBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  repeatBtnText: {
    ...type.label,
    color: colors.textPrimary,
  },

  // A3(b) (progress-tab audit 2026-09-24, second pass): the "Show more"
  // footer, below the loaded page when more completed sessions exist.
  showMoreWrap: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  showMoreText: {
    ...type.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

// Campaign 2026-07-10 item 8 (history + cardio theme migration): the frozen
// `styles` block above stays byte-identical (module-scope StyleSheet.create
// bakes colours/fontSize/type at import time -- CP-10 plan section 1.4,
// class 1). This mirrors ONLY the colour/fontSize/type-bearing
// sub-properties of the matching frozen style, at identical rest values, so
// appending `live.KEY` after `styles.KEY` in a style array changes nothing
// visually today and picks up a theme flip once useTheme's store slice
// changes. Pure layout keys (flex/gap/padding/width, no token) are
// correctly omitted -- there is nothing to unfreeze for them. Same pattern
// as WorkoutSummaryScreen.js's buildLiveStyles (lines 2018-2100+).
function buildLiveStyles(t) {
  return {
    list: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    topBarTitle: { ...t.type.label, color: t.colors.textMuted },
    toggleBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface },
    toggleBtnActive: { borderColor: t.colors.primary, backgroundColor: t.colors.primaryBg },
    filterChipText: { ...t.type.label, color: t.colors.textSecondary },
    filterChipTextActive: { color: t.colors.primary },
    calendarMonthTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    dayHeader: { ...t.type.captionStrong, color: t.colors.textMuted },
    dayCircleTrained: { backgroundColor: t.colors.primaryBg },
    dayCircleToday: { borderColor: t.colors.primary },
    dayCircleSelected: { backgroundColor: t.colors.primaryFill },
    dayNum: { ...t.type.num('caption'), color: t.colors.textMuted },
    dayNumTrained: { color: t.colors.primary },
    dayNumSelected: { color: t.colors.onPrimary },
    clearDayBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    clearDayText: { ...t.type.label, color: t.colors.textPrimary },
    cardDate: { fontSize: t.fontSize.md, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
    cardTime: { ...t.type.caption, color: t.colors.textMuted },
    cardMetaText: { ...t.type.num('caption'), color: t.colors.textMuted },
    cardMetaDivider: { color: t.colors.border },
    exerciseList: { ...t.type.bodySm, color: t.colors.textSecondary },
    expandedContent: { borderTopColor: t.colors.border },
    statChip: { backgroundColor: t.colors.surface2 },
    // R9 (D70): fontVariant carried on the live twin too, matching the
    // frozen statChipText above.
    statChipText: { ...t.type.captionStrong, color: t.colors.textSecondary, fontVariant: ['tabular-nums'] },
    exerciseBreakdownName: { ...t.type.label, color: t.colors.textPrimary },
    exerciseBreakdownSummary: { ...t.type.num('caption'), color: t.colors.textSecondary },
    notesRow: { backgroundColor: t.colors.surface2 },
    notesText: { ...t.type.captionTight, color: t.colors.textSecondary },
    fullSummaryBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    fullSummaryBtnText: { ...t.type.label, color: t.colors.textPrimary },
    cardActions: { borderTopColor: t.colors.border },
    viewBtn: { backgroundColor: t.colors.surface2 },
    viewBtnText: { ...t.type.label, color: t.colors.textSecondary },
    repeatBtn: { borderColor: t.colors.border, backgroundColor: t.colors.surface2 },
    deleteBtn: { borderColor: t.colors.border },
    repeatBtnText: { ...t.type.label, color: t.colors.textPrimary },
    showMoreText: { ...t.type.caption, color: t.colors.textMuted },
  };
}
