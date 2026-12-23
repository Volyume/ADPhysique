// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * WorkoutHistoryScreen.loc868.test.js
 *
 * LOC-868 (piece 11): the All sessions screen rebuilt to the approved frame,
 * against the REAL screen. Pins, one describe per register row:
 *   F-225  month section headers; a day with one session opens it, with several
 *          shows a count, with none says "No session on d MMM"; a tap with the
 *          keyboard up acts (keyboardShouldPersistTaps="handled")
 *   F-231  hairline session rows, no View summary / Repeat / Delete on a row, one
 *          named options control per row holding Repeat as-is, View in Plans and
 *          Delete; the filter chips are one scrolling row (never an orphan)
 *   F-232  a search over the loaded page says so ("Searching the latest N of M
 *          sessions") and "Search all sessions" pages in the rest, then filters
 *          again; the empty result names the scope; the search sits in the FIXED
 *          header, not in the scrolling list's header
 *   F-194  calendar days, month arrows and the list/calendar toggle are 48 dp
 *   F-224  a row opens the summary with Train's payload
 *   F-234  nothing leaves the skeleton up for ever
 *   F-235  the empty History has "Start workout"
 * Each test is written to fail against the card list it replaces.
 */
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
jest.mock('../../components/Chip', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ label, onPress, accessibilityLabel, accessibilityRole }) => (
    React.createElement(TouchableOpacity, { onPress, accessibilityLabel, accessibilityRole }, React.createElement(Text, null, label))
  );
});
jest.mock('../../components/Button', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, accessibilityLabel }) => (
    React.createElement(TouchableOpacity, { onPress, accessibilityLabel }, React.createElement(Text, null, title))
  );
});
jest.mock('../../components/Skeleton', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { SkeletonRow: () => React.createElement(Text, null, 'loading row') };
});
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { View } = require('react-native');
  function FlashList({
    data = [], renderItem, keyExtractor, ListEmptyComponent, ListHeaderComponent, ListFooterComponent, refreshControl,
  }) {
    return React.createElement(
      View,
      { refreshControl },
      ListHeaderComponent,
      data.length === 0
        ? ListEmptyComponent
        : data.map((item, index) => React.createElement(View, { key: keyExtractor ? keyExtractor(item, index) : index }, renderItem({ item, index }))),
      ListFooterComponent,
    );
  }
  return { FlashList };
});
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn(), navigateInStackOrCrossTab: jest.fn() }));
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

import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions, ScrollView } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import WorkoutHistoryScreen from '../WorkoutHistoryScreen';
import PressableCard from '../../components/PressableCard';
import SearchBar from '../../components/SearchBar';
import Chip from '../../components/Chip';
import RecentSessionCard from '../../components/RecentSessionCard';
import { navigateInStackOrCrossTab } from '../../navigation/navigateCrossTab';
import { touchTarget } from '../../styles/layout';
import {
  getRecentCompletedWorkouts, getCompletedWorkoutCount, getCompletedWorkoutsBetween,
  getWorkoutSetsForWorkoutIds, getAllExercises,
} from '../../lib/database';

const SCREEN_SOURCE = require('fs').readFileSync(require('path').resolve(__dirname, '../WorkoutHistoryScreen.js'), 'utf8');

const REPEATED_WORD = /\b(\w+)\s+\1\b/i;
const flat = (s) => StyleSheet.flatten(s) || {};

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}
const textOf = (tree) => flattenText(tree.toJSON()).replace(/ /g, ' ');

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

const HOUR = 3600000;
function workout(id, overrides = {}) {
  return {
    id, userId: 'u1', startedAt: Date.now() - HOUR, endedAt: Date.now(), isCompleted: true,
    name: `Workout ${id}`, durationMinutes: 50, routineId: null, routineName: null, ...overrides,
  };
}
const setRow = (id, workoutId, exerciseId, overrides = {}) => ({
  id, workoutId, exerciseId, setType: 'straight', weight: 100, actualReps: 10, createdAt: 1000, setNumber: 1, ...overrides,
});

async function mount(navigation = { navigate: jest.fn() }) {
  let tree;
  await act(async () => { tree = create(<WorkoutHistoryScreen navigation={navigation} />); });
  await flush();
  return tree;
}

const sessionRows = (tree) => tree.root.findAll(
  (n) => n.type === PressableCard && String(n.props.accessibilityLabel).startsWith('View summary for '),
);
const byLabel = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');

function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  const restore = () => { Dimensions.get = orig; };
  const out = fn();
  if (out && typeof out.then === 'function') return out.finally(restore);
  restore();
  return out;
}

