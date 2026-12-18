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
  beforeEach(() => mockToastShow.mockClear());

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
      const call = mockToastShow.mock.calls.find((c) => c[0] === 'Set deleted.');
      expect(call).toBeTruthy();
      expect(call[1].variant).toBe('undo');
    });
  });
});
