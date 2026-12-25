// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * exerciseDetail.merged.screen.test.js
 *
 * The behaviour guards of the OLD Exercise detail screen (ExerciseDetailScreen.loadState, .d218Records, .loc868,
 * .loc970Records and .rangeSelector tests), ported when the app's two exercise detail screens became one: the
 * three-tab screen (Guide | History | Records). The old ExerciseDetail route is an alias of it. Against the REAL
 * screen and bodies (only the reads are mocked). Pins that nothing the old screen did was lost:
 *  - load states: a retryable error; a stand-in for an exercise the library cannot resolve but whose sets exist
 *    (D218 F-5); a retired id read as its survivor (F-6);
 *  - the target (Records tab): set, edit (48 dp, F-195), a malformed target never reads "NaN", progress from every
 *    logged set (B5), auto-achievement only on the gated best (F-14), no target for a distance exercise or an
 *    assistance machine, none for a stand-in;
 *  - History tab: the plateau line (F-241), each session opens its summary (F-224), times logged, the empty state's
 *    "Build a workout", a pound person's kilograms converted once (F-174), the chart's personal-best markers and
 *    its takeaway, and every old lens kept for a lift;
 *  - Guide tab: "About this exercise" closed then facts in words (F-236), similar exercises, the custom delete.
 * RE-PINNED, not carried over, on purpose: the old per-row layout pins (hero "Best set", the stat pair, the old chip
 * windows 1M/3M/6M/Y and their telemetry, the strength-trend heading order) described a layout that no longer
 * exists; the tabbed layout's own pins are in WorkoutExerciseDetailScreen.test.js and exerciseDetailScreens.guard.
 * The record figures themselves (F-14 eligibility, the reset floor, failed and deleted sets) are buildExerciseHistory's
 * and are pinned against it in exerciseHistory's own tests and in WorkoutExerciseDetailScreen.test.js.
 */
import { StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => mockNav,
    useRoute: () => mockRoute,
    useFocusEffect: (cb) => { React.useEffect(() => cb(), [cb]); },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../components/VolyumeChart', () => 'VolyumeChart');
jest.mock('../../components/InfoTooltip', () => 'InfoTooltip');
jest.mock('../../store/useAppStore', () => {
  const hook = jest.fn((selector) => selector(global.__storeState));
  hook.getState = () => global.__storeState;
  hook.setState = jest.fn();
  return { __esModule: true, default: hook };
});
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../lib/swapEngine', () => ({ rankSwaps: jest.fn(() => []) }));
jest.mock('../../lib/database', () => ({
  getAllCompletedSetsForExercise: jest.fn(),
  getCompletedSetHistoryForExercise: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getExerciseById: jest.fn(),
  getExerciseLookup: jest.fn(),
  getRecordsResets: jest.fn(),
  exerciseIdsFor: (id) => [id],
  getExerciseGoal: jest.fn(),
  saveExerciseGoal: jest.fn(),
  markGoalAchieved: jest.fn(),
  deleteExerciseGoal: jest.fn(),
  getAllExercises: jest.fn(),
  getActivePlan: jest.fn(),
  getProgrammePlanFacts: jest.fn(),
  deleteExercise: jest.fn(),
  getRoutinesReferencingExercise: jest.fn(),
}));

import WorkoutExerciseDetailScreen from '../WorkoutExerciseDetailScreen';
import ExerciseDetailScreen from '../ExerciseDetailScreen';
import {
  getAllCompletedSetsForExercise, getCompletedSetHistoryForExercise, getWorkoutSetsForWorkout, getExerciseById,
  getExerciseLookup, getRecordsResets, getExerciseGoal, markGoalAchieved, getAllExercises, saveExerciseGoal, deleteExerciseGoal,
} from '../../lib/database';
import { rankSwaps } from '../../lib/swapEngine';
import { buildExerciseLookup } from '../../lib/exercise/lookup';
import { canonicalExerciseId } from '../../lib/exercise/canonicalId';
import { calculate1RM } from '../../lib/algorithms';
import { kg } from '../../lib/format';

const e1 = (v) => kg(v, { maxDp: 1 });
const DAY = 86400000;
const RETIRED_ID = canonicalExerciseId('Lateral Raise Machine');
const SURVIVOR_ID = canonicalExerciseId('Machine Lateral Raise');

const BENCH = {
  id: 'e1', name: 'Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps'], equipment: 'barbell',
  defaultRepMin: 6, defaultRepMax: 12, exerciseType: 'weight_reps', loadSemantics: 'total',
  compoundIsolation: 'compound', difficulty: 2, stimulusToFatigueRatio: 4, fatigueCost: 3,
};
const ASSISTED = { ...BENCH, id: 'e1', name: 'Assisted Pull-Up', exerciseType: 'weighted_bodyweight', loadSemantics: 'assisted' };
const DISTANCE = { ...BENCH, id: 'e1', name: 'Heel Walk', exerciseType: 'distance' };
const PLANK = { ...BENCH, id: 'e1', name: 'Plank', exerciseType: 'duration', defaultRepMin: 1, defaultRepMax: 1 };

