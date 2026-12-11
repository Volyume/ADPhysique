/**
 * ExerciseDetailScreen.loc970Records.test.js - LOC-970 (LOC-960 piece 2, plan D2/D10/D11).
 *
 * The Progress tab's exercise screen had its OWN records computation (a second
 * records system beside the logger's). It now reads the one function every
 * records surface reads (exerciseHistory.buildExerciseHistory), so this card,
 * the workout's exercise detail, the card's Estimated 1RM and the PR check
 * cannot disagree. Pins, against the REAL screen (only the reads are mocked):
 *  - the card's figures are the shared function's (heaviest, estimated max,
 *    most reps), by the same eligibility (no failed or deleted set counts, a
 *    myo-rep row never does);
 *  - a records reset (recordsResets markers on the profile) moves the card: only
 *    sets since the floor count, and the History section above it still lists
 *    every logged session;
 *  - the later of the all-exercises and the per-exercise marker is the floor;
 *  - the screen carries no records loop of its own (source guard).
 */
import { create, act } from 'react-test-renderer';

// C6 (audit 2026-10-17): the screen reloads on focus; outside a navigator the
// focus hook runs its effect once on mount.
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/VolyumeChart', () => 'VolyumeChart');
jest.mock('../../components/WindowChips', () => 'WindowChips');
// LOC-868: the loading state is the kit's SkeletonPage, which draws the shared Skeleton.
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: 'SkeletonCard', Skeleton: 'Skeleton' }));
jest.mock('../../components/AnimatedEntrance', () => 'AnimatedEntrance');
jest.mock('../../components/InfoTooltip', () => 'InfoTooltip');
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
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' },
    units: 'kg',
    accessibility: { reduceMotion: true },
  })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/database', () => ({
  getExerciseById: jest.fn(),
  getCompletedSetHistoryForExercise: jest.fn(),
  getAllExercises: jest.fn(),
  getExerciseLookup: jest.fn(),
  getExerciseGoal: jest.fn(),
  saveExerciseGoal: jest.fn(),
  markGoalAchieved: jest.fn(),
  deleteExerciseGoal: jest.fn(),
  getRecordsResets: jest.fn(),
  exerciseIdsFor: (id) => [id],
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn() }));
jest.mock('../../lib/swapEngine', () => ({ rankSwaps: jest.fn(() => []) }));

import ExerciseDetailScreen from '../ExerciseDetailScreen';
// Load the screen's lazily required modules at file load, outside any test's 5 s clock: a cold Jest cache otherwise compiles them inside the first mounting test. preloadModuleGraph reads the screen's own source, so a new lazy require is covered; assertPreloaded fails a mount that skipped it.
const { preloadModuleGraph, assertPreloaded } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../ExerciseDetailScreen'));
assertPreloaded(ExerciseDetailScreen, 'ExerciseDetailScreen');
import {
  getExerciseById, getCompletedSetHistoryForExercise, getExerciseGoal, getAllExercises,
  getExerciseLookup, getRecordsResets,
} from '../../lib/database';
import { buildExerciseLookup } from '../../lib/exercise/lookup';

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
    await Promise.resolve();
  });
}

// The numeral lockups the screen draws (a record row's value, a stat), by the text a
// screen reader gets, so a pin reads the figure and not how the pieces are laid out.
const lockups = (tree) => tree.root
  .findAll((n) => typeof n.type === 'string' && (n.props.testID === 'numeral' || n.props.testID === 'display-figure'))
  .map((n) => String(n.props.accessibilityLabel).replace(/[\u00a0\u2009]/g, ' '));

const BENCH = {
  id: 'e1', name: 'Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: [],
  defaultRepMin: 6, defaultRepMax: 12, exerciseType: 'weight_reps', loadSemantics: 'total',
};

let setCounter = 0;
// Newest first, as getCompletedSetHistoryForExercise returns them.
function row(workoutId, weight, reps, createdAt, extra = {}) {
  setCounter += 1;
  return {
    id: `s${setCounter}`, workoutId, exerciseId: 'e1', weight, actualReps: reps, setType: 'straight', createdAt, ...extra,
  };
}