beforeEach(() => {
  jest.clearAllMocks();
  getRecentCompletedWorkouts.mockResolvedValue([workout('w1')]);
  getCompletedWorkoutCount.mockResolvedValue(1);
  getCompletedWorkoutsBetween.mockResolvedValue([]);
  getWorkoutSetsForWorkoutIds.mockResolvedValue([setRow('s1', 'w1', 'ex-bench')]);
  getAllExercises.mockResolvedValue([{ id: 'ex-bench', name: 'Bench Press', primaryMuscle: 'chest', exerciseType: 'weight_reps' }]);
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the frame: header, month sections, hairline rows', () => {
  test('the header reads "All sessions" and the count is one quiet line', async () => {
    const tree = await mount();
    const text = textOf(tree);
    expect(text).toContain('All workouts');
    expect(text).not.toContain('Workout history');
    expect(text).toContain('1 workout');
  });

  test('F-225: sessions sit under month headings (the month name, a month and year, a month and year)', async () => {
    const lastYear = new Date(new Date().getFullYear() - 1, 5, 14, 10).getTime();
    getRecentCompletedWorkouts.mockResolvedValue([
      workout('w-new'),
      workout('w-old', { startedAt: lastYear - HOUR, endedAt: lastYear }),
    ]);
    getCompletedWorkoutCount.mockResolvedValue(2);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    const tree = await mount();
    const text = textOf(tree);
    const thisMonth = new Date().toLocaleString('en-GB', { month: 'long' });
    expect(text.indexOf(thisMonth)).toBeGreaterThan(-1);
    expect(text).toContain(`June ${new Date().getFullYear() - 1}`);
    expect(text.indexOf(thisMonth)).toBeLessThan(text.indexOf(`June ${new Date().getFullYear() - 1}`));
    const headings = tree.root.findAll((n) => n.props?.accessibilityRole === 'header' && n.type === 'Text');
    expect(headings.map((h) => flattenText(h.props.children))).toEqual(expect.arrayContaining([thisMonth, `June ${new Date().getFullYear() - 1}`]));
  });

  test('F-231, D9: a row has no View summary, Repeat or Delete button and no control beside its chevron; one tap opens the summary and a hold holds the actions', async () => {
    const tree = await mount();
    const text = textOf(tree);
    expect(text).not.toMatch(/View summary|Repeat|Delete/);
    expect(sessionRows(tree)).toHaveLength(1);
    expect(tree.root.findAll((n) => String(n.props?.accessibilityLabel).startsWith('Options for ') && typeof n.props.onPress === 'function')).toHaveLength(0);
    // Options first (as before), then the swipe's Edit and Delete as accessibility actions too (SwipeActionsRow).
    expect(sessionRows(tree)[0].props.accessibilityActions).toEqual([
      { name: 'options', label: 'Options for Workout w1' },
      { name: 'edit', label: 'Edit workout' },
      { name: 'delete', label: 'Delete workout' },
    ]);
    await act(async () => { sessionRows(tree)[0].props.onLongPress(); });
    const menu = mockPeekOpen.mock.calls[0][0];
    // RE-POINTED (LOC-1024, F-405): "View in Plans" was not a repeat and is gone; LOC-1091 adds Edit session.
    expect(menu.items.map((i) => i.label)).toEqual(['Repeat', 'Edit workout', 'Delete']);
    expect(menu.items.find((i) => i.label === 'Delete').destructive).toBe(true);
  });

  // The swipe is a faster route to the menu's own Edit session and Delete. The pan itself is unproven until run on a device.
  test('swipe actions: Edit session and Delete run the menu\'s own routes; Delete is undo-only, no confirm (no full swipe)', async () => {
    const navigation = { navigate: jest.fn() };
    const tree = await mount(navigation);
    const sw = tree.root.findAll((n) => n.type === 'Swipeable')[0];
    expect(sw).toBeTruthy();
    let actions;
    await act(async () => { actions = create(<>{sw.props.renderRightActions({}, { addListener: () => 'id', removeListener: () => {} })}</>); });
    const press = (id) => actions.root.findAll((n) => n.props?.testID === id && typeof n.props.onPress === 'function')[0];
    await act(async () => { press('volyume-swipe-edit').props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('SessionEdit', { workoutId: 'w1' });
    // RE-PINNED (B18): Delete has no confirm; it removes the session and offers Undo (scheduled in lib/pendingSessionDelete).
    const { appAlert } = require('../../components/AppAlert');
    await act(async () => { press('volyume-swipe-delete').props.onPress(); });
    expect(appAlert).not.toHaveBeenCalled();
    require('../../lib/pendingSessionDelete').cancelSessionDelete('w1');
  });

  test('F-212: a row prints each fact once, in one line ("50 min · 20 sets"; the load lifted is on the summary, LOC-1117), with no repeated word', async () => {
    getWorkoutSetsForWorkoutIds.mockResolvedValue(
      Array.from({ length: 20 }, (_, i) => setRow(`s${i}`, 'w1', 'ex-bench', { weight: 85.96, actualReps: 10 })),
    );
    const tree = await mount();
    const text = textOf(tree);
    expect(text).toMatch(/50 min · 20 sets/);
    expect(text).not.toMatch(/lifted/);
    expect(text.replace(/ \| /g, ' ')).not.toMatch(REPEATED_WORD);
    expect((text.match(/\bmin\b/g) || [])).toHaveLength(1);
    expect((text.match(/\bsets\b/g) || [])).toHaveLength(1);
  });

  test('F-234: a session with no sets says "No sets logged", and the skeleton does not stay up', async () => {
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    const tree = await mount();
    const text = textOf(tree);
    expect(text).toContain('No sets logged');
    expect(text).not.toContain('loading row');
  });

  // LOC-976 D9 (the hairline): the first row under a month heading draws no hairline above it, as the approved frame.
  test('D9: the first row under a heading has no hairline above it; a later row has one', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w1'), workout('w2', { startedAt: Date.now() - 3600000, endedAt: Date.now() - 3500000 })]);
    const tree = await mount();
    const roots = tree.root.findAllByType(RecentSessionCard);
    expect(roots.map((r) => r.props.first)).toEqual([true, false]);
  });

  // LOC-1117 (CEO ruling c): the five filter chips became one plain Filter row that opens a picker; no chip is drawn on the page.
  test('the filter is one plain row that opens a picker, with no chip row and no horizontal scroller', async () => {
    const tree = await mount();
    expect(tree.root.findAllByType(Chip)).toHaveLength(0);
    expect(SCREEN_SOURCE).toContain('<ChoiceSheet');
    expect(SCREEN_SOURCE).not.toMatch(/filterChip|flexBasis|filterRow/);
    expect(tree.root.findAllByType(ScrollView).filter((s) => s.props.horizontal)).toHaveLength(0);
  });
});

describe('F-224: a row opens the summary with the payload Train sends', () => {
  test('sessionSummaryParams plus the routine, read-only', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([workout('w1', { routineId: 'r1', routineName: 'Back Width A' })]);
    const navigate = jest.fn();
    const tree = await mount({ navigate });
    await act(async () => { sessionRows(tree)[0].props.onPress(); });
    expect(navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({
      workoutId: 'w1', routineId: 'r1', routineName: 'Back Width A', readOnly: true,
      exerciseCount: 1, setCount: 1, workingSetCount: 1, tonnage: 1000, exerciseNames: ['Bench Press'],
    }));
    expect(SCREEN_SOURCE).toContain('sessionSummaryParams(item.workout, item.sets, item.lookup)');
  });
});