let mockRoute;
let mockNav;
let setCounter = 0;
// Newest first, as the reads return them.
function row(workoutId, weight, reps, createdAt, extra = {}) {
  setCounter += 1;
  return { id: `s${setCounter}`, workoutId, exerciseId: 'e1', weight, actualReps: reps, setType: 'straight', createdAt, ...extra };
}
const now = () => Date.now();
const FOUR = () => [
  row('w4', 100, 5, now() - 1 * DAY),
  row('w3', 95, 5, now() - 8 * DAY),
  row('w2', 90, 5, now() - 15 * DAY),
  row('w1', 85, 5, now() - 22 * DAY),
];

const rawText = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(rawText).join('');
  return rawText(node.children);
};
const textOf = (tree) => rawText(tree.toJSON()).replace(/[\u00a0\u2009\u202f]/g, ' ');
const trees = [];
const all = (tree, pred) => tree.root.findAll((n) => pred(n.props || {}));
const pressable = (tree, label) => all(tree, (p) => p.accessibilityLabel === label && typeof p.onPress === 'function')[0];
async function flush() { await act(async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); }); }

async function mount({
  exercise = BENCH, sets = FOUR(), goal = null, tab = 'history', routeId = 'e1', units = 'kg', Screen = WorkoutExerciseDetailScreen,
  params = {},
} = {}) {
  mockRoute = { key: 'detail-1', name: 'ExerciseDetail', params: { exerciseId: routeId, tab, ...params } };
  global.__storeState = {
    user: { id: 'u1' }, units, gymUnits: units, activeWorkout: null, workoutStartTime: null,
    accessibility: { reduceMotion: true }, restTimerActive: false, restTimerEndsAt: null, userProfile: {},
  };
  if (exercise instanceof Error) getExerciseById.mockRejectedValue(exercise); else getExerciseById.mockResolvedValue(exercise);
  getAllCompletedSetsForExercise.mockResolvedValue(sets);
  getCompletedSetHistoryForExercise.mockResolvedValue(sets);
  getWorkoutSetsForWorkout.mockResolvedValue([]);
  getRecordsResets.mockResolvedValue({ all: null, byExercise: {} });
  getExerciseGoal.mockResolvedValue(goal);
  let tree;
  await act(async () => { tree = create(<Screen />); });
  await flush();
  trees.push(tree);
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  setCounter = 0;
  mockNav = { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), getState: () => ({ routes: [{ key: 'detail-1', name: 'ExerciseDetail' }] }) };
  getAllExercises.mockResolvedValue([]);
  getExerciseLookup.mockResolvedValue(buildExerciseLookup([BENCH]));
});
afterEach(() => { while (trees.length) { const t = trees.pop(); act(() => { t.unmount(); }); } });
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the old ExerciseDetail route is an alias of the one screen', () => {
  test('it renders the three-tab screen, on History when no tab is asked for', async () => {
    const tree = await mount({ Screen: ExerciseDetailScreen, tab: undefined });
    expect(all(tree, (p) => p.testID === 'volyume-history-body')).not.toHaveLength(0);
    expect(all(tree, (p) => p.accessibilityLabel === 'Exercise detail')).not.toHaveLength(0);
  });
});

