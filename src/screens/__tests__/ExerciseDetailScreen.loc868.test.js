/**
 * ExerciseDetailScreen.loc868.test.js
 *
 * LOC-868 (LOC-855 piece 11, lane C1): Exercise Detail rebuilt to the approved
 * layout. Pins, against the REAL screen (only the reads are mocked):
 *  - F-236: the lift's own numbers first (eyebrow "Best set", the best set, ONE
 *    "Estimated one-rep max" line, stats), then History, then the strength trend,
 *    then the records; the library's facts are in a collapsed "About this
 *    exercise"; the estimated max is said once;
 *  - F-230 / F-224: History is above the chart, each row shows the date and the
 *    session's sets and opens that session's summary;
 *  - F-163: the chart is drawn with axes (3 rules at round values, the first and
 *    last session dates, points spaced by time), says "Hold to read", and keeps
 *    its screen-reader text;
 *  - F-233: every set printed goes through sessionSetFormat (set types in words,
 *    warm-ups folded, a timed set is a time, never "BW x 45");
 *  - F-241: the plateau line is titled with how long, never "stalled";
 *  - F-242: one date format, scores and tags in words, one rounding;
 *  - F-195: "Edit target" is a 48 dp control with its label kept;
 *  - kept: the window choice and its telemetry, the empty state, a lbs person's
 *    loads are never converted a second time.
 */
import { StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/VolyumeChart', () => 'VolyumeChart');
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: 'SkeletonCard', Skeleton: 'Skeleton' }));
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
let mockUnits = 'kg';
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' },
    units: mockUnits,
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
  getExerciseById, getCompletedSetHistoryForExercise, getExerciseGoal, getAllExercises, getExerciseLookup,
} from '../../lib/database';
import { track } from '../../lib/engineTelemetry';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SegmentedControl from '../../components/SegmentedControl';
import { buildExerciseLookup } from '../../lib/exercise/lookup';
import { calculate1RM } from '../../lib/algorithms';
import { kg } from '../../lib/format';

const e1 = (v) => kg(v, { maxDp: 1 });
const DAY = 86400000;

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

const BENCH = {
  id: 'e1', name: 'Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps'],
  defaultRepMin: 6, defaultRepMax: 12, exerciseType: 'weight_reps', loadSemantics: 'total',
  compoundIsolation: 'compound', difficulty: 2, stimulusToFatigueRatio: 4, fatigueCost: 3,
};
const PLANK = {
  id: 'e1', name: 'Plank', primaryMuscle: 'abs', secondaryMuscles: [],
  defaultRepMin: 1, defaultRepMax: 1, exerciseType: 'duration', loadSemantics: 'total',
};

let setCounter = 0;
// Newest first, as getCompletedSetHistoryForExercise returns them.
function row(workoutId, weight, reps, createdAt, extra = {}) {
  setCounter += 1;
  return {
    id: `s${setCounter}`, workoutId, exerciseId: 'e1', weight, actualReps: reps, setType: 'straight', createdAt, ...extra,
  };
}

// The drawn (host) node with this testID: the composite above it does not carry the spoken text.
const host = (tree, testID) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID)[0];
const navigation = () => ({ goBack: jest.fn(), push: jest.fn(), navigate: jest.fn() });

async function mount({ exercise = BENCH, sets, goal = null, nav = navigation() }) {
  getExerciseById.mockResolvedValue(exercise);
  getCompletedSetHistoryForExercise.mockResolvedValue(sets);
  getExerciseGoal.mockResolvedValue(goal);
  let tree;
  await act(async () => {
    tree = create(<ExerciseDetailScreen navigation={nav} route={{ params: { exerciseId: 'e1' } }} />);
  });
  await flush();
  return { tree, nav };
}

