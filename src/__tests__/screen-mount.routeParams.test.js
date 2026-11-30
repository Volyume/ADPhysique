/**
 * Screen mount harness: "Screens with route.params".
 *
 * One group of the former single src/__tests__/screen-mount.test.js, split
 * out (LOC-397, roadmap P0-2) so each group runs in its own Jest module
 * registry and in parallel, and a failure in one group cannot empty the
 * screens of the next. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js; its header says what this harness
 * catches and what it does not. The screens this group mounts are loaded
 * below at module scope, outside the per-test budget
 * (src/__tests__/mountGuards.js says why). The tests are moved verbatim.
 */
const {
  useAppStore,
  mountScreen,
  unmountTree,
  bashTappables,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'BlockReflectionScreen',
  'CoachOutputScreen',
  'ExerciseDetailScreen',
  'GoalChangeSummaryScreen',
  'PlanDetailScreen',
  'RoutineDetailScreen',
  'ShareCardScreen',
  'WorkoutSummaryScreen',
  'YearOfLiftsScreen',
]);

// ─── Param-driven screens ────────────────────────────────────────────────
//
// These don't appear in the sweep because they need route.params to
// render anything useful. Test each with a realistic param shape.

describe('Screens with route.params', () => {
  test('WorkoutSummaryScreen renders with finish-flow params', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/WorkoutSummaryScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: {
          params: {
            workoutId: 'w1',
            routineId: 'r1',
            durationMinutes: 45,
            exerciseCount: 5,
            setCount: 15,
            workingSetCount: 12,
            tonnage: 5400,
            exerciseNames: ['Bench Press', 'Row', 'Squat'],
            detectedPRs: [],
            exerciseData: [],
          },
          name: 'WorkoutSummary',
        },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('RoutineDetailScreen renders with routineId param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/RoutineDetailScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { routineId: 'r1' }, name: 'RoutineDetail' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('PlanDetailScreen renders with planId param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/PlanDetailScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { planId: 'p1', isLibrary: false }, name: 'PlanDetail' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('PlanDetailScreen with isLibrary=true (library mode)', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/PlanDetailScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { planId: 'lib1', isLibrary: true }, name: 'PlanDetail' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('BlockReflectionScreen with valid mesocycleId param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/BlockReflectionScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { mesocycleId: 'm1' }, name: 'BlockReflection' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('CoachOutputScreen with weekStart param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/CoachOutputScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { weekStart: '2026-05-19' }, name: 'CoachOutput' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('GoalChangeSummaryScreen with previous and next params', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/GoalChangeSummaryScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: {
          params: {
            previous: { goal: 'lean_gain', phase: 'maintenance', kcal: 2500 },
            next: { goal: 'mild_cut', phase: 'cut', kcal: 2200 },
          },
          name: 'GoalChangeSummary',
        },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('YearOfLiftsScreen with yearMs param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/YearOfLiftsScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { yearMs: new Date('2026-01-01').getTime() }, name: 'YearOfLifts' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('ExerciseDetailScreen renders with exerciseId param', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/ExerciseDetailScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: { params: { exerciseId: 'e1' }, name: 'ExerciseDetail' },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('ShareCardScreen renders with session data params', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/ShareCardScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen, {
        route: {
          params: {
            sessionData: {
              sessionName: 'Push Day',
              duration: 60,
              workingSets: 12,
              exerciseCount: 5,
              tonnage: 5400,
              exercises: ['Bench', 'Row'],
              prCount: 2,
              topSet: { exercise: 'Bench', weight: 100, reps: 5 },
            },
          },
          name: 'ShareCard',
        },
      });
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
    } finally { unmountTree(tree); }
  });
});
