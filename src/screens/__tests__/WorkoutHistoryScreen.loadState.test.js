// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
import { create, act } from 'react-test-renderer';

// C6 (audit 2026-10-17): the screen reloads on focus; outside a navigator the
// focus hook runs its effect once on mount.
// LOC-1025: Repeat as-is takes the shared start path (useSessionStart + the readiness
// sheet); this suite is about the history list, so both are stubbed here and the
// start path has its own suite (src/lib/__tests__/sessionStart.test.js).
const mockBegin = jest.fn();
jest.mock('../../hooks/useSessionStart', () => ({ __esModule: true, default: () => ({ begin: (...a) => mockBegin(...a), sheetProps: {} }) }));
jest.mock('../../components/SessionIntentSheet', () => () => null);
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
// LOC-1024 (F-405): the history screen now reaches the shared repeat hook, which draws the readiness sheet (haptics).
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn(), error: jest.fn() }));
jest.mock('../../lib/sessionAdjustments', () => ({ computeAndLogSessionAdjustments: jest.fn(() => Promise.resolve([])) }));
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  // R9 (D70): the repeat menu moved onto PeekMenu, which imports the
  // haptics vocabulary (expo-haptics) - mocked out like the other shared
  // components above so this render-only suite stays hermetic.
  return React.forwardRef(() => null);
});
jest.mock('../../components/ScreenHeader', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return ({ title }) => React.createElement(Text, null, title);
});
jest.mock('../../components/PressableCard', () => {
  const React = require('react');
  const { View } = require('react-native');
  return ({ children }) => React.createElement(View, null, children);
});
jest.mock('../../components/Card', () => {
  const React = require('react');
  const { View } = require('react-native');
  return ({ children }) => React.createElement(View, null, children);
});
jest.mock('../../components/Chip', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ label, onPress, accessibilityLabel, accessibilityRole }) => (
    React.createElement(
      TouchableOpacity,
      { onPress, accessibilityLabel, accessibilityRole },
      React.createElement(Text, null, label),
    )
  );
});
jest.mock('../../components/Button', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, accessibilityLabel }) => (
    React.createElement(
      TouchableOpacity,
      { onPress, accessibilityLabel },
      React.createElement(Text, null, title),
    )
  );
});
jest.mock('../../components/Illustrations', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { EmptyWorkoutsIllustration: () => React.createElement(Text, null, 'empty illustration') };
});
jest.mock('../../components/Skeleton', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { SkeletonRow: () => React.createElement(Text, null, 'loading row') };
});
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({ data = [], ListEmptyComponent, ListHeaderComponent, refreshControl }) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(
      View,
      { refreshControl },
      ListHeaderComponent,
      data.length === 0 ? ListEmptyComponent : null,
    );
  },
}));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' },
    startWorkout: jest.fn(),
    session: null,
  })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/database', () => ({
  getRecentCompletedWorkouts: jest.fn(),
  // A3(a)/(c) (progress-tab audit 2026-09-24, second pass): bare jest.fn()
  // doubles (unmocked -> resolve to undefined via `await`, never throw) so
  // every existing test in this file keeps its old, page-length-derived
  // behaviour untouched; tests that exercise the new count/range reads
  // mock these explicitly.
  getCompletedWorkoutCount: jest.fn(),
  getCompletedWorkoutsBetween: jest.fn(),
  getWorkoutSetsForWorkoutIds: jest.fn(),
  getAllExercises: jest.fn(),
  // D218 (founder order 2026-10-03, audit F-2): History reads the unfiltered
  // exercise lookup; each test's own getAllExercises fixture stays the
  // contract by bridging the lookup to it.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  createWorkout: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getRoutineExercisesWithDetails: jest.fn(),
  deleteWorkoutAndSets: jest.fn(),
}));
jest.mock('../../lib/syncQueue', () => ({ enqueueSyncOp: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));

import WorkoutHistoryScreen from '../WorkoutHistoryScreen';
import { getRecentCompletedWorkouts, getWorkoutSetsForWorkoutIds, getAllExercises } from '../../lib/database';
import { logError } from '../../lib/errorLog';
import SearchBar from '../../components/SearchBar';

// The screen plus the hook that holds its row actions (LOC-976 D9: Repeat as-is, View in Plans and Delete are one
// producer read by the History row and by the summary), so the copy guards below still read the strings the person sees.
const WORKOUT_HISTORY_SOURCE = ['../WorkoutHistoryScreen.js', '../../hooks/useSessionOptions.js', '../../hooks/useRepeatSession.js'].map((f) => require('fs').readFileSync(
  require('path').resolve(__dirname, f),
  'utf8',
)).join('\n');

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

// LOC-1117 (CEO ruling c): the filter is one plain row that opens a picker; choose a filter by opening it and tapping the option.
async function pickFilter(tree, label) {
  await act(async () => { tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Filter: ') && typeof n.props.onPress === 'function')[0].props.onPress(); });
  await act(async () => { tree.root.findByProps({ accessibilityLabel: label }).props.onPress(); });
}

describe('WorkoutHistoryScreen load states', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // EP-20/UI-10 (Codex end-user-polish audit): getRecentCompletedWorkouts is a
  // LOCAL SQLite read (src/lib/database.js), never a network call, so a
  // failure here must never claim a connection problem.
  test('shows a retryable error instead of the empty state when workout history fails to load', async () => {
    getRecentCompletedWorkouts.mockRejectedValue(new Error('offline'));

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    let text = flattenText(tree.toJSON());
    expect(text).toContain('Could not load workout history');
    expect(text).toContain('Your saved workouts are safe on this phone.');
    expect(text).not.toContain('0 workouts');
    expect(text).not.toContain('0 sessions');
    expect(text).not.toContain('Check your connection');
    expect(text).toContain('Try again');
    expect(text).not.toContain('Your workouts will appear here');
    expect(text).not.toContain('Your sessions will appear here');
    expect(logError).toHaveBeenCalledWith(
      'WorkoutHistoryScreen.loadWorkouts',
      expect.any(Error),
      { userId: 'u1' },
    );

    const retry = tree.root.findByProps({ accessibilityLabel: 'Try loading workout history again' });
    await act(async () => {
      retry.props.onPress();
    });
    await flush();

    expect(getRecentCompletedWorkouts).toHaveBeenCalledTimes(2);
    text = flattenText(tree.toJSON());
    expect(text).toContain('Could not load workout history');
  });

  test('fetches sets for at most the 50 visible recent sessions', async () => {
    const workouts = Array.from({ length: 55 }, (_, index) => ({
      id: `w${index}`,
      userId: 'u1',
      startedAt: Date.now() - index * 3600000,
      endedAt: Date.now() - index * 3600000 + 1800000,
      isCompleted: true,
      name: `Workout ${index}`,
    }));
    getRecentCompletedWorkouts.mockResolvedValue(workouts);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    await act(async () => {
      create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    expect(getRecentCompletedWorkouts).toHaveBeenCalledWith('u1', 50);
    expect(getWorkoutSetsForWorkoutIds).toHaveBeenCalledWith(
      workouts.slice(0, 50).map(w => w.id),
    );
  });

  test('shows a filter-specific empty state when saved workouts are narrowed away', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([{
      id: 'leg-day',
      userId: 'u1',
      startedAt: Date.now(),
      endedAt: Date.now() + 1800000,
      isCompleted: true,
      name: 'Leg Day',
    }]);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    await pickFilter(tree, 'Upper');

    let text = flattenText(tree.toJSON());
    expect(text).toContain('No upper workouts found');
    expect(text).toContain('Your workouts are still saved.');
    expect(text).toContain('Show all workouts');
    expect(text).not.toContain('Your workouts will appear here');
    expect(text).not.toContain('Your sessions will appear here');

    act(() => {
      tree.root.findByProps({ accessibilityLabel: 'Show all workouts' }).props.onPress();
    });

    text = flattenText(tree.toJSON());
    expect(text).toContain('1 workout');
    expect(text).not.toContain('No upper workouts found');
    expect(text).not.toContain('No upper sessions found');
  });

  test('L07-F11: search by exercise name narrows workout history, unmatched shows a search-specific empty state', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([
      {
        id: 'leg-day', userId: 'u1', startedAt: Date.now(), endedAt: Date.now() + 1800000,
        isCompleted: true, name: 'Leg Day',
      },
      {
        id: 'push-day', userId: 'u1', startedAt: Date.now() - 10000, endedAt: Date.now() - 8000,
        isCompleted: true, name: 'Push Day',
      },
    ]);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([
      { workoutId: 'leg-day', exerciseId: 'ex-squat', setType: 'straight' },
      { workoutId: 'push-day', exerciseId: 'ex-bench', setType: 'straight' },
    ]);
    getAllExercises.mockResolvedValue([
      { id: 'ex-squat', name: 'Squat' },
      { id: 'ex-bench', name: 'Bench Press' },
    ]);

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    let text = flattenText(tree.toJSON());
    expect(text).toContain('2 workouts');

    const search = tree.root.findByType(SearchBar);

    // Matches an exercise name in only one of the two sessions: the list
    // narrows without falling into the search-empty state.
    act(() => { search.props.onChangeText('squat'); });
    text = flattenText(tree.toJSON());
    expect(text).not.toContain('No matches for');

    // A query matching nothing (neither workout name nor any exercise name)
    // shows the search-specific empty state, not a generic one.
    act(() => { search.props.onChangeText('nonexistentmove'); });
    text = flattenText(tree.toJSON());
    expect(text).toContain('No matches for "nonexistentmove"');
    expect(text).toContain('Try a different exercise or workout name');
    expect(text).toContain('Show all workouts');

    // Clearing the search (via "Show all sessions") returns to the full list.
    act(() => {
      tree.root.findByProps({ accessibilityLabel: 'Show all workouts' }).props.onPress();
    });
    text = flattenText(tree.toJSON());
    expect(text).toContain('2 workouts');
    expect(text).not.toContain('No matches for');
  });

  test('L07-F11: search matches workout name, routine name and exercise name case-insensitively, and composes with the "This month" date filter', async () => {
    const longAgo = new Date(2000, 0, 15, 10, 0, 0).getTime();
    getRecentCompletedWorkouts.mockResolvedValue([
      {
        id: 'workout-name-match', userId: 'u1', startedAt: Date.now(), endedAt: Date.now() + 1800000,
        isCompleted: true, name: 'Deadlift Day',
      },
      {
        // Only this row carries the routine name, and it is dated long
        // before the current month - it is the one the date-filter
        // composition test below must exclude.
        id: 'routine-name-match', userId: 'u1', startedAt: longAgo, endedAt: longAgo + 1800000,
        isCompleted: true, name: 'Workout B', routineName: 'Push Pull Legs',
      },
      {
        id: 'exercise-name-match', userId: 'u1', startedAt: Date.now(), endedAt: Date.now() + 1800000,
        isCompleted: true, name: 'Workout C',
      },
      {
        id: 'no-match', userId: 'u1', startedAt: Date.now(), endedAt: Date.now() + 1800000,
        isCompleted: true, name: 'Random',
      },
    ]);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([
      { workoutId: 'workout-name-match', exerciseId: 'ex-bench', setType: 'straight' },
      { workoutId: 'exercise-name-match', exerciseId: 'ex-split-squat', setType: 'straight' },
      { workoutId: 'no-match', exerciseId: 'ex-bench', setType: 'straight' },
    ]);
    getAllExercises.mockResolvedValue([
      { id: 'ex-bench', name: 'Bench Press' },
      { id: 'ex-split-squat', name: 'Bulgarian Split Squat' },
    ]);

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    const search = tree.root.findByType(SearchBar);

    // Workout-name match, case-insensitive.
    act(() => { search.props.onChangeText('deadLIFT'); });
    expect(flattenText(tree.toJSON())).not.toContain('No matches for');

    // Routine-name match, case-insensitive (routineName is not on any other
    // row here, so a non-empty result proves the routine name is searched).
    act(() => { search.props.onChangeText('PUSH pull LEGS'); });
    expect(flattenText(tree.toJSON())).not.toContain('No matches for');

    // Exercise-name match, case-insensitive, for an exercise logged inside
    // the session rather than in its name or routine.
    act(() => { search.props.onChangeText('bulgarian SPLIT'); });
    expect(flattenText(tree.toJSON())).not.toContain('No matches for');

    // A query matching none of the four rows falls into the search-empty
    // state, proving the filter is not accidentally permissive.
    act(() => { search.props.onChangeText('nonexistentmove'); });
    expect(flattenText(tree.toJSON())).toContain('No matches for "nonexistentmove"');

    // Composition with the date filter: the routine-name match is the only
    // row dated outside the current month, so pairing that same search term
    // with "This month" must turn a non-empty result into the search-empty
    // state - proving search and date filter combine rather than the date
    // filter being bypassed.
    act(() => { search.props.onChangeText('PUSH pull LEGS'); });
    expect(flattenText(tree.toJSON())).not.toContain('No matches for');
    await pickFilter(tree, 'This month');
    expect(flattenText(tree.toJSON())).toContain('No matches for "PUSH pull LEGS"');
  });

  test('L07-F11: clearing the search field directly (not via "Show all sessions") restores the full, unfiltered list', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([{
      id: 'leg-day', userId: 'u1', startedAt: Date.now(), endedAt: Date.now() + 1800000,
      isCompleted: true, name: 'Leg Day',
    }]);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    const search = tree.root.findByType(SearchBar);

    act(() => { search.props.onChangeText('nonexistentmove'); });
    expect(flattenText(tree.toJSON())).toContain('No matches for "nonexistentmove"');

    // An empty query is not itself a narrowing filter: clearing the field
    // (as the SearchBar's own clear button does) must show the full list
    // again, the same as it was before any search was typed.
    act(() => { search.props.onChangeText(''); });
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('No matches for');
    expect(text).not.toContain('No workouts match this view');
    expect(text).not.toContain('No sessions match this view');
  });

  test('ignores stale overlapping refresh results before fetching sets', async () => {
    const older = deferred();
    const newer = deferred();
    getRecentCompletedWorkouts
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    const list = tree.root.find((node) => node.props.refreshControl);
    let refreshPromise;
    await act(async () => {
      refreshPromise = list.props.refreshControl.props.onRefresh();
      await Promise.resolve();
    });
    expect(getRecentCompletedWorkouts).toHaveBeenCalledTimes(2);

    await act(async () => {
      older.resolve([{ id: 'old', userId: 'u1', startedAt: 1, endedAt: 2, isCompleted: true }]);
      await Promise.resolve();
    });
    await flush();

    expect(getWorkoutSetsForWorkoutIds).not.toHaveBeenCalled();
    expect(flattenText(tree.toJSON())).toContain('loading row');

    await act(async () => {
      newer.resolve([{ id: 'new', userId: 'u1', startedAt: 3, endedAt: 4, isCompleted: true }]);
      await refreshPromise;
    });
    await flush();

    expect(getWorkoutSetsForWorkoutIds).toHaveBeenCalledTimes(1);
    expect(getWorkoutSetsForWorkoutIds).toHaveBeenCalledWith(['new']);
  });
});

// LOC-868 (piece 11): the expanded card, its per-card buttons and its own set
// formatter are gone. These source guards keep the rules they stood for, on the
// new row: no button on every row, one options control, one description of a
// logged set (src/lib/sessionSetFormat.js), the copy the actions say, and a
// calendar reset that is a named quiet action.
describe('WorkoutHistoryScreen summary polish', () => {
  test('F-233: the screen has no set formatter of its own (a logged set is described only by sessionSetFormat)', () => {
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('formatHistoryExerciseSummary');
    expect(WORKOUT_HISTORY_SOURCE).not.toMatch(/formatLoggedSet|workoutHelpers|actualReps|set_type|setType/);
    expect(WORKOUT_HISTORY_SOURCE).not.toMatch(/'bodyweight'|reps not logged|warm-ups only/);
  });

  test('F-231: no View summary, Repeat or Delete button on a row; the row is one tap and one options control', () => {
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('title="View summary"');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('title="Repeat"');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('accessibilityLabel="Delete workout"');
    expect(WORKOUT_HISTORY_SOURCE).not.toMatch(/expandedId|expandedSets|handleToggleExpand|accessibilityState=\{\{ expanded/);
    expect(WORKOUT_HISTORY_SOURCE).not.toMatch(/TouchableOpacity|PressableCard from/);
    expect(WORKOUT_HISTORY_SOURCE).toContain('<RecentSessionCard');
    expect(WORKOUT_HISTORY_SOURCE).toContain('onOptions={() => sessionOptions.openOptions(item.workout)}');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('View Details');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('View full summary');
  });

  test('L01-B37: the options menu and its copy say "workout" (the app\'s dominant term), not mixed with "session"', () => {
    // Source-level guard: pins the actual strings the repeat and delete
    // handlers show the user, so a future edit cannot silently reintroduce
    // the same-card "Repeat session" / "Delete workout" drift the audit
    // flagged (L01-B37). "workout" is the dominant term app-wide (grepped
    // 2026-07-09: src/screens+src/components sentence-like copy, "workout"
    // 62 vs "session" 39; raw string occurrences 228 vs 174).
    expect(WORKOUT_HISTORY_SOURCE).toContain('Could not repeat that workout. Please try again.');
    // RE-PINNED (B18): the confirm dialog and its copy are gone; Delete is undo-only (the dialog text no longer exists).
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('The workout and all its sets are removed');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('The session and all its sets are removed');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('Could not repeat that session');
    expect(WORKOUT_HISTORY_SOURCE).not.toContain('The workout and all its sets are removed');
    // The two menu entries, named for what they do. RE-POINTED (LOC-1024, F-405): "Repeat as-is" is "Repeat" (the app's
    // one repeat path) and "View in Plans", which was not a repeat, is gone.
    expect(WORKOUT_HISTORY_SOURCE).toContain("label: 'Repeat'");
    expect(WORKOUT_HISTORY_SOURCE).not.toContain("label: 'View in Plans'");
    expect(WORKOUT_HISTORY_SOURCE).toMatch(/label: 'Delete', destructive: true/);
  });

  // Re-pinned 2026-12-20: no bare text controls (lane T): the reset is a compact outlined button.
  test('the calendar reset is a quiet named action ("Show all this month"), not a local button style', () => {
    expect(WORKOUT_HISTORY_SOURCE).toContain('title="Show all this month"');
    expect(WORKOUT_HISTORY_SOURCE).toContain('accessibilityLabel="Show all this month"');
    expect(WORKOUT_HISTORY_SOURCE).toMatch(/title="Show all this month"[\s\S]*?variant="secondary"/);
    expect(WORKOUT_HISTORY_SOURCE).not.toMatch(/clearDayBtn|repeatBtn|viewBtn|deleteBtn|toggleBtn/);
  });
});