// Four sessions a week apart, newest first: 100 x 5, 95 x 5, 90 x 5, 85 x 5.
const now = () => Date.now();
const FOUR = () => [
  row('w4', 100, 5, now() - 1 * DAY),
  row('w3', 95, 5, now() - 8 * DAY),
  row('w2', 90, 5, now() - 15 * DAY),
  row('w1', 85, 5, now() - 22 * DAY),
];

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'kg';
  setCounter = 0;
  getAllExercises.mockResolvedValue([]);
  getExerciseLookup.mockResolvedValue(buildExerciseLookup([BENCH]));
  getExerciseGoal.mockResolvedValue(null);
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('F-236: the lift\'s own numbers first, the metadata last and closed', () => {
  test('order: Best set, History, Strength trend, Personal records, then About this exercise', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const text = flattenText(tree.toJSON());
    const at = (s) => text.indexOf(s);
    expect(at('Best set')).toBeGreaterThanOrEqual(0);
    expect(at('Best set')).toBeLessThan(at('History'));
    expect(at('History')).toBeLessThan(at('Strength trend'));
    expect(at('Strength trend')).toBeLessThan(at('Personal records'));
    expect(at('Personal records')).toBeLessThan(at('About this exercise'));
    // the lead figure is the set that gave the estimated max
    expect(host(tree, 'pr-hero-figure').props.accessibilityLabel).toBe('100 kg × 5');
  });

  test('the estimated max is said once; the metadata card, its tags and its scores are not on screen until asked for', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const text = flattenText(tree.toJSON());
    expect(text.match(/Estimated one-rep max/g)).toHaveLength(1);
    expect(text).toContain(`Estimated one-rep max ${e1(calculate1RM(100, 5))}`);
    expect(text).not.toMatch(/Estimated max: ~/);
    expect(text).not.toContain('Current est. max');
    // collapsed: nothing of the old overview card shows
    expect(text).not.toContain('Quality');
    expect(text).not.toContain('Rep range');
    expect(text).not.toContain('Compound');
  });

  test('"About this exercise" opens to the facts in words: tags, scores as "N of 5", the rep range', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const toggle = tree.root.findAll((n) => n.props.accessibilityLabel === 'About this exercise' && typeof n.props.onPress === 'function')[0];
    expect(toggle.props.accessibilityState).toEqual({ expanded: false });
    await act(async () => { toggle.props.onPress(); });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Compound');
    expect(text).toContain('Intermediate');
    expect(text).toContain('Triceps');
    expect(text).toContain('Quality');
    expect(text).toContain('4 of 5');
    expect(text).toContain('3 of 5');
    expect(text).toContain('Rep range');
    expect(text).toContain('6\u2060–\u206012'); // LOC-1085 (M8): the dash carries U+2060 so the range never breaks
    expect(text).not.toMatch(/\d\/5/);
    expect(text).not.toMatch(/\bcompound\b/);
  });
});

describe('F-230 and F-224: History sits above the chart and each row opens its session', () => {
  test('a row shows the date and the session\'s sets and opens the read-only summary by workout id', async () => {
    const { tree, nav } = await mount({ sets: FOUR() });
    const first = tree.root.findAll((n) => n.props.testID === 'history-row-0' && typeof n.props.onPress === 'function')[0];
    expect(first).toBeTruthy();
    expect(first.props.label.replace(/[\u00a0\u2009]/g, ' ')).toContain('100 kg × 5');
    await act(async () => { first.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('WorkoutSummary', { workoutId: 'w4', readOnly: true });
    const third = tree.root.findAll((n) => n.props.testID === 'history-row-2' && typeof n.props.onPress === 'function')[0];
    await act(async () => { third.props.onPress(); });
    expect(nav.navigate).toHaveBeenLastCalledWith('WorkoutSummary', { workoutId: 'w2', readOnly: true });
  });

  test('says how many of the sessions it lists when there are more than it shows', async () => {
    const sets = [];
    for (let i = 1; i <= 10; i += 1) sets.push(row(`w${i}`, 60, 5, now() - i * DAY));
    const { tree } = await mount({ sets });
    expect(flattenText(tree.toJSON())).toContain('Latest 8 of 10 sessions');
  });
});

describe('F-163: the strength chart is drawn with axes and says how to read it', () => {
  const chartProps = (tree) => tree.root.findAllByType('VolyumeChart')[0].props;

  test('three rules at round values, the first and last session dates, points spaced by time', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const p = chartProps(tree);
    expect(p.sections).toBe(3);
    expect(Array.isArray(p.yTicks)).toBe(true);
    expect(p.yTicks.length).toBeGreaterThanOrEqual(2);
    p.yTicks.forEach((v) => expect(v % 5).toBe(0));
    expect(p.data).toHaveLength(4);
    // every point carries its own time, so a gap in training reads as a gap
    p.data.forEach((d) => expect(Number.isFinite(d.t)).toBe(true));
    expect(p.data[0].t).toBeLessThan(p.data[3].t);
    // the first and last carry a date, the middle ones none
    expect(p.data[0].label).toMatch(/^\d{1,2} [A-Z][a-z]{2}( \d{4})?$/);
    expect(p.data[3].label).toMatch(/^\d{1,2} [A-Z][a-z]{2}( \d{4})?$/);
    expect(p.data[1].label).toBeUndefined();
    expect(p.data[2].label).toBeUndefined();
  });

  test('"Hold to read" is on the screen and the text alternative is kept', async () => {
    const { tree } = await mount({ sets: FOUR() });
    expect(flattenText(tree.toJSON())).toContain('Hold to read');
    const p = chartProps(tree);
    expect(p.accessibilityLabel).toBe('Max weight trend chart');
    expect(p.interactive).toBe(true);
    // the "View data" list stays on (it is the text alternative)
    expect(p.showViewData).not.toBe(false);
  });
});

describe('F-233: a set is described one way, by sessionSetFormat', () => {
  test('set types are words, warm-ups fold into one line, and the old ", Warm-up" suffix is gone', async () => {
    const t0 = now() - DAY;
    const { tree } = await mount({
      sets: [
        row('w1', 100, 5, t0 + 4, { setType: 'dropset' }),
        row('w1', 100, 5, t0 + 3),
        row('w1', 60, 5, t0 + 2, { setType: 'warmup' }),
        row('w1', 40, 8, t0 + 1, { setType: 'warmup' }),
      ],
    });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('2 warm-up sets');
    expect(text).toContain('(drop set)');
    expect(text).not.toMatch(/, Warm-up|, Drop set/);
    // logged order: the working set first, then the drop set, warm-ups folded at the end
    // RE-POINTED (LOC-872, F-229): chips are joined with the one separator; the same weight under another set type stays its own chip.
    expect(text).toContain('100 kg × 5 · 100 kg × 5 (drop set) · 2 warm-up sets');
  });

  test('a timed set reads as a time, never "BW × 45"', async () => {
    const { tree } = await mount({
      exercise: PLANK,
      sets: [row('w2', 0, 45, now() - DAY), row('w1', 0, 30, now() - 8 * DAY)],
    });
    const text = flattenText(tree.toJSON());
    expect(text).not.toMatch(/BW/);
    expect(text).toContain('0:45');
    expect(text).toContain('0:30');
  });
});

describe('F-241: the plateau line says how long, never "stalled"', () => {
  test('a stall that carries its weeks is titled "No new best in about N weeks", with the engine\'s body copy', async () => {
    // four sessions ten days apart, the same best set each time
    const sets = [0, 10, 20, 30].map((d, i) => row(`w${i + 1}`, 60, 5, now() - d * DAY));
    const { tree } = await mount({ sets });
    const text = flattenText(tree.toJSON());
    expect(text).toMatch(/No new best in about \d+ weeks/);
    expect(text).toContain('Your best set here has not moved in about');
    expect(text).not.toContain('Progress has stalled');
  });
});

describe('F-242: one date format, one rounding, words for the range', () => {
  test('a date is "14 Sep" this year and carries the year when it is not this year', async () => {
    const lastYear = new Date(new Date().getFullYear() - 1, 8, 14, 12).getTime();
    const thisYear = new Date(new Date().getFullYear(), 0, 5, 12).getTime();
    const { tree } = await mount({ sets: [row('w2', 60, 5, thisYear), row('w1', 60, 5, lastYear)] });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('5 Jan');
    expect(text).not.toContain('5 Jan ' + new Date().getFullYear());
    expect(text).toContain(`14 Sep ${new Date().getFullYear() - 1}`);
    expect(text).not.toMatch(/Sep 14|Jan 5/);
  });

  test('the best set, the estimated-max line and the records row write the estimate the same way', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const est = e1(calculate1RM(100, 5));
    const text = flattenText(tree.toJSON());
    expect(text).toContain(`Estimated one-rep max ${est}`);
    const rows = tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'numeral').map((n) => String(n.props.accessibilityLabel).replace(/ /g, ' '));
    expect(rows).toContain(est.replace(/ /g, ' '));
  });

  test('the range reads in words over the same stored keys, and a choice is stored and reported as before', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const control = tree.root.findByType(SegmentedControl);
    expect(control.props.options.map((o) => o.label)).toEqual(['1 month', '3 months', '6 months', '1 year']);
    expect(control.props.options.map((o) => o.value)).toEqual(['1M', '3M', '6M', 'Y']);
    await act(async () => { control.props.onChange('6M'); });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@volyume_chart_window_e1rm', '6M');
    expect(track).toHaveBeenCalledWith('u1', 'chart_window_changed', { chart_id: 'e1rm', window: '6M' });
  });

  test('the lens names read plainly (no orphaned "Best-set lifted")', async () => {
    const { tree } = await mount({ sets: FOUR() });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Top set lifted');
    expect(text).not.toContain('Best-set lifted');
  });
});

