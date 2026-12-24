/**
 * Screen mount harness: the logger's "Add set / Notes / Swap exercise" row stays under the set table, inside the scroll (LOC-1170).
 *
 * RE-PINNED (owner review on the phone, 19 Dec 2026: "the raw text links seem bad design against what we have
 * modernised"): the row of bare links is gone. Add set is the first button of the row that closes the set table (still
 * the next thing after the last set, in the scroll), and Notes, Swap and Skip warm-ups are buttons of the header's ONE
 * action bar, above the table, also in the scroll. What this suite protected still holds in every sibling state: nothing
 * here is docked with the rest card, so the scroll is not shortened and the set to log stays whole.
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

const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const anyId = (tree, id) => hosts(tree, (p) => p.testID === id)[0];
// A node is "in the scroll" when the logger's page ScrollView is among its ancestors. The action bar is a horizontal
// scroll of its own that also persists taps, so the page scroll is told apart by its keyboardDismissMode.
const inScroll = (node) => {
  for (let n = node; n; n = n.parent) {
    if (n.props && n.props.keyboardShouldPersistTaps === 'handled' && n.props.keyboardDismissMode === 'none' && !n.props.horizontal) return true;
  }
  return false;
};
const inBar = (node) => {
  for (let n = node; n; n = n.parent) if (n.props && n.props.testID === 'volyume-action-bar') return true;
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
// Add set comes after the last row of the set table, in the scroll; Notes and Swap are in the action bar, in the scroll,
// before the table, in that order.
function expectRowInScrollAfterTable(tree) {
  const idx = order(tree);
  const table = hosts(tree, (p) => p.testID === 'volyume-btn-complete-set').pop();
  expect(table).toBeTruthy();
  expect(inScroll(table)).toBe(true);
  const rows = hosts(tree, (p) => typeof p.testID === 'string' && /^volyume-(pending-row-|pending-warmup-row-|set-row-|next-set-row)/.test(p.testID));
  const lastRow = Math.max(idx(table), ...rows.map(idx));
  const add = anyId(tree, 'volyume-btn-extra-set');
  expect(add).toBeTruthy();
  expect(inScroll(add)).toBe(true);
  expect(inBar(add)).toBe(false);
  expect(idx(add)).toBeGreaterThan(lastRow);
  // Owner, 19 Dec 2026: "I don't think we need notes there": the session note is a More row, never a toolbar cell (the sheet may be open here).
  for (const id of ['volyume-tool-notes', 'volyume-menu-swap']) {
    const n = anyId(tree, id);
    expect(!n || !inBar(n)).toBe(true);
  }
  // Swap left the toolbar too (owner: "Why do we need swap there when there is more also"): a row of More.
}

describe('Add set closes the set table and neither Notes nor Swap is in the action bar', () => {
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

  // RE-PINNED (owner review on the phone, 19 Dec 2026): the warm-up action and Skip warm-ups are rows of the More sheet
  // (the toolbar's last cell), never a button in the toolbar or under the table.
  test('warm-ups queued: Skip warm-ups is a More sheet row, not in the toolbar', async () => {
    const over = {};
    await withScreen(over, async (tree) => {
      useAppStore.setState((st) => ({
        workoutExercises: st.workoutExercises.map((we, i) => (i === st.currentExerciseIndex ? { ...we, exercise: { ...we.exercise, compoundIsolation: 'compound' } } : we)),
      }));
      await TestRenderer.act(async () => { await Promise.resolve(); });
      const more = () => hosts(tree, (p) => p.testID === 'volyume-section-more' && typeof p.onPress === 'function')[0];
      // RE-PINNED (24 Dec 2026): Smart warm-up is on the page, above the sets, until a set or a warm-up is there.
      const add = hosts(tree, (p) => typeof p.accessibilityLabel === 'string' && p.accessibilityLabel.startsWith('Smart warm-up before') && typeof p.onPress === 'function')[0];
      expect(add).toBeTruthy();
      expect(inBar(add)).toBe(false);
      await TestRenderer.act(async () => { add.props.onPress(); });
      expect(anyId(tree, 'volyume-btn-skip-warmups')).toBeUndefined();
      await TestRenderer.act(async () => { more().props.onPress(); await Promise.resolve(); });
      const skip = anyId(tree, 'volyume-btn-skip-warmups');
      expect(skip).toBeTruthy();
      expect(inBar(skip)).toBe(false);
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
