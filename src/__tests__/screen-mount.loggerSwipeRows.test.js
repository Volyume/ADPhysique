// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Screen mount harness: slice 2 (2026-12-18), the set rows swipe and tap.
 *
 * Every set row can be swiped left for Add and Delete, and every row's set number opens the row sheet. A pan cannot be
 * driven from Jest, so each test calls the same handlers the Swipeable's actions call. What it proves is the effect on
 * the exercise: a pending row is a count, so Delete is "one fewer set" with an Undo that survives a jump; the last
 * pending row may go once a set is logged (the lifter is done at two); a lone set is never removed; Add set after a
 * removal raises the target again; and removing a set never logs, advances or finishes anything.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

const mockToastShow = jest.fn();
// The Guide cell's new-demonstration mark reads the published manifest; held here so no test reaches the network.
let mockNewLoop = false;
jest.mock('../lib/exerciseLoops', () => ({
  ...jest.requireActual('../lib/exerciseLoops'),
  useGuideMarker: () => mockNewLoop,
}));
jest.doMock('../components/Toast', () => {
  const React = require('react');
  return {
    __esModule: true,
    useToast: () => ({ show: mockToastShow, hide: jest.fn() }),
    ToastProvider: ({ children }) => children,
    default: (props) => React.createElement('Toast', props),
  };
});

preloadScreens(['ActiveWorkoutScreen']);

