/**
 * A new phone gets the person's own plan first, against real SQLite and an
 * in-memory cloud, through the real sync runner.
 *
 * WHAT THIS PINS, each written against the restore before it (plan row last of
 * everything, after all history and food):
 *  - the order things are asked for: safety, then the plan and what it needs,
 *    then older history, food and the rest;
 *  - when the plan first shows, its sessions, block and recent sets are all in;
 *  - anything the plan needs that fails keeps the plan back, moves no cursor,
 *    and the next launch finishes;
 *  - an exercise's history is never read in part: it is fetched whole first,
 *    or the read fails; no set is added, no plan rebuilt and no block judged
 *    from part of a history;
 *  - no plan is switched and no next block started or sized while history is held, but first-run setup is not stopped;
 *  - the weekly review waits for the whole restore, weigh-ins included; a row that could not be written holds only its
 *    own exercise, and a decision only when it reads that row, until a later pull writes it; no plan shows before the Wellbeing score's row has been read;
 *  - a moment that must not wait is answered at once, and is told when the history lands; a post claims no records;
 *  - a change or a delete made here while the restore runs stands.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  // expo-sqlite takes true and false; node:sqlite does not.
  const bind = (params) => params.map((p) => (typeof p === 'boolean' ? Number(p) : p));
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...bind(params)),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...bind(params)) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...bind(params));
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => { await fn(); },
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, default: mock.default ?? mock };
});
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
const mockStore = {};
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockStore, subscribe: () => () => {} } }));

const mockCloud = { tables: {}, fail: new Set(), onRead: null };
jest.mock('../supabase', () => {
  const from = (table) => {
    const filters = [];
    let write = false;
    let single = false;
    let page = [0, 999];
    const run = async () => {
      if (write) return { data: null, error: null };
      if (mockCloud.fail.has(table)) return { data: null, error: { message: 'boom' } };
      await mockCloud.onRead?.(table);
      const hit = (mockCloud.tables[table] ?? []).filter((r) => filters.every((f) => f(r))).slice(page[0], page[1] + 1).map((r) => ({ ...r }));
      return { data: single ? hit[0] ?? null : hit, error: null };
    };
    const q = new Proxy({}, {
      get: (_t, name) => {
        if (name === 'then') return (ok, bad) => Promise.resolve().then(run).then(ok, bad);
        return (a, b) => {
          if (['upsert', 'insert', 'update', 'delete'].includes(name)) write = true;
          if (name === 'maybeSingle' || name === 'single') single = true;
          if (name === 'eq') filters.push((r) => r[a] === b);
          if (name === 'in') filters.push((r) => b.includes(r[a]));
          if (name === 'gte') filters.push((r) => Date.parse(r[a]) >= Date.parse(b));
          if (name === 'range') page = [a, b];
          if (name === 'is') filters.push((r) => (r[a] ?? null) === b);
          return q;
        };
      },
    });
    return q;
  };
  const rpc = () => Promise.resolve({ data: null, error: null });
  return {
    getSupabaseClient: () => ({ from, rpc, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) } }),
    hasLiveSession: async () => true,
    withClockSkewRetry: (fn) => fn(),
  };
});

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const dbm = require('../database');
const { pullFromCloud, cancelScheduledSync } = require('../sync');
const { _resetRunnerForTests } = require('../sync/runner');
const { getPullWatermark } = require('../sync/watermark');
const { runSignInRestore } = require('../deviceRestore');
const {
  isHistoryHeld, isPlanKnown, pendingKey, awaitExerciseHistory, awaitWholeRestore, requireHistoryNow, isExerciseHeld, planChangeMustWait, onHistoryArrival, _resetHistoryHoldForTests,
} = require('../sync/historyHold');
const { ensureActivePlanRebuilt } = require('../planRebuild');
const {
  computeAndStoreBlockLedger, buildSeedRangesForNextBlock, buildLearnedSeedRangesForActivation,
} = require('../blockLedgerRunner');
const { confirmPlanSwitchMidBlock } = require('../planSwitch');
const { generateAndSavePlan } = require('../planAutoGen');
const { buildSessionPayload } = require('../community/posts');
const { appAlert } = require('../../components/AppAlert');

const U = 'u';
const DAY = 86400000;
const T0 = Date.now() - 200 * DAY;
const iso = (ms) => new Date(ms).toISOString();
const row = (id, extra = {}) => ({ id, user_id: U, created_at: iso(T0), updated_at: iso(T0), deleted_at: null, ...extra });
const count = (table, where = '1 = 1') => raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get().n;
let raw;

// A plan of one day (squat), its block, an old workout and a recent one; the bench is trained but not in the plan.
function fillCloud() {
  const set = (id, workout, exercise, weight, at) => row(id, { workout_id: workout, exercise_id: exercise, exercise_name: exercise, set_number: 1, set_type: 'straight', actual_reps: 5, weight, created_at: iso(at) });
  const recent = Date.now() - 3 * DAY;
  mockCloud.tables = {
    user_prefs: [{ key: '@volyume_meal_labels', user_id: U, value: 'mine', updated_at: iso(T0) }],
    exercises: [row('squat', { name: 'squat', primary_muscle: 'quads' }), row('bench', { name: 'bench', primary_muscle: 'chest' })],
    programmes: [row('plan', { name: 'My plan', is_active: true, is_library: false }), row('old-plan', { name: 'Old', is_active: false, is_library: false })],
    routines: [row('day', { name: 'Day 1', programme_id: 'plan', is_active: true }), row('old-day', { name: 'Old day', programme_id: 'old-plan', is_active: true })],
    routine_exercises: [row('slot', { routine_id: 'day', exercise_id: 'squat', order_index: 0 })],
    mesocycles: [row('block', { name: 'Block', is_active: true, start_date: iso(Date.now() - 10 * DAY), planned_weeks: 5 })],
    mesocycle_weeks: [row('week-1', { mesocycle_id: 'block', week_number: 1 })],
    workouts: [
      row('w-old', { started_at: iso(T0), is_completed: true }),
      row('w-new', { started_at: iso(recent), is_completed: true, mesocycle_id: 'block' }),
    ],
    workout_sets: [
      set('s-old', 'w-old', 'squat', 140, T0), set('s-new', 'w-new', 'squat', 100, recent),
      set('b-old', 'w-old', 'bench', 90, T0), set('b-new', 'w-new', 'bench', 60, recent),
    ],
    morning_weights: [row('m1', { weight_kg: 80, logged_at: iso(T0) })],
  };
}
const TABLES = ['exercises', 'morning_weights', 'mesocycles', 'mesocycle_weeks', 'programmes', 'routines', 'routine_exercises', 'workouts', 'workout_sets', 'pending_sync_ops'];
const restore = () => runSignInRestore({ userId: U });
const relaunch = () => { _resetHistoryHoldForTests(); _resetRunnerForTests(); };
const planHere = () => count('programmes', "id = 'plan' AND is_active = 1") === 1;

beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });
beforeEach(async () => {
  await AsyncStorage.clear();
  for (const t of TABLES) raw.prepare(`DELETE FROM ${t}`).run();
  dbm._invalidateExercisesCache();
  relaunch();
  mockCloud.fail.clear();
  mockCloud.onRead = null;
  fillCloud();
  Object.assign(mockStore, {
    healthConsent: true, firstRunComplete: true, user: { id: U }, deviceRestore: 'idle', markDataPulled: jest.fn(),
    markCloudSyncing: jest.fn(), markCloudSyncComplete: jest.fn(), markCloudSyncError: jest.fn(),
    setDeviceRestore: (v) => { mockStore.deviceRestore = v; },
  });
});
afterEach(() => cancelScheduledSync());

/** Runs `fn` once, at the first read of `table` made after the plan is on the phone. */
const onceAfterPlan = (table, fn) => {
  let done = false;
  mockCloud.onRead = async (t) => { if (!done && t === table && planHere()) { done = true; await fn(); } };
};

