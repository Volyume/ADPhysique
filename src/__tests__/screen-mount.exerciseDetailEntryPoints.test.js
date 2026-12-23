// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Screen mount harness: the card's entry points to the full-screen exercise detail
 * (LOC-970, LOC-960 piece 2, plan D1 and D4, the owner's design page 02).
 *
 * On the REAL ActiveWorkoutScreen with a prior session of 3 x 80 x 10:
 *   - Guide, History and Records are three labelled buttons that each push
 *     WorkoutExerciseDetail for this exercise on that tab; the name tap opens the
 *     Guide; the "More" menu no longer holds Exercise info, Swap, Add set or the
 *     note (they are on the card);
 *   - the strip shows "Best" (the all-time best set, its estimate under it; opens
 *     Records) and "Last session" (that session's best set and its estimate)
 *     with the best set captioned) until a working set is logged today (owner
 *     review on the phone, 19 Dec 2026);
 *   - every Last value (the set you are on and a set still to come) opens the
 *     previous session at the matching working set, and NEVER writes into the set:
 *     the wells and what is logged are unchanged by the tap;
 *   - Notes and Swap exercise are buttons of the header's action bar, and Add set
 *     closes the set table (owner review on the phone, 19 Dec 2026);
 *   - the logger publishes the context the detail screen reads (the weight in the
 *     open set, the set number, the prescribed range) and its one write, applySet,
 *     is what puts a value in the open set.
 * Each is written to fail against the code it replaces (a Last tap applied the
 * set; there was no detail route; the info row and the More menu held the verbs).
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

async function actFlush(fn) {
  await TestRenderer.act(async () => {
    if (fn) await fn();
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const byId = (tree, id) => hosts(tree, (p) => p.testID === id && typeof p.onPress === 'function')[0];
const anyId = (tree, id) => hosts(tree, (p) => p.testID === id)[0];
const inside = (node, pred) => node.findAll((n) => typeof n.type === 'string' && pred(n.props || {}));
const allText = (node, out = []) => {
  if (node == null) return out;
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
  if (Array.isArray(node)) { node.forEach((n) => allText(n, out)); return out; }
  if (node.children) allText(node.children, out);
  return out;
};

async function withLogger(run, { older = [] } = {}) {
  const database = require('../lib/database');
  const orig = { ...database };
  const at = Date.now() - 3 * 86400000;
  const hist = [
    { w: 80, r: 10 }, { w: 82.5, r: 9 }, { w: 85, r: 8 },
  ].map((x, i) => ({
    id: `h${i + 1}`, exerciseId: 'exDetail', workoutId: 'histW1', setNumber: i + 1, setType: 'straight',
    actualReps: x.r, weight: x.w, createdAt: at + i * 1000, targetRepsMin: 8, targetRepsMax: 12,
  }));
  database.getLastNWorkoutSets = async () => [hist];
  database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
  database.getAllCompletedSetsForExercise = async () => [...hist, ...older];
  database.getCurrentMesocycleWeek = async () => null;
  database.getRecordsResets = async () => ({ all: null, byExercise: {} });
  const created = [];
  database.createWorkoutSet = jest.fn(async (data) => {
    created.push(data);
    return { id: `set-ed-${created.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
  });
  const navigation = {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn(),
    addListener: () => () => {}, getParent: () => ({ addListener: () => () => {} }), getState: () => ({ routes: [] }), canGoBack: () => true,
  };
  let tree = null;
  try {
    useAppStore.setState({
      user: { id: 'u-ed', isLocal: false },
      session: { user: { id: 'u-ed' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'D', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-ed', userId: 'u-ed', routineId: 'r-ed', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [{
        exercise: { id: 'exDetail', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
        routineExercise: { id: 're-exDetail', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
        sets: [],
      }],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: true },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    const result = await mountScreen(Screen, { navigation });
    tree = result.tree;
    expect(tree).not.toBeNull();
    await actFlush();
    await run({ tree, navigation, created });
  } finally {
    unmountTree(tree);
    Object.assign(database, orig);
  }
}

describe('the toolbar doors and the plain name', () => {
  // RE-PINNED (owner review on the phone, 19 Dec 2026: "you got rid of history and records", and no duplicated doors):
  // Guide, History and Records are always toolbar cells, the one door each; the strip is read-only and the name is
  // plain text.
  test('Guide, History and Records are toolbar cells that push the exercise detail on their tab; the name is plain text', async () => {
    await withLogger(async ({ tree, navigation }) => {
      await actFlush(() => byId(tree, 'volyume-tool-guide').props.onPress());
      await actFlush(() => byId(tree, 'volyume-tool-history').props.onPress());
      await actFlush(() => byId(tree, 'volyume-tool-records').props.onPress());
      const calls = navigation.navigate.mock.calls.filter((c) => c[0] === 'WorkoutExerciseDetail');
      expect(calls.map((c) => c[1].tab)).toEqual(['guide', 'history', 'records']);
      for (const c of calls) expect(c[1]).toMatchObject({ exerciseId: 'exDetail', exerciseName: 'Bench Press' });
      // The name is not a door: nothing pressable carries it.
      expect(hosts(tree, (p) => /Bench Press\. Exercise guide/.test(p.accessibilityLabel || '') && typeof p.onPress === 'function')).toHaveLength(0);
      expect(inside(anyId(tree, 'volyume-section-name'), (p) => typeof p.onPress === 'function')).toHaveLength(0);
    });
  });

  test('the menu no longer holds Exercise info, Swap, Add set or the note: they are on the card', async () => {
    await withLogger(async ({ tree }) => {
      await actFlush(() => byId(tree, 'volyume-section-more').props.onPress());
      for (const id of ['volyume-menu-info', 'volyume-menu-add-set']) expect(anyId(tree, id)).toBeUndefined();
      // RE-PINNED (owner review on the phone, 19 Dec 2026): Add set closes the table, and Swap exercise and the session note are rows of the open More sheet.
      for (const id of ['volyume-btn-extra-set', 'volyume-tool-notes', 'volyume-menu-swap']) expect(byId(tree, id)).toBeTruthy();
    });
  });
});

describe('the strip: Best and Last session', () => {
  // RE-PINNED (owner review on the phone, 19 Dec 2026): the strip is read-only (History and Records are the toolbar's
  // doors); each cell keeps its spoken label.
  test('shows both, read-only, each with a spoken label', async () => {
    await withLogger(async ({ tree }) => {
      const text = allText(tree.toJSON()).join(' ');
      expect(text).not.toContain('Estimated 1RM');
      expect(allText(anyId(tree, 'volyume-strip-estimate')).join(' ')).toMatch(/^Best /);
      // RE-PINNED (owner review, 19 Dec 2026, "Alignment of best and last session is wrong"): the label is "Last session"
      // (half the panel at 360), and the cell carries its set's estimate as its third line, read by the same builder as
      // the Best cell, so it can never read above Best (Best is read over every session, this one included).
      expect(text).not.toContain('Last workout · best set');
      expect(text).not.toContain('Last session · best set');
      const lastText = allText(anyId(tree, 'volyume-strip-best')).join(' ');
      expect(lastText).toMatch(/^Last workout 85\s?kg\s?×\s?8 Est\. max [\d.]+\s?kg$/);
      const est = (t) => Number((t.match(/Est\. max ([\d.]+)/) || [])[1]);
      expect(est(lastText)).toBeLessThanOrEqual(est(allText(anyId(tree, 'volyume-strip-estimate')).join(' ')));
      for (const id of ['volyume-strip-estimate', 'volyume-strip-best']) {
        const cell = anyId(tree, id);
        expect(cell.props.accessibilityLabel).toBeTruthy();
        expect(typeof cell.props.onPress).not.toBe('function');
        expect(inside(cell, (p) => typeof p.onPress === 'function')).toHaveLength(0);
      }
      expect(anyId(tree, 'volyume-strip-best').props.accessibilityLabel).toMatch(/^Last workout, best set .*\. Est\. max /);
    });
  });
});

describe('R76 (PDF p02): the Best cell shows the estimate Records shows, and the set behind it', () => {
  // An older session holds the heaviest estimate (100 x 5), the last session a lower one (85 x 8). The card used to
  // show the last session's figure under a different label; Records shows the best. Same sets, same builder, one number.
  const olderSession = [{
    id: 'o1', exerciseId: 'exDetail', workoutId: 'histW0', setNumber: 1, setType: 'straight',
    actualReps: 5, weight: 100, createdAt: Date.now() - 30 * 86400000, targetRepsMin: 8, targetRepsMax: 12,
  }];

  test('the card figure equals the best estimated 1RM that Records lists, and the label carries no "last session"', async () => {
    const { buildExerciseHistory } = require('../lib/exerciseHistory');
    const { kg } = require('../lib/format');
    await withLogger(async ({ tree }) => {
      const sets = [
        { id: 'h1', exerciseId: 'exDetail', workoutId: 'histW1', setType: 'straight', actualReps: 10, weight: 80, createdAt: Date.now() - 3 * 86400000 },
        { id: 'h3', exerciseId: 'exDetail', workoutId: 'histW1', setType: 'straight', actualReps: 8, weight: 85, createdAt: Date.now() - 3 * 86400000 + 2000 },
        ...olderSession,
      ];
      const best = buildExerciseHistory({ sets, units: 'kg' }).records.lifetime.bestEstimatedMax;
      const recordsFigure = kg(best.value, { units: 'kg' });
      // RE-PINNED (owner review on the phone, 19 Dec 2026): "Best", the set Records' estimate comes from (the older
      // 100 x 5), with "Est. max" and the SAME figure on the line under it. Same sets, same builder, one number.
      expect(best.weight).toBe(100);
      expect(best.reps).toBe(5);
      // The set is written with thin spaces around the sign; read them as plain spaces here.
      const plain = (t) => t.replace(/[\u00a0\u2009]/g, ' ');
      const stripText = plain(allText(anyId(tree, 'volyume-strip-estimate')).join(' '));
      expect(stripText).toMatch(/^Best 100 kg × 5 /);
      expect(stripText).toContain(`Est. max ${plain(recordsFigure)}`);
      expect(stripText).not.toMatch(/last session|last workout|Estimated 1RM/i);
      expect(stripText).not.toMatch(/last session|Estimated 1RM/i);
      // RE-PINNED (owner review on the phone, 19 Dec 2026): the cell is read-only, so its label no longer says "Open records".
      expect(plain(anyId(tree, 'volyume-strip-estimate').props.accessibilityLabel))
        .toBe(`Best set, 100 kg × 5. Est. max ${plain(recordsFigure)}`);
      // Owner review, 19 Dec 2026 (equal halves, three lines each): "Last session" is that session's best set by
      // estimated max with its estimate, the SAME builder over that session's sets alone, so it reads under Best here.
      const lastBest = buildExerciseHistory({ sets: sets.filter((x) => x.workoutId === 'histW1'), units: 'kg' }).records.lifetime.bestEstimatedMax;
      const lastText = plain(allText(anyId(tree, 'volyume-strip-best')).join(' '));
      expect(lastText).toBe(`Last workout ${lastBest.weight} kg × ${lastBest.reps} Est. max ${plain(kg(lastBest.value, { units: 'kg' }))}`);
      expect(lastBest.value).toBeLessThan(best.value);
    }, { older: olderSession });
  });
});

describe('R76 (PDF p02): the prescription reads "Muscle · Equipment · 3 × 8–12 reps"', () => {
  test('sets and range are joined with a multiplication sign and an en dash', async () => {
    await withLogger(async ({ tree }) => {
      const line = allText(anyId(tree, 'volyume-prescription')).join('');
      // The range is one unbreakable unit (LOC-1100, R68): no-break spaces and a word joiner either side of the dash (LOC-1085).
      expect(line).toMatch(/^Chest · Barbell · 3\u00a0×\u00a08\u2060–\u206012\u00a0reps$/);
      const unit = line.split(' · ')[2];
      expect(unit).not.toContain(' ');
      expect(line).not.toMatch(/sets|8-12/);
    });
  });
});

describe('a Last value opens the previous session and never writes into the set', () => {
  test('the set you are on: the tap navigates to History at set 1 of the last session and the wells are unchanged', async () => {
    await withLogger(async ({ tree, navigation, created }) => {
      const wellsBefore = [anyId(tree, 'volyume-well-weight'), anyId(tree, 'volyume-well-reps')].map((n) => JSON.stringify(allText(n)));
      const last = byId(tree, 'volyume-last-cell');
      expect(last).toBeTruthy();
      expect(last.props.accessibilityLabel).toBe('Open last workout');
      await actFlush(() => last.props.onPress());
      expect(navigation.navigate).toHaveBeenLastCalledWith('WorkoutExerciseDetail', expect.objectContaining({
        tab: 'history', focus: { session: 'histW1', workingIndex: 0, warmupIndex: null, carried: false, source: 'last' },
      }));
      const wellsAfter = [anyId(tree, 'volyume-well-weight'), anyId(tree, 'volyume-well-reps')].map((n) => JSON.stringify(allText(n)));
      expect(wellsAfter).toEqual(wellsBefore);
      expect(created).toHaveLength(0);
    });
  });

  test('a set still to come opens the session at its own working set', async () => {
    await withLogger(async ({ tree, navigation }) => {
      const pending = byId(tree, 'volyume-pending-row-3') || hosts(tree, (p) => p.testID === 'volyume-pending-row-3')[0];
      expect(pending).toBeTruthy();
      const lastCells = hosts(tree, (p) => p.accessibilityLabel === 'Open last workout' && typeof p.onPress === 'function');
      // The next row's cell plus the pending rows' cells: each its own working index.
      expect(lastCells.length).toBeGreaterThanOrEqual(3);
      await actFlush(() => lastCells[lastCells.length - 1].props.onPress());
      const focus = navigation.navigate.mock.calls.filter((c) => c[0] === 'WorkoutExerciseDetail').pop()[1].focus;
      // LOC-1100 (defect 14): the exact session (its workout id), the cell's own set, not carried.
      expect(focus).toEqual({ session: 'histW1', workingIndex: 2, warmupIndex: null, carried: false, source: 'last' });
    });
  });
});

describe('what the logger publishes for the detail screen, and its one write', () => {
  test('the context carries the open set, its number, the prescribed range, and applySet is the only writer', async () => {
    const { getWorkoutDetailContext } = require('../lib/workoutDetailBridge');
    await withLogger(async ({ tree }) => {
      const ctx = getWorkoutDetailContext();
      expect(ctx).toBeTruthy();
      expect(ctx.exercise.id).toBe('exDetail');
      expect(ctx.setNumber).toBe(1);
      expect(ctx.setTableKind).toBe('weight_reps');
      expect(ctx.prescribedBand).toMatchObject({ min: 8, max: 12 });
      await actFlush(() => ctx.applySet({ weight: 85, reps: 8 }));
      const weightWell = allText(anyId(tree, 'volyume-well-weight')).join('');
      expect(weightWell).toContain('85');
    });
    // Unmounting the logger clears it: a stale context never outlives the workout screen.
    expect(getWorkoutDetailContext()).toBeNull();
  });
});

// LOC-960 D4, ruled onto the PR set table's marked row (LOC-1070): the "Personal best" marker is the tap that opens
// Records with the record just earned highlighted and named. A real heavier set is typed and logged through the
// screen's own keyboard and Log set control. Fails on 04b3ee1e3, where nothing passed focus.record.
describe('the Personal best row opens Records at the record just earned', () => {
  const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const textInput = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  async function type(tree, field, value) {
    const inputId = `volyume-${field}-input`;
    if (!textInput(tree, inputId)) await actFlush(() => pressable(tree, `volyume-well-${field}`).props.onPress());
    await actFlush(() => textInput(tree, inputId).props.onChangeText(String(value)));
    if (field === 'weight') await actFlush(() => pressable(tree, 'volyume-bar-next').props.onPress());
  }

  test('a heavier set than any before marks its row, whose tap pushes Records with that record', async () => {
    await withLogger(async ({ tree, navigation }) => {
      await type(tree, 'weight', 95);
      await type(tree, 'reps', 5);
      await actFlush(() => pressable(tree, 'volyume-btn-complete-set').props.onPress());
      const open = byId(tree, 'volyume-record-flag');
      expect(open).toBeTruthy();
      expect(open.props.accessibilityRole).toBe('button');
      expect(open.props.accessibilityLabel).toMatch(/personal best, open records/i);
      await actFlush(() => open.props.onPress());
      const call = navigation.navigate.mock.calls.filter((c) => c[0] === 'WorkoutExerciseDetail').pop();
      expect(call[1]).toEqual(expect.objectContaining({ tab: 'records', exerciseId: 'exDetail' }));
      expect(call[1].focus.record).toEqual(expect.objectContaining({ type: '1rm_estimate', weight: 95, reps: 5, units: 'kg' }));
    });
  });
});
