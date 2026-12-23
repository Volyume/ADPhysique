/**
 * Usability round one (2026-12-20), item A2 (U-003, U-010), proven on the mounted logger.
 *
 * 1. The reps well has "-1" and "+1" step keys in the keyboard bar, in the slots the weight well shows its plate
 *    steps in; the weight well keeps its plate steps; "Same as last" is untouched.
 * 2. The idle clock (5 s, the founder's own order of 2026-10-15, kept) never closes the keyboard while the focused row
 *    holds a number the person typed or stepped and has not logged; an untouched row still closes by itself.
 *
 * The clock is the screen's one 5000 ms timeout; the test captures it and fires it by hand so no real time passes.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('logger keyboard: step keys and the idle close', () => {
  async function actFlush(fn) {
    await TestRenderer.act(async () => {
      if (fn) await fn();
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise((r) => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
  }
  const host = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];
  const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const textInput = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  const wordsOf = (node) => node.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('');
  const inputOpen = (tree) => !!(textInput(tree, 'volyume-reps-input') || textInput(tree, 'volyume-weight-input'));

  function baseState() {
    return {
      user: { id: 'u-a2', isLocal: false },
      session: { user: { id: 'u-a2' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-a2', userId: 'u-a2', routineId: 'r-a2', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [{
        exercise: { id: 'exA2', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound' },
        routineExercise: { id: 're-exA2', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
        sets: [],
      }],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    };
  }

  let idleTimers;
  let realSetTimeout;
  beforeEach(() => {
    idleTimers = [];
    realSetTimeout = global.setTimeout;
    global.setTimeout = (fn, ms, ...rest) => {
      if (ms === 5000) {
        const handle = { fn, cleared: false };
        idleTimers.push(handle);
        return handle;
      }
      return realSetTimeout(fn, ms, ...rest);
    };
    const realClear = global.clearTimeout;
    global.clearTimeout = (h) => { if (h && typeof h === 'object' && 'cleared' in h) { h.cleared = true; return undefined; } return realClear(h); };
    global.__realClearTimeout = realClear;
  });
  afterEach(() => {
    global.setTimeout = realSetTimeout;
    global.clearTimeout = global.__realClearTimeout;
  });
  const fireIdle = async () => {
    const live = idleTimers.filter((t) => !t.cleared);
    const last = live[live.length - 1];
    expect(last).toBeTruthy();
    await actFlush(() => last.fn());
  };

  async function withLogger(fn) {
    const database = require('../lib/database');
    const orig = { ...database };
    database.getLastNWorkoutSets = async () => [];
    database.getWorkoutById = async () => null;
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState());
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      tree = (await mountScreen(Screen)).tree;
      await fn(tree);
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  }

  test('the reps well has no step keys: a rep count is typed (founder, D220 addendum 24)', async () => {
    await withLogger(async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      expect(tree.root.findAll((n) => n.props && n.props.testID === 'volyume-bar-step-up').length).toBe(0);
      expect(tree.root.findAll((n) => n.props && n.props.testID === 'volyume-bar-step-down').length).toBe(0);
    });
  });

  test('the weight well keeps its plate steps (kilograms, not reps)', async () => {
    await withLogger(async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      const up = pressable(tree, 'volyume-bar-step-up');
      expect(host(tree, 'volyume-bar-step-up').props.accessibilityLabel).toMatch(/^Add .+ kilograms$/);
      expect(wordsOf(up)).not.toBe('+1');
    });
  });

  test('idle close: an untouched row closes by itself after the clock', async () => {
    await withLogger(async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      expect(inputOpen(tree)).toBe(true);
      await fireIdle();
      expect(inputOpen(tree)).toBe(false);
    });
  });

  // Re-pinned 2026-12-23 on the founder's word ("The keyboard should automatically retract after 5 seconds of
  // inactivity"): the 20 Dec hold for a typed, unlogged number is withdrawn. The keyboard goes; the number stays.
  test('idle close: the keyboard goes after 5 seconds even with a typed value, and the value is kept', async () => {
    await withLogger(async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('10'));
      await fireIdle();
      expect(inputOpen(tree)).toBe(false);
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      expect(String(textInput(tree, 'volyume-reps-input').props.value)).toBe('10');
    });
  });

  test('idle close: after a set is logged the next untouched row closes too', async () => {
    await withLogger(async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('60'));
      await actFlush(() => pressable(tree, 'volyume-bar-next').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('10'));
      await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
      expect(inputOpen(tree)).toBe(false);
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      expect(inputOpen(tree)).toBe(true);
      await fireIdle();
      expect(inputOpen(tree)).toBe(false);
    });
  });
});