describe('order', () => {
  test('safety, then the plan and what it needs, then everything else', async () => {
    const reads = [];
    let foodBeforePlan = null;
    mockCloud.onRead = (t) => {
      reads.push(t);
      if (planHere() && foodBeforePlan === null) foodBeforePlan = reads.filter((x) => /food|meal|recipe|water|steps|morning_weights/.test(x));
    };
    await restore();
    const first = (t) => reads.indexOf(t);
    expect(reads.slice(0, 3)).toEqual(['user_body_profile', 'user_body_profile', 'user_prefs']);
    const stages = ['user_prefs', 'ed_pattern_flags', 'capability_constraints', 'exercises', 'programmes', 'routines', 'routine_exercises', 'mesocycles', 'workouts', 'workout_sets', 'morning_weights'];
    expect(stages.map(first)).toEqual([...stages.map(first)].sort((a, b) => a - b));
    expect(stages.map(first)).not.toContain(-1);
    expect(foodBeforePlan).toEqual([]);
    expect(mockStore.deviceRestore).toBe('done');
    expect(count('workout_sets')).toBe(4);
    expect(count('programmes')).toBe(2);
    expect(await isHistoryHeld(U)).toBe(false);
  });

  test('the first time the plan is there, its sessions, block and recent sets are too, and the open screen is told', async () => {
    let seen = null;
    mockStore.markDataPulled = jest.fn(() => {
      if (seen || !planHere()) return;
      seen = { days: count('routines', "programme_id = 'plan'"), slots: count('routine_exercises'), weeks: count('mesocycle_weeks'), workouts: count('workouts'), recent: count('workout_sets', "workout_id = 'w-new'"), old: count('workout_sets', "workout_id = 'w-old'"), known: isPlanKnown(U), status: mockStore.deviceRestore };
    });
    await restore();
    expect(seen).toEqual({ days: 1, slots: 1, weeks: 1, workouts: 2, recent: 2, old: 0, known: true, status: 'running' });
  });

  test('a person with no plan is known to have none as early, and an ordinary launch never runs the first stage', async () => {
    mockCloud.tables.programmes = [];
    let knownBeforeWeights = null;
    mockCloud.onRead = (t) => { if (t === 'morning_weights') knownBeforeWeights ??= isPlanKnown(U); };
    await restore();
    expect(knownBeforeWeights).toBe(true);
    const reads = [];
    mockCloud.onRead = (t) => reads.push(t);
    await restore();
    expect(reads.filter((t) => t === 'custom_exercises')).toHaveLength(1);
    expect(mockStore.deviceRestore).toBe('done');
  });
});