describe('load states', () => {
  test('a failed read shows a calm retryable error, never a connection claim', async () => {
    const tree = await mount({ exercise: new Error('offline') });
    let text = textOf(tree);
    expect(text).toContain('Could not load exercise details');
    expect(text).toContain('Your workout history is safe on this phone.');
    expect(text).not.toContain('Check your connection');
    getExerciseById.mockRejectedValue(new Error('still offline'));
    await act(async () => { pressable(tree, 'Try loading exercise details again').props.onPress(); });
    await flush();
    expect(getExerciseById).toHaveBeenCalledTimes(2);
    text = textOf(tree);
    expect(text).toContain('Could not load exercise details');
  });

  test('F-6: a retired id in the route is read as its survivor, for the exercise, its history and its target', async () => {
    await mount({
      exercise: { ...BENCH, id: SURVIVOR_ID, name: 'Machine Lateral Raise' },
      sets: [row('w1', 20, 12, 1000, { exerciseId: SURVIVOR_ID })],
      routeId: RETIRED_ID,
      tab: 'records',
    });
    expect(getExerciseById).toHaveBeenCalledWith(SURVIVOR_ID);
    expect(getAllCompletedSetsForExercise).toHaveBeenCalledWith(SURVIVOR_ID, '', 'u1');
    expect(getExerciseGoal).toHaveBeenCalledWith('u1', SURVIVOR_ID);
    expect(getExerciseById).not.toHaveBeenCalledWith(RETIRED_ID);
  });

  describe('F-5: an exercise with no library row but logged sets still opens', () => {
    const SNAPSHOT = [
      row('w2', 62.5, 8, 2000, { exerciseId: 'ex-from-another-device', exerciseName: 'Landmine Press' }),
      row('w1', 60, 8, 1000, { exerciseId: 'ex-from-another-device', exerciseName: 'Landmine Press' }),
    ];
    test('renders from a stand-in named by the sets, with the one muted line on Guide and the history and records', async () => {
      const guide = await mount({ exercise: null, sets: SNAPSHOT, routeId: 'ex-from-another-device', tab: 'guide' });
      const text = textOf(guide);
      expect(text).toContain('Landmine Press');
      expect(text).toContain('This exercise is not in your library on this device. Its logged sets are shown here.');
      expect(text).not.toContain('Could not load exercise details');
      expect(text).not.toContain('Similar exercises');
      expect(text).not.toContain('Delete exercise');
      expect(text).not.toContain('About this exercise');
      const history = await mount({ exercise: null, sets: SNAPSHOT, routeId: 'ex-from-another-device', tab: 'history' });
      expect(textOf(history)).toContain('62.5 kg');
      const records = await mount({ exercise: null, sets: SNAPSHOT, routeId: 'ex-from-another-device', tab: 'records' });
      const rt = textOf(records);
      expect(rt).toContain(e1(calculate1RM(62.5, 8)).replace(/\u00a0/g, ' '));
      // No target, no target read, no substitutes, no marked goal for a stand-in.
      expect(rt).not.toContain('Set a target weight');
      expect(rankSwaps).not.toHaveBeenCalled();
      expect(markGoalAchieved).not.toHaveBeenCalled();
    });
    test('a retired name reads as its survivor, and with nothing to go on it is "Exercise"', async () => {
      let tree = await mount({ exercise: null, sets: [row('w1', 20, 12, 1000, { exerciseId: 'ex-old', exerciseName: 'Lateral Raise Machine' })], routeId: 'ex-old', tab: 'guide' });
      expect(textOf(tree)).toContain('Machine Lateral Raise');
      tree = await mount({ exercise: null, sets: [row('w1', 20, 12, 1000, { exerciseId: 'ex-ghost' })], routeId: 'ex-ghost', tab: 'guide' });
      expect(textOf(tree)).toContain('This exercise is not in your library on this device.');
    });
    test('only with no sets either does the not-found card show', async () => {
      const tree = await mount({ exercise: null, sets: [], routeId: 'ex-ghost', tab: 'guide' });
      const text = textOf(tree);
      expect(text).toContain('That exercise is not on this phone any more.');
      expect(text).not.toContain('Try again');
      expect(text).not.toContain('This exercise is not in your library on this device.');
    });
  });
});

