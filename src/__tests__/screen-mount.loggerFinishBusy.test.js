/**
 * Usability round one (2026-12-20), A4 (U-011): tapping Finish shows the busy state at once, before the chain of awaits
 * (set save check, engine, sync) runs. The state is set synchronously in the tap's own turn, so the very next paint
 * has the spinner and the control disabled, and a second tap is ignored. Nothing in the save / engine / sync order moved.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('logger: Finish is busy at once', () => {
  const finishHost = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-workout-finish')[0];
  const finishPress = (tree) => tree.root.findAll((n) => n.props && n.props.testID === 'volyume-workout-finish' && typeof n.props.onPress === 'function')[0];

  test('the first tap sets busy and disabled in the same turn, before any await resolves', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    database.getLastNWorkoutSets = async () => [];
    database.getWorkoutById = async () => null;
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState({
        user: { id: 'u-a4', isLocal: false },
        session: { user: { id: 'u-a4' } },
        tier: 'pro',
        firstRunComplete: true,
        userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
        activeWorkout: { id: 'w-a4', userId: 'u-a4', routineId: 'r-a4', startedAt: Date.now(), isCompleted: false },
        workoutStartTime: Date.now(),
        workoutExercises: [{
          exercise: { id: 'exA4', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound' },
          routineExercise: { id: 're-exA4', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
          sets: [],
        }],
        currentExerciseIndex: 0,
        restTimerActive: false,
        accessibility: { reduceMotion: false },
      });
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      tree = (await mountScreen(Screen)).tree;
      expect(finishHost(tree).props.accessibilityState).toMatchObject({ busy: false, disabled: false });

      // A SYNCHRONOUS act: nothing the handler awaits has had a chance to resolve when it ends.
      TestRenderer.act(() => { finishPress(tree).props.onPress(); });
      const after = finishHost(tree);
      expect(after.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
      expect(tree.root.findAll((n) => n.type === 'ActivityIndicator').length).toBeGreaterThan(0);

      // Let the chain run out so nothing leaks into the next test.
      await TestRenderer.act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });
});
