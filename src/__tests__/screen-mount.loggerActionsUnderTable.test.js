/**
 * Screen mount harness: the logger's "Add set / Notes / Swap exercise" row stays under the set table, inside the scroll (LOC-1170).
 *
 * Owner PDF p02 draws the row directly under the set table (R73-R76), with the plan note under it. A first attempt on LOC-1170
 * docked the row with the rest card and Next exercise so it showed at 360x800; that shortened the scroll and cut the set the
 * person logs next (reviewer-opus-1), so the CEO ruled the PDF order stands: the row is the next thing in the scroll after the
 * set table, in every docked state, and the set to log stays whole in the first view (pictures, paper-render at 360x800).
 * This suite pins the placement across the sibling states: no rest, rest running, last exercise (no Next), warm-ups queued,
 * a number well open, and large text.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

const ROW_IDS = ['volyume-btn-extra-set', 'volyume-tool-notes', 'volyume-menu-swap'];
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const anyId = (tree, id) => hosts(tree, (p) => p.testID === id)[0];
// A node is "in the scroll" when the logger's one ScrollView (the only one that persists taps) is among its ancestors.
const inScroll = (node) => {
  for (let n = node; n; n = n.parent) if (n.props && n.props.keyboardShouldPersistTaps === 'handled') return true;
  return false;
};

function state(over = {}) {
  const ex = (id, name) => ({
    exercise: { id, name, equipment: 'Machine', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
    routineExercise: { id: `re-${id}`, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 10, startingWeight: 60 },
    sets: [],
  });
  return {
    user: { id: 'u-dock', isLocal: false },
    session: { user: { id: 'u-dock' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-dock', userId: 'u-dock', routineId: 'r-dock', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [ex('exA', 'Incline Machine Press'), ex('exB', 'Seated Leg Curl'), ex('exC', 'Hack Squat Machine')],
    currentExerciseIndex: 0,
    restTimerActive: false,
    restTimerDuration: 0,
    restTimerRemaining: 0,
    accessibility: { reduceMotion: true },
    ...over,
  };
}

async function withScreen(over, run) {
  useAppStore.setState(state(over));
  const Screen = require('../screens/ActiveWorkoutScreen').default;
  let tree = null;
  try {
    const result = await mountScreen(Screen);
    tree = result.tree;
    expect(tree).not.toBeNull();
    await run(tree);
  } finally {
    unmountTree(tree);
  }
}

// Document order of two host nodes in the rendered tree (true when `a` comes before `b`).
const order = (tree) => {
  const all = tree.root.findAll(() => true);
  return (node) => all.indexOf(node);
};
// The set table's last control and the row share the scroll, the row after the table and before the plan note.
function expectRowInScrollAfterTable(tree) {
  const idx = order(tree);
  const table = hosts(tree, (p) => p.testID === 'volyume-btn-complete-set').pop();
  expect(table).toBeTruthy();
  expect(inScroll(table)).toBe(true);
  let previous = idx(table);
  for (const id of ROW_IDS) {
    const node = anyId(tree, id);
    expect(node).toBeTruthy();
    expect(inScroll(node)).toBe(true);
    expect(idx(node)).toBeGreaterThan(previous);
    previous = idx(node);
  }
}

describe('Add set, Notes and Swap exercise sit under the set table, inside the scroll', () => {
  const states = {
    'no rest, with Next exercise': {},
    'rest running, with Next exercise': { restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 84 },
    'the last exercise (no Next exercise)': { currentExerciseIndex: 2 },
    'the last exercise with rest running': { currentExerciseIndex: 2, restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 84 },
  };
  for (const [name, over] of Object.entries(states)) {
    test(`${name}: the row is in the scroll, after the table`, async () => {
      await withScreen(over, async (tree) => expectRowInScrollAfterTable(tree));
    });
  }

  test('warm-ups queued: Skip warm-ups joins the row, still in the scroll after the table', async () => {
    const over = {};
    await withScreen(over, async (tree) => {
      useAppStore.setState((st) => ({
        workoutExercises: st.workoutExercises.map((we, i) => (i === st.currentExerciseIndex ? { ...we, exercise: { ...we.exercise, compoundIsolation: 'compound' } } : we)),
      }));
      await TestRenderer.act(async () => { await Promise.resolve(); });
      const add = hosts(tree, (p) => typeof p.accessibilityLabel === 'string' && p.accessibilityLabel.startsWith('Add warm-up sets before') && typeof p.onPress === 'function')[0];
      expect(add).toBeTruthy();
      await TestRenderer.act(async () => { add.props.onPress(); });
      const skip = anyId(tree, 'volyume-btn-skip-warmups');
      expect(skip).toBeTruthy();
      expect(inScroll(skip)).toBe(true);
      expectRowInScrollAfterTable(tree);
    });
  });

  test('a number well open: the row stays in the scroll', async () => {
    await withScreen({}, async (tree) => {
      const well = hosts(tree, (p) => typeof p.onPress === 'function' && /weight|kg/i.test(String(p.accessibilityLabel || '')))[0];
      expect(well).toBeTruthy();
      await TestRenderer.act(async () => { well.props.onPress(); });
      expectRowInScrollAfterTable(tree);
    });
  });

  test('at large text the row stays in the scroll, after the table', async () => {
    const RN = require('react-native');
    const real = RN.useWindowDimensions;
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockImplementation(() => ({ ...real(), fontScale: 2 }));
    try {
      await withScreen({}, async (tree) => expectRowInScrollAfterTable(tree));
    } finally {
      spy.mockRestore();
    }
  });
});
