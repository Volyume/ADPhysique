/**
 * Screen mount harness: "D219 learner data path: the logger records whether an entry was typed or kept".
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

// ─── D219 learner data path (lane LR2, 2026-10-05) ───────────────────────────
//
// register D219, "Founder answers on the learner design, 2026-10-05";
// docs/audit/plan-builder-science-2026-10-04/05-LEARNER-RECON.md candidate C;
// cloud counterpart supabase/migrate_189_workout_sets_entry_typed.sql (WRITTEN,
// NOT APPLIED). The real ActiveWorkoutScreen is mounted, the real "Log set"
// control is pressed, and what reaches createWorkoutSet is captured: the
// logger records, as one extra fact, whether the entry was typed or changed by
// the person (1) or kept exactly as the screen filled it in (0). It changes
// nothing about the weight and reps that are saved. Self-contained helpers
// (the deliberate small duplication the blocks above make).
describe('D219 learner data path: the logger records whether an entry was typed or kept', () => {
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
  function logButton(tree) { return pressable(tree, 'volyume-btn-complete-set'); }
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

  function mkEntry({ exerciseId, repsMin = 8, repsMax = 15, sets = 4 }) {
    return {
      exercise: { id: exerciseId, name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound' },
      routineExercise: { id: `re-${exerciseId}`, recommendedSets: sets, recommendedRepsMin: repsMin, recommendedRepsMax: repsMax },
      sets: [],
    };
  }

  // One comparable history session (80x12 / 80x10 / 75x10) so the first box is
  // filled in by the resolver (80), exactly as the Campaign 20 block above.
  function mockHistory(database, exerciseId) {
    const at = Date.now() - 3 * 86400000;
    const histSets = [
      { id: 'h1', exerciseId, workoutId: 'histW1', setNumber: 1, setType: 'straight', actualReps: 12, weight: 80, createdAt: at, targetRepsMin: 8, targetRepsMax: 15 },
      { id: 'h2', exerciseId, workoutId: 'histW1', setNumber: 2, setType: 'straight', actualReps: 10, weight: 80, createdAt: at, targetRepsMin: 8, targetRepsMax: 15 },
      { id: 'h3', exerciseId, workoutId: 'histW1', setNumber: 3, setType: 'straight', actualReps: 10, weight: 75, createdAt: at, targetRepsMin: 8, targetRepsMax: 15 },
    ];
    database.getLastNWorkoutSets = async () => [histSets];
    database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    return histSets;
  }

  // Replace the writer with a recorder: what the screen hands to the database
  // layer is exactly what is captured.
  function recordWrites(database) {
    const calls = [];
    database.createWorkoutSet = jest.fn(async (data) => {
      calls.push(data);
      return { id: `set-d219-${calls.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
    });
    return calls;
  }

  function baseState(entry) {
    return {
      user: { id: 'u-d219', isLocal: false },
      session: { user: { id: 'u-d219' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'C', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-d219', userId: 'u-d219', routineId: 'r-d219', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [entry],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    };
  }

  async function withMountedLogger(exerciseId, run, { allTime = false, history = true, entries = null, last = null, state = {} } = {}) {
    const database = require('../lib/database');
    const orig = { ...database };
    const histSets = mockHistory(database, exerciseId);
    if (!history) database.getLastNWorkoutSets = async () => [];
    // The record check reads every completed set of the exercise; with it a set above 80 x 12 is a record.
    if (allTime) database.getAllCompletedSetsForExercise = async () => histSets;
    if (last) {
      const at = Date.now() - 3 * 86400000;
      const rows = last.map(([weight, actualReps], i) => ({
        id: `l${i}`, exerciseId, workoutId: 'histW1', setNumber: i + 1, setType: 'straight', actualReps, weight, createdAt: at,
      }));
      database.getLastNWorkoutSets = async () => [rows];
    }
    database.updateWorkout = jest.fn(async () => ({}));
    const calls = recordWrites(database);
    let tree = null;
    try {
      useAppStore.setState({ ...baseState(mkEntry({ exerciseId })), ...(entries ? { workoutExercises: entries } : {}), ...state });
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      const result = await mountScreen(Screen);
      tree = result.tree;
      expect(tree).not.toBeNull();
      await run({ tree, calls, database });
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  }

  const tapLog = (tree) => actFlush(() => logButton(tree).props.onPress());
  const typeWeight = (tree, value) => typeOnKeyboard(tree, 'weight', value);
  const typeReps = (tree, value) => typeOnKeyboard(tree, 'reps', value);

  test('a set logged with the boxes exactly as the screen filled them in stores 0, and saves the same weight and reps', async () => {
    await withMountedLogger('exET1', async ({ tree, calls }) => {
      expect(weightInput(tree).props.value).toBe('80'); // filled in by the resolver
      const filledReps = Number(repsInput(tree).props.value);
      expect(filledReps).toBeGreaterThan(0);

      // Owner order 19 Dec 2026 (one-tap logging; reverses the LOC-860 F-180 confirming first tap): Done on a row still
      // showing the suggested numbers logs them at once, no typing and no second tap, still marked as not typed (0).
      await tapLog(tree);

      expect(calls).toHaveLength(1);
      expect(calls[0].entryTyped).toBe(0);
      expect(calls[0].weight).toBe(80);
      expect(calls[0].actualReps).toBe(filledReps);
    });
  });

  test('a tick with no weight says so, and OK opens and focuses that set\'s weight box', async () => {
    const appAlertModule = require('../components/AppAlert');
    const alert = jest.spyOn(appAlertModule, 'appAlert').mockImplementation(() => {});
    // The mounted tree has no native nodes, so the weight box's ref is given a focus spy here.
    const focus = jest.fn();
    const create = TestRenderer.create;
    const nodes = jest.spyOn(TestRenderer, 'create').mockImplementation((element) => create(element, {
      createNodeMock: (el) => (el.props.testID === 'volyume-weight-input' ? { focus } : null),
    }));
    try {
      await withMountedLogger('exET0', async ({ tree, calls }) => {
        await tapLog(tree);
        expect(calls).toHaveLength(0);
        const [title, , buttons] = alert.mock.calls[alert.mock.calls.length - 1];
        expect(title).toBe('Weight needed');
        expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
        await actFlush(() => buttons[0].onPress());
        expect(focus).toHaveBeenCalled();
      }, { history: false });
    } finally {
      alert.mockRestore();
      nodes.mockRestore();
    }
  });

  test('a weight the person typed stores 1', async () => {
    await withMountedLogger('exET2', async ({ tree, calls }) => {
      await typeWeight(tree, 82.5);
      await tapLog(tree);

      expect(calls).toHaveLength(1);
      expect(calls[0].entryTyped).toBe(1);
      expect(calls[0].weight).toBe(82.5);
    });
  });

  test('a rep count the person changed stores 1, whatever the weight', async () => {
    await withMountedLogger('exET3', async ({ tree, calls }) => {
      const filledReps = Number(repsInput(tree).props.value);
      await typeReps(tree, filledReps + 1);
      await tapLog(tree);

      expect(calls).toHaveLength(1);
      expect(calls[0].entryTyped).toBe(1);
      expect(calls[0].weight).toBe(80);
      expect(calls[0].actualReps).toBe(filledReps + 1);
    });
  });

  test('the same weight typed over the fill is not a change: it stores 0, as the unsaved-work check would read it', async () => {
    await withMountedLogger('exET4', async ({ tree, calls }) => {
      await typeWeight(tree, 80);
      await tapLog(tree);

      expect(calls).toHaveLength(1);
      expect(calls[0].entryTyped).toBe(0);
    });
  });

  test('the next set is filled in from the one just logged: kept stays 0, a change is 1, per set', async () => {
    await withMountedLogger('exET5', async ({ tree, calls }) => {
      await typeWeight(tree, 82.5);
      await tapLog(tree); // set 1: typed
      expect(weightInput(tree).props.value).toBe('82.5'); // the screen carries it into the next box

      await tapLog(tree); // set 2: nothing touched, the fill kept
      expect(weightInput(tree).props.value).toBe('82.5');

      await typeWeight(tree, 85);
      await tapLog(tree); // set 3: typed again

      expect(calls.map((c) => c.entryTyped)).toEqual([1, 0, 1]);
      expect(calls.map((c) => c.weight)).toEqual([82.5, 82.5, 85]);
    });
  });

  // LOC-863 (review of piece 6) and LOC-1016 (L2): the personal-best state rendered from the REAL flow, not a
  // seeded one. A set heavier than anything on record is logged through the screen: the set's row carries the amber
  // dot and the words "Personal best", and that is all the table says. The approved frame draws no record line
  // under the table (no "New heaviest weight" / "Most reps at" words); the offer's words live on the exercise menu's Film row.
  const collect = (node, out = []) => {
    if (node == null) return out;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
    if (Array.isArray(node)) { node.forEach((n) => collect(n, out)); return out; }
    if (node.children) collect(node.children, out);
    return out;
  };
  const screenText = (tree) => collect(tree.toJSON()).join('  ').replace(/\u00a0/g, ' ');
  const hostsWith = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

  // RE-PINNED (owner review on the phone, 19 Dec 2026): at normal text the row's marker is "PB" in its Last column, spoken
  // as a personal best; nothing else is drawn for it.
  test('a set that beats the record: the row says "PB" (a personal best) and nothing is drawn under the table for it', async () => {
    await withMountedLogger('exET6', async ({ tree }) => {
      await typeWeight(tree, 90);
      await tapLog(tree);
      expect(hostsWith(tree, 'volyume-record-flag').length).toBeGreaterThan(0);
      expect(screenText(tree)).toMatch(/\bPB\b/);
      expect(hostsWith(tree, 'volyume-record-flag').some((n) => /personal best/.test(String(n.props.accessibilityLabel)))).toBe(true);
      expect(hostsWith(tree, 'volyume-record-line')).toHaveLength(0);
      expect(screenText(tree)).not.toMatch(/New (heaviest weight|estimated max)|Most reps at/);
      // RE-POINTED (LOC-970, plan D4, the owner's design page 02): the card's strip names the LAST SESSION's best set
      // ("Last session · best set 80 kg × 12" from the seeded history) and opens that session; today's new best is
      // carried by the Personal best row, which opens Records.
      // RE-POINTED again (owner review on the phone, 19 Dec 2026): once a working set is logged today the right cell is
      // "Today", this session's best set with its estimate against the best before today in words, so the set that beat
      // the record reads "new best" there too; the left cell is "Best", the all-time best by estimated max (now today's).
      expect(screenText(tree)).toMatch(/Today · new best\s+90\s*kg\s*\u00D7\s*\d+\s+Est\. max [\d.]+\s*kg/);
      expect(screenText(tree)).toMatch(/Best\s+90\s*kg\s*\u00D7\s*\d+\s+Est\. max [\d.]+\s*kg/);
      // The label is "Last session" now (owner review, 19 Dec 2026: equal halves); the cell is gone once Today is there.
      expect(screenText(tree)).not.toMatch(/Last session/);
      expect(hostsWith(tree, 'volyume-strip-best')).toHaveLength(0);
      expect(screenText(tree)).not.toMatch(/would be a new PR/);
    }, { allTime: true });
  });

  // LOC-1016 (L2): three logged sets all stay on the page. Production folded them behind "2 earlier sets
  // logged" and drew a "Most reps at ..." line under the table; the approved frame keeps every row.
  test('three logged sets: every row is drawn, no fold line, no record line under the table', async () => {
    await withMountedLogger('exET7', async ({ tree, calls }) => {
      await typeWeight(tree, 90);
      await tapLog(tree); // set 1: a record
      await tapLog(tree); // set 2
      await tapLog(tree); // set 3
      expect(calls).toHaveLength(3);
      for (const i of [0, 1, 2]) expect(hostsWith(tree, `volyume-set-row-${i}`).length).toBeGreaterThan(0);
      expect(screenText(tree)).not.toMatch(/earlier sets? logged/i);
      expect(tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /earlier logged sets?/i.test(n.props.accessibilityLabel))).toHaveLength(0);
      expect(hostsWith(tree, 'volyume-record-line')).toHaveLength(0);
      expect(screenText(tree)).not.toMatch(/Most reps at|New heaviest weight|New estimated max/);
      expect(hostsWith(tree, 'volyume-record-flag').length).toBeGreaterThan(0);
    }, { allTime: true });
  });

  // ── How a set is logged, against the rival apps (25 Dec 2026) ─────────────────────────────────────────────────────────
  // Each test fails on the logger before it.
  const added = (id, over = {}) => ({ exercise: { ...mkEntry({ exerciseId: id }).exercise, equipmentCategory: 'barbell', compoundIsolation: 'compound', ...over }, routineExercise: null, sets: [], _userAdded: true });
  const LAST = [[80, 12], [85, 9], [77.5, 10], [70, 15]];

  test('an added exercise brings back every set of last workout, each logged as it stands with one tick', async () => {
    await withMountedLogger('exAD1', async ({ tree, calls }) => {
      expect(hostsWith(tree, 'volyume-pending-row-4').length).toBeGreaterThan(0);
      expect(hostsWith(tree, 'volyume-pending-row-5')).toHaveLength(0);
      for (let i = 0; i < 4; i += 1) await tapLog(tree); // eslint-disable-line no-await-in-loop
      expect(calls.map((c) => [c.weight, c.actualReps])).toEqual(LAST);
      expect(calls.map((c) => c.entryTyped)).toEqual([0, 0, 0, 0]);
    }, { entries: [added('exAD1')], last: LAST });
  });

  test('on an added exercise, a weight of the person\'s own is what the next set goes on from', async () => {
    await withMountedLogger('exAD2', async ({ tree, calls }) => {
      await typeWeight(tree, 90);
      await tapLog(tree);
      expect(calls[0].weight).toBe(90);
      expect(wellValue(tree, 'weight')).toBe('90');
    }, { entries: [added('exAD2')], last: LAST });
  });

  test('a planned exercise keeps the plan\'s sets and the coach\'s numbers, whatever last workout held', async () => {
    await withMountedLogger('exAD3', async ({ tree }) => {
      expect(hostsWith(tree, 'volyume-pending-row-3').length).toBeGreaterThan(0);
      expect(hostsWith(tree, 'volyume-pending-row-4')).toHaveLength(0);
    }, { entries: [mkEntry({ exerciseId: 'exAD3', sets: 3 })], last: LAST });
  });

  test('an added exercise rests for its type; a planned one is unchanged; a default set in Settings wins', async () => {
    const restAfter = async (id, entry, state = {}) => {
      let seconds = null;
      await withMountedLogger(id, async ({ tree }) => {
        await tapLog(tree);
        await actFlush(() => new Promise((r) => setTimeout(r, 40)));
        const s = useAppStore.getState();
        expect(s.restTimerActive).toBe(true);
        seconds = s.restTimerDuration;
      }, { entries: [entry], last: LAST, state });
      return seconds;
    };
    const { restForAdded } = require('../lib/exercise/swapCarry');
    const big = restForAdded(added('exRS1'));
    expect(big).toBeGreaterThan(90);
    expect(await restAfter('exRS1', added('exRS1'))).toBe(big);
    expect(await restAfter('exRS2', mkEntry({ exerciseId: 'exRS2' }))).toBe(90);
    expect(await restAfter('exRS3', { ...added('exRS3'), _restSeconds: 45 })).toBe(45);
  });

  test('a rest the person sets on an added exercise is used, and still there when the logger is opened again', async () => {
    const setRest = async (tree) => {
      await actFlush(() => pressable(tree, 'volyume-rest-length').props.onPress());
      const sheet = tree.root.findAll((n) => typeof n.props?.onSave === 'function' && n.props.visible === true)[0];
      await actFlush(() => sheet.props.onSave(45));
      await actFlush(() => sheet.props.onClose());
    };
    await withMountedLogger('exRP1', async ({ tree }) => {
      await setRest(tree);
      const again = (await mountScreen(require('../screens/ActiveWorkoutScreen').default)).tree;
      try {
        await tapLog(again);
        await actFlush(() => new Promise((r) => setTimeout(r, 40)));
        expect(useAppStore.getState().restTimerDuration).toBe(45);
      } finally { unmountTree(again); }
    }, { entries: [added('exRP1')], last: LAST });
  });

  test('ticking one half of a superset makes the partner\'s row the live one, and the keyboard stays down (founder, 2026-07-13)', async () => {
    const pair = ['exSS1', 'exSS2'].map((id) => ({ ...mkEntry({ exerciseId: id }), supersetGroupId: 'g1' }));
    await withMountedLogger('exSS1', async ({ tree }) => {
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
      await tapLog(tree);
      await actFlush();
      expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      const row = tree.root.findAll((n) => n.props?.testID === 'volyume-next-set-row')[0];
      // founder ruling 24 Dec 2026: the tick box alone marks the current set
      const { StyleSheet } = require('react-native');
      const { redesignTokens } = require('../styles/theme');
      const litBox = row.findAll((n) => typeof n.type === 'string'
        && StyleSheet.flatten(n.props.style)?.borderColor === redesignTokens.color.amberGraphic);
      expect(litBox.length).toBeGreaterThan(0);
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
    }, { entries: pair });
  });

  test('numbers typed that would be a record carry the mark before the tick; the suggestion never does', async () => {
    await withMountedLogger('exRH1', async ({ tree }) => {
      expect(hostsWith(tree, 'volyume-record-ahead')).toHaveLength(0);
      await typeWeight(tree, 100);
      await actFlush();
      expect(hostsWith(tree, 'volyume-record-ahead').length).toBeGreaterThan(0);
      await typeReps(tree, 1);
      await typeWeight(tree, 40);
      expect(hostsWith(tree, 'volyume-record-ahead')).toHaveLength(0);
    }, { allTime: true });
  });

  test('a weight the plates cannot make offers the one they can, and one tap uses it', async () => {
    await withMountedLogger('exPL1', async ({ tree, calls }) => {
      await typeWeight(tree, 61);
      // One quiet line says what a barbell's figure counts.
      expect(hostsWith(tree, 'volyume-load-note').length).toBeGreaterThan(0);
      expect(screenText(tree)).toContain('Bar plus plates');
      const use = pressable(tree, 'volyume-plate-use');
      expect(use).toBeTruthy();
      await actFlush(() => use.props.onPress());
      await tapLog(tree);
      expect(calls[0].weight).toBe(60);
    });
  });

  test('the workout\'s clock starts at its first logged set, in the store and the stored workout, and never moves again', async () => {
    const opened = Date.now() - 20 * 60000;
    await withMountedLogger('exCL1', async ({ tree, database }) => {
      const timers = () => tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'timer');
      const before = timers().length;
      await tapLog(tree);
      const at = useAppStore.getState().workoutStartTime;
      expect(at).toBeGreaterThan(opened + 19 * 60000);
      expect(useAppStore.getState().activeWorkout.startedAt).toBe(at);
      expect(database.updateWorkout).toHaveBeenCalledWith('w-d219', { startedAt: at });
      expect(timers().length).toBeGreaterThan(before);
      // The open exercise's segment fills with its first set.
      expect(host(tree, 'volyume-segment-fill-0')).toBeTruthy();
      await tapLog(tree);
      expect(useAppStore.getState().workoutStartTime).toBe(at);
      // What the finish stores is counted from there too, not from twenty minutes before.
      database.getWorkoutSetsForWorkout = async () => useAppStore.getState().workoutExercises[0].sets;
      const alert = jest.spyOn(require('../components/AppAlert'), 'appAlert').mockImplementation((_t, _m, buttons) => { buttons?.[buttons.length - 1]?.onPress?.(); });
      try {
        await actFlush(() => pressable(tree, 'volyume-workout-finish').props.onPress());
        for (let i = 0; i < 5; i += 1) await actFlush(); // eslint-disable-line no-await-in-loop
      } finally { alert.mockRestore(); }
      const finish = database.updateWorkout.mock.calls.map((c) => c[1]).find((d) => d.isCompleted);
      expect(finish.durationMinutes).toBeLessThan(2);
    }, { state: { workoutStartTime: opened, activeWorkout: { id: 'w-d219', userId: 'u-d219', routineId: 'r-d219', startedAt: opened, isCompleted: false } } });
  });

  test('a correction left open is saved by ticking the next set: the corrected set first, then the new one', async () => {
    await withMountedLogger('exED1', async ({ tree, calls, database }) => {
      const order = [];
      database.updateWorkoutSet = jest.fn(async (id, data) => { order.push(['edit', data.weight]); return { id, ...data }; });
      await tapLog(tree);
      const well = tree.root.findAll((n) => typeof n.props?.onPress === 'function' && /^Set 1 weight/.test(String(n.props.accessibilityLabel ?? n.props.label)))[0];
      expect(well).toBeTruthy();
      await actFlush(() => well.props.onPress());
      await actFlush(() => textInput(tree, 'volyume-weight-input').props.onChangeText('82.5'));
      // Two taps in one burst are still one correction and one new set.
      const tick = logButton(tree).props.onPress;
      await actFlush(() => { tick(); tick(); });
      await actFlush();
      expect(order).toEqual([['edit', 82.5]]);
      expect(calls).toHaveLength(2);
      expect(useAppStore.getState().workoutExercises[0].sets.map((s) => s.weight)[0]).toBe(82.5);
    });
  });

  test('logged from the keyboard, Skip rest goes on to the next weight box; ticked as it stood, it only ends the rest', async () => {
    const skip = async (tree) => {
      await actFlush(() => new Promise((r) => setTimeout(r, 40)));
      await actFlush(() => pressable(tree, 'volyume-rest-skip').props.onPress());
    };
    await withMountedLogger('exSK1', async ({ tree, calls }) => {
      await typeWeight(tree, 82.5);
      await actFlush(() => pressable(tree, 'volyume-bar-done').props.onPress());
      expect(calls).toHaveLength(1);
      await skip(tree);
      expect(useAppStore.getState().restTimerActive).toBe(false);
      expect(textInput(tree, 'volyume-weight-input')).toBeTruthy();
      // The next one is ticked as it stands: Skip leaves the keyboard down.
      await actFlush(() => pressable(tree, 'volyume-bar-ok').props.onPress());
      await tapLog(tree);
      expect(calls).toHaveLength(2);
      await skip(tree);
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
    });
    await withMountedLogger('exSK2', async ({ tree }) => {
      await tapLog(tree);
      await skip(tree);
      expect(textInput(tree, 'volyume-weight-input')).toBeUndefined();
    });
  });

  test('logging a set never rebuilds the exercise\'s whole record history, so the next tick is not held up by it', async () => {
    const history = require('../lib/exerciseHistory');
    const real = history.buildExerciseHistory;
    await withMountedLogger('exSP1', async ({ tree }) => {
      const spy = jest.fn(real);
      history.buildExerciseHistory = spy;
      try {
        await tapLog(tree);
        await tapLog(tree);
        // Today's few sets are read again for the Today figure; the past (h1 to h3) is not.
        expect(spy.mock.calls.filter(([a]) => a.sets.some((s) => /^h\d/.test(String(s.id))))).toHaveLength(0);
      } finally { history.buildExerciseHistory = real; }
    }, { allTime: true });
  });
});
