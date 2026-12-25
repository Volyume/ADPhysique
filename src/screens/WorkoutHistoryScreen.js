/**
 * WorkoutHistoryScreen: All sessions (LOC-868, piece 11).
 *
 * The approved frame (`WorkoutHistory`): a "All sessions" header, a quiet count,
 * the search and the filter chips in a FIXED header above the list, then month
 * sections of hairline rows. One row is one session (RecentSessionCard, the same
 * row Train draws): the routine or session name, one line of facts ("50 min · 20
 * sets · 17,192 kg lifted"), a note icon when the session has notes, a chevron.
 * A tap opens the read-only Workout Summary with the payload Train sends
 * (`sessionSummaryParams`). Repeat and Delete are not buttons on every row: one
 * named options control at each row's end opens the menu (Repeat, Delete). Exercises, set lines, notes and videos are on the summary,
 * the one place that shows a session in full.
 *
 * Search reads the loaded page only; when more sessions exist the screen says
 * "Searching the latest N of M sessions" and offers "Search all sessions", which
 * pages in the rest with the same keyset paging as "Show more", then filters
 * again (F-232).
 */
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, StyleSheet, RefreshControl, useWindowDimensions } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns/format';
import { startOfMonth } from 'date-fns/startOfMonth';
import { getDaysInMonth } from 'date-fns/getDaysInMonth';
import { getDay } from 'date-fns/getDay';
import { addMonths } from 'date-fns/addMonths';
import { subMonths } from 'date-fns/subMonths';
import { isSameDay } from 'date-fns/isSameDay';
import { circle, redesignTokens, panelSlice } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import { PageSideContext, usePageSide } from '../components/Page';
import Press, { hitSlopFor } from '../components/Press';
import Type from '../components/Type';
import Icon from '../components/Icon';
import SectionLabel from '../components/SectionLabel';
import Button from '../components/Button';
import ChoiceSheet from '../components/ChoiceSheet';
import { NavRow, NavGroup } from '../components/NavRow';
import EmptyState from '../components/EmptyState';
import SearchBar from '../components/SearchBar';
import RecentSessionCard from '../components/RecentSessionCard';
import SwipeActionsRow, { swipeAccessibilityProps } from '../components/SwipeActionsRow';
import { getRecentCompletedWorkouts, getCompletedWorkoutCount, getCompletedWorkoutsBetween, getWorkoutSetsForWorkoutIds, getExerciseLookup } from '../lib/database';
import { logError } from '../lib/errorLog';
import { buildSessionReport, sessionSummaryParams } from '../lib/sessionReport';
import { workoutDayMs, workoutDayKey } from '../lib/workoutDate';
import { historyWorkoutTitle } from '../lib/sessionShareData';
import {
  groupRowsByMonth, flattenMonthSections, plainRowEntries, dayOutcome,
  noSessionOnLabel, sessionsOnDayLabel, sessionCountLabel, searchScopeLine,
} from '../lib/historyGroups';
import useAppStore from '../store/useAppStore';
import { SkeletonRow } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import useSessionOptions from '../hooks/useSessionOptions';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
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
//
// LOC-868 (F-224): a row keeps its set rows and the lookup so a tap opens the
// summary with `sessionSummaryParams`, the very payload Train sends.
function buildHistoryRows(page, pageSets, lookup) {
  const setsByWorkout = new Map();
  for (const s of pageSets) {
    const arr = setsByWorkout.get(s.workoutId);
    if (arr) arr.push(s); else setsByWorkout.set(s.workoutId, [s]);
  }
  return page.map(w => {
    const sets = setsByWorkout.get(w.id) || [];
    const report = buildSessionReport(sets, lookup);
    return {
      // `title` is what the row, its menu and its summary call the session: a blank workout is named
      // by what was done and when (historyWorkoutTitle); a routine or given name stands.
      workout: { ...w, title: historyWorkoutTitle(w, { exerciseNames: report.allExerciseNames, atMs: w.startedAt ?? workoutDayMs(w) }) },
      sets,
      lookup,
      setCount: report.setCount,
      workingSetCount: report.workingSetCount,
      exerciseCount: report.exerciseCount,
      tonnage: report.tonnage,
      // allExerciseNames is the FULL list (search needs every exercise in
      // the session); exerciseNames stays capped at 4 for the row's names
      // line, unchanged from before.
      exerciseNames: report.exerciseNames,
      allExerciseNames: report.allExerciseNames,
      // O4: derived from the same lookup, no extra query.
      muscleGroup: classifyMuscleGroup(report.primaryMuscles),
    };
  });
}

