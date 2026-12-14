/**
 * Screen mount harness: "Edge: empty arrays in expected-populated state".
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
  React,
  useAppStore,
  mountScreen,
  unmountTree,
  bashTappables,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['LiftProgressScreen', 'YouScreen']);

// ─── Edge: empty arrays where rendering might assume non-empty ─────────

describe('Edge: empty arrays in expected-populated state', () => {
  test('LiftProgressScreen (Lifts) with exercises but no completed sets', async () => {
    const database = require('../lib/database');
    const orig = {
      getCompletedWorkoutSets: database.getCompletedWorkoutSets,
      getAllExercises: database.getAllExercises,
      getLatestBodyWeight: database.getLatestBodyWeight,
    };
    database.getAllExercises = () => Promise.resolve([
      { id: 'e1', name: 'Bench Press', primaryMuscle: 'chest', equipment: 'Barbell' },
    ]);
    database.getCompletedWorkoutSets = () => Promise.resolve([]);
    database.getLatestBodyWeight = () => Promise.resolve(null);
    try {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require('../screens/LiftProgressScreen').default;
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

  test('Coach (Your progress) with workouts but empty sets', async () => {
    const database = require('../lib/database');
    const orig = {
      getAllWorkouts: database.getAllWorkouts,
      getCompletedWorkoutSets: database.getCompletedWorkoutSets,
    };
    database.getAllWorkouts = () => Promise.resolve([{
      id: 'w1', userId: 'u1', startedAt: Date.now() - 86400000,
      isCompleted: 1, setCount: 0, totalVolume: 0,
    }]);
    database.getCompletedWorkoutSets = () => Promise.resolve([]);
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

  test('Coach zero-data empty state (Your progress) has no Train CTA (A4)', async () => {
    // True day-0: no workouts, no sets — the empty state must render with a
    // way forward, and tapping it must not throw (cross-tab getParent nav).
    //
    // The suite-wide useFocusEffect mock is a no-op, which leaves
    // useProgressData's `loading` true forever — the empty state gates on
    // `!loading`. Scope a real effect implementation to this test only so
    // load() actually runs, and stub every loader it reaches so it settles
    // without touching the DB layer.
    const database = require('../lib/database');
    const { useFocusEffect } = require('@react-navigation/native');
    const orig = { ...database };
    database.getAllWorkouts = () => Promise.resolve([]);
    database.getCompletedWorkoutSets = () => Promise.resolve([]);
    database.getAllExercises = () => Promise.resolve([]);
    database.getAllMesocycles = () => Promise.resolve([]);
    database.getActivePlan = () => Promise.resolve(null);
    database.runInsightsEngine = () => Promise.resolve([]);
    database.getRecentWorkoutFeedback = () => Promise.resolve([]);
    database.getCurrentMesocycleWeek = () => Promise.resolve(null);
    database.getPlannedMuscleVolume = () => Promise.resolve([]);
    useFocusEffect.mockImplementation(cb => { React.useEffect(cb, [cb]); });
    try {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require('../screens/YouScreen').default;
      let tree = null;
      try {
        const { tree: t, errors } = await mountScreen(Screen);
        tree = t;
        expect(tree).not.toBeNull();
        expect(errors).toEqual([]);
        // Collected from Text nodes: toJSON() chokes on the circular
        // refreshControl element Progress passed to its ScrollView (kept: Text nodes only).
        const text = tree.root.findAll(n => n.type === 'Text')
          .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children))
          .filter(c => typeof c === 'string')
          .join(' ');
        // Flag on (plan step 8, review item 26): Coach is one link row to the
        // Progress tab and no longer repeats Progress's empty state (the
        // row's sub-line fails closed under calm mode / ED / screening, pinned
        // in YouScreen.redesign.test.js).
        // RE-POINTED (LOC-866, owner brief section 7), then RE-POINTED AGAIN (LOC-978, render pass 2, C2): the approved
        // Coach frame keeps the one Progress row. It repeats none of Progress's empty state; here the state is
        // known and clear, so the row names what the tab holds (the quiet line is pinned in YouScreen.redesign.test.js).
        // RE-POINTED (LOC-1118, owner row R171): the Progress shortcut row is gone from Coach, so its line is too.
        expect(text).not.toContain('Training, body, photos and recovery');
        expect(text).toContain('No weekly review yet');
        expect(text).not.toContain('No sessions logged yet');
        expect(text).not.toContain('No training trends yet');
        expect(text).not.toContain('Start a workout');
        const { failures } = await bashTappables(tree);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        expect(real).toEqual([]);
      } finally { unmountTree(tree); }
    } finally {
      Object.assign(database, orig);
      useFocusEffect.mockReset();
    }
  });
});
