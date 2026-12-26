/**
 * Screen mount harness: "Campaign 20 Phase 2: live set prescription resolver wired into ActiveWorkoutScreen".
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
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

// ─── Campaign 20 Phase 2: the live set prescription resolver wired into the
// real logger (docs/live-prescription-campaign-20-2026-08-16/
// CAMPAIGN-20-PHASE-1-DESIGN.md, FOUNDER-RULINGS-2026-08-16.md). Mounted,
// behavioural tests against ActiveWorkoutScreen.js itself - not the pure
// resolver (src/lib/livePrescription.js has its own full suites) - so these
// pin the WIRING: the screen assembling the packet, seeding the real
// editable weight/reps boxes, and re-resolving after each logged set.
// database.js is monkeypatched on the shared module object (the established
// pattern used above by the AnalyticsScreen empty-state test), restored in
// `finally` so no test leaks its history into the next.
describe('Campaign 20 Phase 2: live set prescription resolver wired into ActiveWorkoutScreen', () => {
  async function actFlush(fn) {
    await TestRenderer.act(async () => {
      if (fn) await fn();
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
  }

  // Logger rebuild stages B and C (D220): the entry is the next row's wells
  // and the phone's numeric keyboard with its bar (SetTable, SetRow, KeyboardBar). A well's spoken value is
  // the number it shows; weightInput and repsInput keep their names and
  // return { props: { value } } so the assertions below read as before.
  const host = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];
  const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  function wellValue(tree, field) {
    const well = host(tree, `volyume-well-${field}`);
    if (!well) throw new Error(`no ${field} well on screen`);
    const spoken = well.props.accessibilityValue?.text;
    if (spoken === 'empty' || spoken == null) return '';
    // LOC-863: a well now speaks its unit and whether it is only prescribed ("80 kilograms, prescribed,
    // not logged", F-197), so the value is the number before the unit. What the screen decides is unchanged.
    return String(spoken).split(',')[0].replace(/ (kilograms?|pounds?)$/, '');
  }
  function weightInput(tree) { return { props: { value: wellValue(tree, 'weight') } }; }
  function repsInput(tree) { return { props: { value: wellValue(tree, 'reps') } }; }
  // The open well is a TextInput on the phone's numeric keyboard. Its
  // onChangeText is the screen's handleInputChange; the bar's Next (weight)
  // is the same handler the keyboard's own return key calls. The bar's last
  // action on the next row is Log (D220 addendum 21): it LOGS the set, so
  // typing the reps here only sets the value and leaves the input open; the
  // caller then presses the bar's Log once (typeAndLog) or the row's tick.
  const textInput = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  async function typeOnKeyboard(tree, field, value) {
    const inputId = `volyume-${field}-input`;
    // Weight: press its well. Reps: it is already open after Next, otherwise press its well.
    if (!textInput(tree, inputId)) {
      await actFlush(() => pressable(tree, `volyume-well-${field}`).props.onPress());
    }
    await actFlush(() => textInput(tree, inputId).props.onChangeText(String(value)));
    // Weight: Next moves to reps. Reps: leave the input open and unlogged.
    if (field === 'weight') {
      await actFlush(() => pressable(tree, 'volyume-bar-next').props.onPress());
    }
  }
  async function typeAndLog(tree, weight, reps) {
    await typeOnKeyboard(tree, 'weight', weight);
    await typeOnKeyboard(tree, 'reps', reps);
    // The bar's last action on the next row reads Log and logs the set once.
    await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
  }

  function mkEntry({ exerciseId, repsMin, repsMax, sets = 3 }) {
    return {
      exercise: { id: exerciseId, name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound' },
      routineExercise: { id: `re-${exerciseId}`, recommendedSets: sets, recommendedRepsMin: repsMin, recommendedRepsMax: repsMax },
      sets: [],
    };
  }

  // One comparable history session: 80x12 / 80x10 / 75x10 (positions 1-3),
  // difficulty 2 (effort supports an advance where the band allows one).
  // Band 8-15 keeps position 1's top reps (12) IN band rather than topped,
  // so nextSessionOpeningLoad's ordinary MATCH_LOAD_ADD_REP path is the one
  // under test here (the ADVANCE/DROP paths are the pure resolver suite's
  // job, not this wiring suite's).
  function mockSingleSessionHistory(database, exerciseId) {
    const histSets = [
      { id: 'h1', exerciseId, workoutId: 'histW1', setNumber: 1, setType: 'straight', actualReps: 12, weight: 80, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 15 },
      { id: 'h2', exerciseId, workoutId: 'histW1', setNumber: 2, setType: 'straight', actualReps: 10, weight: 80, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 15 },
      { id: 'h3', exerciseId, workoutId: 'histW1', setNumber: 3, setType: 'straight', actualReps: 10, weight: 75, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 15 },
    ];
    database.getLastNWorkoutSets = async () => [histSets];
    database.getWorkoutById = async (id) => ({ id, startedAt: Date.now() - 3 * 86400000, sessionDifficulty: 2 });
    database.getAllCompletedSetsForExercise = async () => [];
  }

  function mockNoHistory(database) {
    database.getLastNWorkoutSets = async () => [];
    database.getWorkoutById = async () => null;
    database.getAllCompletedSetsForExercise = async () => [];
  }

  function baseState(entry) {
    return {
      user: { id: 'u-c20', isLocal: false },
      session: { user: { id: 'u-c20' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'C', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-c20', userId: 'u-c20', routineId: 'r-c20', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [entry],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    };
  }

  test('(a) first-set seed comes from the resolver, not raw history echo', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockSingleSessionHistory(database, 'exA');
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exA', repsMin: 8, repsMax: 15 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();
      // 80 is the session's top working load, in band (12 < repsMax 15) -
      // MATCH_LOAD_ADD_REP, not a fabricated number and not the raw
      // ordinal echo of whichever set the old getBestAnchorSet preferred.
      expect(weightInput(tree).props.value).toBe('80');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test.each([[18, '103', '100.5'], [20, '102.5', '100']])('(a4) the bar in Settings (%s kg) decides what can be loaded', async (barWeight, step, hold) => {
    const database = require('../lib/database');
    const orig = { ...database };
    const bar = useAppStore.getState().barWeight;
    database.getCurrentMesocycleWeek = async () => null;
    for (const [reps, expected] of [[12, step], [9, hold]]) {
      const at = Date.now() - 3 * 86400000;
      database.getLastNWorkoutSets = async () => [[1, 2, 3].map((n) => ({
        id: `b${n}`, exerciseId: 'exBar', workoutId: 'histBar', setNumber: n, setType: 'straight', actualReps: reps, weight: 100.5, createdAt: at, targetRepsMin: 8, targetRepsMax: 12,
      }))];
      database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
      database.getAllCompletedSetsForExercise = async () => [];
      let tree = null;
      try {
        useAppStore.setState({ ...baseState(mkEntry({ exerciseId: 'exBar', repsMin: 8, repsMax: 12 })), barWeight });
        ({ tree } = await mountScreen(require('../screens/ActiveWorkoutScreen').default));
        expect(weightInput(tree).props.value).toBe(expected);
      } finally {
        unmountTree(tree);
      }
    }
    // 20 kg at the top of the range: the next weight is more than a tenth heavier, so the box asks for two more reps.
    const [was] = await database.getLastNWorkoutSets();
    database.getLastNWorkoutSets = async () => [was.map((s) => ({ ...s, weight: barWeight, actualReps: 12 }))];
    let light = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exBar', repsMin: 8, repsMax: 12 })));
      light = (await mountScreen(require('../screens/ActiveWorkoutScreen').default)).tree;
      expect([weightInput(light).props.value, repsInput(light).props.value]).toEqual([String(barWeight), '14']);
    } finally {
      unmountTree(light);
    }
    Object.assign(database, orig);
    useAppStore.setState({ barWeight: bar });
  });

  // D220 addendum 21: on the next row the bar's last action is Log and logs
  // the set; on a logged row's edit it stays Done.
  test('(c1) tick-all renders once the next row holds loggable numbers and more than one set remains (audit C1)', async () => {
    // tick-all read nextRowShown before it was declared, so ALL never rendered.
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exC1', repsMin: 8, repsMax: 15, sets: 3 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree.root.findAll((n) => n.props?.testID === 'volyume-btn-log-remaining')).toHaveLength(0); // no weight yet
      await typeOnKeyboard(tree, 'weight', 60);
      await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress()); // logs set 1 of 3 at 60 x 8
      // Set 2 of 3 is next, seeded with 60 x 8: two remain, ALL is offered.
      expect(host(tree, 'volyume-btn-log-remaining')).toBeTruthy();
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(r1) re-entering an exercise with a logged set seeds the next set from it, never an empty well (D220 addendum 28, 1)', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    database.createWorkoutSet = jest.fn(async (data) => ({ id: `set-r1-${Date.now()}`, ...data, createdAt: Date.now(), updatedAt: Date.now() }));
    let tree = null;
    try {
      // A ballistic exercise: the resolver's type gate gives it history only
      // (no weight, prefill false) at every position, so without the ruling
      // the re-entry seed is an empty well beside set 1's figure.
      const a = mkEntry({ exerciseId: 'exR1A', repsMin: 8, repsMax: 15 });
      a.exercise = { ...a.exercise, loadCharacter: 'ballistic' };
      const b = mkEntry({ exerciseId: 'exR1B', repsMin: 8, repsMax: 15 });
      useAppStore.setState({ ...baseState(a), workoutExercises: [a, b] });
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      await typeAndLog(tree, 60, 8); // set 1 of A at 60 x 8
      expect((useAppStore.getState().workoutExercises[0].sets || []).length).toBe(1);
      // Away to B and back to A: the seed path runs again for A.
      await actFlush(() => useAppStore.setState({ currentExerciseIndex: 1 }));
      await actFlush();
      await actFlush(() => useAppStore.setState({ currentExerciseIndex: 0 }));
      await actFlush();
      await actFlush();
      expect(wellValue(tree, 'weight')).toBe('60');
      expect(wellValue(tree, 'reps')).toBe('8');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(r2) Add set before the target adds a pending row to this session (D220 addendum 28, 2a)', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exR2', repsMin: 8, repsMax: 15, sets: 3 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(host(tree, 'volyume-pending-row-3')).toBeTruthy();
      expect(host(tree, 'volyume-pending-row-4')).toBeUndefined();
      await actFlush(() => pressable(tree, 'volyume-btn-extra-set').props.onPress());
      expect(host(tree, 'volyume-pending-row-4')).toBeTruthy();
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  // Founder report 2026-10-11 ("Discard changes?" on a box tap): leaving an
  // edit saves it, by a tap on another box or by the keyboard going away;
  // nothing asks (amends D220 addendum 28, 3b).
  test('(r3) opening another well with an unsaved edit saves the edit, asks nothing, and opens the well', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    database.createWorkoutSet = jest.fn(async (data) => ({ id: `set-r3-${Date.now()}`, ...data, createdAt: Date.now(), updatedAt: Date.now() }));
    database.updateWorkoutSet = jest.fn(async () => {});
    const alerts = require('../components/AppAlert');
    const spy = jest.spyOn(alerts, 'appAlert').mockImplementation(() => {});
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exR3', repsMin: 8, repsMax: 15 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      await typeAndLog(tree, 60, 8);
      // Edit the logged row's reps, then tap the next row's weight.
      await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('9'));
      spy.mockClear();
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      expect(spy).not.toHaveBeenCalled();
      expect(database.updateWorkoutSet).toHaveBeenCalledTimes(1);
      expect(database.updateWorkoutSet.mock.calls[0][1]).toEqual(expect.objectContaining({ actualReps: 9 }));
      expect(textInput(tree, 'volyume-weight-input')).toBeTruthy(); // the next row's well opened
      const first = (useAppStore.getState().workoutExercises[0].sets || [])[0];
      expect(first.actualReps ?? first.reps).toBe(9);
    } finally {
      spy.mockRestore();
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(r3b) the keyboard going away with an unsaved edit saves it; with none, the edit closes', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    database.createWorkoutSet = jest.fn(async (data) => ({ id: `set-r3b-${Date.now()}`, ...data, createdAt: Date.now(), updatedAt: Date.now() }));
    database.updateWorkoutSet = jest.fn(async () => {});
    const { Keyboard } = require('react-native');
    // The jest mock of React Native's TextInput has no State statics; on a
    // phone the house TextInput carries React Native's (no field focused once
    // the keyboard has gone).
    const HouseTextInput = require('../components/TextInput').default;
    const origState = HouseTextInput.State;
    HouseTextInput.State = { currentlyFocusedInput: () => null };
    const hides = [];
    const listen = jest.spyOn(Keyboard, 'addListener').mockImplementation((name, fn) => {
      if (name === 'keyboardDidHide') hides.push(fn);
      return { remove: () => {} };
    });
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exR3b', repsMin: 8, repsMax: 15 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      await typeAndLog(tree, 60, 8);
      expect(hides.length).toBeGreaterThan(0);
      const hide = () => hides[hides.length - 1]();
      // An untouched edit closes quietly.
      await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
      await actFlush(() => hide());
      expect(textInput(tree, 'volyume-reps-input')).toBeUndefined();
      expect(database.updateWorkoutSet).not.toHaveBeenCalled();
      // A changed edit is saved.
      await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('11'));
      await actFlush(() => hide());
      expect(database.updateWorkoutSet).toHaveBeenCalledTimes(1);
      expect(database.updateWorkoutSet.mock.calls[0][1]).toEqual(expect.objectContaining({ actualReps: 11 }));
      const first = (useAppStore.getState().workoutExercises[0].sets || [])[0];
      expect(first.actualReps ?? first.reps).toBe(11);
    } finally {
      HouseTextInput.State = origState;
      listen.mockRestore();
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(a3) the first keystroke into a freshly opened well replaces what it held; the second appends (D220 addendum 25)', async () => {
    // On the founder's iPhone selectTextOnFocus did not select the seed under
    // autoFocus, so the phone's keyboard appended the typed digit to it. The
    // screen treats "held value plus one character" on the first change as
    // the one character; later changes pass through, as does a deletion.
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exA3', repsMin: 8, repsMax: 15 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      // Reps: the well opens holding the seed (the band's floor, 8).
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      const held = textInput(tree, 'volyume-reps-input').props.value;
      expect(held).toBe('8');
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText(`${held}1`)); // the phone appended "1"
      expect(textInput(tree, 'volyume-reps-input').props.value).toBe('1');
      await actFlush(() => textInput(tree, 'volyume-reps-input').props.onChangeText('12')); // the second keystroke appends
      expect(textInput(tree, 'volyume-reps-input').props.value).toBe('12');

      // Weight: a typed value, then re-opening the well arms the replace again.
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('60'));
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('60');
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('607'));
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('7');
      // A deletion on the first change passes through unchanged.
      await actFlush(() => pressable(tree, 'volyume-well-reps').props.onPress());
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText(''));
      expect(textInput(tree, 'volyume-weight-input').props.value).toBe('');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(a2) the bar\'s last action is Log on the next row (logs the set once) and Done on a logged row\'s edit', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    database.createWorkoutSet = jest.fn(async (data) => ({ id: `set-a2-${Date.now()}`, ...data, createdAt: Date.now(), updatedAt: Date.now() }));
    const barText = (tree) => host(tree, 'volyume-bar-done')
      .findAll((n) => n.type === 'Text')
      .map((n) => [].concat(n.props.children).join(''))
      .join('');
    const loggedCount = () => (useAppStore.getState().workoutExercises[0].sets || []).length;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exA2', repsMin: 8, repsMax: 15 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      await typeOnKeyboard(tree, 'weight', 60);
      await typeOnKeyboard(tree, 'reps', 10); // reps input open, nothing logged yet
      expect(loggedCount()).toBe(0);
      expect(host(tree, 'volyume-bar-done').props.accessibilityLabel).toBe('Log set');
      expect(barText(tree)).toBe('Log set');
      // No row has a hold (founder, 2026-10-11: "notes popping up the whole
      // time when I don't press the notes button alongside Log"): a row is a
      // plain view, so a tap on its blank space puts the keyboard away. On
      // the set's last box the bar carries Note and OK beside Log set.
      const holds = () => tree.root.findAll((n) => typeof n.type !== 'string' && n.props.delayLongPress && /^volyume-(next-)?set-row/.test(String(n.props.testID)) && !n.props.disabled);
      // RE-PINNED (slice 2, 2026-12-18): a hold on a row now opens its options sheet, so the hold exists, but it is
      // disabled while a well is open: with the keyboard up no hold is live, which is what this pin guards.
      expect(holds()).toHaveLength(0);
      expect(host(tree, 'volyume-bar-ok')).toBeTruthy();
      expect(host(tree, 'volyume-bar-note')).toBeTruthy();

      await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
      expect(loggedCount()).toBe(1); // one more logged row, no second log
      expect(database.createWorkoutSet).toHaveBeenCalledTimes(1);
      expect(textInput(tree, 'volyume-reps-input')).toBeUndefined(); // the input closed
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();

      // RE-PINNED (slice 2, 2026-12-18): with the keyboard away the rows' holds are live (a hold opens the row's options).
      expect(holds().length).toBeGreaterThan(0);

      // OK puts the keyboard away and keeps what was typed, logging nothing.
      await actFlush(() => pressable(tree, 'volyume-well-weight').props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('65'));
      expect(host(tree, 'volyume-bar-note')).toBeUndefined(); // the weight box: Next leads to it
      const { Keyboard } = require('react-native');
      const dismiss = jest.spyOn(Keyboard, 'dismiss');
      await actFlush(() => pressable(tree, 'volyume-bar-ok').props.onPress());
      expect(dismiss).toHaveBeenCalled(); // Android keeps a keyboard its field outlived
      dismiss.mockRestore();
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
      expect(loggedCount()).toBe(1);
      expect(database.createWorkoutSet).toHaveBeenCalledTimes(1);
      expect(host(tree, 'volyume-well-weight').findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('')).toContain('65');

      // Note opens the next set's note, keyboard away, numbers kept, nothing logged.
      await typeOnKeyboard(tree, 'reps', 9);
      await actFlush(() => pressable(tree, 'volyume-bar-note').props.onPress());
      expect(textInput(tree, 'volyume-reps-input')).toBeUndefined();
      expect(tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children).join('') === 'Next set').length).toBeGreaterThan(0);
      expect(loggedCount()).toBe(1);

      // Editing the logged row: the same action reads Done, with no OK.
      await actFlush(() => pressable(tree, 'volyume-well-reps-0').props.onPress());
      expect(host(tree, 'volyume-bar-done').props.accessibilityLabel).toBe('Done');
      expect(barText(tree)).toBe('Done');
      expect(host(tree, 'volyume-bar-ok')).toBeUndefined();
      expect(loggedCount()).toBe(1);
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(b) live re-resolution: log 80x12 then 80x11 -> Set 3 stays 80, never reverts to the old ordinal 75', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockSingleSessionHistory(database, 'exB');
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exB', repsMin: 8, repsMax: 15, sets: 4 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      await typeAndLog(tree, 80, 12);
      await typeAndLog(tree, 80, 11);

      // Set 3's box: the resolver's own current-session HOLD rule (today's
      // demonstrated 80 outranks the single historical ordinal-3 value of
      // 75 - Law B / the brief's core scenario), not carry-forward echo.
      expect(weightInput(tree).props.value).toBe('80');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(c) weaker today: a below-band set drops the load by exactly one increment, honest reps', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    // repsMin 8 (so "6" genuinely misses it) but repsMax 13, one rep above
    // the history's best (12), so position 1's own seed is the ordinary
    // MATCH_LOAD_ADD_REP 80 - not an ADVANCE to 82.5, which would otherwise
    // read the test's own typed "80" as a Law G override and mask the
    // weaker-today drop this test exists to pin.
    const histSets = [
      { id: 'h1', exerciseId: 'exC', workoutId: 'histW2', setNumber: 1, setType: 'straight', actualReps: 12, weight: 80, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 13 },
      { id: 'h2', exerciseId: 'exC', workoutId: 'histW2', setNumber: 2, setType: 'straight', actualReps: 11, weight: 80, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 13 },
      { id: 'h3', exerciseId: 'exC', workoutId: 'histW2', setNumber: 3, setType: 'straight', actualReps: 9, weight: 80, createdAt: Date.now() - 3 * 86400000, targetRepsMin: 8, targetRepsMax: 13 },
    ];
    database.getLastNWorkoutSets = async () => [histSets];
    database.getWorkoutById = async (id) => ({ id, startedAt: Date.now() - 3 * 86400000, sessionDifficulty: 2 });
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exC', repsMin: 8, repsMax: 13, sets: 3 })));
      // Sanity: position 1's own seed is 80 (not an ADVANCE to 82.5), so the
      // deliberate 80 typed below reads as ordinary logging, not an override.
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(weightInput(tree).props.value).toBe('80');

      await typeAndLog(tree, 80, 6); // below repsMin(8) - a genuine miss, not noise

      expect(weightInput(tree).props.value).toBe('77.5'); // one increment down, grid-rounded
      expect(repsInput(tree).props.value).toBe('8');       // honest target: the band minimum
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(d) user override: presented 80, logs 75 instead -> the resolver stops re-suggesting 80', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockSingleSessionHistory(database, 'exD');
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exD', repsMin: 8, repsMax: 15, sets: 4 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      // The presented prescription is 80 (test (a) pins this exact value);
      // deliberately log 75 instead - more than half an increment away.
      expect(weightInput(tree).props.value).toBe('80');
      await typeAndLog(tree, 75, 10);

      // Law G: the resolver stops re-suggesting 80 for the rest of this
      // exercise today and prescribes AT the chosen load instead.
      expect(weightInput(tree).props.value).toBe('75');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(e) overshoot under an active re-entry easing never adds load (Founder Ruling 2)', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      const state = baseState(mkEntry({ exerciseId: 'exE', repsMin: 8, repsMax: 12, sets: 3 }));
      // The athlete's explicit re-entry-ease choice - NOT tier-gated, one
      // downward-only step (sessionAdjustments.getReEntryEaseTweak).
      state.activeWorkout = { ...state.activeWorkout, reEntryEaseApplied: true };
      useAppStore.setState(state);
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      // repsMax(12) + 2 = 14: a genuine overshoot, outside noise.
      await typeAndLog(tree, 80, 14);

      const nextWeight = parseFloat(weightInput(tree).props.value);
      // The ADD path is disabled outright under an active re-entry easing
      // (Founder Ruling 2, ABSOLUTE) - the box must never show 82.5 (one
      // increment up). It may only hold or reduce.
      expect(nextWeight).not.toBe(82.5);
      expect(nextWeight).toBeLessThanOrEqual(80);
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });

  test('(f) common case: no adjustment fires, so the next box equals what was just lifted (carry-forward feel preserved)', async () => {
    const database = require('../lib/database');
    const orig = { ...database };
    mockNoHistory(database);
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(baseState(mkEntry({ exerciseId: 'exF', repsMin: 8, repsMax: 12, sets: 3 })));
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;

      await typeAndLog(tree, 60, 10); // ordinary, in-band, no overshoot or miss

      expect(weightInput(tree).props.value).toBe('60');
      expect(repsInput(tree).props.value).toBe('10');
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  });
});