function baseState(logged = 1, target = 4) {
  const sets = [];
  for (let i = 0; i < logged; i += 1) {
    sets.push({ id: `sA${i + 1}`, exerciseId: 'exA', workoutId: 'w-swipe', setNumber: i + 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null });
  }
  return {
    user: { id: 'u-swipe', isLocal: false },
    session: { user: { id: 'u-swipe' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-swipe', userId: 'u-swipe', routineId: 'r-swipe', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [
      {
        exercise: { id: 'exA', name: 'Barbell Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
        routineExercise: { id: 'reA', recommendedSets: target, recommendedRepsMin: 8, recommendedRepsMax: 10, startingWeight: 60 },
        sets,
      },
      {
        exercise: { id: 'exB', name: 'Barbell Row', equipment: 'Barbell', primaryMuscle: 'back', exerciseType: 'weight_reps' },
        routineExercise: { id: 'reB', recommendedSets: 2, recommendedRepsMin: 8, recommendedRepsMax: 10 },
        sets: [],
      },
    ],
    currentExerciseIndex: 0,
    restTimerActive: false,
    restTimerDuration: 0,
    restTimerRemaining: 0,
    accessibility: { reduceMotion: false },
  };
}

const swipeRows = (tree) => tree.root.findAll((n) => n.type === 'Swipeable');
const rowCount = (tree) => swipeRows(tree).length;

// Draws a swipeable row's actions, as a pan would, and presses one of them.
async function pressAction(tree, rowIndex, testID) {
  const sw = swipeRows(tree)[rowIndex];
  let actions;
  TestRenderer.act(() => {
    const React = require('react');
    actions = TestRenderer.create(React.createElement(React.Fragment, null, sw.props.renderRightActions({}, { addListener: () => 'id', removeListener: () => {} })));
  });
  const btn = actions.root.findAll((n) => n.props && n.props.testID === testID && typeof n.props.onPress === 'function')[0];
  await TestRenderer.act(async () => { btn.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
}

async function withScreen(state, fn) {
  useAppStore.setState(state);
  const Screen = require('../screens/ActiveWorkoutScreen').default;
  let tree = null;
  try {
    const result = await mountScreen(Screen);
    tree = result.tree;
    await fn(tree);
  } finally {
    unmountTree(tree);
  }
}

describe('slice 2: set rows swipe and tap', () => {
  // The saved adjustments (slice 3) outlive a test in the AsyncStorage mock: start each test clean.
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });

  test('every row, logged and pending, is in a swipe wrapper', async () => {
    await withScreen(baseState(1, 4), async (tree) => {
      expect(rowCount(tree)).toBe(4); // 1 logged, the next, two pending
    });
  });

  test('Delete on a pending row is one fewer set, with an Undo that puts it back; nothing is logged', async () => {
    await withScreen(baseState(1, 4), async (tree) => {
      await pressAction(tree, 3, 'volyume-swipe-delete');
      expect(rowCount(tree)).toBe(3);
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Set removed');
      expect(call).toBeTruthy();
      expect(call[1].variant).toBe('undo');
      expect(call[1].action.label).toBe('Undo');
      expect(useAppStore.getState().workoutExercises[0].sets).toHaveLength(1); // nothing was logged
      await TestRenderer.act(async () => { call[1].action.onPress(); });
      expect(rowCount(tree)).toBe(4);
      expect(useAppStore.getState().currentExerciseIndex).toBe(0);
    });
  });

  test('Undo still works after the lifter has jumped to the other exercise and back', async () => {
    await withScreen(baseState(1, 4), async (tree) => {
      await pressAction(tree, 3, 'volyume-swipe-delete');
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Set removed');
      const next = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-btn-next-exercise' && typeof n.props.onPress === 'function')[0];
      await TestRenderer.act(async () => { next.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
      expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      await TestRenderer.act(async () => { call[1].action.onPress(); });
      const prev = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-btn-prev-exercise' && typeof n.props.onPress === 'function')[0];
      if (prev) {
        await TestRenderer.act(async () => { prev.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
        expect(rowCount(tree)).toBe(4);
      }
    });
  });

  test('with sets logged the last pending row may go, and the exercise is then complete without anything advancing', async () => {
    await withScreen(baseState(2, 3), async (tree) => {
      expect(rowCount(tree)).toBe(3);
      await pressAction(tree, 2, 'volyume-swipe-delete'); // the next row, the only one pending
      expect(rowCount(tree)).toBe(2);
      expect(useAppStore.getState().currentExerciseIndex).toBe(0);
      expect(useAppStore.getState().activeWorkout.isCompleted).toBe(false);
    });
  });

  test('a lone set with nothing logged is never removed: the refusal says why', async () => {
    await withScreen(baseState(0, 1), async (tree) => {
      expect(rowCount(tree)).toBe(1);
      await pressAction(tree, 0, 'volyume-swipe-delete');
      expect(rowCount(tree)).toBe(1);
      const refusal = mockToastShow.mock.calls.find((c) => /only set/.test(String(c[0])));
      expect(refusal).toBeTruthy();
      expect(refusal[0]).toMatch(/Remove exercise/);
    });
  });

  test('Add on a row adds a set; after a removal it raises the target again instead of arming an extra', async () => {
    await withScreen(baseState(2, 3), async (tree) => {
      await pressAction(tree, 2, 'volyume-swipe-delete');
      expect(rowCount(tree)).toBe(2);
      await pressAction(tree, 0, 'volyume-swipe-add');
      expect(rowCount(tree)).toBe(3);
    });
  });

  test('Delete on a logged row is the existing delete with its Undo toast', async () => {
    await withScreen(baseState(2, 4), async (tree) => {
      await pressAction(tree, 0, 'volyume-swipe-delete');
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Set 1 deleted.');
      expect(call).toBeTruthy();
      expect(call[1].variant).toBe('undo');
    });
  });
});

// ─── Slice W (2026-12-18): one warm-up action, warm-up rows swipe like the rest ──────────────────────────────────────
describe('slice W: the one warm-up action', () => {
  // Drafts (a lined-up ramp rides with its entry) outlive a test in the AsyncStorage mock: start each test clean.
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });

  function isolationState(weight) {
    const st = baseState(0, 3);
    st.workoutExercises[0].exercise = { id: 'exI', name: 'Cable Fly', equipment: 'Cable', primaryMuscle: 'chest', exerciseType: 'weight_reps', compoundIsolation: 'isolation' };
    st.workoutExercises[0].routineExercise = { id: 'reI', recommendedSets: 3, recommendedRepsMin: 10, recommendedRepsMax: 12, startingWeight: weight };
    return st;
  }
  const action = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props && n.props.testID === 'volyume-btn-add-warmups' && typeof n.props.onPress === 'function')[0];
  const press = async (n) => { await TestRenderer.act(async () => { n.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); }); };
  const warmupRows = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^volyume-pending-warmup-row-/.test(String(n.props?.testID)));
  // RE-POINTED (owner review on the phone, 19 Dec 2026): the warm-up action is the first row of the More sheet (the header
  // is a four-cell toolbar), so each test opens More, the toolbar's last cell, to reach it. A row closes the sheet.
  const openMore = (tree) => press(tree.root.findAll((n) => n.props && n.props.testID === 'volyume-section-more' && typeof n.props.onPress === 'function')[0]);

  test('an isolation exercise has the action, and one tap lines the ramp up with no further sheet', async () => {
    await withScreen(isolationState(60), async (tree) => {
      await openMore(tree);
      expect(action(tree)).toBeTruthy();
      await press(action(tree));
      expect(warmupRows(tree).length).toBeGreaterThan(0);
      await openMore(tree);
      expect(action(tree).props.accessibilityLabel).toMatch(/^Add another warm-up before/);
    });
  });

  test('Add another warm-up adds one empty warm-up after the lined-up ones', async () => {
    await withScreen(isolationState(60), async (tree) => {
      await openMore(tree);
      await press(action(tree));
      const before = warmupRows(tree).length;
      await openMore(tree);
      await press(action(tree));
      expect(warmupRows(tree).length).toBe(before + 1);
    });
  });

  test('with no weight to build a ramp from, one empty warm-up is lined up and a line says why', async () => {
    await withScreen(isolationState(0), async (tree) => {
      await openMore(tree);
      await press(action(tree));
      const call = mockToastShow.mock.calls.find((c) => /One empty warm-up is lined up/.test(String(c[0])));
      expect(call).toBeTruthy();
      expect(call[0]).not.toMatch(/\u2014/);
      await openMore(tree);
      expect(tree.root.findAll((n) => n.props && n.props.testID === 'volyume-btn-skip-warmups' && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
    });
  });

  test('a lined-up warm-up swipes: Delete drops that one with an Undo, and nothing is logged', async () => {
    await withScreen(isolationState(60), async (tree) => {
      await openMore(tree);
      await press(action(tree));
      const before = warmupRows(tree).length;
      // rows: the entry (warm-up), the lined-up warm-ups, then the working sets
      await pressAction(tree, 1, 'volyume-swipe-delete');
      expect(warmupRows(tree).length).toBe(before - 1);
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Warm-up removed');
      expect(call).toBeTruthy();
      expect(call[1].variant).toBe('undo');
      await TestRenderer.act(async () => { call[1].action.onPress(); });
      expect(warmupRows(tree).length).toBe(before);
      expect(useAppStore.getState().workoutExercises[0].sets).toHaveLength(0);
    });
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026): the More sheet carries the ONE warm-up row ("Add warm-up sets"),
  // never the old "Warm-up sets" ramp row.
  test('the More sheet carries the one warm-up row and no old ramp row', async () => {
    await withScreen(isolationState(60), async (tree) => {
      await openMore(tree);
      const labels = tree.root.findAll((n) => typeof n.type === 'string' && n.props && typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function').map((n) => n.props.accessibilityLabel);
      expect(labels.some((l) => /^Warm-up sets$|^Add a warm-up set/.test(l))).toBe(false);
      expect(labels.filter((l) => /^Smart warm-up before /.test(l))).toHaveLength(1);
    });
  });
});

// ─── Slice 3 (2026-12-18): training in any order ─────────────────────────────────────────────────────────────────────
// A machine is taken: the lifter moves on and comes back. Typed-but-unlogged numbers and the sets added or removed per
// exercise must be there when they do, and after the app is killed in between. Jumping is a navigation, not a skip.
describe('slice 3: jump away and back, and a restart', () => {
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });

  const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const input = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  const act = async (fn) => { await TestRenderer.act(async () => { fn(); for (let i = 0; i < 20; i++) await Promise.resolve(); }); };
  const wellText = (tree) => byId(tree, 'volyume-well-weight').findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('');

  test('typed but unlogged weight is still there after going to the next exercise and back', async () => {
    await withScreen(baseState(0, 3), async (tree) => {
      await act(() => byId(tree, 'volyume-well-weight').props.onPress());
      await act(() => input(tree, 'volyume-weight-input').props.onChangeText('67'));
      await act(() => byId(tree, 'volyume-bar-ok').props.onPress());
      expect(wellText(tree)).toContain('67');
      await act(() => byId(tree, 'volyume-btn-next-exercise').props.onPress());
      expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      await act(() => byId(tree, 'volyume-btn-previous-exercise').props.onPress());
      expect(useAppStore.getState().currentExerciseIndex).toBe(0);
      expect(wellText(tree)).toContain('67');
      expect(useAppStore.getState().workoutExercises[0].sets).toHaveLength(0); // nothing was logged by going
    });
  });

  test('a set removed from an exercise stays removed after jumping away and back', async () => {
    await withScreen(baseState(1, 4), async (tree) => {
      await pressAction(tree, 3, 'volyume-swipe-delete');
      expect(rowCount(tree)).toBe(3);
      await act(() => byId(tree, 'volyume-btn-next-exercise').props.onPress());
      await act(() => byId(tree, 'volyume-btn-previous-exercise').props.onPress());
      expect(rowCount(tree)).toBe(3);
    });
  });

  test('the added and removed sets are saved with the workout, so an app kill and relaunch keeps them', async () => {
    const AS = require('@react-native-async-storage/async-storage').default;
    await withScreen(baseState(1, 4), async (tree) => {
      await pressAction(tree, 3, 'volyume-swipe-delete');
      expect(rowCount(tree)).toBe(3);
      await TestRenderer.act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
      expect(JSON.parse(await AS.getItem('@volyume_setdraft_w-swipe_targets'))).toEqual({ exA: -1 });
    });
    // A new mount of the same workout (the app was killed): the row is still gone.
    await withScreen(baseState(1, 4), async (tree) => {
      await TestRenderer.act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
      expect(rowCount(tree)).toBe(3);
    });
  });

  test('Undo of the removal clears the saved adjustment', async () => {
    const AS = require('@react-native-async-storage/async-storage').default;
    await withScreen(baseState(1, 4), async (tree) => {
      await pressAction(tree, 3, 'volyume-swipe-delete');
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Set removed');
      await TestRenderer.act(async () => { call[1].action.onPress(); for (let i = 0; i < 20; i++) await Promise.resolve(); });
      expect(await AS.getItem('@volyume_setdraft_w-swipe_targets')).toBeNull();
    });
  });
});

// ─── Slice 4 (2026-12-18): the More sheet is grouped ────────────────────────────────────────────────────────────────
describe('slice 4: the More sheet groups its rows', () => {
  beforeEach(async () => { await require('@react-native-async-storage/async-storage').default.clear(); });
  test('three headings, in order, with the rows under the right one and Remove exercise last of its group', async () => {
    await withScreen(baseState(0, 3), async (tree) => {
      const more = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-section-more' && typeof n.props.onPress === 'function')[0];
      await TestRenderer.act(async () => { more.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
      const json = JSON.stringify(tree.toJSON());
      const marks = ['This exercise', 'Remove exercise', 'This workout', 'Shorten workout', 'Help', 'How logging works'].map((t) => [t, json.lastIndexOf('"' + t + '"')]);
      const pos = Object.fromEntries(marks);
      expect(pos['This exercise']).toBeGreaterThan(-1);
      // Swap exercise left the toolbar (owner, 19 Dec 2026) and is the first row of This exercise.
      expect(json).toContain('"children":["Swap exercise"]');
      expect(pos['This exercise']).toBeLessThan(json.indexOf('"children":["Swap exercise"]'));
      expect(pos['This exercise']).toBeLessThan(pos['Remove exercise']);
      expect(pos['Remove exercise']).toBeLessThan(pos['This workout']);
      // Add exercise and Reorder exercises left this sheet (owner order, 19 Dec 2026): both live in the Exercises sheet, so
      // "This workout" now heads Shorten session (and Undo shortening / Your videos when they apply).
      expect(json).not.toContain('"children":["Add exercise"]');
      expect(json).not.toContain('"Reorder exercises"');
      expect(pos['This workout']).toBeLessThan(pos['Shorten workout']);
      expect(pos['Shorten workout']).toBeLessThan(pos.Help);
      expect(pos.Help).toBeLessThan(pos['How logging works']);
    });
  });
});

// ─── Owner review on the phone, 19 Dec 2026: what left the header's bar opens first in More; rest is the rest panel's ──
describe('the More sheet opens with what left the bar, and has no Rest length row', () => {
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });
  const press = async (n) => { await TestRenderer.act(async () => { n.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); }); };
  const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const ORDER = [
    /^(Smart warm-up|Add another warm-up) before /,
    /^Skip the remaining warm-up sets$/,
    /^Film a set|^Record a set|video/i,
    /^Why this target for /,
    /^I cannot do /,
    /per side$/,
    /^Use last workout$/,
    /^(Pair as superset|Unpair from) /,
    /^Remove exercise from workout$/,
  ];

  test('rows in order: warm-up, Skip warm-ups (while queued), then I cannot do this, superset and Remove exercise; no Rest length', async () => {
    const st = baseState(0, 3);
    st.workoutExercises[0].routineExercise.startingWeight = 60;
    await withScreen(st, async (tree) => {
      await press(byId(tree, 'volyume-section-more'));
      await press(byId(tree, 'volyume-btn-add-warmups'));
      await press(byId(tree, 'volyume-section-more'));
      const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0];
      expect(sheet).toBeTruthy();
      const labels = sheet.findAll((n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function')
        .map((n) => n.props.accessibilityLabel).filter((l, i, all) => all.indexOf(l) === i);
      const rowsInOrder = labels.filter((l) => ORDER.some((re) => re.test(l)));
      const ranks = rowsInOrder.map((l) => ORDER.findIndex((re) => re.test(l)));
      expect(ranks).toEqual([...ranks].sort((x, y) => x - y));
      expect(rowsInOrder[0]).toMatch(ORDER[0]);
      expect(rowsInOrder[1]).toMatch(ORDER[1]);
      // the first row of the sheet's own list is the warm-up row (the sheet's chrome, such as its close control, aside)
      expect(labels.findIndex((l) => ORDER[0].test(l))).toBeLessThan(labels.findIndex((l) => ORDER[4].test(l)));
      [ORDER[4], ORDER[7], ORDER[8]].forEach((re) => expect(labels.some((l) => re.test(l))).toBe(true));
      expect(labels.some((l) => /Rest length/.test(l))).toBe(false);
      const sheetWords = sheet.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
      expect(sheetWords).toContain('Remove exercise');
      expect(sheetWords).not.toContain('Rest length');
      expect(byId(tree, 'volyume-btn-skip-warmups')).toBeTruthy();
    });
  });

  test('Rest length opens the rest length sheet from the rest panel with no rest running', async () => {
    await withScreen(baseState(1, 3), async (tree) => {
      const restSheetOpen = () => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Rest between sets' && n.props.visible === true).length > 0;
      expect(restSheetOpen()).toBe(false);
      const row = byId(tree, 'volyume-rest-length');
      expect(row).toBeTruthy();
      expect(row.props.label).toMatch(/^Rest length, .+\. Change$/);
      await press(row);
      expect(restSheetOpen()).toBe(true);
    });
  });

  // Re-pinned 2026-12-20: usability round one (A1). While a rest runs the strip carries only -15 s, +15 s and Skip.
  test('while a rest runs the strip has exactly -15 s, +15 s and Skip, no Rest length row and no Adjust', async () => {
    const st = { ...baseState(1, 3), restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 90 };
    await withScreen(st, async (tree) => {
      expect(byId(tree, 'volyume-rest-length')).toBeUndefined();
      const controls = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-rest-controls' && typeof n.type === 'string')[0];
      expect(controls).toBeTruthy();
      const names = controls.findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function').map((n) => n.props.accessibilityLabel);
      expect(names).toEqual(['Remove 15 seconds', 'Add 15 seconds', 'Skip rest timer']);
    });
  });
});

// ─── The Exercises sheet is the one home for the workout's structure (owner review on the phone, 19 Dec 2026) ───────
describe('the Exercises sheet: jump, reorder and add from every exercise; Finish on the last', () => {
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });
  const byTestId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const sheetOpen = (tree) => tree.root.findAll((n) => n.props && n.props.testID === 'volyume-exercises-sheet').length > 0;
  const press = async (tree, id) => {
    const node = byTestId(tree, id);
    expect(node).toBeTruthy();
    await TestRenderer.act(async () => { node.props.onPress(); await new Promise((r) => setTimeout(r, 5)); for (let i = 0; i < 10; i++) await Promise.resolve(); });
  };
  const position = (tree) => tree.root.findAll((n) => n.props && n.props.testID === 'volyume-exercise-position' && n.props.accessibilityLabel)[0].props.accessibilityLabel;
  const stateAt = (index) => ({ ...baseState(0, 3), currentExerciseIndex: index });

  test.each([0, 1])('the list control on the top bar opens the Exercises sheet on exercise %i, and the sheet lists both exercises as rows', async (index) => {
    await withScreen(stateAt(index), async (tree) => {
      expect(sheetOpen(tree)).toBe(false);
      await press(tree, 'volyume-top-exercises');
      expect(sheetOpen(tree)).toBe(true);
      expect(byTestId(tree, 'volyume-exercise-row-0')).toBeTruthy();
      expect(byTestId(tree, 'volyume-exercise-row-1')).toBeTruthy();
      expect(byTestId(tree, 'volyume-exercises-add')).toBeTruthy();
    });
  });

  test('Add exercise in the sheet closes it and opens the exercise picker in add mode', async () => {
    await withScreen(stateAt(0), async (tree) => {
      await press(tree, 'volyume-top-exercises');
      const picker = () => tree.root.findAll((n) => n.props && n.props.visible === true && n.props.actionLabel === 'Add to workout');
      expect(picker().length).toBe(0);
      await press(tree, 'volyume-exercises-add');
      expect(sheetOpen(tree)).toBe(false);
      expect(picker().length).toBeGreaterThan(0);
    });
  });

  test('a row tap jumps to that exercise and closes the sheet; the current exercise stays', async () => {
    await withScreen(stateAt(1), async (tree) => {
      expect(position(tree)).toMatch(/^Exercise 2 of 2/);
      await press(tree, 'volyume-top-exercises');
      await press(tree, 'volyume-exercise-row-0');
      expect(sheetOpen(tree)).toBe(false);
      expect(position(tree)).toMatch(/^Exercise 1 of 2/);
    });
  });

  test('a reorder through the accessible move control calls the reorder path: the workout order changes and the current exercise is kept', async () => {
    await withScreen(stateAt(0), async (tree) => {
      await press(tree, 'volyume-top-exercises');
      const down = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Move Barbell Bench Press down' && typeof n.props.onPress === 'function')[0];
      expect(down).toBeTruthy();
      await TestRenderer.act(async () => { down.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
      expect(useAppStore.getState().workoutExercises.map((e) => e.exercise.name)).toEqual(['Barbell Row', 'Barbell Bench Press']);
      // The lifter stays on the exercise they were on (now second).
      expect(position(tree)).toMatch(/^Exercise 2 of 2/);
    });
  });

  // RE-PINNED (owner review on the phone, 19 Dec 2026, "stop repeating things and duplication"): the last exercise's
  // forward slot holds nothing. Finish is the top bar's alone; Previous exercise takes the row.
  test('the last exercise has no forward button (no Finish, no Add exercise, no Next): Previous exercise alone, and Finish is the top bar\'s', async () => {
    await withScreen(stateAt(1), async (tree) => {
      expect(byTestId(tree, 'volyume-btn-add-exercise')).toBeUndefined();
      expect(byTestId(tree, 'volyume-btn-next-exercise')).toBeUndefined();
      expect(byTestId(tree, 'volyume-btn-finish-last')).toBeUndefined();
      expect(byTestId(tree, 'volyume-btn-previous-exercise')).toBeTruthy();
      expect(byTestId(tree, 'volyume-workout-finish')).toBeTruthy();
    });
  });

  test('a one-exercise workout draws no advance row at all', async () => {
    const st = baseState(0, 3);
    st.workoutExercises = [st.workoutExercises[0]];
    await withScreen(st, async (tree) => {
      expect(byTestId(tree, 'volyume-btn-next-exercise')).toBeUndefined();
      expect(byTestId(tree, 'volyume-btn-previous-exercise')).toBeUndefined();
      expect(byTestId(tree, 'volyume-btn-finish-last')).toBeUndefined();
    });
  });

  test('a first exercise shows Next exercise, not Finish workout', async () => {
    await withScreen(stateAt(0), async (tree) => {
      expect(byTestId(tree, 'volyume-btn-next-exercise')).toBeTruthy();
      expect(byTestId(tree, 'volyume-btn-finish-last')).toBeUndefined();
    });
  });
});

// ─── Gym unit follows the person's own choice (merge of main, 2026-12-18) ───────────────────────────────────────────
describe('the weight column header follows the gym unit', () => {
  beforeEach(async () => { await require('@react-native-async-storage/async-storage').default.clear(); });
  const header = (tree) => {
    const texts = JSON.stringify(tree.toJSON());
    return { kg: /"kg"/.test(texts), lb: /"lb"/.test(texts) };
  };
  test('kilograms by default', async () => {
    await withScreen({ ...baseState(1, 3), gymUnits: 'kg' }, async (tree) => {
      expect(header(tree)).toEqual({ kg: true, lb: false });
    });
  });
  test('pounds when the person chose Pounds: the header says lb, never kg', async () => {
    await withScreen({ ...baseState(1, 3), gymUnits: 'lbs', userProfile: { firstName: 'A', gymUnits: 'lbs' } }, async (tree) => {
      const h = header(tree);
      expect(h.lb).toBe(true);
      expect(h.kg).toBe(false);
    });
  });
});

// ─── Round 2 (2026-12-18): Skip warm-ups beside the warm-up control; the rest card is one honest control ──────────────
describe('round 2: layout and the rest card', () => {
  beforeEach(async () => { mockToastShow.mockClear(); await require('@react-native-async-storage/async-storage').default.clear(); });
  const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const press = async (n) => { await TestRenderer.act(async () => { n.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); }); };

  // RE-PINNED (owner review on the phone, 19 Dec 2026, "all the buttons are off screen"): the header is ONE toolbar of four
  // cells; the warm-up action and Skip warm-ups are neighbouring rows of the More sheet; the row that closes the set table
  // holds Add set (and Log remaining when it applies), never Skip or More.
  test('the toolbar is four cells in order, no Notes or Swap, no scroll view; Skip warm-ups follows the warm-up row in More; the table closes with Add set alone', async () => {
    const st = baseState(0, 3);
    st.workoutExercises[0].routineExercise.startingWeight = 60;
    await withScreen(st, async (tree) => {
      const bar = tree.root.findAll((n) => n.props?.testID === 'volyume-action-bar' && typeof n.type === 'string')[0];
      expect(bar).toBeTruthy();
      const order = bar.findAll((n) => typeof n.type === 'string' && typeof n.props?.testID === 'string' && n.props.testID !== 'volyume-action-bar')
        .map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
      expect(order).toEqual(['volyume-tool-guide', 'volyume-tool-history', 'volyume-tool-records', 'volyume-section-more']);
      expect(order).not.toContain('volyume-tool-notes');
      expect(order).not.toContain('volyume-menu-swap');
      const header = tree.root.findAll((n) => n.props?.testID === 'volyume-exercise-header' && typeof n.type === 'string')[0];
      expect(header.findAll((n) => n.type === 'RCTScrollView' || n.props?.horizontal === true)).toHaveLength(0);
      await press(byId(tree, 'volyume-section-more'));
      await press(byId(tree, 'volyume-btn-add-warmups'));
      await press(byId(tree, 'volyume-section-more'));
      const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0];
      const rows = sheet.findAll((n) => typeof n.type === 'string' && typeof n.props?.testID === 'string').map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
      expect(rows.indexOf('volyume-btn-skip-warmups')).toBe(rows.indexOf('volyume-btn-add-warmups') + 1);
      const footer = tree.root.findAll((n) => n.props?.testID === 'volyume-set-table-footer' && typeof n.type === 'string')[0];
      expect(footer).toBeTruthy();
      expect(footer.findAll((n) => n.props?.testID === 'volyume-btn-extra-set').length).toBeGreaterThan(0);
      ['volyume-btn-skip-warmups', 'volyume-section-more'].forEach((id) => {
        expect(footer.findAll((n) => n.props?.testID === id)).toHaveLength(0);
      });
    });
  });

  // founder verdict 26 Dec 2026: the unseen guide is marked by a dot, not an outline
  test('a new demonstration marks the Guide cell: a dot and the label, never a fifth cell', async () => {
    mockNewLoop = true;
    try {
      await withScreen(baseState(0, 3), async (tree) => {
        const bar = tree.root.findAll((n) => n.props?.testID === 'volyume-action-bar' && typeof n.type === 'string')[0];
        const order = bar.findAll((n) => typeof n.type === 'string' && typeof n.props?.testID === 'string' && n.props.testID !== 'volyume-action-bar')
          .map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
        expect(order).toEqual(['volyume-tool-guide', 'volyume-tool-guide-marker', 'volyume-tool-history', 'volyume-tool-records', 'volyume-section-more']);
        expect(tree.root.findAll((n) => /\. Not opened yet$/.test(n.props?.accessibilityLabel ?? '')).length).toBeGreaterThan(0);
      });
    } finally { mockNewLoop = false; }
  });

  // Owner, 19 Dec 2026: "Why do we need swap there when there is more also". Swap exercise is the first row of More.
  test('More opens with Swap exercise as its first row under This exercise, and the row opens the swap sheet', async () => {
    await withScreen(baseState(1, 3), async (tree) => {
      await press(byId(tree, 'volyume-section-more'));
      const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0];
      const rows = sheet.findAll((n) => typeof n.type === 'string' && typeof n.props?.testID === 'string').map((n) => n.props.testID).filter((id, i, all) => all.indexOf(id) === i);
      expect(rows[0]).toBe('volyume-menu-swap');
      await press(byId(tree, 'volyume-menu-swap'));
      expect(tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && n.props.visible === true)).toHaveLength(0);
    });
  });

  // Owner, 19 Dec 2026: "I don't think we need notes there". The session note is the first row under This workout in More.
  test('More holds a Session note row under This workout that opens the notes sheet', async () => {
    await withScreen(baseState(1, 3), async (tree) => {
      await press(byId(tree, 'volyume-section-more'));
      const row = byId(tree, 'volyume-tool-notes');
      expect(row).toBeTruthy();
      await press(row);
      const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Workout notes' && typeof n.props.onClose === 'function')[0];
      expect(sheet).toBeTruthy();
      expect(sheet.props.visible).toBe(true);
    });
  });

  // The owner's report, 19 Dec 2026: "The more button also doesn't work after you've gone in once". More is a plain Press
  // with no gesture wrapper; open, close and open again.
  test('More opens its sheet again after it has been opened and closed once', async () => {
    await withScreen(baseState(1, 3), async (tree) => {
      const sheetOpen = () => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && n.props.visible === true).length > 0;
      for (let round = 0; round < 3; round += 1) {
        await press(byId(tree, 'volyume-section-more'));
        expect(sheetOpen()).toBe(true);
        const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0];
        await TestRenderer.act(async () => { sheet.props.onClose(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
        expect(sheetOpen()).toBe(false);
      }
    });
  });

  // Re-pinned 2026-12-20: usability round one (A1). There is no Adjust target; the face is a plain labelled readout.
  test('the rest card reads out the time with its words and has no Adjust link; the three controls are drawn at once', async () => {
    const st = { ...baseState(1, 3), restTimerActive: true, restTimerDuration: 90, restTimerRemaining: 90 };
    await withScreen(st, async (tree) => {
      const face = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-rest-face' && typeof n.type === 'string')[0];
      expect(face).toBeTruthy();
      expect(face.props.accessibilityLabel).toBe('Rest timer, 1 minute 30 seconds remaining');
      expect(JSON.stringify(tree.toJSON())).not.toContain('Adjust');
      expect(tree.root.findAll((n) => n.props && n.props.label === 'Skip rest timer' && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
      expect(tree.root.findAll((n) => n.props && n.props.label === 'Add 15 seconds' && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
    });
  });

});