describe('the target (Records tab)', () => {
  test('"Set a target weight" opens the shared sheet with its copy', async () => {
    const tree = await mount({ tab: 'records', sets: [] });
    const open = pressable(tree, 'Set a target weight');
    expect(open).toBeTruthy();
    await act(async () => { open.props.onPress(); });
    await flush();
    const text = textOf(tree);
    expect(text).toContain('Based on your estimated max. Progress will be shown each time you open this exercise.');
    expect(text).toContain('Target weight (kg)');
  });

  test('F-195: "Edit target" is a 48 dp control with its label kept, and it opens the sheet', async () => {
    const tree = await mount({ tab: 'records', goal: { id: 'g1', targetWeight: 200, targetDate: null, achievedAt: null } });
    const edit = pressable(tree, 'Edit target');
    expect(edit).toBeTruthy();
    const style = StyleSheet.flatten(edit.props.style);
    expect(style.width).toBeGreaterThanOrEqual(48);
    expect(style.height).toBeGreaterThanOrEqual(48);
    await act(async () => { edit.props.onPress(); });
    expect(textOf(tree)).toContain('Based on your estimated max.');
  });

  test('a malformed target and a malformed set date render without throwing and without "NaN"', async () => {
    const tree = await mount({
      tab: 'records',
      sets: [row('w1', 100, 5, 'not-a-real-date')],
      goal: { id: 'g1', targetWeight: 'corrupt', targetDate: 'not-a-real-date', achievedAt: null },
    });
    const text = textOf(tree);
    expect(text).not.toMatch(/NaN/);
    expect(text).toContain('Target');
    expect(text).not.toContain('by not-a-real-date');
  });

  test('opening the sheet with a malformed saved target date does not throw', async () => {
    const tree = await mount({ tab: 'records', sets: [], goal: { id: 'g1', targetWeight: 80, targetDate: 'not-a-real-date', achievedAt: null } });
    await expect(act(async () => { pressable(tree, 'Edit target').props.onPress(); })).resolves.not.toThrow();
    expect(textOf(tree)).not.toMatch(/NaN/);
  });

  test('B5: the target\'s progress reads the best of EVERY session, not the latest few', async () => {
    const sets = [];
    for (let i = 1; i <= 9; i++) sets.push(row(`w${i}`, 60, 5, 10000 - i * 100));
    sets.push(row('w10', 140, 5, 100));
    const best = calculate1RM(140, 5);
    const target = Math.ceil(best) + 40;
    const tree = await mount({ tab: 'records', sets, goal: { id: 'g1', targetWeight: target, targetDate: null, achievedAt: null } });
    expect(textOf(tree)).toContain(`${e1(target - best).replace(/\u00a0/g, ' ')} to go`);
  });

  test('the target\'s "to go" ignores a myo-reps row (the same rows as the records)', async () => {
    const tree = await mount({
      tab: 'records',
      sets: [row('w2', 50, 27, 2000, { setType: 'myo_reps' }), row('w1', 60, 5, 1000)],
      goal: { id: 'g1', targetWeight: 200, targetDate: null, achievedAt: null },
    });
    const text = textOf(tree);
    expect(text).toContain(`${e1(200 - calculate1RM(60, 5)).replace(/\u00a0/g, ' ')} to go`);
  });

  describe('F-14: auto-achievement runs only on the gated best', () => {
    const goal = (targetWeight) => ({ id: 'g1', targetWeight, targetDate: null, achievedAt: null });
    test('a myo-reps row that reaches the target does not mark the goal achieved', async () => {
      const tree = await mount({ tab: 'records', sets: [row('w2', 50, 27, 2000, { setType: 'myo_reps' }), row('w1', 60, 5, 1000)], goal: goal(80) });
      expect(markGoalAchieved).not.toHaveBeenCalled();
      expect(textOf(tree)).not.toContain('You have hit your target');
    });
    test('a genuine best that reaches the target still marks it achieved', async () => {
      await mount({ tab: 'records', sets: [row('w1', 100, 5, 1000)], goal: goal(80) });
      expect(markGoalAchieved).toHaveBeenCalledWith('g1');
    });
    test('an assistance machine and a distance exercise never auto-achieve a goal', async () => {
      await mount({ tab: 'records', exercise: ASSISTED, sets: [row('w1', 30, 8, 1000)], goal: goal(20) });
      await mount({ tab: 'records', exercise: DISTANCE, sets: [row('w1', 400, 90, 1000)], goal: goal(100) });
      expect(markGoalAchieved).not.toHaveBeenCalled();
    });
  });

  test('no target card or button on a distance exercise or an assistance machine, even with a stored target; an ordinary lift offers one', async () => {
    const heel = await mount({ tab: 'records', exercise: DISTANCE, sets: [row('w1', 400, 90, 1000)], goal: { id: 'g1', targetWeight: 100, achievedAt: null } });
    expect(textOf(heel)).not.toContain('Set a target weight');
    expect(textOf(heel)).not.toContain('to go');
    const assisted = await mount({ tab: 'records', exercise: ASSISTED, sets: [row('w1', 30, 8, 1000)] });
    expect(textOf(assisted)).not.toContain('Set a target weight');
    const bench = await mount({ tab: 'records', sets: [row('w1', 100, 5, 1000)] });
    expect(textOf(bench)).toContain('Set a target weight');
  });

  test('the records carry the one PR definition', async () => {
    const tree = await mount({ tab: 'records' });
    expect(tree.root.findAllByType('InfoTooltip').length).toBeGreaterThan(0);
  });
});

