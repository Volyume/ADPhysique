// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * WorkoutHistoryScreen.progressAudit20260924.test.js
 *
 * BUILD LANE A (progress-tab audit 2026-09-24, second pass).
 *
 * A3: a user with more than 50 completed sessions used to see a wrong
 * header total (workouts.length, capped at the loaded 50-row page) and an
 * older calendar month with no trained-day dots (LB-7 bounds the list to
 * the most recent 50; the calendar inherited that bound with nothing to
 * correct it). Pins: (a) the header shows the TRUE completed count
 * (getCompletedWorkoutCount), falling back to the loaded length only when
 * that read is unavailable; (b) "Show more" pages forward with a keyset
 * cursor ({ attributedAt, id }, not a plain timestamp -- a tie on the exact
 * millisecond would otherwise skip a session) and appends; (c) (reworked
 * per lead review) the calendar's trained-day dots and the card list under
 * it come from the SAME month-range read (getCompletedWorkoutsBetween,
 * full rows), so a dotted day always has a matching card and vice versa --
 * the first version of this fix read day-keys only, which could dot a day
 * with no session actually loaded for the list under it.
 *
 * A4: the history tonnage chip passed no exercise-type map to
 * calculateTonnage, so a distance/duration exercise's metres x seconds were
 * added as kilograms. Pins that exerciseTypeById (built from allExercises,
 * same shape LiftProgressScreen.js builds) now excludes them.
 *
 * A5: the row's accessibilityLabel exposed only the expand state, dropping the
 * visible duration and set-count chips from screen readers. Pins that the
 * label carries both, in the same wording.
 *
 * LOC-868 (piece 11): the card became a hairline row. The tonnage is on the row
 * itself (no expand), the label no longer carries an expand state, a single-
 * session day in the calendar opens that session, and Delete is in the row's
 * options menu. Each assertion below keeps its original intent.
 */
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
const mockPeekOpen = jest.fn();
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  return React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ open: mockPeekOpen }));
    return null;
  });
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
  return ({ title, onPress, accessibilityLabel, loading }) => (
    React.createElement(
      TouchableOpacity,
      { onPress, accessibilityLabel, accessibilityState: { busy: !!loading } },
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
// A3(b)/A4/A5: unlike the loadState.test.js mock (which only needs the
// header/empty text and never inspects an individual row), this one also
// renders ListFooterComponent AND actually calls renderItem per row --
// needed to reach into a card's own accessibilityLabel and tonnage text.
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({
    data = [], renderItem, keyExtractor, ListEmptyComponent, ListHeaderComponent, ListFooterComponent, refreshControl,
  }) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(
      View,
      { refreshControl },
      ListHeaderComponent,
      data.length === 0
        ? ListEmptyComponent
        : data.map((item, index) => React.createElement(
          View,
          { key: keyExtractor ? keyExtractor(item, index) : index },
          renderItem({ item, index }),
        )),
      ListFooterComponent,
    );
  },
}));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' }, startWorkout: jest.fn(), session: null, units: 'kg',
  })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/database', () => ({
  getRecentCompletedWorkouts: jest.fn(),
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
// LOC-1091: commitDelete refreshes the home-screen widget after the Undo window. This suite is about what History
// shows, not the widget, so the writer is replaced; left real it loaded and ran its whole read path inside the
// delete test's 5 s budget (about 0.7 s of 2 s when idle, enough to time out under load).
jest.mock('../../lib/widgets/writer', () => ({ writeWidgetSnapshot: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));

import { create, act } from 'react-test-renderer';
import WorkoutHistoryScreen from '../WorkoutHistoryScreen';
import PressableCard from '../../components/PressableCard';
import { appAlert } from '../../components/AppAlert';
import {
  getRecentCompletedWorkouts, getCompletedWorkoutCount, getCompletedWorkoutsBetween,
  getWorkoutSetsForWorkoutIds, getAllExercises, getWorkoutSetsForWorkout, deleteWorkoutAndSets,
} from '../../lib/database';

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

function workout(id, overrides = {}) {
  return {
    id, userId: 'u1', startedAt: Date.now() - 1000, endedAt: Date.now(),
    isCompleted: true, name: `Workout ${id}`, durationMinutes: 42,
    ...overrides,
  };
}

async function mount(navigate = jest.fn()) {
  let tree;
  await act(async () => { tree = create(<WorkoutHistoryScreen navigation={{ navigate }} />); });
  await flush();
  return tree;
}

// LOC-1002: load WorkoutHistoryScreen and the modules it requires lazily here, while Jest
// collects the file, not inside a test's budget. Measured cold in its own process:
// 5.5 s in its sixth test, which timed out, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../WorkoutHistoryScreen'));


// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('A3(a): header shows the TRUE completed count', () => {
  afterEach(() => jest.clearAllMocks());

  test('a user with more than 50 completed sessions sees the true total, not the loaded page length', async () => {
    const page = Array.from({ length: 50 }, (_, i) => workout(`w${i}`, {
      startedAt: Date.now() - i * 3600000, endedAt: Date.now() - i * 3600000 + 60000,
    }));
    getRecentCompletedWorkouts.mockResolvedValue(page);
    getCompletedWorkoutCount.mockResolvedValue(137);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    const tree = await mount();

    const text = flattenText(tree.toJSON());
    expect(text).toContain('137 workouts');
    expect(text).not.toContain('50 workouts');
    expect(text).not.toContain('50 sessions');
  });

  test('falls back to the loaded page length when the count read is unavailable, never "undefined sessions"', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w1')]);
    getCompletedWorkoutCount.mockRejectedValue(new Error('offline'));
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    const tree = await mount();

    const text = flattenText(tree.toJSON());
    expect(text).toContain('1 workout');
    expect(text).not.toContain('undefined');
  });
});

