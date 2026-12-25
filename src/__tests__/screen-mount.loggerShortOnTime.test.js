/**
 * "Short on time" in the logger and after it, mounted.
 *   - a shortened workout says so for as long as it is one, and one press puts the full workout back with nothing logged lost;
 *   - "Full workout" and a shortened lift's Add set or Remove set never lead to an offer to change the saved workout, and
 *     the lift is back at the plan's count;
 *   - a lift left out stays left out when it is only opened, and is planned again once a set is logged on it;
 *   - finishing writes down what was left out, once a lift, before the summary opens, and an ordinary workout writes nothing.
 *     A record that could not be stored is written again as the workout closes, and one still lost is reported by count only;
 *   - the summary, live or reopened from history, says it was a choice.
 */
const { TestRenderer, useAppStore, mountScreen, unmountTree, preloadScreens } = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen', 'WorkoutSummaryScreen']);

const set = (ex, n) => ({ id: `${ex}${n}`, exerciseId: ex, workoutId: 'w-short', setNumber: n, setType: 'straight', actualReps: 10, weight: 60, rir: 2 });
const slot = (id, name, sets, extra = {}) => ({
  exercise: { id, name, equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', compoundIsolation: 'compound' },
  routineExercise: { id: `re-${id}`, recommendedSets: 4, recommendedRepsMin: 8, recommendedRepsMax: 10 },
  sets,
  ...extra,
});
const SHORT = [
  slot('exA', 'Barbell Bench Press', [set('exA', 1), set('exA', 2)], { _shortKeep: 2, _shortOf: 4 }),
  slot('exB', 'Cable Fly', [], { _shortKeep: 0, _shortOf: 4, _timeCrunchSkipped: true }),
];
const press = async (tree, match) => {
  const n = tree.root.findAll((x) => x.props && match(x.props) && typeof x.props.onPress === 'function')[0];
  await TestRenderer.act(async () => { n.props.onPress(); for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
};
const chip = (tree) => tree.root.findAll((n) => n.props?.label === 'Shorter workout, tap to expand');

async function inLogger(workoutExercises, fn, { store = () => ({ id: 'ae' }), params } = {}) {
  const database = require('../lib/database');
  const orig = { ...database };
  const events = [];
  database.createAdaptationEvent = async (e) => { events.push(e); return store(events.length); };
  database.getRoutineById = async () => ({ id: 'r-short', userId: 'u-short', name: 'Push' });
  database.getRoutineExercisesWithDetails = async () => workoutExercises.map((e) => ({ exercise: e.exercise, routineExercise: { ...e.routineExercise, exerciseId: e.exercise.id } }));
  useAppStore.setState({
    user: { id: 'u-short', isLocal: false }, session: { user: { id: 'u-short' } }, tier: 'pro', firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-short', userId: 'u-short', routineId: 'r-short', mesocycleWeekId: 'wk1', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(), workoutExercises, currentExerciseIndex: 0, sessionAdjustments: [], restTimerActive: false, accessibility: { reduceMotion: false },
  });
  let tree = null;
  try {
    tree = (await mountScreen(require('../screens/ActiveWorkoutScreen').default, params ? { route: { params, name: 'ActiveWorkout' } } : undefined)).tree;
    await fn(tree, events);
  } finally {
    unmountTree(tree);
    Object.assign(database, orig);
  }
}
const finish = (tree) => press(tree, (p) => p.testID === 'volyume-workout-finish');
const settle = () => TestRenderer.act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
// The workout has closed (the logger is gone) when nothing is offered; the last case shows the sheet is found when it is.
const offered = (tree) => tree.root.findAll((n) => n.type === require('../components/RoutineStructureSheet').default).some((n) => n.props.visible);
const addSet = (tree) => press(tree, (p) => p.testID === 'volyume-btn-extra-set');
const removeSet = async (tree) => {
  const row = tree.root.findAll((n) => typeof n.props?.rowActions?.onDelete === 'function' && n.props.rowActions.deleteLabel === 'Remove set')[0];
  await TestRenderer.act(async () => { row.props.rowActions.onDelete(); });
  await settle();
};
const target = (tree) => tree.root.findAll((n) => Array.isArray(n.props?.items) && typeof n.props?.onJump === 'function')[0].props.items[0].total;
const fullWorkout = async (tree) => {
  await press(tree, (p) => p.label === 'Shorter workout, tap to expand');
  await press(tree, (p) => p.accessibilityLabel === 'Do the full workout instead');
};
const TRIMMED = (n, extra = { _shortKeep: 2, _shortOf: 4 }) => [slot('exA', 'Barbell Bench Press', Array.from({ length: n }, (_, i) => set('exA', i + 1)), extra)];

describe('no change to the saved workout is offered', () => {
  test.each([['Add set', addSet, 3], ['Remove set', removeSet, 1]])('%s while shortened, Full workout, finish', async (_name, change, shown) => {
    await inLogger(TRIMMED(1), async (tree) => {
      expect(target(tree)).toBe(2);
      await change(tree);
      expect(target(tree)).toBe(shown);
      await fullWorkout(tree);
      expect(target(tree)).toBe(4);
      await finish(tree);
      expect(offered(tree)).toBe(false);
    });
  });
  test.each([['Add set', addSet], ['Remove set', removeSet]])('%s while shortened, finished as it is', async (_name, change) => {
    await inLogger(TRIMMED(1), async (tree) => {
      await change(tree);
      await finish(tree);
      expect(offered(tree)).toBe(false);
    });
  });
  test('the same Add set on a lift nobody shortened is offered, so the test can fail', async () => {
    await inLogger(TRIMMED(1, {}), async (tree) => {
      await addSet(tree);
      expect(target(tree)).toBe(5);
      await finish(tree);
      expect(offered(tree)).toBe(true);
    });
  });
});

test('a lift left out stays left out when opened, and is planned again once a set is logged on it', async () => {
  await inLogger(SHORT, async (tree, events) => {
    const jump = tree.root.findAll((n) => typeof n.props?.onJump === 'function')[0].props.onJump;
    const { classifyFinish, shouldConfirmBeforeFinish } = require('../lib/workoutHelpers');
    const left = () => useAppStore.getState().workoutExercises[1]._timeCrunchSkipped;
    await TestRenderer.act(async () => { jump(1); });
    await settle();
    expect(useAppStore.getState().currentExerciseIndex).toBe(1);
    expect(left()).toBe(true);
    expect(classifyFinish(useAppStore.getState().workoutExercises).isEndedEarly).toBe(false);
    expect(shouldConfirmBeforeFinish(useAppStore.getState().workoutExercises)).toBe(false);
    await TestRenderer.act(async () => { useAppStore.getState().addSetToCurrentExercise(set('exB', 1)); });
    await settle();
    expect(left()).toBe(false);
    await TestRenderer.act(async () => { useAppStore.getState().removeSetFromCurrentExercise('exB1'); });
    await settle();
    expect(left()).toBe(true);
    await finish(tree);
    expect(events.map((e) => e.exerciseId)).toContain('exB');
  });
});

test('a record that was not stored is written again as the workout closes, with the same id', async () => {
  const log = jest.spyOn(require('../lib/errorLog'), 'logError');
  try {
    await inLogger(SHORT, async (tree, events) => {
      await finish(tree);
      await settle();
      expect(events.map((e) => e.id)).toEqual(['ae_short_w-short_re-exA', 'ae_short_w-short_re-exB', 'ae_short_w-short_re-exA']);
      expect(log.mock.calls.filter(([scope]) => scope === 'ActiveWorkoutScreen.recordLeftOut')).toEqual([]);
    }, { store: (n) => (n === 1 ? null : { id: 'ae' }) });
    await inLogger(SHORT, async (tree) => {
      await finish(tree);
      await settle();
      const lost = log.mock.calls.filter(([scope]) => scope === 'ActiveWorkoutScreen.recordLeftOut');
      expect(lost.map(([, , context]) => context)).toEqual([{ records: 2 }]);
    }, { store: () => null });
  } finally { log.mockRestore(); }
});

test('the label stays, and Full workout puts every set and lift back', async () => {
  await inLogger(SHORT, async (tree) => {
    expect(chip(tree).length).toBeGreaterThan(0);
    await press(tree, (p) => p.label === 'Shorter workout, tap to expand');
    await press(tree, (p) => p.accessibilityLabel === 'Do the full workout instead');
    const [a, b] = useAppStore.getState().workoutExercises;
    expect(a.sets).toHaveLength(2);
    expect([a._shortKeep, b._shortKeep, b._timeCrunchSkipped]).toEqual([undefined, undefined, undefined]);
    expect(tree.root.findAll((n) => /^Shorter workout, tap/.test(n.props?.label ?? ''))).toHaveLength(0);
  });
});

test('finishing writes down what was left out by choice', async () => {
  await inLogger(SHORT, async (tree, events) => {
    await finish(tree);
    expect(events.filter((e) => e.reasonCode === 'short_on_time').map((e) => [e.exerciseId, e.signals.planned, e.signals.kept, e.signals.workoutId]))
      .toEqual([['exA', 4, 2, 'w-short'], ['exB', 4, 0, 'w-short']]);
  });
});

test('the 15-minute starter workout: its cut sets are recorded as left out by choice, and Full workout gives them back', async () => {
  const day = [slot('exA', 'Barbell Bench Press', []), slot('exB', 'Cable Fly', []), slot('exC', 'Row', []), slot('exD', 'Squat', []), slot('exE', 'Curl', [])];
  const params = { starterSession: true, starterRoutineName: 'Push' };
  await inLogger(day, async (tree, events) => {
    await settle();
    expect(target(tree)).toBe(2);
    await TestRenderer.act(async () => { [1, 2].forEach((n) => useAppStore.getState().addSetToCurrentExercise(set('exA', n))); });
    await settle();
    useAppStore.setState({ workoutExercises: useAppStore.getState().workoutExercises.filter((_, i) => i === 0 || i === 4) });
    await settle();
    await finish(tree);
    expect(events.filter((e) => e.reasonCode === 'short_on_time').map((e) => [e.exerciseId, e.signals.planned, e.signals.kept])).toEqual([['exA', 4, 2], ['exE', 4, 0]]);
  }, { params });
  await inLogger(day, async (tree) => {
    await settle();
    await press(tree, (p) => p.label === 'Starter workout, tap to expand');
    await press(tree, (p) => p.accessibilityLabel === 'Do the full workout instead');
    expect(useAppStore.getState().workoutExercises.map((e) => [e._shortKeep, e._timeCrunchSkipped, e.routineExercise.recommendedSets])).toEqual(day.map(() => [undefined, undefined, 4]));
    expect(target(tree)).toBe(4);
  }, { params });
});

test('an ordinary workout has no label and writes nothing', async () => {
  await inLogger([slot('exA', 'Barbell Bench Press', [set('exA', 1)])], async (tree, events) => {
    expect(chip(tree)).toHaveLength(0);
    await finish(tree);
    expect(events.filter((e) => e.reasonCode === 'short_on_time')).toEqual([]);
  });
});

test.each([[false], [true]])('the summary says it was a choice (reopened from history: %s)', async (readOnly) => {
  const database = require('../lib/database');
  const orig = { ...database };
  const signals = { workoutId: 'w-short', rowId: 'x', planned: 4, kept: 0 };
  database.getAllAdaptationEventsForUser = async () => [{ exerciseId: 'exB', reasonCode: 'short_on_time', signalsJson: JSON.stringify(signals) }];
  useAppStore.setState({ user: { id: 'u-short', isLocal: false } });
  let tree = null;
  try {
    const params = { workoutId: 'w-short', readOnly, startedAt: Date.now(), endedAt: Date.now(), durationMinutes: 30, exerciseCount: 1, setCount: 2, workingSetCount: 2, tonnage: 1200, exerciseNames: ['Barbell Bench Press'], exerciseData: [], detectedPRs: [], sessionAdjustments: [] };
    tree = (await mountScreen(require('../screens/WorkoutSummaryScreen').default, { route: { params, name: 'WorkoutSummary' } })).tree;
    await TestRenderer.act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
    expect(JSON.stringify(tree.toJSON())).toContain('You chose a shorter workout: 1 exercise left out. Nothing here counts as missed.');
  } finally {
    unmountTree(tree);
    Object.assign(database, orig);
  }
});

// The segment bar, and More, "Shorten workout" as the second door to "Short on time" (emulator, 25 Dec 2026).
const segments = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^volyume-segment-\d+$/.test(n.props.testID ?? '')).length;

test('a lift left out is no segment on the progress bar, and is one again after Full workout', async () => {
  await inLogger(SHORT, async (tree) => {
    expect(segments(tree)).toBe(1);
    await fullWorkout(tree);
    expect(segments(tree)).toBe(2);
  });
});

describe('More, "Shorten workout"', () => {
  const lift = (id, name, sets = [], kind = 'compound') => {
    const s = slot(id, name, sets);
    return { ...s, exercise: { ...s.exercise, compoundIsolation: kind } };
  };
  const FIVE = () => [
    lift('exA', 'Barbell Bench Press', [set('exA', 1)]),
    lift('exB', 'Barbell Row'),
    lift('exC', 'Cable Fly', [set('exC', 1), set('exC', 2), set('exC', 3)], 'isolation'),
    lift('exD', 'Curl', [], 'isolation'),
    lift('exE', 'Pushdown', [], 'isolation'),
  ];
  const shorten = async (tree) => {
    const sheets = tree.root.findAll((n) => typeof n.props?.handleTimeCrunch === 'function')[0];
    await TestRenderer.act(async () => { await sheets.props.handleTimeCrunch(); });
    await settle();
  };
  const versions = (tree) => tree.root.findAll((n) => typeof n.type !== 'string' && /^volyume-short-\d+$/.test(n.props?.testID ?? '') && typeof n.props.onPress === 'function');

  test('inside a block it opens the "Short on time" versions; a set already logged is kept, and Full workout restores', async () => {
    await inLogger(FIVE(), async (tree) => {
      // An Add set made before the choice does not survive it.
      await addSet(tree);
      await shorten(tree);
      const offeredVersions = versions(tree);
      expect(offeredVersions.length).toBeGreaterThan(0);
      const smallest = offeredVersions[offeredVersions.length - 1].props.testID;
      await press(tree, (p) => p.testID === smallest);
      const after = useAppStore.getState().workoutExercises;
      // Three sets of the fly are done, so it is never left out or cut below them.
      expect(after[2]._timeCrunchSkipped).toBeFalsy();
      expect(after[2]._shortKeep ?? 4).toBeGreaterThanOrEqual(3);
      const out = after.filter((e) => e._timeCrunchSkipped);
      expect(out.length).toBeGreaterThan(0);
      expect(out.every((e) => e.sets.length === 0)).toBe(true);
      expect(segments(tree)).toBe(5 - out.length);
      expect(target(tree)).toBe(after[0]._shortKeep ?? 4);
      expect(chip(tree).length).toBeGreaterThan(0);
      await fullWorkout(tree);
      expect(segments(tree)).toBe(5);
      await finish(tree);
      expect(offered(tree)).toBe(false);
    });
  });

  test('outside a block it shortens as it always has: no versions, and no "Short on time" marks', async () => {
    await inLogger(FIVE(), async (tree) => {
      await TestRenderer.act(async () => { useAppStore.setState({ activeWorkout: { ...useAppStore.getState().activeWorkout, mesocycleWeekId: null } }); });
      await shorten(tree);
      expect(versions(tree)).toHaveLength(0);
      expect(useAppStore.getState().workoutExercises.every((e) => e._shortKeep === undefined)).toBe(true);
    });
  });
});