describe('a phone that owes no restore', () => {
  // Everything the workout screen reads for an exercise before its weights show.
  const loggerReads = () => Promise.all([
    dbm.getLastNWorkoutSets('bench', 'today', 6), dbm.getAllCompletedSetsForExercise('bench', 'today'),
    dbm.getCurrentMesocycleWeek(U), require('../library/authoredCoachIO').loadAuthoredProgression(U, { exerciseId: 'bench', routineId: 'day' }),
    dbm.getWorkoutById('w-new'), dbm.getMesocycleWeekById('week-1'),
  ]);
  // The cloud never answers, so a read that asked it would hang.
  const silentCloud = () => {
    const asked = [];
    mockCloud.onRead = (t) => { asked.push(t); return new Promise(() => {}); };
    return asked;
  };
  const expectLocal = async () => {
    const asked = silentCloud();
    const [last, all] = await loggerReads();
    expect(last.map((s) => s[0].weight)).toEqual([60, 90]);
    expect(all).toHaveLength(2);
    // The prescription itself, through the library's own builder.
    const lp = require('../livePrescription');
    const packet = await lp.buildEvidencePacket({ exerciseId: 'bench', currentWorkoutId: 'today', exercise: { id: 'bench' }, prescription: { repsMin: 5, repsMax: 8 } });
    expect(lp.resolveSetPrescription(packet, 1).weight).toBeGreaterThan(0);
    expect(asked).toEqual([]);
  };
  test('with no marker the logger reads the phone at once and never asks the cloud', async () => {
    await restore();
    relaunch();
    expect(await AsyncStorage.getItem(pendingKey(U))).toBeNull();
    await expectLocal();
  });
  test('the same once a marker has been cleared, in this run of the app and the next', async () => {
    await AsyncStorage.setItem(pendingKey(U), JSON.stringify({ held: true, training: false, ready: [] }));
    expect(await isHistoryHeld(U)).toBe(true);
    await restore();
    await expectLocal();
    relaunch();
    await expectLocal();
  });
  test('the reads begun at the tap on Start are the ones the logger draws, once, and at once when they are in', async () => {
    await restore();
    relaunch();
    const { primeLoggerHistory, takeLoggerHistory, readLoggerHistory } = require('../loggerHistory');
    const ask = { userId: U, exerciseId: 'bench', routineId: 'day' };
    await primeLoggerHistory(ask);
    const taken = takeLoggerHistory({ ...ask, workoutId: 'today' });
    expect(taken.then).toBeUndefined(); // no wait at all
    expect(taken.lastN.map((s) => s[0].weight)).toEqual([60, 90]);
    expect(taken).toEqual(await readLoggerHistory({ ...ask, workoutId: 'today' }));
    // Used once, and never for another exercise or routine: those are read afresh.
    expect(typeof takeLoggerHistory({ ...ask, workoutId: 'today' }).then).toBe('function');
    await primeLoggerHistory(ask);
    expect((await takeLoggerHistory({ ...ask, exerciseId: 'nothing-done', workoutId: 'today' })).lastN).toEqual([]);
    await primeLoggerHistory(ask);
    expect(typeof takeLoggerHistory({ ...ask, routineId: 'other', workoutId: 'today' }).then).toBe('function');
  });
  test('the logger asks for its reads together, draws them once, and no weight waits for the programme position', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8').replace(/\r\n/g, '\n');
    const load = src.slice(src.indexOf('async function loadHistoryReads()'), src.indexOf('Restore an in-progress draft'));
    const reads = require('fs').readFileSync(require('path').join(__dirname, '../loggerHistory.js'), 'utf8').replace(/\r\n/g, '\n');
    expect(reads).toMatch(/await Promise\.all\(\[\n\s*getLastNWorkoutSets/);
    expect(load).toContain('takeLoggerHistory({');
    expect(load + reads).not.toMatch(/await (showProgrammePosition|resolveProgrammePosition)/);
    const drawn = load.slice(load.indexOf('setPrevSets(prev);'));
    expect(drawn).toContain('setPacketBase(base);');
    expect(drawn).toContain('setCurrentSet({ ...DEFAULT_SET, ...seeded });');
    expect(drawn).not.toMatch(/\bawait\b/);
    expect(load.slice(0, load.indexOf('setPrevSets(prev);'))).not.toMatch(/\n\s*set[A-Z]\w+\(/);
  });
});

describe('a restore that fails part way', () => {
  test.each(['user_body_profile', 'capability_constraints', 'routine_exercises', 'mesocycles', 'workout_sets'])('without %s the plan is not shown early, and the next launch finishes', async (table) => {
    mockCloud.fail.add(table);
    let early = false;
    mockCloud.onRead = (t) => { if (t === 'morning_weights' && planHere()) early = true; };
    await restore();
    expect(early).toBe(false);
    expect(isPlanKnown(U)).toBe(false);
    expect(mockStore.deviceRestore).toBe('failed');
    mockCloud.fail.clear();
    relaunch();
    await restore();
    expect(planHere()).toBe(true);
    expect(count('workout_sets')).toBe(4);
    expect(await isHistoryHeld(U)).toBe(false);
    expect(mockStore.deviceRestore).toBe('done');
    expect(await AsyncStorage.getItem(pendingKey(U))).toBeNull();
  });

  test('the plan stage alone moves no cursor of a table it read in part, and the hold outlives the app', async () => {
    const { pullTrainingFirst } = require('../sync');
    await AsyncStorage.setItem(pendingKey(U), '1');
    expect(await pullTrainingFirst(U)).toBe(true);
    for (const t of ['workouts', 'routines', 'programmes']) expect(await getPullWatermark(U, t)).toBe(0);
    relaunch(); // the app was closed here
    expect(await isHistoryHeld(U)).toBe(true);
    await restore();
    expect(count('routines')).toBe(2);
    expect(await isHistoryHeld(U)).toBe(false);
  });
});

describe('nothing is worked out from part of a history', () => {
  const weights = async (id) => (await dbm.getLastNWorkoutSets(id, 'today', 6)).flat().map((s) => s.weight);
  // The state after the plan stage: only recent sets here for an exercise outside the plan.
  const planStageOnly = async () => {
    const { pullTrainingFirst } = require('../sync');
    await AsyncStorage.setItem(pendingKey(U), '1');
    await pullTrainingFirst(U);
    expect(count('workout_sets', "exercise_id = 'bench'")).toBe(1);
  };

  test('a plan exercise is whole; any other is fetched whole when it is read', async () => {
    await planStageOnly();
    expect(count('workout_sets', "exercise_id = 'squat'")).toBe(2);
    expect(await weights('bench')).toEqual([60, 90]);
    expect((await dbm.getAllCompletedSetsForExercise('bench', 'today')).map((s) => s.weight)).toEqual([60, 90]);
  });

  test('when it cannot be fetched the read fails, then answers at once, and works after the restore ends', async () => {
    await planStageOnly();
    mockCloud.fail.add('workout_sets');
    await expect(weights('bench')).rejects.toThrow();
    await expect(dbm.getAllCompletedSetsForExercise('bench', 'today')).rejects.toThrow();
    await expect(dbm.getCompletedSetHistoryForExercise('bench', U)).rejects.toThrow();
    expect(await weights('squat')).toEqual([100, 140]);
    mockCloud.fail.clear();
    await pullFromCloud(U);
    expect(await weights('bench')).toEqual([60, 90]);
  });

  test('a read never waits longer than its limit', async () => {
    await planStageOnly();
    mockCloud.onRead = (t) => (t === 'workout_sets' ? new Promise(() => {}) : null);
    await expect(awaitExerciseHistory(U, 'bench', { timeoutMs: 20 })).rejects.toThrow(/not arrived/);
    await expect(awaitExerciseHistory(U, 'bench')).rejects.toThrow(/could not be fetched/); // at once, not another wait
  });

  test('without health consent nothing is fetched for a read', async () => {
    await planStageOnly();
    mockStore.healthConsent = null;
    await expect(weights('bench')).rejects.toThrow(/consent/);
    expect(count('workout_sets', "exercise_id = 'bench'")).toBe(1);
  });

  test('a phone whose workouts have all come down holds nothing, whatever marker is left, even offline', async () => {
    await restore();
    for (const marker of ['1', JSON.stringify({ held: true, training: false, ready: [] })]) {
      await AsyncStorage.setItem(pendingKey(U), marker);
      relaunch();
      ['workout_sets', 'workouts', 'user_prefs'].forEach((t) => mockCloud.fail.add(t));
      await restore();
      expect(await isHistoryHeld(U)).toBe(false);
      expect(await weights('bench')).toEqual([60, 90]);
    }
  });

  test('no plan is rebuilt, no block judged and no weekly review made while the history is held', async () => {
    await planStageOnly();
    expect(await ensureActivePlanRebuilt(U)).toEqual({ status: 'retry', reason: 'restoring' });
    expect(await computeAndStoreBlockLedger(U, 'block', { force: true })).toBeNull();
    await expect(awaitWholeRestore(U)).rejects.toThrow();
    await restore();
    await awaitWholeRestore(U);
    expect((await ensureActivePlanRebuilt(U)).reason).not.toBe('restoring');
  });
});

describe('a new block or another plan waits for the history', () => {
  const rows = () => ['programmes', 'mesocycles'].map((t) => raw.prepare(`SELECT id, is_active FROM ${t} ORDER BY id`).all().map((r) => ({ ...r })));
  beforeEach(async () => {
    appAlert.mockClear();
    await AsyncStorage.setItem(pendingKey(U), '1');
    await require('../sync').pullTrainingFirst(U);
  });

  test('Continue and a plan switch are refused, said, and change nothing; both work once it is in', async () => {
    const before = rows();
    expect(await buildSeedRangesForNextBlock(U)).toBeNull();
    expect(await buildLearnedSeedRangesForActivation(U)).toBeNull();
    await expect(dbm.activatePlanWithBlock(U, 'plan', 'My plan')).rejects.toThrow('history_arriving');
    await expect(dbm.activatePlanKeepingBlock(U, 'plan')).rejects.toThrow('history_arriving');
    expect(await generateAndSavePlan(U, {})).toEqual({ ok: false, error: 'history_arriving' });
    expect(await confirmPlanSwitchMidBlock(U, { newPlanName: 'Other' })).toBe(false);
    expect(appAlert).toHaveBeenCalledTimes(1);
    expect(appAlert.mock.calls[0][0]).toBe('Your data is still arriving');
    expect(rows()).toEqual(before);
    await pullFromCloud(U);
    await dbm.activatePlanWithBlock(U, 'plan', 'My plan');
    expect(count('mesocycles')).toBe(2);
  });

  test('a person still in first-run setup is not stopped', async () => {
    mockStore.firstRunComplete = false;
    await dbm.activatePlanWithBlock(U, 'plan', 'My plan');
    expect(count('mesocycles')).toBe(2);
  });
});

describe('what ends the wait', () => {
  test('the weekly review stays shut when the workouts landed and the weigh-ins did not, on this launch and the next', async () => {
    mockCloud.fail.add('morning_weights');
    await restore();
    expect(mockStore.deviceRestore).toBe('failed');
    expect(await isHistoryHeld(U)).toBe(false);
    await expect(awaitWholeRestore(U)).rejects.toThrow(/not finished/);
    relaunch();
    await expect(awaitWholeRestore(U)).rejects.toThrow(/not finished/);
    mockCloud.fail.clear();
    await restore();
    await awaitWholeRestore(U);
  });

  test('an account with no workouts at all is let go by its first clean pull', async () => {
    mockCloud.tables.workouts = [];
    mockCloud.tables.workout_sets = [];
    await restore();
    expect(await isHistoryHeld(U)).toBe(false);
  });

  test('no plan is shown until the body profile has been read, whichever pull brings it', async () => {
    mockCloud.fail.add('user_body_profile');
    await restore();
    expect(planHere()).toBe(false);
    await pullFromCloud(U); // a foreground sync: the workouts are in by now
    expect(planHere()).toBe(false);
    mockCloud.fail.clear();
    await pullFromCloud(U);
    expect(planHere()).toBe(true);
  });
});

describe('a row that can never be written', () => {
  const weights = async (id) => (await dbm.getLastNWorkoutSets(id, 'today', 6)).flat().map((s) => s.weight);
  const refuse = (table, when) => raw.exec(`CREATE TRIGGER refuse BEFORE INSERT ON ${table} WHEN ${when} BEGIN SELECT RAISE(ABORT, 'disk'); END`);
  const allow = () => raw.exec('DROP TRIGGER IF EXISTS refuse');
  const cloud = (table, id, change) => Object.assign(mockCloud.tables[table].find((r) => r.id === id), change);
  afterEach(allow);

  test('one set holds only its exercise, on this launch and the next, until a sync writes it', async () => {
    refuse('workout_sets', "NEW.id = 'b-old'");
    await restore();
    for (let i = 0; i < 2; i += 1) {
      /* eslint-disable no-await-in-loop */
      expect(await isHistoryHeld(U)).toBe(false);
      expect(await isExerciseHeld(U, 'bench')).toBe(true);
      expect(await isExerciseHeld(U, 'squat')).toBe(false);
      await expect(weights('bench')).rejects.toThrow();
      await expect(requireHistoryNow(U, 'bench')).rejects.toThrow();
      expect(await weights('squat')).toEqual([100, 140]);
      expect(planHere()).toBe(true);
      relaunch();
      /* eslint-enable no-await-in-loop */
    }
    await restore(); // still refused: nothing else is lost by trying again
    expect(isPlanKnown(U)).toBe(true);
    expect(await weights('squat')).toEqual([100, 140]);
    // A set logged by hand saves as it always does.
    await dbm.createWorkoutSet({ userId: U, workoutId: 'w-new', exerciseId: 'bench', setNumber: 2, setType: 'straight', weight: 62.5, actualReps: 5 });
    expect(count('workout_sets', "exercise_id = 'bench'")).toBe(2);
    const arrived = jest.fn();
    onHistoryArrival('bench', arrived);
    await expect(weights('bench')).rejects.toThrow();
    allow();
    await pullFromCloud(U); // any later sync
    expect(await isExerciseHeld(U, 'bench')).toBe(false);
    expect(await weights('bench')).toContain(90);
    expect(arrived).toHaveBeenCalledTimes(1);
    await awaitWholeRestore(U); // and nothing is owed any more
    expect(await AsyncStorage.getItem(pendingKey(U))).toBeNull();
  });

  test('a workout that could not be written holds the exercises trained in it', async () => {
    mockCloud.tables.workout_sets = mockCloud.tables.workout_sets.filter((s) => s.id !== 's-old');
    refuse('workouts', "NEW.id = 'w-old'");
    await restore();
    expect(await isExerciseHeld(U, 'bench')).toBe(true);
    expect(await weights('squat')).toEqual([100]);
  });

  test('a new block or another plan waits only for a finished block that has not been judged and reads the row', async () => {
    refuse('workout_sets', "NEW.id = 'b-new'"); // in the block being trained, which is not judged yet
    await restore();
    expect(await planChangeMustWait(U)).toBe(false);
    raw.prepare('UPDATE mesocycles SET start_date = ? WHERE id = ?').run(iso(Date.now() - 50 * DAY).slice(0, 10), 'block'); // now finished
    expect(await planChangeMustWait(U)).toBe(true);
    expect(await computeAndStoreBlockLedger(U, 'block')).toBeNull();
    expect(await buildSeedRangesForNextBlock(U)).toBeNull();
    await expect(dbm.activatePlanWithBlock(U, 'plan', 'My plan')).rejects.toThrow('history_arriving');
    raw.prepare("UPDATE mesocycles SET block_ledger = '{}' WHERE id = 'block'").run(); // judged: its answer is stored
    expect(await planChangeMustWait(U)).toBe(false);
    await dbm.activatePlanWithBlock(U, 'plan', 'My plan');
  });

  test('a row older than anything a finished block reads never stops it', async () => {
    cloud('workouts', 'w-old', { started_at: iso(Date.now() - 400 * DAY) });
    cloud('mesocycles', 'block', { start_date: iso(Date.now() - 50 * DAY) });
    refuse('workout_sets', "NEW.id = 'b-old'");
    await restore();
    expect(await planChangeMustWait(U)).toBe(false);
    expect(await buildSeedRangesForNextBlock(U)).not.toBeNull();
  });

  test('the weekly review waits only for a row it reads, and always for the rest of the restore', async () => {
    cloud('workouts', 'w-old', { started_at: iso(Date.now() - 400 * DAY) });
    refuse('workout_sets', "NEW.id = 'b-old'");
    await restore();
    await awaitWholeRestore(U);
    relaunch();
    await awaitWholeRestore(U);
    allow();
    await AsyncStorage.clear();
    for (const t of TABLES) raw.prepare(`DELETE FROM ${t}`).run();
    relaunch();
    refuse('workout_sets', "NEW.id = 'b-old'");
    mockCloud.fail.add('morning_weights');
    await restore();
    await expect(awaitWholeRestore(U)).rejects.toThrow(/not finished/);
    mockCloud.fail.clear();
    allow();
    raw.prepare('DELETE FROM workout_sets').run();
    refuse('workout_sets', "NEW.id = 'b-new'"); // three days ago
    await restore();
    await expect(awaitWholeRestore(U)).rejects.toThrow(/not finished/);
  });

  test('a post and the week count no record for that exercise, and still count the others', async () => {
    cloud('workout_sets', 's-old', { weight: 80 }); // the recent squat, 100, beats it
    refuse('workout_sets', "NEW.id = 'b-old'");
    await restore();
    const week = [Date.now() - 7 * DAY, Date.now()];
    expect(await dbm.getPRCountInWindow(U, ...week)).toBe(1);
    expect((await buildSessionPayload('w-new', { userId: U })).prCount).toBe(0); // it trained the held exercise too
    raw.prepare("DELETE FROM workout_sets WHERE id = 'b-new'").run();
    expect((await buildSessionPayload('w-new', { userId: U })).prCount).toBeGreaterThan(0);
  });

  test('the logger says so with the words and the retry Today uses, for that exercise only', () => {
    const read = (f) => require('fs').readFileSync(require('path').join(__dirname, '../../', f), 'utf8');
    expect(read('screens/ActiveWorkoutScreen.js')).toContain('<HistoryArrivingNotice exerciseId={exercise?.id} userId={user?.id} />');
    const notice = read('components/workout/session/HistoryArrivingNotice.js');
    expect(notice).toContain('line="Some of your data has not arrived yet."');
    expect(notice).toContain('actionLabel="Try again"');
    expect(read('lib/deviceRestore.js')).toContain('`Some of your data has not arrived yet.');
    expect(read('components/home/TodayHeaderParts.js')).toContain('actionLabel="Try again" onPress={restore.retry}');
  });
});

describe('an answer that must not wait', () => {
  beforeEach(async () => {
    await AsyncStorage.setItem(pendingKey(U), '1');
    await require('../sync').pullTrainingFirst(U);
  });

  test('after a saved set a slow history is answered at once, and its landing is told once', async () => {
    const waiting = [];
    mockCloud.onRead = (t) => (t === 'workout_sets' ? new Promise((r) => { waiting.push(r); }) : null);
    const arrived = jest.fn();
    onHistoryArrival('bench', arrived);
    await expect(awaitExerciseHistory(U, 'bench', { timeoutMs: 20 })).rejects.toThrow();
    for (let i = 0; i < 3; i += 1) {
      // Answered at once: it must settle before a one-second timer, with the slow read still pending.
      const first = await Promise.race([ // eslint-disable-line no-await-in-loop
        requireHistoryNow(U, 'bench').then(() => 'resolved', (e) => `rejected: ${e.message}`),
        new Promise((r) => { setTimeout(() => r('slow'), 1000); }),
      ]);
      expect(first).toMatch(/^rejected: .*not arrived/);
    }
    expect(arrived).not.toHaveBeenCalled();
    mockCloud.onRead = null;
    waiting.forEach((r) => r());
    for (let i = 0; i < 200 && !arrived.mock.calls.length; i += 1) await new Promise((r) => { setTimeout(r, 5); }); // eslint-disable-line no-await-in-loop
    expect(arrived).toHaveBeenCalledTimes(1);
    await requireHistoryNow(U, 'bench');
    expect(await requireHistoryNow(U, 'squat')).toBeUndefined();
  });

  test('a history that could not be fetched is told when the whole of it is in, and nothing else is', async () => {
    mockCloud.fail.add('workout_sets');
    const [bench, squat] = [jest.fn(), jest.fn()];
    onHistoryArrival('bench', bench);
    onHistoryArrival('squat', squat);
    await expect(awaitExerciseHistory(U, 'bench')).rejects.toThrow();
    mockCloud.fail.clear();
    await pullFromCloud(U);
    expect(bench).toHaveBeenCalledTimes(1);
    expect(squat).not.toHaveBeenCalled();
  });

  test('the workout screen asks without waiting, and loads the exercise again when it lands', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toMatch(/await requireHistoryNow\(user\?\.id, exercise\.id\);[^\n]*\n\s*priorSets = await getAllCompletedSetsForExercise/);
    expect(src).toMatch(/const lateHistory = useHistoryArrival\(exercise\?\.id, \(\) => hasInProgressSetEntry\(\)/);
    expect(src).toContain('}, [exercise?.id, currentExerciseIndex, lateHistory]);');
  });
});

test('a post made while the history is held claims no record; the same post later says what is true', async () => {
  const mid = Date.now() - 20 * DAY;
  const { workouts, workout_sets: sets } = mockCloud.tables;
  workouts.push({ ...workouts[0], id: 'w-mid', started_at: iso(mid) });
  sets.push({ ...sets[3], id: 'b-mid', workout_id: 'w-mid', weight: 50, created_at: iso(mid) }); // 60 beats this, not the older 90
  await AsyncStorage.setItem(pendingKey(U), '1');
  await require('../sync').pullTrainingFirst(U);
  expect((await buildSessionPayload('w-new', { userId: U })).prCount).toBe(0);
  await pullFromCloud(U);
  expect((await buildSessionPayload('w-new', { userId: U })).prCount).toBe(0);
  raw.prepare("DELETE FROM workout_sets WHERE id = 'b-old'").run(); // the count a part of the history would have given
  expect((await buildSessionPayload('w-new', { userId: U })).prCount).toBeGreaterThan(0);
});

describe('a change made here while the restore runs', () => {
  test('an edited set and an edited session name are not put back', async () => {
    onceAfterPlan('morning_weights', async () => {
      raw.prepare("UPDATE workout_sets SET weight = 105, updated_at = ? WHERE id = 's-new'").run(Date.now());
      raw.prepare("UPDATE routines SET name = 'Renamed', updated_at = ? WHERE id = 'day'").run(Date.now());
    });
    await restore();
    expect(raw.prepare("SELECT weight FROM workout_sets WHERE id = 's-new'").get().weight).toBe(105);
    expect(raw.prepare("SELECT name FROM routines WHERE id = 'day'").get().name).toBe('Renamed');
  });

  test('a workout and a set deleted between the read and the write stay deleted', async () => {
    // The full pull has asked for the workouts; the deletes land before it writes them.
    onceAfterPlan('workouts', async () => {
      await dbm.deleteWorkoutAndSets(U, 'w-old');
      await dbm.deleteWorkoutSet(U, 'b-new');
      raw.prepare('DELETE FROM pending_sync_ops').run(); // already told the cloud
    });
    await restore();
    expect(count('workouts', "id = 'w-old'")).toBe(0);
    expect(raw.prepare('SELECT id FROM workout_sets').all().map((r) => r.id)).toEqual(['s-new']);
  });
});
