/**
 * AllRecordsScreen.test.js - LOC-855 piece 20c-4 (F-237): the all-time personal records list, on the real
 * screen with the database reads mocked as an in-memory profile.
 *
 * Pins: one row per logged exercise, newest record first, each naming its record in words with its date; a row
 * opens that exercise's Records tab; a records reset is honoured; an exercise whose read fails is left out and
 * logged, the rest still list; no logged set is written (the mock exposes no write); an empty profile says so.
 */
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => mockNav,
    useFocusEffect: (cb) => { React.useEffect(() => cb(), [cb]); },
  };
});
jest.mock('../../components/SettingsPrimitives', () => ({
  SettingsPage: ({ children }) => require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' }, units: 'kg', activeWorkout: mockActiveWorkout })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getRecordsResets: jest.fn(),
  exerciseIdsFor: (id) => [id],
  getLoggedExerciseIds: jest.fn(),
  getExerciseById: jest.fn(),
  getAllCompletedSetsForExercise: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
}));

import AllRecordsScreen, { NO_ALL_RECORDS_TEXT } from '../AllRecordsScreen';
import { logError } from '../../lib/errorLog';
import {
  getRecordsResets, getLoggedExerciseIds, getExerciseById, getAllCompletedSetsForExercise, getWorkoutSetsForWorkout,
} from '../../lib/database';
import { normaliseRecordsResets } from '../../lib/recordsResets';

let mockNav;
let mockActiveWorkout = null;
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const set = (weight, reps, daysAgo) => ({
  id: `s${weight}-${daysAgo}`, weight, actualReps: reps, createdAt: now - daysAgo * DAY, workoutId: `w${daysAgo}`, setType: 'straight',
});
const textOf = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf(node.children);
};
const rows = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^volyume-all-records-row-/.test(n.props.testID || '') && typeof n.props.onPress === 'function');
async function mount() {
  let tree;
  await act(async () => { tree = create(<AllRecordsScreen />); });
  await act(async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); });
  return tree;
}

const SETS = { bench: [set(100, 3, 20)], squat: [set(140, 5, 3)], curl: [set(20, 10, 90)] };
const NAMES = { bench: 'Bench press', squat: 'Squat', curl: 'Curl' };

beforeEach(() => {
  jest.clearAllMocks();
  mockNav = { navigate: jest.fn() };
  mockActiveWorkout = null;
  getWorkoutSetsForWorkout.mockResolvedValue([]);
  getRecordsResets.mockResolvedValue(normaliseRecordsResets(null));
  getLoggedExerciseIds.mockResolvedValue([{ exerciseId: 'curl' }, { exerciseId: 'bench' }, { exerciseId: 'squat' }]);
  getExerciseById.mockImplementation(async (id) => ({ id, name: NAMES[id], exerciseType: 'weight_reps' }));
  getAllCompletedSetsForExercise.mockImplementation(async (id) => SETS[id]);
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

test('lists every logged exercise, newest record first, each with its record named in words and its date', async () => {
  const tree = await mount();
  const list = rows(tree);
  expect(list.map((r) => r.props.testID)).toEqual([
    'volyume-all-records-row-squat', 'volyume-all-records-row-bench', 'volyume-all-records-row-curl',
  ]);
  const first = textOf(list[0]);
  expect(first).toMatch(/Squat/);
  expect(first).toMatch(/Heaviest lift/);
  expect(first).toMatch(/140/);
  expect(list[0].props.accessibilityLabel).toMatch(/Squat\. Heaviest lift, .*140/);
});

test('each row carries the exercise still, its box held before any picture arrives', async () => {
  const tree = await mount();
  expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-exercise-thumb')).toHaveLength(3);
});

test('a row opens that exercise\'s Records tab', async () => {
  const tree = await mount();
  await act(async () => { rows(tree)[1].props.onPress(); });
  expect(mockNav.navigate).toHaveBeenCalledWith('WorkoutExerciseDetail', { exerciseId: 'bench', exerciseName: 'Bench press', tab: 'records' });
});

test('a records reset is honoured: sets before the marker leave the list', async () => {
  getRecordsResets.mockResolvedValue(normaliseRecordsResets({ all: now - 10 * DAY, byExercise: {} }));
  const tree = await mount();
  expect(rows(tree).map((r) => r.props.testID)).toEqual(['volyume-all-records-row-squat']);
});

test('an exercise that fails to read is left out and logged; the rest still list', async () => {
  getAllCompletedSetsForExercise.mockImplementation(async (id) => { if (id === 'bench') throw new Error('boom'); return SETS[id]; });
  const tree = await mount();
  expect(rows(tree).map((r) => r.props.testID)).toEqual(['volyume-all-records-row-squat', 'volyume-all-records-row-curl']);
  expect(logError).toHaveBeenCalledWith('AllRecords.loadExercise', expect.any(Error), { exerciseId: 'bench' });
});

test('no logged exercises says so plainly', async () => {
  getLoggedExerciseIds.mockResolvedValue([]);
  const tree = await mount();
  expect(rows(tree)).toHaveLength(0);
  expect(textOf(tree.root.findByProps({ testID: 'volyume-all-records-empty' }))).toContain(NO_ALL_RECORDS_TEXT);
});

// D255: a failed read says so; it is never drawn as an account with no records.
test('a failed list read says so with Try again, never "No records yet" and never a crash', async () => {
  getLoggedExerciseIds.mockRejectedValue(new Error('db'));
  const tree = await mount();
  const text = textOf(tree.toJSON ? tree.toJSON() : tree.root);
  expect(text).toContain('Could not load your records');
  expect(text).toContain('Try again');
  expect(text).not.toContain(NO_ALL_RECORDS_TEXT);
  expect(logError).toHaveBeenCalledWith('AllRecords.load', expect.any(Error));
});

// Review fix: the Records tab includes the running workout's sets, so the list must too (one shared loader).
test('a new best logged in the live workout is on the list, as on the Records tab', async () => {
  mockActiveWorkout = { id: 'live1' };
  getWorkoutSetsForWorkout.mockResolvedValue([
    { id: 'live-set', exerciseId: 'bench', weight: 110, actualReps: 3, createdAt: now, setType: 'straight', completed: true },
  ]);
  const tree = await mount();
  const bench = rows(tree).find((r) => r.props.testID === 'volyume-all-records-row-bench');
  expect(textOf(bench)).toMatch(/110/);
  expect(textOf(bench)).not.toMatch(/100 kg/);
  expect(getWorkoutSetsForWorkout).toHaveBeenCalledWith('live1');
  expect(getAllCompletedSetsForExercise).toHaveBeenCalledWith('bench', 'live1', 'u1');
  // newest record first: the live set puts bench ahead of squat
  expect(rows(tree)[0].props.testID).toBe('volyume-all-records-row-bench');
});

test('with no workout running the live read is never made', async () => {
  await mount();
  expect(getWorkoutSetsForWorkout).not.toHaveBeenCalled();
});