describe('A3(b): "Show more" pages forward from the loaded page and appends', () => {
  afterEach(() => jest.clearAllMocks());

  test('the calm line and control show only once more sessions exist, and disappear once everything is loaded', async () => {
    const firstPage = Array.from({ length: 50 }, (_, i) => workout(`w${i}`, {
      startedAt: Date.now() - i * 3600000, endedAt: Date.now() - i * 3600000 + 60000,
    }));
    const secondPage = [workout('w-older', {
      startedAt: Date.now() - 999 * 3600000, endedAt: Date.now() - 999 * 3600000 + 60000,
    })];
    getRecentCompletedWorkouts
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);
    getCompletedWorkoutCount.mockResolvedValue(51);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);

    const tree = await mount();

    let text = flattenText(tree.toJSON());
    expect(text).toContain('Showing the latest 50 of 51 workouts');

    const showMore = tree.root.findByProps({ accessibilityLabel: 'Show more workouts' });
    await act(async () => { showMore.props.onPress(); });
    await flush();

    // Pages forward using the LAST loaded row's own keyset cursor
    // ({ attributedAt, id }), the same pair getRecentCompletedWorkouts
    // sorts and pages on -- not a plain timestamp (a tie on the exact
    // millisecond would otherwise skip a session).
    expect(getRecentCompletedWorkouts).toHaveBeenCalledTimes(2);
    expect(getRecentCompletedWorkouts).toHaveBeenNthCalledWith(
      2, 'u1', 50, { attributedAt: firstPage[49].endedAt, id: firstPage[49].id },
    );

    text = flattenText(tree.toJSON());
    expect(text).toContain('51 workouts');
    expect(text).not.toContain('Showing the latest');
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Show more workouts' }).length).toBe(0);
  });
});

