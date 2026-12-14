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
  createCommitCounter,
  hangBackstopMs,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

// LOC-397 and LOC-426, the lead's rulings of 16 and 17 Nov 2026: the four
// 100-tap chain tests below carry a processor-time budget of their own, set
// from its measurement; every other test keeps the 15 s budget. Each chunk
// runs 500 taps on one mounted logger. Cause: React development-build render
// work on the logger since the D220 rebuild, 1.6 to 1.7 commits per tap at
// about 30 to 45 ms of processor time each; no loop. On the baseline these
// tests passed in 3 to 6 ms only because an earlier timeout had left every
// mount empty.
// Measured processor time (process.cpuUsage, Node 22) in each of five runs on
// the shared server, 16 and 17 Nov 2026, at loads from 11 to 34 on 6 cores;
// the highest, in brackets, sets the budget (wall time of that run beside it):
//   seeds 1-5    35.8, 35.0, 40.1, 37.2, 38.2 s  [40.1 s, wall 81.3 s]
//   seeds 6-10   28.4, 26.4, 36.6, 28.5, 37.1 s  [37.1 s, wall 108.7 s]
//   seeds 11-15  25.9, 23.0, 29.4, 24.4, 29.4 s  [29.4 s, wall 51.5 s]
//   seeds 16-20  27.5, 30.2, 35.5, 32.5, 34.6 s  [35.5 s, wall 42.8 s]
// Processor budget: the highest measured figure times 1.5 at most, rounded
// down to the half second. The Jest timer is only a hang backstop: the processor
// budget times the worst wall-to-processor ratio measured on that server
// (hangBackstopMs, src/__tests__/mountGuards.js).
// Measured commits (React.Profiler around the logger): 795 to 875 per 500
// taps (1.59 to 1.75 per tap), 4 to 6 on mount, at most 6 in one tap.
// Commit bound: twice the measured average, rounded up to a whole number per
// tap, plus 20 for the mount and the first taps' bursts. A loop multiplies
// commits per tap; seed-to-seed variation in the measurements stays well
// inside a factor of two.
// LOC-1115, CEO ruling of 14 Dec 2026 (ceo-fable-1, comment f6494600): these four 100-tap chain tests are EXEMPT from
// the 2.5 s per-test target set for the combine. They run 11.8 to 18.9 s wall by design (5 seeds x 100 taps on one
// mounted logger, processor budgets above); their seeds and taps stay, so the LOC-397 and LOC-426 coverage and the
// mountGuards.test.js pin are unchanged. Every other test in this file stays under the 2.5 s target.
const LOGGER_CHAINS = [
  { seedStart: 1, seedEnd: 5, cpuBudgetMs: 60_000 },
  { seedStart: 6, seedEnd: 10, cpuBudgetMs: 55_500 },
  { seedStart: 11, seedEnd: 15, cpuBudgetMs: 44_000 },
  { seedStart: 16, seedEnd: 20, cpuBudgetMs: 53_000 },
];
const LOGGER_CHAIN_COMMITS_PER_TAP = 4;
const LOGGER_CHAIN_MOUNT_COMMITS = 20;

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
      // RE-PINNED (LOC-863, piece 6): the approved layout states the prescription once,
      // as the eyebrow under the exercise name ("2 sets · 8–12 reps"); it still has no
      // Target column and no coach sentence, and with the target met no pending row
      // repeats the range as a placeholder.
      // RE-POINTED (LOC-872, D7): a rep range is written with the en dash, as the approved frames do.
      // RE-POINTED (LOC-1085, M8): the dash carries U+2060 either side so the range never breaks at it.
      expect(collapsed.match(/8\s*\u2060–\u2060\s*12/g)).toHaveLength(1);
      // RE-PINNED (LOC-1083, X1): "… · 2 × 8–12 reps", the PDF subtitle (sets × range, en dash).
      expect(collapsed).toMatch(/2\s+×\s+8\u2060–\u206012\s+reps/);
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

  async function runHundredTapFuzzSeeds(seedStart, seedEnd, cpuBudgetMs) {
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
    const commitCounter = createCommitCounter({
      label: `ActiveWorkoutScreen, 100-tap chains, seeds ${seedStart}-${seedEnd}`,
      perTap: LOGGER_CHAIN_COMMITS_PER_TAP,
      mountAllowance: LOGGER_CHAIN_MOUNT_COMMITS,
      cpuBudgetMs,
    });
    try {
      const result = await mountScreen(Screen, {}, { commitCounter });
      tree = result.tree;
      const allFailures = [];
      for (let seed = seedStart; seed <= seedEnd; seed++) {
        const rand = seedRand(seed * 7919);
        const failures = await fuzzTapChain(tree, 100, rand, commitCounter);
        for (const f of failures) {
          if (!/getState|dispatch|navigation\.navigate|getParent/i.test(f.error)) {
            allFailures.push({ seed, ...f });
          }
        }
      }
      if (allFailures.length) console.log(`[100-tap fuzz ${seedStart}-${seedEnd}] failures:`, JSON.stringify(allFailures.slice(0, 10), null, 2));
      commitCounter.logCost();
      expect(allFailures).toEqual([]);
      expect(commitCounter.commits).toBeLessThanOrEqual(commitCounter.bound());
      expect(commitCounter.cpuMs()).toBeLessThanOrEqual(commitCounter.cpuBudgetMs);
    } finally { unmountTree(tree); }
  }

  for (const { seedStart, seedEnd, cpuBudgetMs } of LOGGER_CHAINS) {
    test(`handles 100-tap chains, seeds ${seedStart}-${seedEnd}, in a 5-exercise workout`, async () => {
      await runHundredTapFuzzSeeds(seedStart, seedEnd, cpuBudgetMs);
    }, hangBackstopMs(cpuBudgetMs));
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