describe('F-232: search over the loaded page says so, and can read everything', () => {
  function firstPage() {
    return Array.from({ length: 50 }, (_, i) => workout(`w${i}`, {
      name: `Plain ${i}`, startedAt: Date.now() - i * 3600000, endedAt: Date.now() - i * 3600000 + 60000,
    }));
  }

  test('the search is in the FIXED header, outside the scrolling list; the list lets the first tap act (keyboard up)', async () => {
    const tree = await mount();
    const list = tree.root.findByType(FlashList);
    expect(list.findAllByType(SearchBar)).toHaveLength(0);
    expect(list.findAllByType(Chip)).toHaveLength(0);
    expect(tree.root.findAllByType(SearchBar)).toHaveLength(1);
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
  });

  test('no scope line until someone searches, and none when the page is everything', async () => {
    getRecentCompletedWorkouts.mockResolvedValue(firstPage());
    getCompletedWorkoutCount.mockResolvedValue(137);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    const tree = await mount();
    expect(textOf(tree)).not.toContain('Searching the latest');
    await act(async () => { tree.root.findByType(SearchBar).props.onChangeText('squat'); });
    expect(textOf(tree)).toContain('Searching the latest 50 of 137 workouts');
    expect(byLabel(tree, 'Search all workouts').length).toBeGreaterThan(0);

    getCompletedWorkoutCount.mockResolvedValue(50);
    const whole = await mount();
    await act(async () => { whole.root.findByType(SearchBar).props.onChangeText('squat'); });
    expect(textOf(whole)).not.toContain('Searching the latest');
    expect(byLabel(whole, 'Search all workouts')).toHaveLength(0);
  });

  test('"Search all sessions" pages in every older page with the keyset cursor, then the search finds a session from the older pages', async () => {
    const first = firstPage();
    const older = Array.from({ length: 30 }, (_, i) => workout(`o${i}`, {
      name: `Old ${i}`, startedAt: Date.now() - (100 + i) * 3600000, endedAt: Date.now() - (100 + i) * 3600000 + 60000,
    }));
    const oldest = workout('o-squat', { name: 'Squat day', startedAt: Date.now() - 900 * 3600000, endedAt: Date.now() - 900 * 3600000 + 60000 });
    getRecentCompletedWorkouts
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(older)
      .mockResolvedValueOnce([oldest]);
    getCompletedWorkoutCount.mockResolvedValue(81);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    const tree = await mount();

    await act(async () => { tree.root.findByType(SearchBar).props.onChangeText('squat'); });
    expect(sessionRows(tree)).toHaveLength(0);
    expect(textOf(tree)).toContain('No matches for "squat"');
    // The empty result names its scope and offers the way to read further back.
    expect(textOf(tree)).toContain('Searched the latest 50 of 81 workouts');
    expect(byLabel(tree, 'Search all workouts').length).toBeGreaterThan(0);

    await act(async () => { byLabel(tree, 'Search all workouts')[0].props.onPress(); });
    await flush();
    await flush();

    expect(getRecentCompletedWorkouts).toHaveBeenCalledTimes(3);
    expect(getRecentCompletedWorkouts).toHaveBeenNthCalledWith(2, 'u1', 50, { attributedAt: first[49].endedAt, id: first[49].id });
    expect(getRecentCompletedWorkouts).toHaveBeenNthCalledWith(3, 'u1', 50, { attributedAt: older[29].endedAt, id: older[29].id });
    expect(sessionRows(tree)).toHaveLength(1);
    expect(textOf(tree)).toContain('Squat day');
    expect(textOf(tree)).not.toContain('Searching the latest');
    expect(textOf(tree)).not.toContain('No matches for');
  });

  test('a refresh that lands while pages are being read in discards them, and the control is usable again', async () => {
    const first = firstPage();
    let release;
    getRecentCompletedWorkouts
      .mockResolvedValueOnce(first)
      .mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }))
      .mockResolvedValue(first);
    getCompletedWorkoutCount.mockResolvedValue(81);
    getWorkoutSetsForWorkoutIds.mockResolvedValue([]);
    const tree = await mount();
    await act(async () => { tree.root.findByType(SearchBar).props.onChangeText('x'); });
    await act(async () => { byLabel(tree, 'Search all workouts')[0].props.onPress(); });
    const list = tree.root.find((n) => n.props.refreshControl);
    await act(async () => { await list.props.refreshControl.props.onRefresh(); });
    await act(async () => { release([workout('stale')]); });
    await flush();
    await act(async () => { tree.root.findByType(SearchBar).props.onChangeText(''); });
    expect(textOf(tree)).not.toContain('Workout stale');
    expect(textOf(tree)).not.toContain('Session stale');
    expect(sessionRows(tree).length).toBe(50);
    // Not left "busy": the control reads the next page again.
    const calls = getRecentCompletedWorkouts.mock.calls.length;
    await act(async () => { tree.root.findByType(SearchBar).props.onChangeText('x'); });
    await act(async () => { byLabel(tree, 'Search all workouts')[0].props.onPress(); });
    expect(getRecentCompletedWorkouts.mock.calls.length).toBeGreaterThan(calls);
  });
});

