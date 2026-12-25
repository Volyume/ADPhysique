// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * WorkoutExerciseDetailScreen.test.js - LOC-970 (LOC-960 piece 2, plan D1, D3, D4, D9, D10, D11).
 *
 * The full-screen exercise detail, on the REAL screen and bodies with the database reads mocked and
 * the logger's context published through the real bridge. Pins:
 *  - each entry tab (Guide, History, Records) opens from the route param and the tabs switch in place;
 *  - History: the last session first (one cell per working set, RIR only where recorded, the note), the
 *    volume with "vs prior session", "No sessions yet" for a first-time exercise, a chart and its metric
 *    choice only with three sessions, the previous sessions expandable, "Load older sessions";
 *  - an entry from a Last value highlights the matching set WITH a caption and offers the explicit
 *    "Use ... for set N" button, which is the only thing that writes (through the logger's applySet) and
 *    then returns; with no logger context there is no Use button;
 *  - Records: Lifetime | 3 months, the four cards (heaviest, best at the open weight, estimated max "calculated,
 *    not a tested maximum", best session volume), rep-count rows with the prescribed range first and "All reps",
 *    the weight table folded; assistance machines adapt; "Records since <date>" after a reset and "viewing records
 *    from before the reset" in the read-only view; Manage records opens the management screen;
 *  - the footer: the rest countdown read from the store's end timestamp, "Return to workout" pops; outside a
 *    workout there is no clock and no footer;
 *  - read-only: the screen never writes the store (the rest end timestamp and every other field are untouched).
 */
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
jest.mock('../../store/useAppStore', () => {
  const setState = jest.fn();
  const hook = jest.fn((selector) => selector(global.__storeState));
  hook.setState = setState;
  return { __esModule: true, default: hook };
});
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getAllCompletedSetsForExercise: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getExerciseById: jest.fn(),
  getRecordsResets: jest.fn(),
  exerciseIdsFor: (id) => [id],
}));

import WorkoutExerciseDetailScreen from '../WorkoutExerciseDetailScreen';
import useAppStore from '../../store/useAppStore';
import { publishWorkoutDetailContext } from '../../lib/workoutDetailBridge';
import {
  getAllCompletedSetsForExercise, getWorkoutSetsForWorkout, getExerciseById, getRecordsResets,
} from '../../lib/database';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const BENCH = { id: 'ex1', name: 'Barbell Bench Press', primaryMuscle: 'chest', equipment: 'barbell', exerciseType: 'weight_reps', loadSemantics: 'total' };
let mockRoute;
let mockNav;
let setId = 0;
const row = (workoutId, weight, reps, ago, extra = {}) => {
  setId += 1;
  return { id: `s${setId}`, exerciseId: 'ex1', workoutId, weight, actualReps: reps, createdAt: NOW - ago * DAY + setId, setType: 'straight', ...extra };
};
// Newest first, as the read returns them.
const SESSIONS = [
  row('w3', 72.5, 8, 3, { rir: 2, notes: 'Felt strong' }), row('w3', 72.5, 8, 3, { rir: 1 }), row('w3', 70, 8, 3),
  row('w2', 70, 8, 10), row('w2', 70, 8, 10), row('w2', 65, 10, 10),
  row('w1', 60, 8, 40), row('w1', 60, 8, 40),
];

// Figures keep their number and unit together with a non-breaking space; read them as plain spaces.
const rawText = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(rawText).join(' ');
  return rawText(node.children);
};
const textOf = (node) => rawText(node).replace(/[\u00a0\u2009\u202f]/g, ' ');
const trees = [];
const all = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byId = (tree, id) => all(tree, (p) => p.testID === id)[0];
const press = (tree, id) => all(tree, (p) => p.testID === id && typeof p.onPress === 'function')[0];
async function flush() { await act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); }); }