describe('History tab', () => {
  test('F-224: the last session and each previous session open that session\'s read-only summary', async () => {
    const tree = await mount({});
    await act(async () => { all(tree, (p) => p.testID === 'volyume-history-open-last')[0].props.onPress(); });
    expect(mockNav.navigate).toHaveBeenCalledWith('WorkoutSummary', { workoutId: 'w4', readOnly: true });
    // The session before the last opens expanded; its own row opens it.
    await act(async () => { all(tree, (p) => p.testID === 'volyume-history-open-w3')[0].props.onPress(); });
    expect(mockNav.navigate).toHaveBeenLastCalledWith('WorkoutSummary', { workoutId: 'w3', readOnly: true });
  });

  test('says how many sessions the exercise has been logged in (the Previous sessions heading\'s meta)', async () => {
    const tree = await mount({});
    expect(textOf(tree)).toContain('4 workouts');
  });

  test('F-241: the plateau line says how long, never "stalled", with the engine\'s own body copy', async () => {
    const sets = [0, 10, 20, 30].map((d, i) => row(`w${i + 1}`, 60, 5, now() - d * DAY));
    const tree = await mount({ sets });
    const text = textOf(tree);
    expect(text).toMatch(/No new best in about \d+ weeks/);
    expect(text).toContain('Your best set here has not moved in about');
    expect(text).not.toContain('Progress has stalled');
  });

  test('with no sets the empty state keeps its "Build a workout" action, which opens the builder', async () => {
    const tree = await mount({ sets: [] });
    expect(textOf(tree)).toContain('Build a workout');
    await act(async () => { pressable(tree, 'Build a workout').props.onPress(); });
    expect(mockNav.navigate).toHaveBeenCalled();
  });

  test('F-174: a 100 kg set reads in pounds, converted once', async () => {
    const tree = await mount({ units: 'lbs' });
    const text = textOf(tree);
    expect(text).toMatch(/220\.5\s?lb/);
    expect(text).not.toMatch(/48\d\.\d/);
  });

  test('a timed set reads as a time, never "BW × 45"', async () => {
    const tree = await mount({ exercise: PLANK, sets: [row('w2', 0, 45, now() - DAY), row('w1', 0, 30, now() - 8 * DAY)] });
    const text = textOf(tree);
    expect(text).not.toMatch(/BW/);
    expect(text).toContain('0:45');
    expect(text).toContain('0:30');
  });

  describe('the chart', () => {
    const chart = (tree) => tree.root.findAllByType('VolyumeChart')[0].props;
    test('personal-best sessions are marked on the line (CP-5), the takeaway reads the change, and "Tap a point" is kept', async () => {
      const tree = await mount({ sets: FOUR() });
      const p = chart(tree);
      expect(p.data).toHaveLength(4);
      // Each session beats the one before, so the last three are marked (the first is the honest first lift).
      expect(p.highlightIndices).toEqual([1, 2, 3]);
      expect(p.interactive).toBe(true);
      const text = textOf(tree);
      expect(text).toMatch(/Over 3 weeks: best \d+(\.\d)? kg, up \d+(\.\d)? kg\./);
      expect(text).toContain('Tap a point to view its workout');
    });
    test('a lift has exactly three lenses, in words (lead ruling 2026-12-19: Est. max, Heaviest, Total lifted)', async () => {
      const tree = await mount({ sets: FOUR() });
      const labels = [...new Set(tree.root.findAll((n) => String(n.props?.testID || '').startsWith('volyume-history-metric-')).map((n) => n.props.testID))];
      expect(labels.sort()).toEqual(['volyume-history-metric-e1rm', 'volyume-history-metric-heaviest', 'volyume-history-metric-volume']);
      const text = textOf(tree);
      expect(text).toContain('Est. max');
      expect(text).toContain('Total lifted');
      expect(text).not.toContain('Top set lifted');
      expect(text).not.toMatch(/Volume/);
    });
    test('an assistance machine charts reps only and has no "best" takeaway', async () => {
      const tree = await mount({ exercise: ASSISTED, sets: [row('w3', 20, 10, now() - DAY), row('w2', 30, 10, now() - 8 * DAY), row('w1', 40, 10, now() - 15 * DAY)] });
      const text = textOf(tree);
      expect(text).not.toContain('Top set lifted');
      expect(text).not.toMatch(/(weeks|months?|year): best/);
    });
  });
});