describe('A3(c): calendar dots and the card list under them are the SAME data', () => {
  afterEach(() => jest.clearAllMocks());

  function findTrainedDayCells(tree) {
    return tree.root.findAll(
      (n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.endsWith(', trained'),
    );
  }

  function findCardsWithLabel(tree, needle) {
    return tree.root.findAll(
      (n) => n.type === PressableCard
        && typeof n.props.accessibilityLabel === 'string'
        && n.props.accessibilityLabel.includes(needle),
    );
  }

  test('a session beyond the loaded page renders BOTH its dot and its card once the month loads, and tapping its day lists it', async () => {
    // Only ONE completed session is actually loaded (LB-7's 50-row page),
    // dated "now" -- day 5 of an arbitrary older month is never in it, so a
    // dot AND a card there can only come from getCompletedWorkoutsBetween.
    getRecentCompletedWorkouts.mockResolvedValue([workout('w-loaded')]);
    getCompletedWorkoutCount.mockResolvedValue(1);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);
    getCompletedWorkoutsBetween.mockImplementation(async (userId, startMs) => {
      const d = new Date(startMs);
      d.setDate(5);
      return [workout('w-month-old', { startedAt: d.getTime(), endedAt: d.getTime(), durationMinutes: 77 })];
    });

    const navigate = jest.fn();
    const tree = await mount(navigate);

    const toggle = tree.root.findByProps({ accessibilityLabel: 'Switch to calendar view' });
    await act(async () => { toggle.props.onPress(); });
    await flush();

    // Page back a month: the ranged read is called for that (older) month.
    const prevBtn = tree.root.findByProps({ accessibilityLabel: 'Previous month' });
    await act(async () => { prevBtn.props.onPress(); });
    await flush();

    expect(getCompletedWorkoutsBetween).toHaveBeenCalledWith('u1', expect.any(Number), expect.any(Number));
    expect(findTrainedDayCells(tree).length).toBeGreaterThan(0);
    // The card for w-month-old (identified by its distinctive duration) is
    // in the rendered list, not just a dot with nothing behind it.
    expect(findCardsWithLabel(tree, '77 min').length).toBe(1);

    // Tapping the dotted day opens its one session (F-225) -- never "No
    // session on <date>" for a day the grid itself just said was trained.
    const day5 = tree.root.findAll(
      (n) => typeof n.props?.accessibilityLabel === 'string' && /^5 \w+, trained$/.test(n.props.accessibilityLabel),
    )[0];
    await act(async () => { day5.props.onPress(); });
    await flush();

    expect(navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({ workoutId: 'w-month-old', readOnly: true }));
    const text = flattenText(tree.toJSON());
    expect(text).not.toMatch(/No workout on/);
    expect(text).not.toMatch(/No session on/);
  });

  test('falls back to the loaded page for BOTH dots and cards while the month read is unavailable', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w-loaded', { durationMinutes: 33 })]);
    getCompletedWorkoutCount.mockResolvedValue(1);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);
    getCompletedWorkoutsBetween.mockRejectedValue(new Error('offline'));

    const tree = await mount();

    const toggle = tree.root.findByProps({ accessibilityLabel: 'Switch to calendar view' });
    await act(async () => { toggle.props.onPress(); });
    await flush();

    // The loaded page's own session (dated "now", so within the current,
    // initially-visible month) still shows a dot and its card -- exactly
    // the pre-fix behaviour, never a blank grid because the ranged read
    // failed.
    expect(findTrainedDayCells(tree).length).toBeGreaterThan(0);
    expect(findCardsWithLabel(tree, '33 min').length).toBe(1);
  });

  test('deleting a session while its month is open removes BOTH its dot and its card (monthReloadKey)', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w-loaded')]);
    getCompletedWorkoutCount.mockResolvedValue(2);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    getAllExercises.mockResolvedValue([]);
    deleteWorkoutAndSets.mockResolvedValue(true);

    // getCompletedWorkoutsBetween returns the session for every call up to
    // the delete; the test flips this once the delete fires, standing in
    // for the real read no longer finding the (now-deleted) row.
    let monthHasTheSession = true;
    getCompletedWorkoutsBetween.mockImplementation(async (userId, startMs) => {
      if (!monthHasTheSession) return [];
      const d = new Date(startMs);
      d.setDate(5);
      return [workout('w-month-old', { startedAt: d.getTime(), endedAt: d.getTime(), durationMinutes: 77 })];
    });

    const tree = await mount();

    const toggle = tree.root.findByProps({ accessibilityLabel: 'Switch to calendar view' });
    await act(async () => { toggle.props.onPress(); });
    await flush();

    const prevBtn = tree.root.findByProps({ accessibilityLabel: 'Previous month' });
    await act(async () => { prevBtn.props.onPress(); });
    await flush();

    // Confirm the dot and the card render before the delete, same as the
    // first test above.
    expect(findTrainedDayCells(tree).length).toBeGreaterThan(0);
    expect(findCardsWithLabel(tree, '77 min').length).toBe(1);
    const callsBeforeDelete = getCompletedWorkoutsBetween.mock.calls.length;

    // Drive the delete path: choose Delete in the row's menu, then the
    // confirm dialog's "Delete" action (appAlert is mocked, so its buttons
    // never fire themselves -- the confirm action is invoked directly, the
    // same way handleDeleteWorkout's appAlert(...) call wires it).
    monthHasTheSession = false;
    // The row has no Delete button (D2) and no options control beside its chevron (LOC-976 D9): a hold on the row opens the menu that holds it.
    const options = tree.root.find(
      (n) => n.type === PressableCard && String(n.props.accessibilityLabel).startsWith('View summary for '),
    );
    await act(async () => { options.props.onLongPress(); });
    const menu = mockPeekOpen.mock.calls[mockPeekOpen.mock.calls.length - 1][0];
    const deleteItem = menu.items.find((i) => i.label === 'Delete');
    expect(deleteItem.destructive).toBe(true);
    // RE-PINNED (B18): Delete has no confirm dialog; choosing it removes the session at once with an Undo toast.
    // LOC-1091 (F-228): the session is hidden at once, and the rows go (then the month is read again) when the
    // five-second Undo window closes.
    jest.useFakeTimers();
    try {
      await act(async () => { deleteItem.onPress(); });
      expect(appAlert).not.toHaveBeenCalled();
      expect(findCardsWithLabel(tree, '77 min').length).toBe(0);
      await act(async () => { jest.advanceTimersByTime(5000); });
    } finally {
      jest.useRealTimers();
    }
    await flush();
    await flush();

    // The visible month's own deps (viewMode/month/user.id) do not change
    // on a delete, so only monthReloadKey explains a second fetch here.
    expect(getCompletedWorkoutsBetween.mock.calls.length).toBeGreaterThan(callsBeforeDelete);
    expect(findTrainedDayCells(tree).length).toBe(0);
    expect(findCardsWithLabel(tree, '77 min').length).toBe(0);
  });
});