async function mount({ exercise, sets, goal = null, routeId = 'e1' }) {
  getExerciseById.mockResolvedValue(exercise);
  getCompletedSetHistoryForExercise.mockResolvedValue(sets);
  getExerciseGoal.mockResolvedValue(goal);
  let tree;
  await act(async () => {
    tree = create(
      <ExerciseDetailScreen
        navigation={{ goBack: jest.fn(), push: jest.fn() }}
        route={{ params: { exerciseId: routeId } }}
      />,
    );
  });
  await flush();
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  setCounter = 0;
  getAllExercises.mockResolvedValue([]);
  getExerciseLookup.mockResolvedValue(buildExerciseLookup([BENCH]));
  getExerciseGoal.mockResolvedValue(null);
});


const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;

describe('the records card reads the shared records function', () => {
  test('heaviest, estimated max and most reps come from it, ignoring failed and deleted sets', async () => {
    getRecordsResets.mockResolvedValue({ all: null, byExercise: {} });
    const tree = await mount({
      exercise: BENCH,
      sets: [
        row('w3', 100, 1, NOW - 1 * DAY, { failed: 1 }),
        row('w3', 200, 1, NOW - 1 * DAY, { deletedAt: NOW }),
        row('w2', 80, 5, NOW - 5 * DAY),
        row('w1', 60, 12, NOW - 30 * DAY),
      ],
    });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Heaviest weight');
    expect(text).not.toContain('100 kg');
    expect(text).not.toContain('200 kg');
    const figures = lockups(tree).join(' | ');
    expect(figures).toMatch(/80/);
    expect(figures).toMatch(/12/);
  });

  test('a reset floor leaves only the sets since it on the card, and every session stays in History', async () => {
    getRecordsResets.mockResolvedValue({ all: null, byExercise: { e1: NOW - 10 * DAY } });
    const tree = await mount({
      exercise: BENCH,
      sets: [
        row('w2', 70, 5, NOW - 5 * DAY),
        row('w1', 120, 3, NOW - 30 * DAY),
      ],
    });
    const figures = lockups(tree).join(' | ');
    expect(figures).toMatch(/70/);
    expect(figures).not.toMatch(/120/);
    const text = flattenText(tree.toJSON());
    expect(text).toMatch(/120/); // the older session is still in History
  });

  test('the later of the all-exercises and the per-exercise marker is the floor', async () => {
    getRecordsResets.mockResolvedValue({ all: NOW - 2 * DAY, byExercise: { e1: NOW - 20 * DAY } });
    const tree = await mount({
      exercise: BENCH,
      sets: [row('w2', 70, 5, NOW - 5 * DAY), row('w1', 120, 3, NOW - 30 * DAY)],
    });
    // Both sets are before the all-exercises marker (2 days ago): the card has no records at all.
    expect(flattenText(tree.toJSON())).not.toContain('Personal records');
  });

  test('with no marker every eligible set counts', async () => {
    getRecordsResets.mockResolvedValue({ all: null, byExercise: {} });
    const tree = await mount({
      exercise: BENCH,
      sets: [row('w2', 70, 5, NOW - 5 * DAY), row('w1', 120, 3, NOW - 30 * DAY)],
    });
    expect(lockups(tree).join(' | ')).toMatch(/120/);
  });
});

describe('source guard: one records system', () => {
  test('the screen reads buildExerciseHistory and keeps no estimated-max loop of its own', () => {
    const screen = require('fs').readFileSync(require('path').join(__dirname, '..', 'ExerciseDetailScreen.js'), 'utf8');
    expect(screen).toContain("from '../lib/exerciseHistory'");
    expect(screen).toContain('buildExerciseHistory({ sets: mySets');
    expect(screen).not.toMatch(/const est = calculate1RM\(s\.weight, s\.actualReps\);/);
    expect(screen).not.toContain('estimatedRows');
  });
});