const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const S = redesignTokens.space;

export default function WorkoutHistoryScreen({ navigation }) {
  const { user, units = 'kg' } = useAppStore(useShallow(s => ({ user: s.user, units: s.units })));
  const t = useTheme();
  const side = usePageSide();
  const { width: windowWidth } = useWindowDimensions();
  const toast = useToast();
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
  const [filterSheet, setFilterSheet] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null); // Date | null
  // A3(c) (progress-tab audit 2026-09-24, second pass; reworked per lead
  // review): full row data for the VISIBLE calendar month only, from the
  // dedicated ranged read -- correct for any month, never just the loaded
  // page. Both the calendar's trained-day dots AND the row list under it
  // read from this SAME data (never a dot with no matching row). null
  // while unloaded/unavailable; both fall back to the loaded page
  // (`workouts`) in that case, exactly the pre-fix behaviour.
  const [monthRows, setMonthRows] = useState(null);
  // Bumped to force the visible month to refetch outside its own deps
  // (viewMode/month/user.id) -- specifically after a delete, so a session
  // removed while its month is open drops both its dot and its row.
  const [monthReloadKey, setMonthReloadKey] = useState(0);
  // Repeat and Delete, from a hold on a row (and the screen reader's Options action) and from the
  // summary a row opens: one producer (LOC-976 D9). After a delete the list and the open calendar month are reloaded.
  const sessionOptions = useSessionOptions({ navigation });
  // F-228: a delete holds its rows for five seconds of Undo. When a window closes without Undo the rows are gone, so
  // the list and the open calendar month are read again (A3(c): the month's own deps do not change on a delete, so
  // without this a month would keep the deleted session's dot and row). Undo shrinks the set too and reloads the
  // same rows, which is harmless.
  const pendingDeleteCount = sessionOptions.pendingDeletes.size;
  const lastPendingCountRef = useRef(0);
  useEffect(() => {
    if (pendingDeleteCount < lastPendingCountRef.current) {
      loadWorkouts({ quiet: true });
      setMonthReloadKey(k => k + 1);
    }
    lastPendingCountRef.current = pendingDeleteCount;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDeleteCount]);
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
    // A refresh supersedes any page still being read in, so its "more" spinner
    // can never be left on by a request this one made stale.
    setLoadingMore(false);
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

  // A3(b): the next page, read from the last-loaded row's own attributed
  // timestamp (the same COALESCE(ended_at, started_at, created_at)
  // getRecentCompletedWorkouts sorts and pages on) AND its id -- a plain
  // timestamp cursor would skip a session sharing that exact millisecond with
  // the boundary row (imported/restored history can carry identical
  // timestamps), so the id breaks the tie the same way the read's own ORDER BY
  // does. Guards against a concurrent refresh (loadRequestRef, same pattern as
  // loadWorkouts' isCurrentRequest) so a pull-to-refresh that lands mid-fetch
  // can never have a stale older page appended onto a fresh list.
  // Returns the next rows, [] when nothing older exists, or null when there was
  // no cursor to read from or the read went stale.
  async function fetchNextRows(fromRows, requestId) {
    const last = fromRows[fromRows.length - 1]?.workout;
    const attributedAt = last ? (last.endedAt ?? last.startedAt ?? last.createdAt ?? null) : null;
    if (attributedAt == null || last?.id == null) return null;
    const nextPage = await getRecentCompletedWorkouts(user.id, 50, { attributedAt, id: last.id });
    if (loadRequestRef.current !== requestId) return null;
    if (!nextPage.length) return [];
    const [pageSets, lookup] = await Promise.all([
      getWorkoutSetsForWorkoutIds(nextPage.map(w => w.id)),
      getExerciseLookup(),
    ]);
    if (loadRequestRef.current !== requestId) return null;
    return buildHistoryRows(nextPage, pageSets, lookup);
  }

  // A3(b): "Show more" appends the next page to the existing list.
  async function handleShowMore() {
    if (!user?.id || loadingMore) return;
    const requestId = loadRequestRef.current;
    setLoadingMore(true);
    try {
      const nextRows = await fetchNextRows(workouts, requestId);
      if (nextRows === null) return;
      if (!nextRows.length) {
        // The count read said there was more but nothing came back (a race
        // with a delete, most likely) -- correct the count down so "Show
        // more" disappears instead of retrying forever.
        setCompletedCount(workouts.length);
        return;
      }
      setWorkouts(prev => [...prev, ...nextRows]);
    } catch (e) {
      logError('WorkoutHistoryScreen.handleShowMore', e, { userId: user?.id });
      toast.show('Could not load more workouts. Please try again.', { variant: 'error' });
    } finally {
      if (loadRequestRef.current === requestId) setLoadingMore(false);
    }
  }

  // F-232: "Search all sessions" pages in everything older than the loaded
  // page, page by page with the same keyset read as "Show more", so the search
  // that follows covers the whole history. No new read and no schema change.
  async function handleSearchAll() {
    if (!user?.id || loadingMore) return;
    const requestId = loadRequestRef.current;
    setLoadingMore(true);
    let rows = workouts;
    try {
      // Bounded: a page is 50 sessions, so this reads at most 10,000.
      for (let pages = 0; pages < 200; pages += 1) {
        if (completedCount != null && rows.length >= completedCount) break;
        const nextRows = await fetchNextRows(rows, requestId);
        if (nextRows === null) return;
        if (!nextRows.length) { setCompletedCount(rows.length); break; }
        rows = [...rows, ...nextRows];
        setWorkouts(rows);
      }
    } catch (e) {
      logError('WorkoutHistoryScreen.handleSearchAll', e, { userId: user?.id });
      toast.show('Could not search all workouts. Please try again.', { variant: 'error' });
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

  // F-224: History opens the summary with the payload Train sends
  // (`sessionSummaryParams`, plus the routine), read-only.
  function openSummary(item) {
    navigation.navigate('WorkoutSummary', {
      ...sessionSummaryParams(item.workout, item.sets, item.lookup),
      // Founder device report 2026-08-24: the summary needs the routine to
      // title the session with, or its share card falls back to a join of the
      // first two exercise names.
      routineId: item.workout.routineId ?? null,
      routineName: item.workout.routineName ?? null,
      ...(item.workout.routineName ? {} : { sessionTitle: item.workout.title }),
    });
  }

  // ─── Filtering logic ────────────────────────────────────────────────────────
  const filteredWorkouts = useMemo(() => {
    // A3(c) (reworked per lead review): calendar mode filters over the
    // visible month's own rows (monthRows) once they've loaded, falling
    // back to the loaded page exactly as before while they haven't -- so
    // the grid's dots (trainedDatesSet, below) and the list under it are
    // always built from the SAME source (never a dot with no row, or a
    // row whose day has no dot). List mode is unchanged: it always
    // filters the loaded page and pages further with "Show more".
    let result = viewMode === 'calendar' ? (monthRows ?? workouts) : workouts;
    // F-228: a session deleted inside its Undo window is already gone from the list.
    if (sessionOptions.pendingDeletes.size) result = result.filter(item => !sessionOptions.pendingDeletes.has(item.workout.id));

    // L07-F11: text search runs first, so it composes with the calendar day/
    // month narrowing and filter chips below rather than being bypassed by
    // them (a search should still narrow a selected calendar day).
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(item =>
        item.workout.title?.toLowerCase().includes(q) ||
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
  }, [workouts, monthRows, filter, viewMode, calendarDate, selectedDay, search, sessionOptions.pendingDeletes]);

  // The list's entries: month sections in list mode (the heading a long list is
  // scanned by), the plain rows in calendar mode (one month is on screen).
  const entries = useMemo(
    () => (viewMode === 'calendar' ? plainRowEntries(filteredWorkouts) : flattenMonthSections(groupRowsByMonth(filteredWorkouts))),
    [filteredWorkouts, viewMode],
  );

  // ─── Calendar helpers ────────────────────────────────────────────────────────
  // A3(c) (reworked per lead review): the SAME source as filteredWorkouts
  // above (monthRows once loaded, else the loaded page) -- so a dotted day
  // always has a matching row, and a row's day is always dotted. Fall
  // back to the loaded page's own derivation only while the month read is
  // still in flight or unavailable (e.g. offline), so the grid never
  // regresses to fully blank for the months it WOULD already get right
  // from the loaded page (the current/most recent months).
  const calendarSourceAll = viewMode === 'calendar' ? (monthRows ?? workouts) : workouts;
  const calendarSource = useMemo(
    () => (sessionOptions.pendingDeletes.size
      ? calendarSourceAll.filter(item => !sessionOptions.pendingDeletes.has(item.workout.id))
      : calendarSourceAll),
    [calendarSourceAll, sessionOptions.pendingDeletes],
  );
  const trainedDatesSet = useMemo(
    () => new Set(calendarSource.map(item => workoutDayKey(item.workout))),
    [calendarSource],
  );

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

  // F-225: a day's tap. One session opens it; several show how many and list
  // them; a day with none says so (it used to return silently).
  function handleDayPress(cellDate) {
    const outcome = dayOutcome(calendarSource, cellDate);
    if (outcome.kind === 'one') {
      openSummary(outcome.rows[0]);
      return;
    }
    setSelectedDay(prev => (prev && isSameDay(prev, cellDate) ? null : cellDate));
  }

  const calendarCells = viewMode === 'calendar' ? buildCalendarCells() : [];
  const today = new Date();
  const searching = search.trim().length > 0;
  const hasNarrowedEmpty = !loading && !loadError && (workouts.length > 0 || (monthRows?.length ?? 0) > 0) && filteredWorkouts.length === 0;
  const activeFilterLabel = FILTERS.find(f => f.key === filter)?.label || 'selected';
  // A3(a): the TRUE completed-session count when it loaded successfully;
  // falls back to the loaded page's length (the old behaviour) while the
  // count is still unloaded or failed, so a transient read failure never
  // shows "undefined sessions".
  const headerSessionCount = completedCount ?? workouts.length;
  // A3(b): more sessions exist beyond the loaded page(s) -- offer "Show
  // more" (list view only; calendar view pages by month instead).
  const canShowMore = viewMode === 'list' && completedCount != null && workouts.length < completedCount;
  // F-232: what a search over the loaded page has not read.
  const scopeLine = viewMode === 'list' && searching ? searchScopeLine(workouts.length, completedCount) : null;
  const dayCountLine = viewMode === 'calendar' && selectedDay && filteredWorkouts.length > 1
    ? sessionsOnDayLabel(filteredWorkouts.length, selectedDay)
    : null;

  const narrowedEmptyTitle = (() => {
    if (searching) return `No matches for "${search.trim()}"`;
    if (viewMode === 'calendar' && selectedDay) return noSessionOnLabel(selectedDay);
    if (filter === 'month') return 'No workouts this month';
    if (filter !== 'all') return `No ${activeFilterLabel.toLowerCase()} workouts found`;
    if (viewMode === 'calendar') return `No workouts in ${format(calendarDate, 'MMMM')}`;
    return 'No workouts match this view';
  })();
  const narrowedEmptyText = (() => {
    if (searching) {
      return scopeLine
        ? `${scopeLine.replace('Searching', 'Searched')}. Search all workouts to look further back.`
        : 'Try a different exercise or workout name, or clear the search to see everything.';
    }
    if (viewMode === 'calendar' && selectedDay) {
      return 'Days with a mark have a workout. Pick one, or show the whole month.';
    }
    if (filter !== 'all') {
      return 'Your workouts are still saved. This filter just does not match any completed workouts yet.';
    }
    return 'Your workouts are still saved. This calendar month just has no completed workouts.';
  })();
  // The calendar block already carries "Show all this month" for a picked day.
  const dayPicked = viewMode === 'calendar' && !!selectedDay && !searching;

  function showAllSessions() {
    setFilter('all');
    setSelectedDay(null);
    setViewMode('list');
    setSearch('');
  }

  const ink = t.colors.textPrimary;

  function renderCalendarHeader() {
    return (
      <View style={styles.calendarHeader}>
        <Press
          label="Previous month"
          onPress={() => {
            setCalendarDate(prev => subMonths(prev, 1));
            setSelectedDay(null);
          }}
          style={styles.navTarget}
        >
          <Icon name="chevron-back" role="control" color={t.colors.textSecondary} />
        </Press>
        <Type role="labelStrong">{format(calendarDate, 'MMMM yyyy')}</Type>
        <Press
          label="Next month"
          onPress={() => {
            setCalendarDate(prev => addMonths(prev, 1));
            setSelectedDay(null);
          }}
          style={styles.navTarget}
        >
          <Icon name="chevron-forward" role="control" color={t.colors.textSecondary} />
        </Press>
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

    // F-194: a day is a 48 dp target. A column is a seventh of the width; at the
    // narrowest widths that is a little under 48, so the hit area is widened
    // sideways (hitSlopFor) and never up or down, where the next week sits.
    const columnWidth = (windowWidth - side * 2) / 7;
    const sideSlop = hitSlopFor(columnWidth).left;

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
            <Press
              key={di}
              label={`${format(cellDate, 'd MMMM')}${trained ? ', trained' : ''}`}
              onPress={() => handleDayPress(cellDate)}
              hitSlop={{ top: 0, bottom: 0, left: sideSlop, right: sideSlop }}
              accessibilityState={{ selected: !!isSelected }}
              style={styles.calendarCell}
            >
              <View style={[
                styles.dayCircle,
                trained && { backgroundColor: t.colors.primaryBg },
                isToday && { borderColor: ink, borderWidth: StyleSheet.hairlineWidth },
                isSelected && { backgroundColor: t.colors.primaryFill },
              ]}>
                <Type role="valueSmall" tone={isSelected ? 'onInk' : trained ? 'ink' : 'muted'}>{dayNum}</Type>
              </View>
            </Press>
          );
        })}
      </View>
    ));
  }

  const listHeader = viewMode === 'calendar' ? (
    <View style={styles.calendarWrap}>
      {renderCalendarHeader()}
      {/* Day-of-week headers */}
      <View style={styles.calendarRow}>
        {DAY_HEADERS.map((h, i) => (
          <View key={i} style={styles.calendarCell}>
            <Type role="detail" tone="muted">{h}</Type>
          </View>
        ))}
      </View>
      {renderCalendarGrid()}
      {selectedDay ? (
        <View style={styles.clearDayRow}>
          <Button
            title="Show all this month"
            variant="secondary"
            size="sm"
            fullWidth={false}
            onPress={() => setSelectedDay(null)}
            accessibilityLabel="Show all this month"
          />
        </View>
      ) : null}
    </View>
  ) : null;

  // A3(b): a calm, factual line naming exactly how many of the total are
  // showing, plus the control that loads the next page and appends it.
  const listFooter = canShowMore ? (
    <View style={styles.showMoreWrap}>
      <Type role="detail" tone="muted" style={styles.showMoreNote}>
        {`Showing the latest ${workouts.length} of ${completedCount} workouts`}
      </Type>
      {/* Design round 3 (2026-12-20, X-006): a row of its own panel with the kit chevron, not a heavier outline button. */}
      <NavGroup>
        <NavRow
          first
          label={loadingMore ? 'Loading more workouts' : 'Show more'}
          onPress={loadingMore ? undefined : handleShowMore}
          accessibilityLabel="Show more workouts"
        />
      </NavGroup>
    </View>
  ) : null;

  function renderEntry({ item: entry, index }) {
    if (entry.type === 'header') {
      return (
        <View style={styles.sectionHead}>
          <SectionLabel heading>{entry.title}</SectionLabel>
        </View>
      );
    }
    const item = entry.item;
    // Swipe left: Edit and Delete, the menu's own routes (Delete keeps its confirmation and its five seconds of Undo,
    // so a full swipe only opens the buttons).
    const swipeActions = [
      { key: 'edit', label: 'Edit workout', shortLabel: 'Edit', icon: 'create-outline', onPress: () => sessionOptions.editSession(item.workout) },
      { key: 'delete', label: 'Delete workout', shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: () => sessionOptions.deleteSession(item.workout) },
    ];
    // Design audit 2026-12-19 (#50): each month's sessions are one filled panel (r12, 16 inset), as the Filter
    // panel above them, not bare hairline rows beside it. The list is virtualised, so each row draws its own slice.
    const firstInMonth = index === 0 || entries[index - 1]?.type === 'header';
    const lastInMonth = index === entries.length - 1 || entries[index + 1]?.type === 'header';
    return (
      <View
        style={[
          styles.panelSlice,
          { backgroundColor: t.colors.surface },
          firstInMonth && styles.panelSliceFirst,
          lastInMonth && styles.panelSliceLast,
        ]}
      >
      <SwipeActionsRow actions={swipeActions}>
          <RecentSessionCard
            workout={item.workout}
            atMs={workoutDayMs(item.workout)}
            stats={{ setCount: item.setCount, workingSetCount: item.workingSetCount, tonnage: item.tonnage }}
            units={units}
            // The first row under a month heading (or the first of the list) draws no hairline above it, as the approved frame.
            first={index === 0 || entries[index - 1]?.type === 'header'}
            onPress={() => openSummary(item)}
            onOptions={() => sessionOptions.openOptions(item.workout)}
            swipeA11y={swipeAccessibilityProps(swipeActions)}
          />
      </SwipeActionsRow>
      </View>
    );
  }

  // D255: a count is a claim about the person's history, so none is drawn while it is unread or after the read
  // failed with nothing loaded.
  const nothingRead = (loading || loadError) && workouts.length === 0 && completedCount == null;
  const countLine = nothingRead ? '' : dayCountLine || sessionCountLabel(headerSessionCount);
  // With no sessions at all there is nothing to search or filter; both return with the first session.
  const canNarrow = loading || workouts.length > 0 || (completedCount ?? 0) > 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageSideContext.Provider value={side}>
        <ScreenHeader
          variant="stack"
          title="All workouts"
          onBack={() => navigation?.goBack?.()}
        />
        {/* The fixed header (D4): the count, the search and the filters stay in
            place while the sessions scroll. */}
        <View style={styles.fixed}>
          <View style={[styles.countRow, { paddingHorizontal: side }]}>
            <Type role="sub" tone="muted">{countLine}</Type>
            <View style={styles.countActions}>
            <Press
              label={viewMode === 'calendar' ? 'Switch to list view' : 'Switch to calendar view'}
              onPress={() => {
                setViewMode(prev => (prev === 'list' ? 'calendar' : 'list'));
                setSelectedDay(null);
              }}
              style={styles.navTarget}
            >
              <Icon
                name={viewMode === 'calendar' ? 'list-outline' : 'calendar'}
                role="control"
                color={viewMode === 'calendar' ? ink : t.colors.textSecondary}
              />
            </Press>
            </View>
          </View>

          {/* L07-F11: search past workouts by exercise or workout name */}
          {canNarrow ? (
            <View style={{ paddingHorizontal: side }}>
              <SearchBar
                value={search}
                onChangeText={setSearch}
                placeholder="Search workouts"
                accessibilityLabel="Search workout history by exercise or workout name"
                hairline
              />
            </View>
          ) : null}

          {scopeLine ? (
            <View style={[styles.scopeRow, { paddingHorizontal: side }]}>
              <Type role="detail" tone="muted" style={styles.scopeText}>{scopeLine}</Type>
              <Button
                title="Search all workouts"
                variant="secondary"
                size="sm"
                fullWidth={false}
                loading={loadingMore}
                onPress={handleSearchAll}
                accessibilityLabel="Search all workouts"
              />
            </View>
          ) : null}

          {/* LOC-1117 (CEO ruling c): the filter is one plain row that opens a picker, not a row of chips. */}
          <View style={{ paddingHorizontal: side }}>
            <NavGroup>
              {canNarrow ? (
                <NavRow
                  first
                  label="Filter"
                  sub={FILTERS.find(f => f.key === filter)?.label ?? 'All'}
                  onPress={() => setFilterSheet(true)}
                  accessibilityLabel={`Filter: ${FILTERS.find(f => f.key === filter)?.label ?? 'All'}. Opens the list of filters`}
                />
              ) : null}
              {/* F-172: a workout that was done on another day is logged here, on the list of sessions it will join. It is a row
                  beside Filter (not a wrapping header link); the calendar toggle above stays, as it does something else: it
                  switches this list between the month calendar and the list. */}
              <NavRow
                first={!canNarrow}
                label="Log a past workout"
                onPress={() => navigation.navigate('SessionEdit', { mode: 'log' })}
                accessibilityLabel="Log a past workout"
              />
            </NavGroup>
          </View>
        </View>

        <FlashList
          // Dragging the results puts the keyboard away (owner report 22 Dec 2026: a search keyboard never left the screen).
          keyboardDismissMode="on-drag"
          data={entries}
          keyExtractor={entry => entry.key}
          getItemType={entry => entry.type}
          renderItem={renderEntry}
          // F-225: with the keyboard up, the first tap on a row or day must
          // act, not just dismiss the keyboard.
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: side, paddingBottom: S.xl }}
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
              // window feel instant even on a fresh database. It always ends:
              // loadWorkouts clears `loading` in its finally.
              <View style={styles.skeletons}>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </View>
            ) : loadError ? (
              <EmptyState
                icon="alert-circle-outline"
                title="Could not load workout history"
                text="Your saved workouts are safe on this phone."
                actionLabel="Try again"
                onAction={loadWorkouts}
                actionAccessibilityLabel="Try loading workout history again"
              />
            ) : hasNarrowedEmpty ? (
              <EmptyState
                icon={viewMode === 'calendar' ? 'calendar-outline' : 'filter-outline'}
                title={narrowedEmptyTitle}
                text={narrowedEmptyText}
                actionLabel={scopeLine ? 'Search all workouts' : dayPicked ? undefined : 'Show all workouts'}
                onAction={scopeLine ? handleSearchAll : dayPicked ? undefined : showAllSessions}
                actionAccessibilityLabel={scopeLine ? 'Search all workouts' : 'Show all workouts'}
                secondaryLabel={scopeLine ? 'Show all workouts' : undefined}
                secondaryKind="action"
                onSecondary={scopeLine ? showAllSessions : undefined}
                secondaryAccessibilityLabel="Show all workouts"
              />
            ) : (
              <EmptyState
                icon="barbell-outline"
                title="Your workouts will appear here"
                text="Completed workouts appear here, saved automatically when you finish."
                actionLabel="Build a workout"
                onAction={() => navigateInStackOrCrossTab(navigation, 'HomeTab', 'BuildWorkout')}
                actionAccessibilityLabel="Build a workout"
              />
            )
          }
        />
      </PageSideContext.Provider>
      {sessionOptions.menu}
      <ChoiceSheet
        visible={filterSheet}
        onClose={() => setFilterSheet(false)}
        title="Filter workouts"
        options={FILTERS}
        selectedKey={filter}
        onSelect={(key) => { setFilter(key); setSelectedDay(null); setFilterSheet(false); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  panelSlice: { ...panelSlice.side, paddingHorizontal: redesignTokens.space.lg, overflow: 'hidden' },
  panelSliceFirst: { ...panelSlice.first, borderTopLeftRadius: redesignTokens.round.panel, borderTopRightRadius: redesignTokens.round.panel },
  panelSliceLast: { ...panelSlice.last, borderBottomLeftRadius: redesignTokens.round.panel, borderBottomRightRadius: redesignTokens.round.panel },
  safe: { flex: 1 },
  // Usability round one (X10-013, 2026-12-20): the search, the scope caption and its button, and the Filter card are blocks
  // of the fixed header, one block gap (S.md) apart. They were 7 to 9 px apart.
  fixed: { gap: S.md, paddingBottom: S.sm },
  countRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: touchTarget.minimum,
  },
  countActions: { flexDirection: 'row', alignItems: 'center' },
  navTarget: { width: touchTarget.minimum, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  scopeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: S.sm, rowGap: S.md },
  scopeText: { flexShrink: 1 },

  sectionHead: { paddingTop: S.lg, paddingBottom: S.xs },
  skeletons: { gap: S.md },

  // ── Calendar ───────────────────────────────────────────────────────────────
  calendarWrap: { paddingBottom: S.sm },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calendarRow: { flexDirection: 'row' },
  calendarCell: { flex: 1, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  dayCircle: {
    width: 36, height: 36, borderRadius: circle(36),
    alignItems: 'center', justifyContent: 'center',
  },
  clearDayRow: { alignItems: 'center', paddingTop: S.xs },

  // A3(b) (progress-tab audit 2026-09-24, second pass): the "Show more"
  // footer, below the loaded page when more completed sessions exist.
  showMoreNote: { textAlign: 'center' },
  showMoreWrap: { alignItems: 'stretch', gap: S.sm, paddingTop: S.md },
});
