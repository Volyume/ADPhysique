/**
 * Screen mount harness: "LOC-860 warm-ups: every outstanding warm-up stays until it is logged".
 *
 * The real ActiveWorkoutScreen is mounted, a ramp of three warm-ups is
 * started each way the lifter can start one, and the first warm-up is logged
 * through the real "Log set" control (volyume-btn-complete-set). What reaches
 * createWorkoutSet is captured, and the entry that loads next is read from the
 * set row's wells. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js.
 *
 * Why this suite exists (LOC-860, review of 05a05e2aa): the first pins for the
 * warm-up fault tested a new pure function, so they failed on main only
 * because the function did not exist. These fail on main by behaviour:
 *  - the overflow "Warm-up sets" sheet loaded the picked row alone, so logging
 *    it dropped the other two and the entry jumped to a working set;
 *  - the same happened when the lifter set the entry's type to Warm-up first
 *    (no working entry to hand back), which the loader used to queue nothing
 *    for.
 * The card's "Add warm-up sets" already kept the ramp on main (LOC-832); its
 * case here is a guard that the shared loader did not break it, and is
 * expected to pass on main too.
 *
 * The last two cases mount the same screen and swap the exercise through the
 * real handleConfirmSwap (F-179): the sets already logged stay on the slot, and
 * the weight carries to a replacement with no history as a suggestion that
 * still needs the F-180 confirming tap. The last two edit a logged set through
 * the real row editor (F-171): a per-side set's side counts follow the edited
 * count, and an ordinary set writes weight and reps only.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

describe('LOC-860: a three-warm-up ramp survives logging the first warm-up', () => {
  async function actFlush(fn) {
    await TestRenderer.act(async () => {
      if (fn) await fn();
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
  }

  const host = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];
  const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  // Slice 2 (2026-12-18), RE-PINNED: the next row's set number opens the row sheet, not the type list itself; the type list is
  // the sheet's Set type row. These tests used to press the marker and land on the list.
  const openSetTypeList = async (tree) => {
    await actFlush(() => pressable(tree, 'volyume-set-type-btn').props.onPress());
    // RE-PINNED 24 Dec 2026: the types are chips on the sheet itself, so there is no list to open.
  };
  // A control found by its spoken label (the sheets' rows carry no test ids).
  const pressableByLabel = (tree, test) => tree.root.findAll(
    (n) => n.props && typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && test(n.props.accessibilityLabel),
  )[0];
  function wellValue(tree, field) {
    const well = host(tree, `volyume-well-${field}`);
    if (!well) throw new Error(`no ${field} well on screen`);
    const spoken = well.props.accessibilityValue?.text;
    if (spoken === 'empty' || spoken == null) return '';
    // LOC-863: a well now speaks its unit and whether it is only prescribed ("80 kilograms, prescribed,
    // not logged", F-197), so the value is the number before the unit. What the screen decides is unchanged.
    return String(spoken).split(',')[0].replace(/ (kilograms?|pounds?)$/, '');
  }
  const tapLog = (tree) => actFlush(() => pressable(tree, 'volyume-btn-complete-set').props.onPress());

  function mkEntry(exerciseId, sets = [], over = {}) {
    return {
      exercise: { ...over, id: exerciseId, name: 'Bench Press', equipment: 'Machine', equipmentCategory: 'machine', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound', compoundIsolation: 'compound' },
      routineExercise: { id: `re-${exerciseId}`, recommendedSets: 4, recommendedRepsMin: 8, recommendedRepsMax: 12 },
      sets,
    };
  }

  const extraHistory = {};
  // One comparable history session at 80 so the entry opens at 80 kg.
  function mockHistory(database, exerciseId) {
    const at = Date.now() - 3 * 86400000;
    const histSets = [
      { id: 'h1', exerciseId, workoutId: 'histW1', setNumber: 1, setType: 'straight', actualReps: 10, weight: 80, createdAt: at, targetRepsMin: 8, targetRepsMax: 12 },
      { id: 'h2', exerciseId, workoutId: 'histW1', setNumber: 2, setType: 'straight', actualReps: 10, weight: 80, createdAt: at, targetRepsMin: 8, targetRepsMax: 12 },
    ];
    // Only the first exercise has history; others (a swapped-in one) have none
    // unless a test gives them some.
    database.getLastNWorkoutSets = async (id) => {
      if (id === exerciseId) return [histSets];
      if (extraHistory[id]) return [extraHistory[id]];
      return [];
    };
    database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
  }

  function recordWrites(database) {
    const calls = [];
    database.createWorkoutSet = jest.fn(async (data) => {
      calls.push(data);
      return { id: `set-w860-${calls.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
    });
    return calls;
  }

  function baseState(entry) {
    return {
      user: { id: 'u-w860', isLocal: false },
      session: { user: { id: 'u-w860' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'C', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-w860', userId: 'u-w860', routineId: 'r-w860', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [entry],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    };
  }

  async function withMountedLogger(exerciseId, run, { sets = [], history = true, exercise: exerciseOver = {}, others = [] } = {}) {
    const database = require('../lib/database');
    const orig = { ...database };
    mockHistory(database, history ? exerciseId : '__no_history__');
    const calls = recordWrites(database);
    let tree = null;
    try {
      const state = baseState(mkEntry(exerciseId, sets, exerciseOver));
      state.workoutExercises.push(...others);
      useAppStore.setState(state);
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

  // RE-POINTED (slice W, 2026-12-18): the overflow sheet's "Warm-up sets" row, and the ramp sheet behind it, are gone: the one
  // "Add warm-up sets" action above the table lines the ramp up in a tap. The tests that picked a row from that sheet now
  // use the action (see the two re-pointed tests below).
  const addWarmupsAction = (tree) => pressableByLabel(tree, (l) => /^(Smart warm-up|Add another warm-up) before /.test(l));
  // RE-POINTED (owner review on the phone, 19 Dec 2026): the warm-up actions are the first rows of the More sheet (the
  // header is a four-cell toolbar), so a test opens More, the toolbar's last cell, to reach them. A row closes the sheet.
  const openMore = (tree) => actFlush(() => pressable(tree, 'volyume-section-more').props.onPress());
  const closeMore = (tree) => actFlush(() => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0].props.onClose());

  // The ramp the screen offers for an 80 kg entry on a machine lift at 8 to 12 reps: three rows.
  // RE-PINNED (Smart warm-up, 24 Dec 2026): the same three weights; the reps are 8, 5, 3 (were 5, 3, 2).
  const RAMP = [{ weight: 32.5, reps: 8 }, { weight: 47.5, reps: 5 }, { weight: 65, reps: 3 }];

  // Log three warm-ups in a row and check each one, then what comes after.
  async function logRampInOrder(tree, calls) {
    expect(RAMP).toHaveLength(3);
    // The first warm-up is loaded.
    expect(wellValue(tree, 'weight')).toBe(String(RAMP[0].weight));
    await tapLog(tree);
    expect(calls).toHaveLength(1);
    expect(calls[0].setType).toBe('warmup');
    expect(calls[0].weight).toBe(RAMP[0].weight);
    // Two stay outstanding: the entry is the SECOND warm-up, still a warm-up.
    expect(wellValue(tree, 'weight')).toBe(String(RAMP[1].weight));
    expect(wellValue(tree, 'reps')).toBe(String(RAMP[1].reps));
    await tapLog(tree);
    expect(calls).toHaveLength(2);
    expect(calls[1].setType).toBe('warmup');
    expect(calls[1].weight).toBe(RAMP[1].weight);
    expect(wellValue(tree, 'weight')).toBe(String(RAMP[2].weight));
    await tapLog(tree);
    expect(calls).toHaveLength(3);
    expect(calls.map((c) => c.setType)).toEqual(['warmup', 'warmup', 'warmup']);
    expect(calls.map((c) => c.weight)).toEqual(RAMP.map((r) => r.weight));
  }

  // RE-POINTED (slice W): was "the overflow sheet: pick row one, log it". The sheet is gone; the same walk through the ramp now
  // starts from the action, then "Add another warm-up" lines up one empty warm-up after the ramp, and Skip hands the entry back.
  test('Add another warm-up lines one empty warm-up up after the ramp; skipping it hands the working entry back', async () => {
    await withMountedLogger('exW1', async ({ tree, calls }) => {
      await openMore(tree);
      await actFlush(() => addWarmupsAction(tree).props.onPress());
      await openMore(tree);
      expect(addWarmupsAction(tree).props.accessibilityLabel).toMatch(/^Add another warm-up before /);
      await actFlush(() => addWarmupsAction(tree).props.onPress());
      expect(tree.root.findAll((n) => n.props && /^volyume-pending-warmup-row-/.test(String(n.props.testID)) && typeof n.type === 'string')).toHaveLength(3);
      // Each generated warm-up says its share of the weight it leads up to (25 Dec 2026).
      expect(JSON.stringify(tree.toJSON()).replace(/\u00a0/g, ' ')).toMatch(/\d+% of \d/);
      await tapLog(tree);
      await tapLog(tree);
      await tapLog(tree);
      expect(calls.map((c) => c.setType)).toEqual(['warmup', 'warmup', 'warmup']);
      expect(calls.map((c) => c.weight)).toEqual(RAMP.map((r) => r.weight));
      // The fourth warm-up is the empty one: nothing to log until it is filled in; Skip gives the working entry back.
      expect(wellValue(tree, 'weight')).toBe('');
      await openMore(tree);
      await actFlush(() => pressable(tree, 'volyume-btn-skip-warmups').props.onPress());
      expect(wellValue(tree, 'weight')).toBe('80');
      expect(calls).toHaveLength(3);
    });
  });

  test('the card chip "Add warm-up sets": the same ramp, the same result (passes on main too, LOC-832)', async () => {
    await withMountedLogger('exW2', async ({ tree, calls }) => {
      await openMore(tree);
      await actFlush(() => pressableByLabel(tree, (l) => /^Smart warm-up before /.test(l)).props.onPress());
      await logRampInOrder(tree, calls);
      expect(wellValue(tree, 'weight')).toBe('80');
    });
  });

  // RE-POINTED (slice W): was "an entry set to Warm-up by hand, then row one from the sheet". An entry the lifter flips to
  // Warm-up with no ramp behind it is its own warm-up: the action is not offered for it (nothing to line up, nothing is
  // suggested uninvited), and flipping it back brings the action back.
  test('an entry the lifter set to Warm-up by hand is its own warm-up: no warm-up action until it is a working set again', async () => {
    await withMountedLogger('exW3', async ({ tree, calls }) => {
      await openMore(tree);
      expect(addWarmupsAction(tree)).toBeTruthy();
      await closeMore(tree);
      await openSetTypeList(tree);
      await actFlush(() => pressableByLabel(tree, (l) => /^Warm-up\. /.test(l)).props.onPress());
      await openMore(tree);
      expect(tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string' && /^(Smart warm-up|Add another warm-up) before /.test(n.props.accessibilityLabel))).toHaveLength(0);
      expect(calls).toHaveLength(0);
    });
  });

  // F-179 (LOC-860): a swap keeps the sets already logged and carries the
  // slot's weight onto the new exercise as a suggestion.
  const incline = { id: 'exW-incline', name: 'Incline Press', equipment: 'Machine', equipmentCategory: 'machine', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound', compoundIsolation: 'compound' };
  const swapIn = (tree, exercise) => actFlush(() => tree.root.findAll(
    (n) => n.props && typeof n.props.handleConfirmSwap === 'function',
  )[0].props.handleConfirmSwap(exercise));

  test('F-179: after a swap the first set stays logged and the new exercise starts at the same weight as a suggestion', async () => {
    await withMountedLogger('exS1', async ({ tree, calls }) => {
      // Log one working set on the first exercise (owner order 19 Dec 2026: one tap logs a suggestion).
      await tapLog(tree);
      expect(calls).toHaveLength(1);
      expect(calls[0].weight).toBe(80);

      await swapIn(tree, incline);
      // RE-PINNED (lead's ruling, 24 Dec 2026): what was logged stays under the exercise it was done on, which closes at
      // that count, and the new exercise is the next one, on screen. It was kept on one shared slot before.
      const { workoutExercises: after, currentExerciseIndex: at } = useAppStore.getState();
      expect(after[0].exercise.id).toBe('exS1');
      expect(after[0].sets.map((x) => x.weight)).toEqual([80]);
      expect(after[0].routineExercise.recommendedSets).toBe(1);
      expect(after[1].exercise.id).toBe('exW-incline');
      expect(at).toBe(1);
      // The weight is not retyped: it carries over as a suggestion...
      expect(wellValue(tree, 'weight')).toBe('80');
      // ...and it is a suggestion, so one tap logs it, marked as not typed (owner order 19 Dec 2026; was F-180's two taps).
      await tapLog(tree);
      expect(calls).toHaveLength(2);
      expect(calls[1].exerciseId).toBe('exW-incline');
      expect(calls[1].weight).toBe(80);
      expect(calls[1].entryTyped).toBe(0);
    });
  });

  test('F-179: a replacement with its own last session starts from that, not the carried weight', async () => {
    await withMountedLogger('exS2', async ({ tree }) => {
      const at = Date.now() - 4 * 86400000;
      extraHistory['exW-incline'] = [
        { id: 'i1', exerciseId: 'exW-incline', workoutId: 'histW2', setNumber: 1, setType: 'straight', actualReps: 10, weight: 50, createdAt: at, targetRepsMin: 8, targetRepsMax: 12 },
        { id: 'i2', exerciseId: 'exW-incline', workoutId: 'histW2', setNumber: 2, setType: 'straight', actualReps: 10, weight: 50, createdAt: at, targetRepsMin: 8, targetRepsMax: 12 },
      ];
      try {
        await tapLog(tree);
        await tapLog(tree);
        await swapIn(tree, incline);
        expect(wellValue(tree, 'weight')).toBe('50');
      } finally {
        delete extraHistory['exW-incline'];
      }
    });
  });

  // F-171 (LOC-860): editing the reps of a per-side set moves both side counts.
  const textInput = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];

  test('F-171: editing a logged per-side set from 10 to 8 writes 8 to actual, left and right reps', async () => {
    const database = require('../lib/database');
    const origUpdate = database.updateWorkoutSet;
    const updates = [];
    database.updateWorkoutSet = jest.fn(async (id, fields) => { updates.push({ id, fields }); return true; });
    try {
      const perSide = { id: 'p1', exerciseId: 'exF1', workoutId: 'w-w860', setNumber: 1, setType: 'straight', weight: 20, actualReps: 10, leftReps: 10, rightReps: 10 };
      await withMountedLogger('exF1', async ({ tree }) => {
        await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
        await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('8'));
        await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
        expect(updates).toHaveLength(1);
        expect(updates[0].id).toBe('p1');
        expect(updates[0].fields).toEqual({ weight: 20, actualReps: 8, leftReps: 8, rightReps: 8 });
        // the in-memory set the sync push reads agrees too
        const stored = useAppStore.getState().workoutExercises[0].sets.find((x) => x.id === 'p1');
        expect([stored.actualReps, stored.leftReps, stored.rightReps]).toEqual([8, 8, 8]);
      }, { sets: [perSide] });
    } finally {
      database.updateWorkoutSet = origUpdate;
    }
  });

  test('F-171: editing an ordinary set writes weight and reps only', async () => {
    const database = require('../lib/database');
    const origUpdate = database.updateWorkoutSet;
    const updates = [];
    database.updateWorkoutSet = jest.fn(async (id, fields) => { updates.push({ id, fields }); return true; });
    try {
      const plain = { id: 'p2', exerciseId: 'exF2', workoutId: 'w-w860', setNumber: 1, setType: 'straight', weight: 60, actualReps: 10 };
      await withMountedLogger('exF2', async ({ tree }) => {
        await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
        await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('8'));
        await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
        expect(updates).toHaveLength(1);
        expect(updates[0].fields).toEqual({ weight: 60, actualReps: 8 });
      }, { sets: [plain] });
    } finally {
      database.updateWorkoutSet = origUpdate;
    }
  });

  // F-180 (LOC-860, review round 2): the confirming tap follows what the screen
  // filled in (the seeded entry), not a flag each producer sets its own way.
  async function typeField(tree, field, value) {
    if (!textInput(tree, `volyume-${field}-input`)) {
      await actFlush(() => pressable(tree, `volyume-well-${field}`).props.onPress());
    }
    await actFlush(() => textInput(tree, `volyume-${field}-input`).props.onChangeText(String(value)));
    if (field === 'weight') await actFlush(() => pressable(tree, 'volyume-bar-next').props.onPress());
  }

  test('F-180: a warm-up typed at 40 x 5 then logged: the working entry it hands over (40, prescribed reps) needs a confirming tap', async () => {
    await withMountedLogger('exC1', async ({ tree, calls }) => {
      // The lifter sets the entry to Warm-up and types the warm-up themselves.
      await openSetTypeList(tree);
      await actFlush(() => pressableByLabel(tree, (l) => /^Warm-up\. /.test(l)).props.onPress());
      await typeField(tree, 'weight', 40);
      await typeField(tree, 'reps', 5);
      await tapLog(tree);
      expect(calls).toHaveLength(1);
      expect(calls[0].setType).toBe('warmup');
      expect(calls[0].weight).toBe(40);
      // The entry switched to a working set carrying the warm-up's weight.
      expect(wellValue(tree, 'weight')).toBe('40');
      // Owner order 19 Dec 2026 (was F-180: one tap stored nothing): one tap logs them, marked as not typed.
      await tapLog(tree);
      expect(calls).toHaveLength(2);
      expect(calls[1].setType).toBe('straight');
      expect(calls[1].weight).toBe(40);
      expect(calls[1].entryTyped).toBe(0);
    }, { history: false });
  });

  test('F-180: the working entry a finished warm-up ramp hands back is a suggestion too: one tap stores nothing, the second logs it unmarked', async () => {
    await withMountedLogger('exC2', async ({ tree, calls }) => {
      await openMore(tree);
      await actFlush(() => pressableByLabel(tree, (l) => /^Smart warm-up before /.test(l)).props.onPress());
      await logRampInOrder(tree, calls);
      expect(calls).toHaveLength(3);
      expect(wellValue(tree, 'weight')).toBe('80');
      // Owner order 19 Dec 2026 (was F-180: one tap stored nothing, the second logged it): one tap logs it, unmarked.
      await tapLog(tree);
      expect(calls).toHaveLength(4);
      expect(calls[3].setType).toBe('straight');
      expect(calls[3].weight).toBe(80);
      expect(calls[3].entryTyped).toBe(0);
    });
  });

  test('F-180: the ruled one-tap cases stay one tap: typed numbers, then an exact repeat of the last working set', async () => {
    await withMountedLogger('exC3', async ({ tree, calls }) => {
      await typeField(tree, 'weight', 60);
      await typeField(tree, 'reps', 10);
      await tapLog(tree);
      expect(calls).toHaveLength(1);
      expect(calls[0].entryTyped).toBe(1);
      // The next entry is the lifter's own last set repeated: one tap logs it.
      await tapLog(tree);
      expect(calls).toHaveLength(2);
      expect([calls[1].weight, calls[1].actualReps, calls[1].entryTyped]).toEqual([60, 10, 0]);
      await tapLog(tree);
      expect(calls).toHaveLength(3);
    }, { history: false });
  });

  // The set draft (audit D1a) and the confirming tap answer "is this the
  // lifter's input" the same way (LOC-860, round 3): a seed written with the
  // ghost flag false, like the working entry a warm-up hands over, is not a
  // draft, so a relaunch cannot bring it back as if it were typed.
  async function relaunch(tree) {
    unmountTree(tree);
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    const result = await mountScreen(Screen);
    expect(result.tree).not.toBeNull();
    await actFlush();
    return result.tree;
  }

  test('F-180: the untouched hand-over (40 x prescribed reps) is not saved as a draft: a relaunch does not bring it back and no tap logs it', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const store = AsyncStorage.default || AsyncStorage;
    await withMountedLogger('exD1', async ({ tree, calls }) => {
      await openSetTypeList(tree);
      await actFlush(() => pressableByLabel(tree, (l) => /^Warm-up\. /.test(l)).props.onPress());
      await typeField(tree, 'weight', 40);
      await typeField(tree, 'reps', 5);
      await tapLog(tree);
      expect(calls).toHaveLength(1);
      expect(wellValue(tree, 'weight')).toBe('40');
      // Let the debounced draft write run, then look at what was stored.
      await actFlush(() => new Promise((r) => setTimeout(r, 400)));
      expect(await store.getItem('@volyume_setdraft_w-w860_exD1')).toBeNull();
      const again = await relaunch(tree);
      // The fresh seed for an exercise with no history and no starting weight
      // is empty: the hand-over is not brought back as the lifter's numbers.
      // (On c2a6ed8bd it came back as 40 and one tap logged it as typed.)
      expect(wellValue(again, 'weight')).toBe('');
      await tapLog(again);
      await tapLog(again);
      expect(calls).toHaveLength(1);
      unmountTree(again);
    }, { history: false });
  });

  test('audit D1a stays: numbers the lifter typed are a draft, come back after a relaunch and log on one tap as typed', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const store = AsyncStorage.default || AsyncStorage;
    await withMountedLogger('exD2', async ({ tree, calls }) => {
      await typeField(tree, 'weight', 62.5);
      await typeField(tree, 'reps', 7);
      await actFlush(() => new Promise((r) => setTimeout(r, 400)));
      expect(JSON.parse(await store.getItem('@volyume_setdraft_w-w860_exD2'))).toMatchObject({ weight: '62.5' });
      const again = await relaunch(tree);
      expect(wellValue(again, 'weight')).toBe('62.5');
      await tapLog(again);
      expect(calls).toHaveLength(1);
      expect([calls[0].weight, calls[0].actualReps, calls[0].entryTyped]).toEqual([62.5, 7, 1]);
      unmountTree(again);
    }, { history: false });
  });

  // Founder, 26 Dec 2026: "smart warm up should go when it's no longer a time for warm ups on an exercise if someone's logged
  // a set then it is no longer relevant". The card stands only while no set of THAT exercise, warm-up or working, is ticked.
  const card = (tree) => tree.root.findAll((n) => n.props && typeof n.props.onPress === 'function' && /^Smart warm-up before /.test(String(n.props.accessibilityLabel)))[0];

  test('Smart warm-up card: there before any set, gone once one is ticked, back when it is marked not done', async () => {
    await withMountedLogger('exG1', async ({ tree, calls }) => {
      expect(card(tree)).toBeTruthy();
      await tapLog(tree);
      expect(calls.map((c) => c.setType)).toEqual(['straight']);
      expect(card(tree)).toBeUndefined();
      await actFlush(() => pressable(tree, 'volyume-set-check-0').props.onPress());
      await actFlush(() => pressableByLabel(tree, (l) => /^Mark as not done/.test(l)).props.onPress());
      expect(card(tree)).toBeTruthy();
    });
  });

  test('Smart warm-up card: a fully ticked ramp with no working set keeps it away', async () => {
    await withMountedLogger('exG2', async ({ tree, calls }) => {
      await actFlush(() => card(tree).props.onPress());
      // Lined up: the card gives way to the rows.
      expect(card(tree)).toBeUndefined();
      await logRampInOrder(tree, calls);
      expect(card(tree)).toBeUndefined();
    });
  });

  test('Smart warm-up card: each exercise is judged by its own sets', async () => {
    const done = { id: 'g3', exerciseId: 'exG3', workoutId: 'w-w860', setNumber: 1, setType: 'straight', weight: 80, actualReps: 10 };
    const second = mkEntry('exG4');
    second.exercise = { ...second.exercise, name: 'Seated Row', primaryMuscle: 'back' };
    await withMountedLogger('exG3', async ({ tree }) => {
      expect(card(tree)).toBeUndefined();
      await actFlush(() => useAppStore.setState({ currentExerciseIndex: 1 }));
      expect(card(tree).props.accessibilityLabel).toBe('Smart warm-up before Seated Row');
    }, { sets: [done], others: [second] });
  });
});
