/**
 * Screen mount harness: "the typed-but-unlogged set draft carries its unit".
 *
 * Audit finding P3 (19 Dec 2026), owner order 19 Dec 2026: the draft the logger keeps under
 * `@volyume_setdraft_<workoutId>_<exerciseId>` stored the typed weight with no unit, so a draft in pounds could be read
 * back as kilograms. The logger holds every load in kilograms (LOC-1090, F-174), so what it writes is kilograms; this suite
 * pins that the draft now SAYS so (`unit: 'kg'`), that a draft written in pounds is converted when it is restored, and that
 * a draft with no unit (every one written before this change) is read exactly as before.
 *
 * Shared mocks and mount helpers: src/__tests__/screenMountHarness.js.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('the set draft carries its unit', () => {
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
  function wellValue(tree, field) {
    const well = host(tree, `volyume-well-${field}`);
    const spoken = well && well.props.accessibilityValue?.text;
    if (spoken === 'empty' || spoken == null) return '';
    return String(spoken).split(',')[0].replace(/ (kilograms?|pounds?)$/, '');
  }
  async function typeWeight(tree, value) {
    if (!textInput(tree, 'volyume-weight-input')) await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
    await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText(String(value)));
  }

  const KEY = '@volyume_setdraft_w-unit_exU1';
  const entry = {
    exercise: { id: 'exU1', name: 'Bench Press', equipment: 'Machine', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound', compoundIsolation: 'compound' },
    routineExercise: { id: 're-exU1', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
    sets: [],
  };
  const state = (gymUnits) => ({
    user: { id: 'u-unit', isLocal: false },
    session: { user: { id: 'u-unit' } },
    tier: 'pro',
    firstRunComplete: true,
    gymUnits,
    userProfile: { firstName: 'C', goal: 'lean_gain', units: gymUnits === 'lbs' ? 'imperial' : 'metric', gymUnits },
    activeWorkout: { id: 'w-unit', userId: 'u-unit', routineId: 'r-unit', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [entry],
    currentExerciseIndex: 0,
    restTimerActive: false,
    accessibility: { reduceMotion: false },
  });

  async function mountWith(gymUnits, run) {
    const database = require('../lib/database');
    const orig = { ...database };
    database.getLastNWorkoutSets = async () => [];
    database.getWorkoutById = async () => null;
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(state(gymUnits));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      tree = (await mountScreen(Screen)).tree;
      expect(tree).not.toBeNull();
      await run(tree);
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  }
  const store = () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    return AsyncStorage.default || AsyncStorage;
  };

  test('a weight typed in pounds is written as kilograms and says so: unit kg', async () => {
    await store().removeItem(KEY);
    await mountWith('lbs', async (tree) => {
      await typeWeight(tree, 225);
      await actFlush(() => new Promise((r) => setTimeout(r, 400)));
      const draft = JSON.parse(await store().getItem(KEY));
      expect(draft.unit).toBe('kg');
      expect(Number(draft.weight)).toBeCloseTo(102.06, 1);
    });
  });

  test('a kilogram figure reads as it is typed, a trailing point or zero included', async () => {
    await store().removeItem(KEY);
    await mountWith('kg', async (tree) => {
      for (const text of ['6', '62', '62.', '62.5', '62.50']) {
        await typeWeight(tree, text);
        expect(textInput(tree, 'volyume-weight-input').props.value).toBe(text);
      }
    });
    await store().removeItem(KEY);
  });

  test('the plate line names a weight typed here and not one that came from pounds', async () => {
    const bar = { ...entry, exercise: { ...entry.exercise, equipment: 'Barbell' } };
    const line = (tree) => [].concat(host(tree, 'volyume-plate-caption').props.children).join('');
    await store().removeItem(KEY);
    await mountWith('kg', async (tree) => {
      await actFlush(() => useAppStore.setState({ workoutExercises: [bar] }));
      await typeWeight(tree, 61);
      expect(line(tree)).toMatch(/, not 61$/);
      await typeWeight(tree, '41.05');
      expect(line(tree)).toMatch(/, not 41\.05$/);
    });
    await store().setItem(KEY, JSON.stringify({ workingCount: 0, weight: '90', reps: 8, rir: null, setType: 'straight', unit: 'lb' }));
    await mountWith('kg', async (tree) => {
      await actFlush(() => useAppStore.setState({ workoutExercises: [bar] }));
      expect(line(tree)).toMatch(/^Load\s40\skg:\sstandard\splates\smake\s40\sor\s42\.5\skg$/);
    });
    await store().removeItem(KEY);
  });

  test('keys typed before the field shows the first one are all kept: 90 does not become 9', async () => {
    await store().setItem(KEY, JSON.stringify({ workingCount: 0, weight: '60', reps: 8, rir: null, setType: 'straight', unit: 'kg' }));
    await mountWith('kg', async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('60');
      // The field still holds "60" when the "0" arrives, so it sends "6090" and not "90".
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('609'));
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('6090'));
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('90');
      // Once the field has caught up, what it sends is taken as it is.
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('90.5'));
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('90.5');
    });
    await store().removeItem(KEY);
  });

  test('typed text belongs to the lift it was typed on: a distance of 40 is not read back as 40 lb', async () => {
    const walk = { ...entry, exercise: { ...entry.exercise, id: 'exWalk', name: 'Carry', exerciseType: 'distance' } };
    const lift = { ...entry, sets: [{ id: 's-40', setType: 'straight', weight: 40, actualReps: 8, reps: 8 }] };
    await store().removeItem(KEY);
    await mountWith('lbs', async (tree) => {
      await actFlush(() => useAppStore.setState({ workoutExercises: [walk, lift], currentExerciseIndex: 0 }));
      await typeWeight(tree, 40);
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('40');
      await actFlush(() => useAppStore.setState({ currentExerciseIndex: 1 }));
      expect(host(tree, 'volyume-well-weight-0').props.accessibilityValue.text).toMatch(/^88\.2\b/);
    });
    await store().removeItem(KEY);
  });

  test('a draft written in pounds comes back as the same load in kilograms', async () => {
    await store().setItem(KEY, JSON.stringify({ workingCount: 0, weight: '225', reps: 8, rir: null, setType: 'straight', unit: 'lb' }));
    await mountWith('kg', async (tree) => {
      // 102.058 kg, to two decimals in kilograms.
      expect(wellValue(tree, 'weight')).toBe('102.06');
      expect(Number(wellValue(tree, 'weight'))).toBeCloseTo(102.06, 2);
    });
    await store().removeItem(KEY);
  });

  test('a draft in kilograms is restored as it is, whichever unit the gym shows now', async () => {
    await store().setItem(KEY, JSON.stringify({ workingCount: 0, weight: '102.06', reps: 8, rir: null, setType: 'straight', unit: 'kg' }));
    await mountWith('lbs', async (tree) => {
      expect(Number(wellValue(tree, 'weight'))).toBeCloseTo(225, 0);
    });
    await store().removeItem(KEY);
  });

  test('a draft with no unit (written before this change) is read as before: kilograms', async () => {
    await store().setItem(KEY, JSON.stringify({ workingCount: 0, weight: '62.5', reps: 7, rir: null, setType: 'straight' }));
    await mountWith('kg', async (tree) => {
      expect(wellValue(tree, 'weight')).toBe('62.5');
    });
    await store().removeItem(KEY);
  });
});
