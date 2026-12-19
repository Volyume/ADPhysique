/**
 * Screen mount harness: LOC-1120 (rows R69, R111, R116 of the owner's brief).
 *
 * The real ActiveWorkoutScreen is mounted (shared helpers: screenMountHarness.js).
 *  - R116 (D3): once a warm-up ramp is lined up, "Skip warm-ups" is a real control. It drops the
 *    whole ramp and hands the working entry back as it was, and nothing is logged.
 *  - R111 (D4): "Log remaining sets" names the exact numbers it will save before it saves them, and
 *    every remaining set is saved at those numbers (a pending row shows a rep range, a saved set is
 *    one number the person was shown).
 *  - R69 (D1): a saved note is drawn under the table as the approved frame's compact panel.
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
const host = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];
const pressable = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
// RE-POINTED (owner review on the phone, 19 Dec 2026): the warm-up actions are the first rows of the More sheet (the
// header is a four-cell toolbar); a test opens More, the toolbar's last cell, to reach them. A row closes the sheet.
const openMore = (tree) => actFlush(() => pressable(tree, 'volyume-section-more').props.onPress());
const closeMore = (tree) => actFlush(() => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && typeof n.props.onClose === 'function')[0].props.onClose());
const pressableByLabel = (tree, test) => tree.root.findAll(
  (n) => n.props && typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && test(n.props.accessibilityLabel),
)[0];
function wellValue(tree, field) {
  const well = host(tree, `volyume-well-${field}`);
  if (!well) throw new Error(`no ${field} well on screen`);
  const spoken = well.props.accessibilityValue?.text;
  if (spoken === 'empty' || spoken == null) return '';
  return String(spoken).split(',')[0].replace(/ (kilograms?|pounds?)$/, '');
}
const tapLog = (tree) => actFlush(() => pressable(tree, 'volyume-btn-complete-set').props.onPress());

function mkEntry(exerciseId, exerciseType = 'weight_reps') {
  return {
    exercise: { id: exerciseId, name: 'Bench Press', equipment: 'Machine', primaryMuscle: 'chest', exerciseType, exerciseCategory: exerciseType === 'weight_reps' ? 'compound' : 'isolation', compoundIsolation: exerciseType === 'weight_reps' ? 'compound' : 'isolation' },
    routineExercise: { id: `re-${exerciseId}`, recommendedSets: 4, recommendedRepsMin: 8, recommendedRepsMax: 12 },
    sets: [],
  };
}

async function withMountedLogger(exerciseId, run, opts = {}) {
  const database = require('../lib/database');
  const orig = { ...database };
  const at = Date.now() - 3 * 86400000;
  const mkHist = (shift) => [1, 2, 3, 4].map((n) => ({ id: `h${shift}-${n}`, exerciseId, workoutId: `histW${shift}`, setNumber: n, setType: 'straight', actualReps: opts.histReps ?? (n === 2 ? 9 : 10), weight: opts.histWeights ? opts.histWeights[n - 1] : 80, createdAt: at - (shift - 1) * 7 * 86400000, targetRepsMin: 8, targetRepsMax: 12 }));
  database.getLastNWorkoutSets = async (id) => (id === exerciseId ? (opts.twoSessions ? [mkHist(1), mkHist(2)] : [mkHist(1)]) : []);
  database.getWorkoutById = async (id) => ({ id, startedAt: at, sessionDifficulty: 2 });
  database.getAllCompletedSetsForExercise = async () => [];
  database.getCurrentMesocycleWeek = async () => null;
  const calls = [];
  database.createWorkoutSet = jest.fn(async (data) => {
    calls.push(data);
    return { id: `set-l1120-${calls.length}`, ...data, createdAt: Date.now(), updatedAt: Date.now() };
  });
  const AppAlertModule = require('../components/AppAlert');
  const origAppAlert = AppAlertModule.appAlert;
  const alerts = [];
  AppAlertModule.appAlert = (title, message, buttons) => { alerts.push({ title, message, buttons }); };
  let tree = null;
  try {
    useAppStore.setState({
      user: { id: 'u-l1120', isLocal: false },
      session: { user: { id: 'u-l1120' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'C', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-l1120', userId: 'u-l1120', routineId: 'r-l1120', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [mkEntry(exerciseId, opts.type)],
      currentExerciseIndex: 0,
      restTimerActive: false,
      accessibility: { reduceMotion: false },
    });
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    const result = await mountScreen(Screen);
    tree = result.tree;
    expect(tree).not.toBeNull();
    await run({ tree, calls, alerts });
  } finally {
    AppAlertModule.appAlert = origAppAlert;
    unmountTree(tree);
    Object.assign(database, orig);
  }
}

describe('LOC-1120: the logger conforms to the owner rows it was audited against', () => {
  test('R116: Skip warm-ups drops the lined-up ramp and gives the working entry back, logging nothing', async () => {
    await withMountedLogger('exL1', async ({ tree, calls }) => {
      expect(wellValue(tree, 'weight')).toBe('80');
      await openMore(tree);
      expect(pressable(tree, 'volyume-btn-skip-warmups')).toBeUndefined();
      await actFlush(() => pressableByLabel(tree, (l) => /^Add warm-up sets before /.test(l)).props.onPress());
      // The first warm-up is the entry (lighter than the working 80) and the skip control is there.
      expect(Number(wellValue(tree, 'weight'))).toBeLessThan(80);
      await openMore(tree);
      expect(pressable(tree, 'volyume-btn-skip-warmups')).toBeDefined();
      await actFlush(() => pressable(tree, 'volyume-btn-skip-warmups').props.onPress());
      expect(wellValue(tree, 'weight')).toBe('80');
      await openMore(tree);
      expect(pressable(tree, 'volyume-btn-skip-warmups')).toBeUndefined();
      await closeMore(tree);
      expect(calls).toHaveLength(0);
      // The next log is a working set, not a warm-up.
      // Owner order 19 Dec 2026: one tap logs the suggested working entry (was two, with the F-180 confirming tap).
      await tapLog(tree);
      expect(calls).toHaveLength(1);
      expect(calls[0].setType).not.toBe('warmup');
      expect(calls[0].weight).toBe(80);
    });
  });

  test('R111: Log remaining sets states the numbers it saves, and saves every set at them', async () => {
    await withMountedLogger('exL2', async ({ tree, calls, alerts }) => {
      const weight = wellValue(tree, 'weight');
      const reps = wellValue(tree, 'reps');
      const table = tree.root.findAll((n) => n.props && typeof n.props.onLogRemaining === 'function')[0];
      expect(table).toBeDefined();
      await actFlush(() => table.props.onLogRemaining());
      const confirm = alerts[alerts.length - 1];
      expect(confirm.title).toBe('Log the remaining sets?');
      // The dialog names the one set of numbers every remaining set is saved at.
      expect(confirm.message.replace(/\s/g, ' ')).toContain(`each at ${weight} kg for ${reps} reps`);
      await actFlush(() => confirm.buttons.find((b) => b.text === 'Log them').onPress());
      for (let i = 0; i < 8; i += 1) await actFlush(() => new Promise((r) => setTimeout(r, 30)));
      expect(calls).toHaveLength(4);
      for (const c of calls) {
        expect([String(c.weight), String(c.actualReps)]).toEqual([weight, reps]);
      }
    });
  });

  test.each([
    ['exD1', 'duration', { histReps: 45 }, /each at \d+:\d\d, one after another/],
    ['exD2', 'distance', { histReps: 450, histWeights: [2000, 2000, 2000, 2000] }, /each at \d+ m, \d+:\d\d, one after another/],
    ['exD3', 'reps_only', { histReps: 12 }, /each at \d+ reps, one after another/],
  ])('R111: the dialog states the numbers that are saved for %s (%s)', async (id, type, opts, re) => {
    await withMountedLogger(id, async ({ tree, alerts }) => {
      const table = tree.root.findAll((n) => n.props && typeof n.props.onLogRemaining === 'function')[0];
      expect(table).toBeDefined();
      await actFlush(() => table.props.onLogRemaining());
      const msg = alerts[alerts.length - 1].message.replace(/\s/g, ' ');
      expect(msg).toMatch(re);
      // Time is shown as minutes and seconds, never as raw seconds.
      expect(msg).not.toMatch(/each at \d{3,},/);
    }, { type, ...opts });
  });

  test('R111: with Use last session on, each set is saved at the numbers its own row shows', async () => {
    await withMountedLogger('exL4', async ({ tree, calls, alerts }) => {
      const use = tree.root.findAll((n) => n.props && typeof n.props.handleUseLastSession === 'function')[0];
      expect(use).toBeDefined();
      await actFlush(() => use.props.handleUseLastSession());
      const table = tree.root.findAll((n) => n.props && typeof n.props.onLogRemaining === 'function')[0];
      await actFlush(() => table.props.onLogRemaining());
      const confirm = alerts[alerts.length - 1];
      const msg = confirm.message.replace(/\s/g, ' ');
      expect(msg).toContain('set 1 at 80 kg for 10 reps');
      expect(msg).toContain('set 2 at 70 kg for 9 reps');
      await actFlush(() => confirm.buttons.find((b) => b.text === 'Log them').onPress());
      for (let i = 0; i < 10; i += 1) await actFlush(() => new Promise((r) => setTimeout(r, 30)));
      expect(calls.map((c) => [Number(c.weight), Number(c.actualReps)])).toEqual([[80, 10], [70, 9], [60, 10], [50, 10]]);
    }, { histWeights: [80, 70, 60, 50] });
  });

  test('R111: with the coach prescribing a different weight per position, each set is saved at its own row weight', async () => {
    await withMountedLogger('exL5', async ({ tree, calls, alerts }) => {
      const table = tree.root.findAll((n) => n.props && typeof n.props.onLogRemaining === 'function')[0];
      expect(table).toBeDefined();
      await actFlush(() => table.props.onLogRemaining());
      const confirm = alerts[alerts.length - 1];
      const shown = tree.root.findAll((n) => typeof n.type === 'string' && /^volyume-pending-row-\d+$/.test(n.props.testID || ''));
      expect(shown.length).toBeGreaterThan(0);
      await actFlush(() => confirm.buttons.find((b) => b.text === 'Log them').onPress());
      for (let i = 0; i < 10; i += 1) await actFlush(() => new Promise((r) => setTimeout(r, 30)));
      expect(calls).toHaveLength(4);
      // Back-off history: the later positions are lighter than the first, so the weights differ.
      const weights = calls.map((c) => Number(c.weight));
      expect(new Set(weights).size).toBeGreaterThan(1);
      expect(confirm.message.replace(/\s/g, ' ')).toMatch(/set 1 at .* for \d+ reps; set 2 at /);
    }, { twoSessions: true, histWeights: [100, 90, 90, 90] });
  });

  test('R69: a saved note is drawn under the table as the compact note panel', async () => {
    await withMountedLogger('exL3', async ({ tree }) => {
      expect(host(tree, 'volyume-note-panel')).toBeUndefined();
      const sheet = tree.root.findAll((n) => n.props && typeof n.props.onSave === 'function' && 'visible' in n.props && 'value' in n.props)[0];
      expect(sheet).toBeDefined();
      await actFlush(() => sheet.props.onSave('Elbows tucked. Slow on the way down.'));
      const panel = host(tree, 'volyume-note-panel');
      expect(panel).toBeDefined();
      const text = panel.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
      expect(text).toContain('Elbows tucked. Slow on the way down.');
    });
  });
});