describe('Guide tab', () => {
  test('F-236: "About this exercise" is closed, then opens to the facts in words', async () => {
    const tree = await mount({ tab: 'guide' });
    let text = textOf(tree);
    expect(text).not.toContain('Quality');
    const toggle = pressable(tree, 'About this exercise');
    expect(toggle.props.accessibilityState).toEqual({ expanded: false });
    await act(async () => { toggle.props.onPress(); });
    text = textOf(tree);
    for (const word of ['Compound', 'Intermediate', 'Triceps', 'Quality', '4 of 5', '3 of 5', 'Rep range']) expect(text).toContain(word);
    expect(text).not.toMatch(/\d\/5/);
  });

  test('the Guide lights the muscles on the body figure and names them in words', async () => {
    const tree = await mount({ tab: 'guide' });
    const figure = all(tree, (p) => p.accessibilityRole === 'image' && /^Muscles worked/.test(p.accessibilityLabel || ''))[0];
    expect(figure.props.accessibilityLabel).toBe('Muscles worked, front and back. Main muscle: chest. Also works: triceps.');
    const fill = (muscle) => all(tree, (p) => p.testID === `muscle-${muscle}` && p.fill)[0].props.fill;
    expect(fill('chest')).not.toBe('transparent');
    expect(fill('triceps')).not.toBe('transparent');
    expect(fill('triceps')).not.toBe(fill('chest'));
    expect(fill('quads')).toBe('transparent');
  });

  test('similar exercises open that exercise on its Guide', async () => {
    rankSwaps.mockReturnValue([{ exercise: { id: 'e9', name: 'Dumbbell Bench Press', primaryMuscle: 'chest', equipment: 'dumbbell' } }]);
    getAllExercises.mockResolvedValue([BENCH]);
    const tree = await mount({ tab: 'guide' });
    expect(textOf(tree)).toContain('Similar exercises');
    const rowNode = all(tree, (p) => p.label === 'View Dumbbell Bench Press' && typeof p.onPressWithLayout === 'function')[0]
      || all(tree, (p) => p.accessibilityLabel === 'View Dumbbell Bench Press')[0];
    expect(rowNode).toBeTruthy();
    const handler = rowNode.props.onPressWithLayout || rowNode.props.onPress;
    await act(async () => { handler(null); });
    expect(mockNav.push).toHaveBeenCalledWith('ExerciseDetail', expect.objectContaining({ exerciseId: 'e9', tab: 'guide' }));
  });

  test('EL-18: delete is offered for a custom exercise only', async () => {
    const custom = await mount({ tab: 'guide', exercise: { ...BENCH, isCustom: 1 } });
    expect(pressable(custom, 'Delete Barbell Bench Press')).toBeTruthy();
    const canonical = await mount({ tab: 'guide' });
    expect(pressable(canonical, 'Delete Barbell Bench Press')).toBeFalsy();
  });
});

