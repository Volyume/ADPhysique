/**
 * The logger's "to failure" mark on the real screen (founder ruling, 24 Dec 2026: the mark only, no effort picker).
 *
 * Put on and taken off from the set number's sheet, on the row being entered and on a logged one; the row shows F and is
 * spoken "to failure"; what is stored is a working set with the mark; and the mark never rides on to the next set.
 */
const {
  TestRenderer, useAppStore, mountScreen, unmountTree, preloadScreens,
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
const pressable = (tree, match) => tree.root.findAll((n) => n.props && typeof n.props.onPress === 'function' && match(n.props))[0];
const byId = (id) => (p) => p.testID === id;
const byLabel = (label) => (p) => p.accessibilityLabel === label;
async function press(tree, match) {
  const node = pressable(tree, match);
  expect(node).toBeTruthy();
  await actFlush(() => node.props.onPress({ stopPropagation: () => {} }));
}
const TICK = byId('volyume-setrow-sheet-to-failure');

function state(sets) {
  return {
    user: { id: 'u-tf', isLocal: false },
    session: { user: { id: 'u-tf' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-tf', userId: 'u-tf', routineId: 'r-tf', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [{
      exercise: { id: 'ex-tf', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
      routineExercise: { id: 're-tf', recommendedSets: 5, recommendedRepsMin: 8, recommendedRepsMax: 12, startingWeight: 60 },
      sets,
    }],
    currentExerciseIndex: 0,
    restTimerActive: false,
    accessibility: { reduceMotion: true },
  };
}
const logged = (over = {}) => ({ id: 's1', exerciseId: 'ex-tf', workoutId: 'w-tf', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: null, rpe: null, ...over });

async function withLogger(sets, run) {
  const database = require('../lib/database');
  const orig = { ...database };
  const created = [];
  const updated = [];
  database.createWorkoutSet = jest.fn(async (data) => {
    created.push(data);
    return { id: `new-${created.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
  });
  database.updateWorkoutSet = jest.fn(async (id, fields) => { updated.push([id, fields]); });
  let tree = null;
  try {
    useAppStore.setState(state(sets));
    tree = (await mountScreen(require('../screens/ActiveWorkoutScreen').default)).tree;
    await run({ tree, created, updated });
  } finally {
    unmountTree(tree);
    Object.assign(database, orig);
  }
}
const storeSets = () => useAppStore.getState().workoutExercises[0].sets;

test('marked before it is logged: stored as a working set with the mark, and the next set starts without it', async () => {
  await withLogger([logged()], async ({ tree, created }) => {
    await press(tree, byLabel('Set 2 options'));
    expect(pressable(tree, TICK).props.accessibilityState.checked).toBe(false);
    await press(tree, TICK);
    expect(pressable(tree, byLabel('Set 2 to failure options'))).toBeTruthy();

    await press(tree, byId('volyume-btn-complete-set'));
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ setType: 'straight', amrapReps: 1, failed: false, isAmrap: false, rpe: null, rir: null });
    expect(storeSets().map((s) => s.amrapReps ?? null)).toEqual([null, 1]);

    // the logged row keeps it, the row now being entered does not have it
    expect(pressable(tree, byLabel('Set 2 to failure options'))).toBeTruthy();
    expect(pressable(tree, byLabel('Set 3 options'))).toBeTruthy();
    await press(tree, byId('volyume-btn-complete-set'));
    expect(created).toHaveLength(2);
    expect(created[1].amrapReps ?? null).toBeNull();
  });
});

test('a logged set: the same tap puts the mark on and takes it off, and touches nothing else', async () => {
  await withLogger([logged()], async ({ tree, updated }) => {
    await press(tree, byLabel('Set 1 options'));
    await press(tree, TICK);
    expect(updated).toEqual([['s1', { amrapReps: 1 }]]);
    expect(JSON.stringify(tree.toJSON())).toContain('"F"');
    await press(tree, byLabel('Set 1 to failure options'));
    expect(pressable(tree, TICK).props.accessibilityState.checked).toBe(true);
    await press(tree, TICK);
    expect(updated[1]).toEqual(['s1', { amrapReps: null }]);
    expect(pressable(tree, byLabel('Set 1 options'))).toBeTruthy();
    expect(storeSets()[0]).toMatchObject({ setType: 'straight', weight: 60, actualReps: 10 });
  });
});

test('only a working set is offered it, and changing the type takes it off', async () => {
  await withLogger([logged({ setType: 'dropset' }), logged({ id: 's2', setNumber: 2, amrapReps: 1 })], async ({ tree, updated }) => {
    await press(tree, (p) => /^Drop set · Set \d+ options$/.test(p.accessibilityLabel ?? ''));
    expect(pressable(tree, TICK)).toBeUndefined();
    await press(tree, byLabel('Set 1 to failure options'));
    await press(tree, byId('volyume-setrow-sheet-type-amrap'));
    expect(updated).toHaveLength(1);
    expect(updated[0]).toEqual(['s2', expect.objectContaining({ setType: 'amrap', amrapReps: null })]);
  });
});
