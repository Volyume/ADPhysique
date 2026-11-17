/**
 * Screen mount harness: "ActiveWorkoutScreen with active workout state".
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
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  bashTappables,
  seedRand,
  fuzzTapChain,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('ActiveWorkoutScreen with active workout state', () => {
  test('mounts mid-workout with logged sets without crashing', async () => {
    useAppStore.setState({
      user: { id: 'u-active', isLocal: false },
      session: { user: { id: 'u-active' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: {
        id: 'w1',
        userId: 'u-active',
        routineId: 'r1',
        startedAt: Date.now() - 10 * 60 * 1000,
        isCompleted: false,
      },
      workoutStartTime: Date.now() - 10 * 60 * 1000,
      workoutExercises: [
        {
          exercise: { id: 'ex1', name: 'Barbell Bench Press', equipment: 'Barbell', primaryMuscle: 'chest' },
          routineExercise: { id: 're1', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
          sets: [
            { id: 's1', exerciseId: 'ex1', workoutId: 'w1', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null },
            { id: 's2', exerciseId: 'ex1', workoutId: 'w1', setNumber: 2, setType: 'straight', actualReps: 9, weight: 60, rir: 1, rpe: null },
          ],
        },
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      restTimerDuration: 0,
      restTimerRemaining: 0,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();
      // Tap every touchable on the screen, covers Log Set, Skip Rest,
      // Add Set, Finish, Discard, exercise switcher, etc.
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f =>
        !/getState\b|dispatch\b|navigation\.navigate\b|getParent\b/i.test(f.error),
      );
      if (real.length) console.log('[ActiveWorkout] failures:', JSON.stringify(real, null, 2));
      expect(real).toEqual([]);
    } finally {
      unmountTree(tree);
    }
  });

  // U-A-1 invariant, re-anchored for D43 S2: the pre-card banner stack now
  // collapses into content-labelled StatusStrip chips (Deload / Superset /
  // Coach note / Starter session / Target met) instead of one ambiguous
  // "N notes" count chip — each banner's content stays hidden until its chip
  // is tapped, so the beat line + inputs stay above the fold — and the target
  // prescription (reps range) moved into the set-entry card header (folded
  // beside the orientation line, the old "Target: N sets" row retired). Drives
  // a real "Target reached" banner (recommendedSets met by the logged working
  // sets) so the fold is exercised via the "Target met" chip.
  test('D43 S2: banners collapse into content-labelled status chips; target prescription sits in the card header', async () => {
    const collectText = (node, out = []) => {
      if (node == null) return out;
      if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
      if (Array.isArray(node)) { node.forEach(n => collectText(n, out)); return out; }
      if (node.children) collectText(node.children, out);
      return out;
    };
    useAppStore.setState({
      user: { id: 'u-fold', isLocal: false },
      session: { user: { id: 'u-fold' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'wfold', userId: 'u-fold', routineId: 'rfold', startedAt: Date.now() - 6e5, isCompleted: false },
      workoutStartTime: Date.now() - 6e5,
      workoutExercises: [
        {
          exercise: { id: 'exf', name: 'Barbell Bench Press', equipment: 'Barbell', primaryMuscle: 'chest' },
          // recommendedSets:2 met by the two straight working sets below =>
          // targetComplete true => the "Target reached" banner is active.
          routineExercise: { id: 'ref', recommendedSets: 2, recommendedRepsMin: 8, recommendedRepsMax: 12 },
          sets: [
            { id: 'sf1', exerciseId: 'exf', workoutId: 'wfold', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null },
            { id: 'sf2', exerciseId: 'exf', workoutId: 'wfold', setNumber: 2, setType: 'straight', actualReps: 9, weight: 60, rir: 1, rpe: null },
          ],
        },
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      restTimerDuration: 0,
      restTimerRemaining: 0,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();

      // Collapsed (default): the content-labelled "Target met" chip shows, but
      // its banner content ("Target reached") is NOT in the tree yet — it is
      // behind the tap.
      const collapsed = collectText(tree.toJSON()).join('  ');
      expect(collapsed).toMatch(/Target met/);          // the content chip is present
      expect(collapsed).not.toMatch(/Target reached/);  // the banner stays folded
      // D220 addendum 9: no Target cell and no coach sentence on the logger.
      // A pending row carries the range as its reps placeholder; with the
      // target met there is no pending row, so no prescription text at all.
      expect(collapsed).not.toMatch(/8\s*-\s*12/);
      expect(collapsed).not.toMatch(/once you reach/);

      // Expand: tap the chip; the folded banner content then appears.
      const chips = tree.root.findAll(
        n => n.props
          && typeof n.props.onPress === 'function'
          && typeof n.props.accessibilityLabel === 'string'
          && /tap to (expand|collapse)/.test(n.props.accessibilityLabel),
      );
      expect(chips.length).toBeGreaterThan(0);
      await TestRenderer.act(async () => { chips[0].props.onPress(); });
      const expanded = collectText(tree.toJSON()).join('  ');
      expect(expanded).toMatch(/Target reached/);       // banner visible once expanded
    } finally {
      unmountTree(tree);
    }
  });

  async function runHundredTapFuzzSeeds(seedStart, seedEnd) {
    const mkExercise = (i, sets) => ({
      exercise: { id: `ex${i}`, name: `Exercise ${i}`, equipment: i % 2 ? 'Barbell' : 'Dumbbell', primaryMuscle: 'chest' },
      routineExercise: { id: `re${i}`, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
      sets,
    });
    useAppStore.setState({
      user: { id: 'u-fuzz', isLocal: false },
      session: { user: { id: 'u-fuzz' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'F', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'wf', userId: 'u-fuzz', routineId: 'rf', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [
        mkExercise(1, [{ id: 's1', exerciseId: 'ex1', workoutId: 'wf', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60 }]),
        mkExercise(2, []),
        mkExercise(3, [{ id: 's3', exerciseId: 'ex3', workoutId: 'wf', setNumber: 1, setType: 'warmup', actualReps: 8, weight: 30 }]),
        { exercise: { id: 'ex4', name: 'Ex4', equipment: 'Cable' }, routineExercise: { id: 're4' } },
        mkExercise(5, [{ id: 's5', exerciseId: 'ex5', workoutId: 'wf', setNumber: 1, setType: 'amrap', actualReps: 12, weight: 40 }]),
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const result = await mountScreen(Screen);
      tree = result.tree;
      const allFailures = [];
      for (let seed = seedStart; seed <= seedEnd; seed++) {
        const rand = seedRand(seed * 7919);
        const failures = await fuzzTapChain(tree, 100, rand);
        for (const f of failures) {
          if (!/getState|dispatch|navigation\.navigate|getParent/i.test(f.error)) {
            allFailures.push({ seed, ...f });
          }
        }
      }
      if (allFailures.length) console.log(`[100-tap fuzz ${seedStart}-${seedEnd}] failures:`, JSON.stringify(allFailures.slice(0, 10), null, 2));
      expect(allFailures).toEqual([]);
    } finally { unmountTree(tree); }
  }

  for (const [seedStart, seedEnd] of [[1, 5], [6, 10], [11, 15], [16, 20]]) {
    test(`handles 100-tap chains, seeds ${seedStart}-${seedEnd}, in a 5-exercise workout`, async () => {
      await runHundredTapFuzzSeeds(seedStart, seedEnd);
    });
  }

  test('handles a 50-tap random chain mid-workout', async () => {
    useAppStore.setState({
      user: { id: 'u-active', isLocal: false },
      session: { user: { id: 'u-active' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w1', userId: 'u-active', routineId: 'r1', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [
        {
          exercise: { id: 'ex1', name: 'Squat', equipment: 'Barbell', primaryMuscle: 'quads' },
          routineExercise: { id: 're1', recommendedSets: 3, recommendedRepsMin: 5, recommendedRepsMax: 8 },
          sets: [],
        },
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const result = await mountScreen(Screen);
      tree = result.tree;
      const rand = seedRand(424242);
      const failures = await fuzzTapChain(tree, 50, rand);
      const real = failures.filter(f =>
        !/getState\b|dispatch\b|navigation\.navigate\b|getParent\b/i.test(f.error),
      );
      if (real.length) console.log('[ActiveWorkout fuzz] failures:', JSON.stringify(real.slice(0, 5), null, 2));
      expect(real).toEqual([]);
    } finally {
      unmountTree(tree);
    }
  });
});