// RE-PINNED from ExerciseDetailScreen.rangeSelector.redesignStep6.guard.test.js (review item 49, LOC-868 F-242), whose
// screen is gone: the old SegmentedControl over 1M/3M/6M/Y became the kit chip row on the History tab (the chosen
// chip ticked, never the underline, which a screen's top-level views keep). The 2.0x layout rule is unchanged.
describe('source guards: the date range and the 2.0x layout', () => {
  const { exerciseDetailSource } = require('../../__tests__/helpers/exerciseDetailSource');
  const SRC = exerciseDetailSource();
  const fs = require('fs');
  const path = require('path');
  test('the range is the kit ChipRow over the model\'s ranges (with the month the old trend offered), in words', () => {
    const HISTORY = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'exerciseDetail', 'HistoryBody.js'), 'utf8');
    expect(HISTORY).toMatch(/<ChipRow[\s\S]*?options=\{CHART_RANGES\.map/);
    expect(SRC).not.toContain('WindowChips');
    const { CHART_RANGES } = require('../../lib/exerciseDetailModel');
    expect(CHART_RANGES.map((r) => r.label)).toEqual(['Last month', 'Last 3 months', 'Last 6 months', 'Last year', 'All time']);
  });
  test('no shrink-to-fit text; the lead figures are DisplayFigures; rows restack from 1.3x text', () => {
    expect(SRC).not.toMatch(/adjustsFontSizeToFit/);
    expect(fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'exerciseDetail', 'parts.js'), 'utf8')).toContain('<DisplayFigure role="bigCompact">');
    const parts = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'exercise', 'DetailParts.js'), 'utf8');
    expect(parts).toMatch(/statsStacked: \{ flexDirection: 'column' \}/);
    expect(parts).toMatch(/factStacked: \{ flexDirection: 'column'/);
  });
});

