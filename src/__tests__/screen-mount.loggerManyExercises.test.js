/**
 * Screen mount harness: "ActiveWorkoutScreen, many exercises, varied set shapes".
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
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

// ─── ActiveWorkoutScreen: with a workout in progress ─────────────────────

describe('ActiveWorkoutScreen, many exercises, varied set shapes', () => {
  test('5 exercises with varied set arrays mounts and renders', async () => {
    const mkExercise = (i, sets) => ({
      exercise: { id: `ex${i}`, name: `Exercise ${i}`, equipment: i % 2 ? 'Barbell' : 'Dumbbell', primaryMuscle: 'chest' },
      routineExercise: { id: `re${i}`, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
      sets,
    });
    useAppStore.setState({
      user: { id: 'u-many', isLocal: false },
      session: { user: { id: 'u-many' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'M', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-many', userId: 'u-many', routineId: 'r-many', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [
        mkExercise(1, [
          { id: 's1', exerciseId: 'ex1', workoutId: 'w-many', setNumber: 1, setType: 'warmup', actualReps: 10, weight: 40 },
          { id: 's2', exerciseId: 'ex1', workoutId: 'w-many', setNumber: 2, setType: 'straight', actualReps: 8, weight: 80 },
        ]),
        mkExercise(2, []),                          // empty array
        mkExercise(3, [{ id: 's3', exerciseId: 'ex3', workoutId: 'w-many', setNumber: 1, setType: 'straight', actualReps: 6, weight: 100 }]),
        // intentionally omit sets to confirm the entry.sets?.length guard fires
        { exercise: { id: 'ex4', name: 'Exercise 4', equipment: 'Cable' }, routineExercise: { id: 're4' } },
        mkExercise(5, [{ id: 's5', exerciseId: 'ex5', workoutId: 'w-many', setNumber: 1, setType: 'amrap', actualReps: 15, weight: 50 }]),
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen);
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      if (real.length) console.log('[5 exercises] failures:', JSON.stringify(real.slice(0, 5), null, 2));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('1 exercise with a set missing weight / reps fields', async () => {
    useAppStore.setState({
      user: { id: 'u1', isLocal: false },
      session: { user: { id: 'u1' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w1', userId: 'u1', routineId: 'r1', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [{
        exercise: { id: 'ex1', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest' },
        routineExercise: { id: 're1', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
        sets: [
          { id: 's1', exerciseId: 'ex1', workoutId: 'w1', setNumber: 1, setType: 'straight' }, // no weight or reps
          { id: 's2', exerciseId: 'ex1', workoutId: 'w1', setNumber: 2, setType: 'straight', actualReps: null, weight: null },
        ],
      }],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen);
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      if (real.length) console.log('[missing fields] failures:', JSON.stringify(real.slice(0, 5), null, 2));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });
});