describe('F-195: "Edit target" is a 48 dp control with its label kept', () => {
  test('the control is at least 48 dp each way and still found by its label', async () => {
    const goal = { id: 'g1', targetWeight: 200, targetDate: null, achievedAt: null };
    const { tree } = await mount({ sets: FOUR(), goal });
    const edit = tree.root.findAll((n) => n.props.accessibilityLabel === 'Edit target' && typeof n.props.onPress === 'function')[0];
    expect(edit).toBeTruthy();
    const style = StyleSheet.flatten(edit.props.style);
    expect(style.width).toBeGreaterThanOrEqual(48);
    expect(style.height).toBeGreaterThanOrEqual(48);
    // it opens the goal sheet
    await act(async () => { edit.props.onPress(); });
    expect(flattenText(tree.toJSON())).toContain('Based on your estimated max.');
  });
});

describe('F-174: a lbs person reads stored kilograms converted once, the empty state offers a workout', () => {
  test('a 100 kg set reads 220.5 lb everywhere (stored kilograms, converted at the producer)', async () => {
    mockUnits = 'lbs';
    const { tree } = await mount({ sets: FOUR() });
    const text = flattenText(tree.toJSON());
    expect(host(tree, 'pr-hero-figure').props.accessibilityLabel).toBe('220.5 lb × 5'); // stored 100 kg, converted once
    expect(text).not.toMatch(/48\d\.\d/);
    expect(text).toMatch(/220\.5\s?lb/);
  });

  test('with no sets the empty state keeps its "Build a workout" action', async () => {
    const { tree } = await mount({ sets: [] });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('You have not logged this exercise yet');
    expect(text).toContain('Build a workout'); // RE-PINNED (A2): one verb for the builder door
  });
});
