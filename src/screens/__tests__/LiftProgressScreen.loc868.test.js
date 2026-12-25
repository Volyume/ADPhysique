/**
 * LiftProgressScreen, LOC-868 (piece 11): the Lifts screen rebuilt to the
 * approved `LiftProgress` frame. Each test pins one register row against the
 * REAL screen (only the data reads and the native list are stubbed) and was
 * written to fail against the screen it replaces:
 *
 *  - F-239  five controls and three cards sat before the first lift. Now the
 *           first lift row comes before the strength-level disclosure, the
 *           Weight lifted hero and its share button in tree order, and the
 *           controls above the list are ONE row (two filter chips and one
 *           trend control) in one fixed block.
 *  - F-243  the lift name takes two lines (never a one-line cut), the "Best"
 *           tag is gone, the level copy is two plain sentences, the ratio to
 *           body weight is written one way.
 *  - F-194 / F-195  the controls on this screen are 48 dp and named.
 *  - F-230  the last-session set line reads weight AND reps.
 *
 * FlashList is replaced by a plain View that renders its header, rows and
 * footer in the order the list does, so "before" and "after" are real tree
 * order, not a guess.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Sparkline', () => () => null);
jest.mock('../../components/VolyumeChart', () => () => null);
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  return React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({ open: () => {}, close: () => {} }));
    return null;
  });
});
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../hooks/useSafetyState', () => ({
  __esModule: true,
  default: () => require('../../lib/safetyState').deriveSafetyState({ mode: 'normal', edFlag: null }),
}));
jest.mock('@shopify/flash-list', () => ({
  FlashList: (props) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(
      View,
      null,
      props.ListHeaderComponent,
      (props.data || []).map((item, index) => React.createElement(
        React.Fragment,
        { key: String(props.keyExtractor ? props.keyExtractor(item, index) : index) },
        props.renderItem({ item, index }),
      )),
      (props.data || []).length === 0 ? props.ListEmptyComponent : null,
      props.ListFooterComponent,
    );
  },
}));
jest.mock('../../lib/database', () => ({
  getCompletedWorkoutSets: jest.fn(),
  getAllExercises: jest.fn(),
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  getLatestBodyWeight: jest.fn(),
}));

import useAppStore from '../../store/useAppStore';
import { getCompletedWorkoutSets, getAllExercises, getLatestBodyWeight } from '../../lib/database';
import { getWeeklyLoadWindow, DEFAULT_LOAD_WEEKS } from '../../lib/progressSeries';
import LiftProgressScreen from '../LiftProgressScreen';

const store = { user: { id: 'user-1' }, units: 'kg', userProfile: { sex: 'male' } };
const nav = { navigate: jest.fn() };
const DAY = 24 * 60 * 60 * 1000;
const FIXED_NOW = new Date(2026, 8, 24, 12, 0, 0).getTime();

const EXERCISES = [
  { id: 'bench', name: 'Barbell Bench Press', equipment: 'barbell', primaryMuscle: 'chest' },
  { id: 'ohp', name: 'Barbell Overhead Press', equipment: 'barbell', primaryMuscle: 'shoulders' },
  { id: 'hip', name: '45-Degree Hip Extension With Dumbbell Held At The Chest', primaryMuscle: 'glutes' },
];

function set({ exerciseId, workoutId, weight, reps, at }) {
  return { exerciseId, workoutId, weight, actualReps: reps, createdAt: at, setType: 'straight' };
}

// Three sessions inside the Weight lifted window (so the hero shows), bench
// improving (so it is a recent best), an overhead press at a low ratio and a
// bench at a high one (so both multiplier forms would appear in the old copy).
function sessions() {
  const win = getWeeklyLoadWindow(DEFAULT_LOAD_WEEKS, FIXED_NOW);
  const at = (d) => win.startMs + d * DAY;
  return [
    set({ exerciseId: 'bench', workoutId: 'w1', weight: 80, reps: 5, at: at(1) }),
    set({ exerciseId: 'ohp', workoutId: 'w1', weight: 30, reps: 5, at: at(1) }),
    set({ exerciseId: 'bench', workoutId: 'w2', weight: 90, reps: 5, at: at(2) }),
    set({ exerciseId: 'hip', workoutId: 'w2', weight: 20, reps: 12, at: at(2) }),
    set({ exerciseId: 'bench', workoutId: 'w3', weight: 100, reps: 5, at: at(3) }),
    set({ exerciseId: 'ohp', workoutId: 'w3', weight: 32.5, reps: 5, at: at(3) }),
  ];
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

let tree = null;
async function mount() {
  await act(async () => { tree = create(<LiftProgressScreen navigation={nav} />); });
  await flush();
  return tree;
}

function textOf(node) {
  const out = [];
  const walk = (n) => {
    if (n == null) return;
    if (typeof n === 'string' || typeof n === 'number') { out.push(String(n)); return; }
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.children) walk(n.children);
  };
  walk(node.toJSON());
  return out.join('');
}

let nowSpy;
beforeEach(() => {
  jest.clearAllMocks();
  nowSpy = jest.spyOn(Date, 'now').mockReturnValue(FIXED_NOW);
  useAppStore.mockImplementation((selector) => (typeof selector === 'function' ? selector(store) : store));
  getCompletedWorkoutSets.mockResolvedValue(sessions());
  getAllExercises.mockResolvedValue(EXERCISES);
  getLatestBodyWeight.mockResolvedValue({ weightKg: 80 });
});
afterEach(() => { nowSpy.mockRestore(); });

describe('F-239: the first lift comes before the cards, and the controls are one row', () => {
  test('in tree order: controls, then the first lift row, then the strength level, the hero and its share button', async () => {
    await mount();
    const text = textOf(tree);
    const firstRow = text.indexOf('Barbell Bench Press');
    const level = text.indexOf('Strength level');
    const hero = text.indexOf('Weight lifted');
    const share = text.indexOf('Create share image');
    // The controls are asserted by structure in the third test below.
    expect(firstRow).toBeGreaterThan(-1);
    expect(level).toBeGreaterThan(firstRow);
    expect(hero).toBeGreaterThan(firstRow);
    expect(share).toBeGreaterThan(hero);
  });

  test('the strength level is one collapsed disclosure row: its figures are not drawn until it is opened', async () => {
    await mount();
    const closed = textOf(tree);
    expect(closed).toContain('Strength level');
    expect(closed).toContain('overall, across 2 main lifts.');
    expect(closed).not.toMatch(/your body weight/);
    expect(closed).not.toContain('Relative strength');
    const door = tree.root.findAll((n) => n.props?.testID === 'standing-disclosure' && typeof n.props.onPress === 'function')[0];
    act(() => { door.props.onPress(); });
    const open = textOf(tree);
    expect(open).toContain('Relative strength');
    expect(open).toMatch(/x your body weight/);
  });

  test('the controls above the list are ONE fixed block with ONE row: two filter chips and one trend control', async () => {
    await mount();
    const blocks = tree.root.findAll((n) => n.props?.testID === 'lift-filters');
    expect(blocks.length).toBeGreaterThan(0);
    const rows = tree.root.findAll((n) => n.props?.testID === 'lift-filter-row' && typeof n.type === 'string');
    expect(rows).toHaveLength(1);
    const labels = rows[0].findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function' && n.props.accessibilityLabel)
      .map((n) => n.props.accessibilityLabel);
    // RE-PINNED (design audit r8 V-076): the trend control left this row for the list's heading row, so the filter
    // row is the two equal chips and the control is found beside the "All lifts" heading.
    expect(labels).toEqual(['All lifts', 'Recent bests']);
    const trend = tree.root.findAll((n) => n.props?.testID === 'lift-metric-control' && typeof n.props.onPress === 'function');
    expect(trend.length).toBeGreaterThan(0);
    // The four metric chips ("Show Est. max trend" ...) are gone.
    expect(tree.root.findAll((n) => /^Show .* trend$/.test(n.props?.accessibilityLabel || ''))).toHaveLength(0);
  });
});

describe('F-243: the lift row and the level copy', () => {
  test('the name takes two lines or more, never a one-line cut, and the "Best" tag is gone', async () => {
    await mount();
    const hipName = tree.root.findAll((n) => n.props?.numberOfLines != null
      && typeof n.props.children === 'string' && n.props.children.startsWith('45-Degree'))[0];
    expect(hipName).toBeTruthy();
    expect(hipName.props.numberOfLines).toBeGreaterThanOrEqual(2);
    // Bench improved every session, so the old screen tagged it "Best".
    const rowText = textOf(tree);
    expect(rowText).not.toMatch(/\bBest\b/);
  });

  test('the level copy is two plain sentences with the lift named', async () => {
    await mount();
    const text = textOf(tree);
    expect(text).toMatch(/\w+ overall, across 2 main lifts\. /);
    expect(text).toMatch(/to \w+ on Barbell (Bench|Overhead) Press\./);
    expect(text).not.toContain('overall across');
    expect(text).not.toMatch(/kg from /);
  });

  test('the ratio to body weight is one format on every lift, above and below one', async () => {
    await mount();
    const door = tree.root.findAll((n) => n.props?.testID === 'standing-disclosure' && typeof n.props.onPress === 'function')[0];
    act(() => { door.props.onPress(); });
    const text = textOf(tree);
    const ratios = text.match(/\d\.\d\dx your body weight/g) || [];
    expect(ratios.length).toBe(2);
    expect(text).not.toMatch(/% of your body weight/);
    // One of the two is below one: the old copy printed it as a percentage.
    expect(ratios.some((r) => Number(r.slice(0, 4)) < 1)).toBe(true);
  });

  test('the estimated max label is not repeated on every row', async () => {
    await mount();
    const bench = textOf(tree);
    // RE-PINNED (design audit r8 V-075): the row no longer repeats the lens label; the trend control names it.
    expect((bench.match(/Est\. max/g) || []).length).toBe(0);
  });
});

describe('F-194 / F-195: controls are 48 dp and named', () => {
  const minHeightOf = (node) => StyleSheet.flatten(node.props.style)?.minHeight;

  test('the filter chips and the trend control are at least 48 dp tall', async () => {
    await mount();
    for (const label of ['All lifts', 'Recent bests', 'Trend shown: Est. max. Change']) {
      const control = tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function' && n.props.style)[0];
      expect(control).toBeTruthy();
      expect(minHeightOf(control)).toBeGreaterThanOrEqual(48);
    }
  });

  test('"Add your body weight" is a named 48 dp control into Body metrics', async () => {
    getLatestBodyWeight.mockResolvedValue(null);
    await mount();
    const door = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Add your body weight' && typeof n.props.onPress === 'function' && n.props.style)[0];
    expect(door).toBeTruthy();
    expect(minHeightOf(door)).toBeGreaterThanOrEqual(48);
    act(() => { door.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('BodyMetrics');
  });
});

describe('F-230: the last-session set line carries reps', () => {
  test('a lift row no longer carries the "Last time" line (design audit r8 V-075: one muted sub line); the exercise screen shows the set', async () => {
    await mount();
    const text = textOf(tree);
    expect(text).not.toContain('Last time');
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: strength against body weight loses its body-weight figures and keeps the gym weights', async () => {
  const before = store.userProfile;
  const read = async (hideNumbers) => {
    store.userProfile = { ...before, hideNumbers };
    await mount();
    const head = tree.root.findAll((n) => /^Strength level/.test(n.props?.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
    act(() => { head.props.onPress(); });
    return textOf(tree).replace(/\u00a0/g, ' ');
  };
  try {
    const off = await read(false);
    expect(off).toContain('Based on 80 kg body weight');
    expect(off).toMatch(/x your body weight/);
    const on = await read(true);
    expect(on).toContain('Based on your body weight');
    expect(on).not.toMatch(/80 kg body weight|x your body weight/);
    expect(on).toMatch(/\d kg/);
    // The next level is a gym weight, so it stays.
    expect(off).toMatch(/Next level at [\d.]+ kg/);
    expect(on).toMatch(/Next level at [\d.]+ kg/);
  } finally { store.userProfile = before; }
});
