/**
 * Screen mount harness: "Scale stress: large data does not break render or interaction".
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

preloadScreens(['WorkoutHistoryScreen', 'YouScreen']);

// ─── Scale stress: large data shapes ─────────────────────────────────────

describe('Scale stress: large data does not break render or interaction', () => {
  test('Coach (Your progress) with 200 workouts, 1500 sets', async () => {
    const database = require('../lib/database');
    const orig = {
      getAllWorkouts: database.getAllWorkouts,
      getCompletedWorkoutSets: database.getCompletedWorkoutSets,
    };
    database.getAllWorkouts = () => Promise.resolve(
      Array.from({ length: 200 }, (_, i) => ({
        id: `w${i}`, userId: 'u1',
        startedAt: Date.now() - i * 86400000,
        endedAt: Date.now() - i * 86400000 + 3600000,
        durationMinutes: 45 + (i % 30),
        isCompleted: 1,
        setCount: 7 + (i % 5),
        totalVolume: 3000 + (i * 50),
      })),
    );
    database.getCompletedWorkoutSets = () => Promise.resolve(
      Array.from({ length: 1500 }, (_, i) => ({
        id: `s${i}`, userId: 'u1',
        workoutId: `w${i % 200}`,
        exerciseId: `e${i % 30}`,
        setNumber: (i % 5) + 1,
        setType: i % 4 === 0 ? 'warmup' : 'straight',
        actualReps: 8 + (i % 8),
        weight: 30 + (i % 80),
      })),
    );
    try {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require('../screens/YouScreen').default;
      let tree = null;
      try {
        const { tree: t, errors } = await mountScreen(Screen);
        tree = t;
        expect(tree).not.toBeNull();
        expect(errors).toEqual([]);
        const { failures } = await bashTappables(tree);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        expect(real).toEqual([]);
      } finally { unmountTree(tree); }
    } finally {
      Object.assign(database, orig);
    }
  });

  test('WorkoutHistory with 500 workouts renders without crashing', async () => {
    const database = require('../lib/database');
    const orig = database.getRecentCompletedWorkouts;
    database.getRecentCompletedWorkouts = () => Promise.resolve(
      Array.from({ length: 500 }, (_, i) => ({
        id: `w${i}`, userId: 'u1',
        startedAt: Date.now() - i * 86400000,
        endedAt: Date.now() - i * 86400000 + 3600000,
        durationMinutes: 60,
        isCompleted: 1,
        setCount: 8,
        totalVolume: 4000,
        name: `Session ${i}`,
      })),
    );
    try {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require('../screens/WorkoutHistoryScreen').default;
      let tree = null;
      try {
        const { tree: t, errors } = await mountScreen(Screen);
        tree = t;
        expect(tree).not.toBeNull();
        expect(errors).toEqual([]);
      } finally { unmountTree(tree); }
    } finally {
      database.getRecentCompletedWorkouts = orig;
    }
  });

});