// D255 lane A: a failed read of the sessions is not an exercise with none, and the target sheet is honest.
describe('failed session read and the target sheet', () => {
  test('a failed read of the sessions says so with Try again, never "No sessions yet"', async () => {
    getAllCompletedSetsForExercise.mockRejectedValue(new Error('disk'));
    getCompletedSetHistoryForExercise.mockRejectedValue(new Error('disk'));
    getExerciseById.mockResolvedValue(BENCH);
    getRecordsResets.mockRejectedValue(new Error('disk'));
    mockRoute = { key: 'detail-1', name: 'ExerciseDetail', params: { exerciseId: 'e1', tab: 'history' } };
    global.__storeState = { user: { id: 'u1' }, units: 'kg', gymUnits: 'kg', activeWorkout: null, workoutStartTime: null, accessibility: { reduceMotion: true }, userProfile: {} };
    let tree;
    await act(async () => { tree = create(<WorkoutExerciseDetailScreen />); });
    await flush();
    trees.push(tree);
    const text = textOf(tree);
    expect(text).toContain('Could not load your workouts');
    expect(text).toContain('Try again');
    expect(text).not.toContain('No workouts yet for this exercise');
    expect(text).not.toContain('No sessions yet for this exercise');
  });

  const GOAL = { id: 'g1', targetWeight: 140, targetDate: null, achievedAt: null };
  const field = (tree, label) => all(tree, (p) => p.accessibilityLabel === label && typeof p.onChangeText === 'function')[0];

  test('an unreadable target date is marked and nothing is saved', async () => {
    const tree = await mount({ tab: 'records', goal: GOAL });
    await act(async () => { pressable(tree, 'Edit target').props.onPress(); });
    await act(async () => { field(tree, 'Target date, optional').props.onChangeText('someday'); });
    await act(async () => { await pressable(tree, 'Save target').props.onPress(); });
    expect(textOf(tree)).toContain('Enter a month and year, for example Dec 2025.');
    expect(saveExerciseGoal).not.toHaveBeenCalled();
  });

  test('Remove target offers Undo, and nothing is deleted unless the window closes', async () => {
    const tree = await mount({ tab: 'records', goal: GOAL });
    jest.useFakeTimers();
    try {
      await act(async () => { pressable(tree, 'Edit target').props.onPress(); });
      await act(async () => { pressable(tree, 'Remove target').props.onPress(); });
      const [message, options] = mockToastShow.mock.calls[0];
      expect(message).toBe('Target removed.');
      expect(options.variant).toBe('undo');
      expect(textOf(tree)).toContain('Set a target weight');
      await act(async () => { jest.advanceTimersByTime(options.duration - 1); });
      expect(deleteExerciseGoal).not.toHaveBeenCalled();
      await act(async () => { options.action.onPress(); });
      await act(async () => { jest.advanceTimersByTime(options.duration); });
      expect(deleteExerciseGoal).not.toHaveBeenCalled();
      expect(textOf(tree)).toContain('Target weight');

      await act(async () => { pressable(tree, 'Edit target').props.onPress(); });
      await act(async () => { pressable(tree, 'Remove target').props.onPress(); });
      await act(async () => { jest.advanceTimersByTime(options.duration); });
      expect(deleteExerciseGoal).toHaveBeenCalledWith('u1', 'e1');
    } finally {
      jest.useRealTimers();
    }
  });

  test('a failed save says so and does not throw', async () => {
    saveExerciseGoal.mockRejectedValue(new Error('disk'));
    const tree = await mount({ tab: 'records', goal: GOAL });
    await act(async () => { pressable(tree, 'Edit target').props.onPress(); });
    await act(async () => { await pressable(tree, 'Save target').props.onPress(); });
    expect(mockToastShow).toHaveBeenCalledWith('Could not save your target. Please try again.', { variant: 'error' });
  });
});