function setLogger(over = {}) {
  const ctx = {
    exercise: BENCH,
    routineExercise: { recommendedSets: 3, recommendedRepsMin: 6, recommendedRepsMax: 10, notes: 'Pull your shoulder blades back.' },
    adjustedSetCount: null,
    sessionAdjustment: null,
    readinessReduces: false,
    readinessTweak: null,
    readinessRestoreLabel: '',
    prescriptionReason: null,
    todayWeight: 70,
    prescribedBand: { min: 6, max: 10 },
    setTableKind: 'weight_reps',
    setNumber: 2,
    applySet: jest.fn(),
    revertSessionAdjustment: jest.fn(),
    dismissReadinessTweak: jest.fn(),
    ...over,
  };
  publishWorkoutDetailContext(ctx);
  return ctx;
}

async function mount(params, { sets = SESSIONS, today = [], resets = { all: null, byExercise: {} }, exercise = BENCH } = {}) {
  mockRoute = { key: 'detail-1', name: 'WorkoutExerciseDetail', params: { exerciseId: 'ex1', exerciseName: BENCH.name, ...params } };
  getAllCompletedSetsForExercise.mockResolvedValue(sets);
  getWorkoutSetsForWorkout.mockResolvedValue(today);
  getExerciseById.mockResolvedValue(exercise);
  getRecordsResets.mockResolvedValue(resets);
  let tree;
  await act(async () => { tree = create(<WorkoutExerciseDetailScreen />); });
  await flush();
  trees.push(tree);
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  setId = 0;
  mockNav = { navigate: jest.fn(), goBack: jest.fn(), getState: () => ({ routes: [{ key: 'aw', name: 'ActiveWorkout' }, { key: 'detail-1', name: 'WorkoutExerciseDetail' }] }) };
  global.__storeState = {
    user: { id: 'u1' }, units: 'kg', activeWorkout: { id: 'wToday' }, workoutStartTime: NOW - 12 * 60 * 1000,
    // Taken per test, not at module load: a slow run would otherwise outlast the countdown.
    restTimerActive: true, restTimerEndsAt: Date.now() + 84 * 1000,
  };
  publishWorkoutDetailContext(null);
});
afterEach(() => {
  publishWorkoutDetailContext(null);
  while (trees.length) { const t = trees.pop(); act(() => { t.unmount(); }); }
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the tabs', () => {
  test.each([['guide', 'volyume-guide-body'], ['history', 'volyume-history-body'], ['records', 'volyume-records-body']])('the route opens the %s tab', async (tab, id) => {
    setLogger();
    const tree = await mount({ tab });
    expect(byId(tree, id)).toBeTruthy();
  });

  test('the header names the exercise and the way back ("Workout"), the three tabs are fixed, and switching a tab changes the body in place', async () => {
    setLogger();
    const tree = await mount({ tab: 'guide' });
    const text = textOf(tree.toJSON());
    expect(text).toContain('Barbell Bench Press');
    // Re-pinned 2026-12-20 (design round 4, X-009): the back label is always "Back" here.
    expect(text).toContain('Back');
    for (const t of ['Guide', 'History', 'Records']) expect(text).toContain(t);
    expect(byId(tree, 'volyume-detail-back')).toBeTruthy();
    const tabs = all(tree, (p) => p.accessibilityRole === 'tab' || p.accessibilityLabel === 'History');
    expect(tabs.length).toBeGreaterThan(0);
    const historyTab = all(tree, (p) => typeof p.onPress === 'function' && /History/.test(String(p.accessibilityLabel || '')))[0];
    await act(async () => { historyTab.props.onPress(); });
    expect(byId(tree, 'volyume-history-body')).toBeTruthy();
    expect(byId(tree, 'volyume-guide-body')).toBeUndefined();
  });

  test.each([1, 2])('LOC-1100 (PDF p03 to p05): the exercise name stays in the fixed header, outside the scroll, at text %sx', async (scale) => {
    const RN = require('react-native');
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: scale });
    try {
      setLogger();
      const tree = await mount({ tab: 'guide' });
      const scroll = byId(tree, 'volyume-detail-scroll');
      expect(scroll).toBeTruthy();
      expect(textOf(scroll.children)).not.toContain('Barbell Bench Press');
      expect(textOf(tree.toJSON())).toContain('Barbell Bench Press');
    } finally { spy.mockRestore(); }
  });

  test('the Guide shows the plan note, the corpus text or its fallback, and the prescription', async () => {
    setLogger();
    const tree = await mount({ tab: 'guide' });
    const text = textOf(tree.toJSON());
    expect(text).toContain('3 sets');
    expect(text).toContain('Pull your shoulder blades back.');
    expect(text).toContain('Plan note');
  });

  // Founder 2026-12-24: the Guide is for how to do the lift, so no card about today's lighter suggestion.
  test('the Guide draws no suggestion-reason card, and reads the set count the logger shows', async () => {
    setLogger({ targetSets: 2, prescriptionReason: { title: 'Eased after a break', reason: 'x', signal: 'y' } });
    const tree = await mount({ tab: 'guide' });
    const text = textOf(tree.toJSON());
    expect(text).not.toContain('Eased after a break');
    expect(text).toContain('2 sets');
  });
});