describe('F-194 and F-225: the calendar', () => {
  async function openCalendar(navigation, workouts) {
    getRecentCompletedWorkouts.mockResolvedValue(workouts);
    getCompletedWorkoutCount.mockResolvedValue(workouts.length);
    getCompletedWorkoutsBetween.mockResolvedValue(workouts);
    const tree = await mount(navigation);
    await act(async () => { byLabel(tree, 'Switch to calendar view')[0].props.onPress(); });
    await flush();
    return tree;
  }
  const dayCells = (tree) => tree.root.findAll(
    (n) => n.type === PressableCard && /^\d{1,2} [A-Z][a-z]+(, trained)?$/.test(String(n.props.accessibilityLabel)),
  );
  const dayLabelOf = (d) => `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'long' })}`;

  test('F-194: every day cell is 48 dp tall and at least 48 dp wide counting its hit slop, at 360 wide; the arrows and the toggle are 48 dp', async () => {
    await withWindow(360, 1, async () => {
      const tree = await openCalendar({ navigate: jest.fn() }, [workout('w1')]);
      const cells = dayCells(tree);
      expect(cells.length).toBeGreaterThanOrEqual(28);
      const columnWidth = (360 - 16 * 2) / 7;
      for (const cell of cells) {
        expect(flat(cell.props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
        const slop = cell.props.hitSlop;
        expect(columnWidth + slop.left + slop.right).toBeGreaterThanOrEqual(touchTarget.minimum);
        // The slop is sideways only: a week above or below is never covered.
        expect(slop.top).toBe(0);
        expect(slop.bottom).toBe(0);
      }
      for (const label of ['Previous month', 'Next month', 'Switch to list view']) {
        const control = tree.root.find((n) => n.type === PressableCard && n.props.accessibilityLabel === label);
        const s = flat(control.props.style);
        expect(s.width).toBeGreaterThanOrEqual(touchTarget.minimum);
        expect(s.minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
      }
    });
    expect(SCREEN_SOURCE).not.toMatch(/TouchableOpacity/);
    expect(SCREEN_SOURCE).toContain("import Press, { hitSlopFor } from '../components/Press';");
  });

  test('a day with one session opens it', async () => {
    const navigate = jest.fn();
    const tree = await openCalendar({ navigate }, [workout('w1', { routineName: 'Back Width A' })]);
    const today = dayCells(tree).find((c) => c.props.accessibilityLabel.startsWith(dayLabelOf(new Date()) + ','));
    expect(today).toBeTruthy();
    await act(async () => { today.props.onPress(); });
    expect(navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({ workoutId: 'w1', readOnly: true }));
  });

  test('a day with several sessions shows how many and lists them, and "Show all this month" returns', async () => {
    const navigate = jest.fn();
    const tree = await openCalendar({ navigate }, [workout('w1'), workout('w2', { startedAt: Date.now() - 2 * HOUR, endedAt: Date.now() - 1000 })]);
    const today = dayCells(tree).find((c) => c.props.accessibilityLabel.startsWith(dayLabelOf(new Date()) + ','));
    await act(async () => { today.props.onPress(); });
    expect(navigate).not.toHaveBeenCalled();
    expect(textOf(tree)).toMatch(/2 workouts on \d{1,2} [A-Z][a-z]{2}/);
    expect(sessionRows(tree)).toHaveLength(2);
    await act(async () => { byLabel(tree, 'Show all this month')[0].props.onPress(); });
    expect(textOf(tree)).not.toMatch(/sessions on /);
  });

  test('a day with none says "No session on d MMM" (it used to return silently), and the way back is named', async () => {
    const tree = await openCalendar({ navigate: jest.fn() }, [workout('w1')]);
    const now = new Date();
    const other = new Date(now.getFullYear(), now.getMonth(), now.getDate() === 10 ? 11 : 10);
    const cell = dayCells(tree).find((c) => c.props.accessibilityLabel === dayLabelOf(other));
    expect(cell).toBeTruthy();
    await act(async () => { cell.props.onPress(); });
    expect(textOf(tree)).toContain(`No workout on ${other.getDate()} ${other.toLocaleString('en-GB', { month: 'short' })}`);
    expect(byLabel(tree, 'Show all this month').length).toBeGreaterThan(0);
  });
});

describe('F-235 and F-234: the empty and loading states', () => {
  test('the empty History has the action "Build a workout"', async () => {
    getRecentCompletedWorkouts.mockResolvedValue([]);
    getCompletedWorkoutCount.mockResolvedValue(0);
    const navigation = { navigate: jest.fn() };
    const tree = await mount(navigation);
    expect(textOf(tree)).toContain('Your workouts will appear here');
    expect(textOf(tree)).not.toContain('loading row');
    const start = byLabel(tree, 'Build a workout'); // RE-PINNED (A2): one verb for the builder door
    expect(start.length).toBeGreaterThan(0);
    await act(async () => { start[0].props.onPress(); });
    expect(navigateInStackOrCrossTab).toHaveBeenCalledWith(navigation, 'HomeTab', 'BuildWorkout');
  });

  test('a failed read ends in the retry state, never an endless skeleton', async () => {
    getRecentCompletedWorkouts.mockRejectedValue(new Error('read'));
    const tree = await mount();
    expect(textOf(tree)).toContain('Could not load workout history');
    expect(textOf(tree)).not.toContain('loading row');
  });
});
