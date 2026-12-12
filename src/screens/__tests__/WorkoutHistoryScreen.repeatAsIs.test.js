/**
 * WorkoutHistoryScreen.repeatAsIs.test.js
 *
 * T3 (docs/audit/comprehension-trust-audit-2026-08-06.md): "Repeat as-is"
 * on a workout with no routineId used to open an EMPTY session - the
 * routine branch built initialExercises, but the freeform branch the
 * screen's own comment promised was never implemented. Pins the fix: a
 * routine-less repeat rebuilds initialExercises from the ORIGINAL
 * session's logged sets, grouped by exercise in first-seen order, each
 * entry carrying the working-set count as routineExercise.recommendedSets
 * (the same field ActiveWorkoutScreen's target-sets chain reads,
 * database.js's getRoutineExercisesWithDetails / useAppStore.js's
 * startWorkout->withSetsArrays contract).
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
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
// No local @shopify/flash-list mock: the global moduleNameMapper mock
// (__mocks__/shopify-flash-list.js) maps FlashList to react-native's real
// FlatList, which DOES render renderItem for each data row - needed here
// since the row's options control lives inside a row. Matches
// screen-mount.test.js's convention for this same screen.
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
const mockStartWorkout = jest.fn();
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' },
    startWorkout: mockStartWorkout,
    session: null,
    units: 'kg',
  })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/database', () => ({
  getRecentCompletedWorkouts: jest.fn(),
  // A3(a)/(c) (progress-tab audit 2026-09-24, second pass): bare jest.fn()
  // doubles, same rationale as WorkoutHistoryScreen.loadState.test.js.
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
  // R11-2: repeat-as-is mints a stable slot id per ad-hoc row.
  uid: jest.fn(() => `uid-${global.__uidCounter = (global.__uidCounter ?? 0) + 1}`),
}));
jest.mock('../../lib/syncQueue', () => ({ enqueueSyncOp: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));

import { create, act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import WorkoutHistoryScreen from '../WorkoutHistoryScreen';
import PressableCard from '../../components/PressableCard';
import {
  getRecentCompletedWorkouts, getWorkoutSetsForWorkoutIds, getAllExercises,
  createWorkout, getWorkoutSetsForWorkout,
} from '../../lib/database';

const EXERCISES = [
  { id: 'ex-bench', name: 'Bench Press', primaryMuscle: 'chest' },
  { id: 'ex-row', name: 'Barbell Row', primaryMuscle: 'back' },
];

const FREEFORM_WORKOUT = {
  id: 'w1', userId: 'u1', startedAt: Date.now() - 3600000, endedAt: Date.now(),
  isCompleted: true, name: 'Freeform Session',
  // No routineId: this is the fallback branch under test.
};

// First-seen order: ex-bench, then ex-row. ex-bench has 1 warmup + 2 working
// sets (recommendedSets should be 2, warmup excluded); ex-row has 1 working
// set (recommendedSets 1).
const ORIGINAL_SETS = [
  { id: 's1', workoutId: 'w1', exerciseId: 'ex-bench', setType: 'warmup', weight: 40, actualReps: 10 },
  { id: 's2', workoutId: 'w1', exerciseId: 'ex-bench', setType: 'straight', weight: 80, actualReps: 8 },
  { id: 's3', workoutId: 'w1', exerciseId: 'ex-bench', setType: 'straight', weight: 82.5, actualReps: 6 },
  { id: 's4', workoutId: 'w1', exerciseId: 'ex-row', setType: 'straight', weight: 60, actualReps: 10 },
];

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('WorkoutHistoryScreen repeat-as-is on a routine-less session (T3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getRecentCompletedWorkouts.mockResolvedValue([FREEFORM_WORKOUT]);
    getWorkoutSetsForWorkoutIds.mockResolvedValue(ORIGINAL_SETS);
    getAllExercises.mockResolvedValue(EXERCISES);
    getWorkoutSetsForWorkout.mockResolvedValue(ORIGINAL_SETS);
    createWorkout.mockResolvedValue({ id: 'new-w1', userId: 'u1' });
  });

  test('passes a non-empty initialExercises built from the logged sets, grouped by exercise in first-seen order, with recommendedSets set from the working-set count', async () => {
    let tree;
    await act(async () => {
      tree = create(<WorkoutHistoryScreen navigation={{ navigate: jest.fn() }} />);
    });
    await flush();

    // The global @shopify/flash-list mock maps FlashList -> react-native's
    // real FlatList, which in this test renderer does not render its rows
    // (virtualization never measures layout), so the "Repeat workout"
    // options control is never in the mounted tree to find directly. Pull the
    // screen's own renderItem straight off the FlatList element instead
    // (same real closure the list would have called) and mount its output
    // standalone - the row's handlers are the real ones either way. The list
    // is a month heading, then the session row.
    const list = tree.root.findByType(FlatList);
    const rowEntry = list.props.data.find((e) => e.type === 'row');
    expect(list.props.data.filter((e) => e.type === 'row').length).toBe(1);
    const rowElement = list.props.renderItem({ item: rowEntry, index: 1 });
    let rowTree;
    await act(async () => { rowTree = create(rowElement); });

    // Open the options menu (PeekMenu is mocked; capture what it was asked
    // to open with) then invoke the "Repeat as-is" item's onPress directly,
    // the same as a real tap through the peek sheet would. The row has no
    // Repeat button of its own (LOC-868, D2): the one named options control
    // opens the menu that holds Repeat as-is, View in Plans and Delete. LOC-976 (D9): that control is a hold on the row,
    // not a "..." beside its chevron.
    const optionsBtn = rowTree.root.find(
      (n) => n.type === PressableCard && String(n.props.accessibilityLabel).startsWith('View summary for '),
    );
    await act(async () => { optionsBtn.props.onLongPress(); });

    expect(mockPeekOpen).toHaveBeenCalledTimes(1);
    const config = mockPeekOpen.mock.calls[0][0];
    const repeatAsIsItem = config.items.find((i) => i.label === 'Repeat as-is');
    expect(repeatAsIsItem).toBeTruthy();
    expect(config.items.map((i) => i.label)).toEqual(['Repeat as-is', 'View in Plans', 'Delete']);

    await act(async () => { await repeatAsIsItem.onPress(); });
    await flush();

    expect(getWorkoutSetsForWorkout).toHaveBeenCalledWith('w1');

    // The one start path creates the workout and opens the logger (F-296); the
    // screen hands it the routine id and the rebuilt exercises.
    expect(mockBegin).toHaveBeenCalledTimes(1);
    const [{ routineId, initialExercises }] = mockBegin.mock.calls[0];
    expect(routineId).toBeNull();

    // The empty-session regression: this must be non-empty.
    expect(initialExercises.length).toBe(2);
    expect(initialExercises).toEqual([
      {
        exercise: EXERCISES[0],
        // R11-2: each ad-hoc slot carries a minted stable id, so the
        // session effects record can key per slot here too.
        routineExercise: { id: expect.any(String), recommendedSets: 2 },
        sets: [],
      },
      {
        exercise: EXERCISES[1],
        routineExercise: { id: expect.any(String), recommendedSets: 1 },
        sets: [],
      },
    ]);
    expect(initialExercises[0].routineExercise.id).not.toBe(initialExercises[1].routineExercise.id);

  });
});