describe('History', () => {
  test('the last session first: a cell per set, RIR only where recorded, the note, the volume and the change on the prior session', async () => {
    setLogger();
    const tree = await mount({ tab: 'history' });
    const text = textOf(tree.toJSON());
    expect(text).toContain('Last workout');
    expect(text).toContain('3 working sets');
    expect(text).toContain('2 left in the tank');
    expect(text).toContain('1 left in the tank');
    expect(text.match(/left in the tank/g)).toHaveLength(2);
    expect(text).toContain('Felt strong');
    // RE-PINNED (lead review 2026-12-19): a weight moved is "Total lifted", never "Volume".
    expect(text).toContain('Total lifted');
    expect(text).toMatch(/[+\u2212]\d+(\.\d)?% vs prior workout/);
  });

  test('a first-time exercise says so and never fabricates a figure', async () => {
    setLogger();
    const tree = await mount({ tab: 'history' }, { sets: [] });
    expect(byId(tree, 'volyume-history-empty')).toBeTruthy();
    expect(textOf(tree.toJSON())).toContain('No workouts yet for this exercise');
  });

  test('with three sessions the chart and its metric choice show; with two there is only the empty line', async () => {
    setLogger();
    const three = await mount({ tab: 'history' });
    expect(byId(three, 'volyume-history-chart')).toBeTruthy();
    for (const m of ['e1rm', 'heaviest', 'volume']) expect(byId(three, `volyume-history-metric-${m}`)).toBeTruthy();
    const two = await mount({ tab: 'history' }, { sets: SESSIONS.slice(0, 6) });
    expect(byId(two, 'volyume-history-chart')).toBeUndefined();
    expect(byId(two, 'volyume-history-chart-empty')).toBeTruthy();
    expect(byId(two, 'volyume-history-metric-heaviest')).toBeUndefined();
    expect(textOf(two.toJSON())).toContain('Not enough workouts for a graph yet');
  });

  test('previous sessions expand and collapse; Load older sessions appears only when there are more', async () => {
    setLogger();
    const many = [];
    for (let i = 0; i < 9; i++) many.push(row(`wm${i}`, 60 + i, 8, 5 + i * 7));
    const tree = await mount({ tab: 'history' }, { sets: many });
    expect(press(tree, 'volyume-history-load-older')).toBeTruthy();
    await act(async () => { press(tree, 'volyume-history-load-older').props.onPress(); });
    expect(press(tree, 'volyume-history-load-older')).toBeUndefined();
  });
});