describe('A4: tonnage excludes distance/duration sets via exerciseTypeById', () => {
  afterEach(() => jest.clearAllMocks());

  test('a weight_reps set and a distance set together send the correct kg lifted to the summary, not the metres x seconds figure', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w1')]);
    getCompletedWorkoutCount.mockResolvedValue(1);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([
      { workoutId: 'w1', exerciseId: 'ex-bench', setType: 'straight', weight: 100, actualReps: 10 },
      { workoutId: 'w1', exerciseId: 'ex-row-erg', setType: 'straight', weight: 2000, actualReps: 600 },
    ]);
    getAllExercises.mockResolvedValue([
      { id: 'ex-bench', name: 'Bench Press', exercise_type: 'weight_reps' },
      { id: 'ex-row-erg', name: 'Row erg', exercise_type: 'distance' },
    ]);
    getWorkoutSetsForWorkout.mockResolvedValue([]);

    const navigate = jest.fn();
    const tree = await mount(navigate);

    // LOC-1117 (CEO ruling c): the row no longer prints the load; the figure travels to the summary it opens.
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('lifted');
    const row = tree.root.find(
      (n) => n.type === PressableCard && String(n.props.accessibilityLabel).startsWith('View summary for '),
    );
    await act(async () => { row.props.onPress(); });
    expect(navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({ tonnage: 1000 }));
  });
});

describe('A5: the row\'s accessibility label carries duration and set count', () => {
  afterEach(() => jest.clearAllMocks());

  test('the label matches the visible facts (duration, working-set count)', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w1', { durationMinutes: 45 })]);
    getCompletedWorkoutCount.mockResolvedValue(1);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([
      { workoutId: 'w1', exerciseId: 'ex-bench', setType: 'straight', weight: 60, actualReps: 8 },
      { workoutId: 'w1', exerciseId: 'ex-bench', setType: 'straight', weight: 60, actualReps: 8 },
      { workoutId: 'w1', exerciseId: 'ex-bench', setType: 'warmup', weight: 20, actualReps: 10 },
    ]);
    getAllExercises.mockResolvedValue([{ id: 'ex-bench', name: 'Bench Press', exercise_type: 'weight_reps' }]);
    getWorkoutSetsForWorkout.mockResolvedValue([]);

    const tree = await mount();

    const row = tree.root.find(
      (n) => n.type === PressableCard && String(n.props.accessibilityLabel).startsWith('View summary for '),
    );
    // 2 working sets (the warmup is excluded from workingSetCount), 45 min, and
    // (the load lifted is not on the row, LOC-1117).
    expect(row.props.accessibilityLabel).toMatch(
      /^View summary for Workout w1, [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}, 45 min, 2 sets$/,
    );
    // And no expand state: the row opens the session, it does not unfold.
    expect(row.props.accessibilityLabel).not.toMatch(/expanded|collapsed/);
    expect(row.props.accessibilityState).toBeUndefined();
  });
});
