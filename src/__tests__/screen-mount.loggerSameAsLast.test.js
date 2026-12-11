/**
 * Screen mount harness: "Same as last" and the Last cell leave the open well showing what will be saved
 * (LOC-863, review round 2 of piece 6 of LOC-855).
 *
 * Found in review: on a timed exercise a time well shows the text that was typed (`timeDraft`) so a
 * keystroke is never re-formatted under the finger. `applyLastSetToEntry` wrote the entry but left that draft,
 * so after typing 45, pressing Same as last still showed 45 while the set saved 60. The same fault was in the
 * Last cell, which already ran the same function; the new key made it the main path because the bar only shows
 * while a well is open. The cause is at the producer: the well shows the draft only while the draft still
 * means the stored seconds, so every writer of the entry (Last cell, Same as last, use last session, History
 * "Use", a warm-up or prescription apply) leaves the well truthful, not just the two found.
 *
 * Pins, on the real ActiveWorkoutScreen with the real key bar and Last cell:
 *   - timed exercise: type 45, apply last session's set (key and Last cell), the input shows 1:00 and
 *     createWorkoutSet receives 60;
 *   - typing after the apply replaces the applied value (the first key after an apply replaces, as it does after
 *     a well opens), it does not append to it;
 *   - a weight and reps exercise: the key puts last session's weight and reps in both wells and saves them.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('Same as last leaves the open well showing what it will save', () => {
  async function actFlush(fn) {
    await TestRenderer.act(async () => {
      if (fn) await fn();
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise((r) => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
  }
  const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const textInput = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];

  function entry(exerciseId, exerciseType) {
    return {
      exercise: { id: exerciseId, name: exerciseType === 'duration' ? 'Plank' : 'Bench Press', equipment: 'Bodyweight', primaryMuscle: 'core', exerciseType },
      routineExercise: { id: `re-${exerciseId}`, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
      sets: [],
    };
  }

  // One comparable session last time: a timed set of 60 s, or 80 x 10.
  function mockHistory(database, exerciseId, exerciseType) {
    const at = Date.now() - 3 * 86400000;
    const timed = exerciseType === 'duration';
    const histSets = [1, 2, 3].map((n) => ({
      id: `h${n}`, exerciseId, workoutId: 'histW1', setNumber: n, setType: 'straight',
      actualReps: timed ? 60 : 10, weight: timed ? 0 : 80, createdAt: at, targetRepsMin: 8, targetRepsMax: 12,
    }));
    database.getLastNWorkoutSets = async () => [histSets];
    database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
  }

  async function withLogger(exerciseId, exerciseType, run) {
    const database = require('../lib/database');
    const orig = { ...database };
    mockHistory(database, exerciseId, exerciseType);
    const calls = [];
    database.createWorkoutSet = jest.fn(async (data) => {
      calls.push(data);
      return { id: `set-sal-${calls.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
    });
    let tree = null;
    try {
      useAppStore.setState({
        user: { id: 'u-sal', isLocal: false },
        session: { user: { id: 'u-sal' } },
        tier: 'pro',
        firstRunComplete: true,
        userProfile: { firstName: 'S', goal: 'lean_gain', units: 'metric' },
        activeWorkout: { id: 'w-sal', userId: 'u-sal', routineId: 'r-sal', startedAt: Date.now(), isCompleted: false },
        workoutStartTime: Date.now(),
        workoutExercises: [entry(exerciseId, exerciseType)],
        currentExerciseIndex: 0,
        restTimerActive: false,
        accessibility: { reduceMotion: true },
      });
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();
      await run({ tree, calls });
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  }

  // Log until one write has been captured (the first tap on an untouched suggestion only asks to confirm, LOC-860).
  async function logOnce(tree, calls) {
    for (let i = 0; i < 3 && calls.length === 0; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await actFlush(() => (pressable(tree, 'volyume-bar-done') || pressable(tree, 'volyume-btn-complete-set')).props.onPress());
    }
    expect(calls).toHaveLength(1);
  }

  // RE-PINNED (LOC-970, LOC-960 plan D4, owner's design page 02): a tap on a Last value opens that session and never
  // writes into the set (pinned in screen-mount.exerciseDetailEntryPoints.test.js), so the explicit appliers left
  // are the key bar's "Same as last" (here) and the "Use ... for set N" button on the exercise detail.
  describe.each([
    ['the key bar', (tree) => pressable(tree, 'volyume-bar-same-as-last')],
  ])('timed exercise: type 45 then apply last session\'s 60 s with %s', (_name, applier) => {
    test('the input shows 1:00 and 60 is what is saved', async () => {
      await withLogger('exSAL1', 'duration', async ({ tree, calls }) => {
        await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
        await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('45'));
        expect(textInput(tree, 'volyume-reps-input').props.value).toBe('45');
        const apply = applier(tree);
        expect(apply).toBeTruthy();
        await actFlush(() => apply.props.onPress());
        expect(textInput(tree, 'volyume-reps-input').props.value).toBe('1:00');
        await logOnce(tree, calls);
        expect(calls[0].actualReps).toBe(60);
      });
    });
  });

  test('timed exercise: the first key after the apply replaces the applied value, it does not append to it', async () => {
    await withLogger('exSAL2', 'duration', async ({ tree, calls }) => {
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('45'));
      await actFlush(() => pressable(tree, 'volyume-bar-same-as-last').props.onPress());
      expect(textInput(tree, 'volyume-reps-input').props.value).toBe('1:00');
      // The phone sends the held text plus the one typed character.
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('1:005'));
      expect(textInput(tree, 'volyume-reps-input').props.value).toBe('5');
      await logOnce(tree, calls);
      expect(calls[0].actualReps).toBe(5);
    });
  });

  test('weight and reps: the key puts last session\'s 80 x 10 in both wells and saves them', async () => {
    await withLogger('exSAL3', 'weight_reps', async ({ tree, calls }) => {
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('60'));
      await actFlush(() => pressable(tree, 'volyume-bar-same-as-last').props.onPress());
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('80');
      await logOnce(tree, calls);
      expect(calls[0].weight).toBe(80);
      expect(calls[0].actualReps).toBe(10);
    });
  });

  // The rule lives at the well, not in each writer: a time well shows its typed draft only while the draft still
  // means the stored seconds (a source guard, so a later edit cannot bring the raw draft back).
  test('the time well shows the typed draft only while it still means the stored seconds', () => {
    const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
    expect(SRC).toContain("const timeDraftHoldsStored = timeDraft != null && String(parseTimeToSeconds(timeDraft)) === String(activeSource?.reps ?? '');");
    expect(SRC).toContain('? (timeDraftHoldsStored ? timeDraft :');
    expect(SRC).not.toMatch(/\? \(timeDraft != null \? timeDraft :/);
  });
});