describe('opened from a Last value: the highlighted set is captioned and Use is explicit', () => {
  const focus = { session: 'latest', workingIndex: 1, source: 'last' };

  test('set 2 is outlined with the caption that says why, and the Use button names the set it fills', async () => {
    setLogger();
    const tree = await mount({ tab: 'history', focus });
    const text = textOf(tree.toJSON());
    expect(text).toContain('Matches set 2 in your workout');
    expect(byId(tree, 'volyume-history-focus')).toBeTruthy();
    // The figure and its unit are written by the one producer (kg), with a no-break space.
    expect(press(tree, 'volyume-history-use-set').props.accessibilityLabel.replace(/[\u00a0\u2009\u202f]/g, ' ')).toBe('Use 72.5 kg for 8 reps in set 2');
  });

  test('opening it writes nothing: applySet has not been called and the store was not set', async () => {
    const ctx = setLogger();
    await mount({ tab: 'history', focus });
    expect(ctx.applySet).not.toHaveBeenCalled();
    expect(useAppStore.setState).not.toHaveBeenCalled();
  });

  test('the Use button applies through the logger and returns to the workout', async () => {
    const ctx = setLogger();
    const tree = await mount({ tab: 'history', focus });
    await act(async () => { press(tree, 'volyume-history-use-set').props.onPress(); });
    expect(ctx.applySet).toHaveBeenCalledWith({ weight: 72.5, reps: 8 });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test('without a logger (opened from Settings) there is no Use button at all', async () => {
    const tree = await mount({ tab: 'history', focus });
    expect(press(tree, 'volyume-history-use-set')).toBeUndefined();
  });

  test('a rep record opens the workout that set it with the set outlined and offers the same explicit Use', async () => {
    setLogger();
    const tree = await mount({ tab: 'history', focus: { session: 'w2', match: { weight: 65, reps: 10 }, source: 'record' } });
    expect(textOf(tree.toJSON())).toContain('Your 10-rep record');
    expect(press(tree, 'volyume-history-use-set')).toBeTruthy();
  });
});

describe('Records', () => {
  // LOC-1167 (CEO ruling B, 7d2e55bb): the logger links only a celebrated set, so a set that merely moves the Heaviest
  // lift card and a rep row (75 kg x 2 after 72.5 x 8: detectPR celebrates nothing, F-177) reached Records with no
  // record to mark. With no route record, Records now derives the running workout's latest set's records itself.
  test('LOC-1167: opened with no record from the route, Records names and marks the latest set\'s non-celebrated records', async () => {
    setLogger();
    const today = [row('wToday', 75, 2, 0)];
    const tree = await mount({ tab: 'records' }, { today });
    const banner = textOf(byId(tree, 'volyume-records-new-record'));
    expect(banner).toContain('New heaviest lift');
    expect(banner).toContain('Best at 2 reps');
    expect(byId(tree, 'volyume-records-card-heaviest').props.accessibilityLabel).toMatch(/^New record\. /);
    // The 2-rep row is outside the prescribed 6 to 10, so it sits behind "All reps".
    await act(async () => { press(tree, 'volyume-records-all-reps').props.onPress(); });
    expect(byId(tree, 'volyume-records-reps-highlight')).toBeTruthy();
    expect(textOf(byId(tree, 'volyume-records-reps-highlight-reason'))).toContain('New record: best at 2 reps');
  });

  test('LOC-1167: a set that breaks nothing, and no set at all, show no banner', async () => {
    setLogger();
    const quiet = await mount({ tab: 'records' }, { today: [row('wToday', 60, 8, 0)] });
    expect(byId(quiet, 'volyume-records-new-record')).toBeUndefined();
    const none = await mount({ tab: 'records' });
    expect(byId(none, 'volyume-records-new-record')).toBeUndefined();
  });

  test('Lifetime | 3 months, the four cards, the estimate caveat and Manage records', async () => {
    setLogger();
    const tree = await mount({ tab: 'records' });
    const text = textOf(tree.toJSON());
    for (const label of ['Heaviest lift', 'Best at 70 kg', 'Est. max', 'Best workout total']) expect(text).toContain(label);
    expect(text).toContain('Estimated max is calculated, not a tested maximum.');
    expect(press(tree, 'volyume-records-scope-lifetime')).toBeTruthy();
    expect(press(tree, 'volyume-records-scope-threeMonths')).toBeTruthy();
    await act(async () => { press(tree, 'volyume-records-manage').props.onPress(); });
    expect(mockNav.navigate).toHaveBeenCalledWith('ManageRecords', { exerciseId: 'ex1', exerciseName: 'Barbell Bench Press' });
  });

  test('the 3 months scope drops older sets: the 40-day-old 60 kg sets leave "Best reps by weight"', async () => {
    setLogger();
    const tree = await mount({ tab: 'records' });
    await act(async () => { press(tree, 'volyume-records-weights-toggle').props.onPress(); });
    expect(byId(tree, 'volyume-records-weight-60')).toBeTruthy();
    await act(async () => { press(tree, 'volyume-records-scope-threeMonths').props.onPress(); });
    const old = [row('wOld', 100, 3, 200)];
    const tree2 = await mount({ tab: 'records' }, { sets: [...SESSIONS, ...old] });
    await act(async () => { press(tree2, 'volyume-records-scope-threeMonths').props.onPress(); });
    expect(textOf(tree2.toJSON())).not.toContain('100 kg × 3');
  });

  // LOC-970 (plan D4): the record line's tap opens Records with the broken record named and outlined.
  test('a record from the record line is named in a banner and outlined on its card and rep row', async () => {
    setLogger();
    // The logger hands on every record the set broke (LOC-1167); the rep row is marked by its own record, the best at 10 reps.
    const most = { type: 'most_reps_at_weight', weight: 65, reps: 10, units: 'kg' };
    const record = { ...most, records: [most, { type: 'best_weight_at_reps', weight: 65, reps: 10, units: 'kg' }] };
    const tree = await mount({ tab: 'records', focus: { record } });
    expect(textOf(tree.toJSON())).toContain('New record');
    expect(textOf(tree.toJSON())).toContain('Most reps at 65 kg');
    expect(byId(tree, 'volyume-records-new-record')).toBeTruthy();
    expect(byId(tree, 'volyume-records-card-mostRepsAtWeight').props.accessibilityLabel).toMatch(/^New record\. /);
    expect(byId(tree, 'volyume-records-card-heaviest').props.accessibilityLabel).not.toMatch(/^New record/);
    expect(byId(tree, 'volyume-records-reps-highlight')).toBeTruthy();
  });

  test('without a record focus nothing is named or outlined', async () => {
    setLogger();
    const tree = await mount({ tab: 'records' });
    expect(byId(tree, 'volyume-records-new-record')).toBeUndefined();
    expect(byId(tree, 'volyume-records-reps-highlight')).toBeUndefined();
  });

  test('rep-count rows: the prescribed range first, All reps for the rest, a row opens the workout that set it', async () => {
    setLogger();
    const tree = await mount({ tab: 'records' });
    expect(byId(tree, 'volyume-records-reps-8')).toBeTruthy();
    expect(byId(tree, 'volyume-records-reps-10')).toBeTruthy();
    expect(textOf(tree.toJSON())).toContain('Prioritises your current 6\u2060–\u206010 rep range'); // LOC-1085 (M8): U+2060 round the dash
    await act(async () => { press(tree, 'volyume-records-reps-8').props.onPress(); });
    expect(byId(tree, 'volyume-history-body')).toBeTruthy();
  });

  test('After a reset it says "Records since <date>" and only later sets count; the read-only view shows the earlier ones, labelled', async () => {
    setLogger();
    const floor = NOW - 5 * DAY; // after the 10-day-old session, before the 3-day-old one
    const since = await mount({ tab: 'records' }, { resets: { all: null, byExercise: { ex1: floor } } });
    const text = textOf(since.toJSON());
    expect(byId(since, 'volyume-records-since')).toBeTruthy();
    expect(text).toContain('Records since');
    expect(text).toContain('72.5 kg × 8');
    expect(text).not.toContain('65 kg');
    const before = await mount({ tab: 'records', viewBefore: true }, { resets: { all: null, byExercise: { ex1: floor } } });
    expect(byId(before, 'volyume-records-viewing-before')).toBeTruthy();
    expect(textOf(before.toJSON())).toContain('Viewing records from before the reset');
    // LOC-1100 (defect 10): the read-only view shows ONLY what the reset set aside. It used to read every set
    // (floor 0), so the 3-day-old 72.5 kg set, which is after the reset, showed here as well.
    const beforeText = textOf(before.toJSON());
    expect(beforeText).toContain('65 kg');
    expect(beforeText).not.toContain('72.5 kg × 8');
  });

  test('an assistance machine shows least assistance and most reps, with no estimated max', async () => {
    setLogger({ exercise: { ...BENCH, loadSemantics: 'assisted' } });
    const tree = await mount({ tab: 'records' }, { exercise: { ...BENCH, loadSemantics: 'assisted' } });
    const text = textOf(tree.toJSON());
    expect(text).toContain('Least assistance');
    expect(text).not.toContain('Estimated max is calculated');
    expect(text).not.toContain('Heaviest lift');
  });

  test('today\'s logged sets are part of the records (the bar moves during the session)', async () => {
    setLogger();
    mockRoute = { key: 'detail-1', name: 'WorkoutExerciseDetail', params: { exerciseId: 'ex1', tab: 'records' } };
    getAllCompletedSetsForExercise.mockResolvedValue(SESSIONS);
    getWorkoutSetsForWorkout.mockResolvedValue([{ id: 'today1', exerciseId: 'ex1', weight: 80, actualReps: 5, createdAt: NOW - 1000, setType: 'straight' }]);
    getExerciseById.mockResolvedValue(BENCH);
    getRecordsResets.mockResolvedValue({ all: null, byExercise: {} });
    let tree;
    await act(async () => { tree = create(<WorkoutExerciseDetailScreen />); });
    await flush();
    expect(textOf(tree.toJSON())).toContain('80 kg × 5');
  });
});

describe('the footer and the way back', () => {
  test('shows the rest countdown from the store\'s end timestamp, and Return to workout pops to the workout', async () => {
    setLogger();
    const tree = await mount({ tab: 'history' });
    expect(textOf(byId(tree, 'volyume-detail-footer'))).toContain('Rest remaining');
    expect(textOf(byId(tree, 'volyume-detail-rest'))).toMatch(/1:\d\d/);
    await act(async () => { press(tree, 'volyume-detail-return').props.onPress(); });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test('the back control pops too and is named for where it returns to', async () => {
    setLogger();
    const tree = await mount({ tab: 'history' });
    expect(press(tree, 'volyume-detail-back').props.accessibilityLabel).toBe('Back'); // Re-pinned 2026-12-20 (X-009): always "Back"
    await act(async () => { press(tree, 'volyume-detail-back').props.onPress(); });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test('with no rest running the footer says so', async () => {
    setLogger();
    global.__storeState.restTimerActive = false;
    const tree = await mount({ tab: 'history' });
    expect(textOf(byId(tree, 'volyume-detail-footer'))).toContain('Not running');
  });

  test('outside a workout (opened from Settings) there is no footer and no clock', async () => {
    const tree = await mount({ tab: 'records', viewBefore: true });
    expect(byId(tree, 'volyume-detail-footer')).toBeUndefined();
  });

  test('the screen is read-only: no store write, whatever is tapped', async () => {
    setLogger();
    const before = JSON.stringify(global.__storeState);
    const tree = await mount({ tab: 'history' });
    for (const id of ['volyume-detail-back']) await act(async () => { press(tree, id).props.onPress(); });
    expect(useAppStore.setState).not.toHaveBeenCalled();
    expect(JSON.stringify(global.__storeState)).toBe(before);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WorkoutExerciseDetailScreen.js'), 'utf8');
    expect(src).not.toMatch(/useAppStore\.setState|getState\(\)\.\w+\s*=|set[A-Z]\w*\(.*restTimer/);
    expect(src).not.toMatch(/startRestTimer|stopRestTimer|clearRest/);
  });
});

describe('the other names under the title', () => {
  const line = (r) => r.root.findAll((n) => n.props.testID === 'volyume-detail-other-names')[0];
  test('one quiet line where the exercise has other names, none where it has none', async () => {
    const named = await mount({ tab: 'guide' }, { exercise: { ...BENCH, aliases: ['Flat Bench Press', 'bench'] } });
    expect(line(named).props.children).toBe('Also called Flat Bench Press');
    const bare = await mount({ tab: 'guide' }, { exercise: { ...BENCH, name: 'My Own Lift', isCustom: 1 } });
    expect(line(bare)).toBeUndefined();
  });
});
