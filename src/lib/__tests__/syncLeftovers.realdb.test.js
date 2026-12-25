/**
 * Sync leftovers, against real SQLite and an in-memory cloud. Each block was
 * written to fail on the code before it:
 *  - a deleted custom exercise never told the cloud, so a reinstall restored it;
 *  - a weigh-in deleted on one phone stayed on the other;
 *  - re-weighing on the same day kept the old time here and sent the new one up;
 *  - a copied workout or plan was linked without a new updated_at, so the link
 *    could stay on this phone;
 *  - a block's progression anchor week never left this phone;
 *  - several pulls stopped at 1,000 rows;
 *  - a pull whose reads failed counted nothing, so the round read as clean;
 *  - an offline phone's old preference went over a newer one;
 *  - a restore brought the settings (calm mode among them) down last.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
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
const mockMarkDataPulled = jest.fn();
jest.mock('../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ healthConsent: true, user: { id: 'u' }, markDataPulled: mockMarkDataPulled }) },
}));

// The cloud: tables of rows, with the filters these paths use.
const mockCloud = { tables: {}, offline: false, failTable: null, onRead: null };
jest.mock('../supabase', () => {
  const from = (table) => {
    const filters = [];
    let op = { kind: 'select' };
    let page = [0, 999]; // PostgREST never returns more than 1,000 rows
    const run = () => {
      if (mockCloud.offline) throw new Error('Network request failed');
      if (mockCloud.failTable === table) return { data: null, error: { message: mockCloud.failMessage ?? 'boom' } };
      if (op.kind === 'select') mockCloud.onRead?.(table);
      const all = mockCloud.tables[table] ?? (mockCloud.tables[table] = []);
      const hit = all.filter((r) => filters.every((f) => f(r)));
      if (op.kind === 'delete') mockCloud.tables[table] = all.filter((r) => !hit.includes(r));
      if (op.kind === 'update') hit.forEach((r) => Object.assign(r, op.patch));
      if (op.kind === 'upsert') {
        // As PostgREST does: one request writes every column any row names.
        const cols = [...new Set([].concat(op.rows).flatMap((r) => Object.keys(r)))];
        for (const sent of [].concat(op.rows)) {
          const row = Object.fromEntries(cols.map((c) => [c, sent[c] ?? null]));
          const old = all.find((r) => r.id === row.id);
          if (!old) all.push({ ...row });
          else if (!(Date.parse(row.updated_at) < Date.parse(old.updated_at))) Object.assign(old, row);
        }
      }
      return { data: op.kind === 'select' ? hit.slice(page[0], page[1] + 1).map((r) => ({ ...r })) : null, error: null };
    };
    const q = new Proxy({}, {
      get: (_t, name) => {
        if (name === 'then') return (ok, bad) => Promise.resolve().then(run).then(ok, bad);
        return (a, b) => {
          if (name === 'delete') op = { kind: 'delete' };
          if (name === 'update') op = { kind: 'update', patch: a };
          if (name === 'upsert') op = { kind: 'upsert', rows: a };
          if (name === 'eq') filters.push((r) => r[a] === b);
          if (name === 'in') filters.push((r) => b.includes(r[a]));
          if (name === 'gte') filters.push((r) => Date.parse(r[a]) >= Date.parse(b));
          if (name === 'lte') filters.push((r) => r[a] != null && Date.parse(r[a]) <= Date.parse(b));
          if (name === 'range') page = [a, b];
          if (name === 'is') filters.push((r) => (r[a] ?? null) === b);
          return q;
        };
      },
    });
    return q;
  };
  return { getSupabaseClient: () => ({ from }), hasLiveSession: async () => true };
});

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const dbm = require('../database');
const { pullFromCloud, bulkUploadLocalData, syncExercises, pullErrorTotals, cancelScheduledSync } = require('../sync');

const U = 'u';
const T0 = Date.now() - 5 * 86400000;
const iso = (ms) => new Date(ms).toISOString();
let raw;


beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });
beforeEach(async () => {
  await AsyncStorage.clear();
  for (const t of ['exercises', 'morning_weights', 'mesocycles', 'mesocycle_weeks', 'programmes', 'routines', 'routine_exercises', 'exercise_goals', 'pending_sync_ops']) raw.prepare(`DELETE FROM ${t}`).run();
  dbm._invalidateExercisesCache();
  Object.assign(mockCloud, { offline: false, failTable: null, onRead: null, failMessage: null, tables: {} });
});
afterEach(() => cancelScheduledSync());

describe('a deleted custom exercise', () => {
  const live = () => dbm.getAllExercises().then((l) => l.filter((e) => e.isCustom).map((e) => e.name));

  test('stays deleted after a reinstall, and still names and credits its old sets', async () => {
    const ex = await dbm.insertExercise({ isCustom: true, name: 'Garage Row', primaryMuscle: 'back' });
    await syncExercises(U);
    await dbm.deleteExercise(ex.id);
    await syncExercises(U);
    expect(mockCloud.tables.custom_exercises[0].deleted_at).toBeTruthy();

    raw.prepare('DELETE FROM exercises').run(); // the reinstall
    dbm._invalidateExercisesCache();
    await pullFromCloud(U);
    expect(await live()).toEqual([]);
    expect(raw.prepare('SELECT name, primary_muscle, deleted_at IS NOT NULL AS gone FROM exercises').all().map((r) => ({ ...r })))
      .toEqual([{ name: 'Garage Row', primary_muscle: 'back', gone: 1 }]);
  });

  test('does not swallow a live exercise made later with the same name', async () => {
    const old = await dbm.insertExercise({ isCustom: true, name: 'Garage Row', primaryMuscle: 'back' });
    await dbm.deleteExercise(old.id);
    const again = await dbm.insertExercise({ isCustom: true, name: 'Garage Row', primaryMuscle: 'back' });
    await syncExercises(U);
    await pullFromCloud(U);
    expect(await live()).toEqual(['Garage Row']);
    expect(raw.prepare('SELECT id FROM exercises WHERE deleted_at IS NULL').all().map((r) => r.id)).toEqual([again.id]);
  });

  test('a phone that has not heard of the deletion cannot undo it', async () => {
    const ex = await dbm.insertExercise({ isCustom: true, name: 'Garage Row', primaryMuscle: 'back' });
    await syncExercises(U);
    mockCloud.tables.custom_exercises[0].deleted_at = iso(Date.now());
    await syncExercises(U);
    expect(mockCloud.tables.custom_exercises[0].deleted_at).toBeTruthy();
    await pullFromCloud(U);
    expect(await live()).toEqual([]);
    expect(ex.id).toBeTruthy();
  });
});

describe('weigh-ins', () => {
  const row = (id, extra = {}) => ({ id, user_id: U, weight_kg: 80, logged_at: iso(T0), created_at: iso(T0), updated_at: iso(T0), deleted_at: null, ...extra });
  const current = () => raw.prepare('SELECT id FROM morning_weights WHERE deleted_at IS NULL ORDER BY id').all().map((r) => r.id);

  test('one deleted on another phone goes from this one, even behind the old cursor', async () => {
    mockCloud.tables.morning_weights = [row('m1'), row('m2')];
    await pullFromCloud(U);
    expect(current()).toEqual(['m1', 'm2']);
    await AsyncStorage.setItem(`@volyume_pull_wm_${U}_morning_weights`, String(Date.now() - 1000));
    Object.assign(mockCloud.tables.morning_weights[0], { deleted_at: iso(T0 + 5000), updated_at: iso(T0 + 5000) });
    await pullFromCloud(U);
    expect(current()).toEqual(['m2']);
  });

  test('a newer correction here beats an older deletion, and an unknown deletion adds no row', async () => {
    raw.prepare('INSERT INTO morning_weights (id, user_id, logged_at, weight_kg, created_at, updated_at) VALUES (?,?,?,?,?,?)').run('m1', U, T0, 81, T0, T0 + 9000);
    mockCloud.tables.morning_weights = [row('m1', { deleted_at: iso(T0 + 5000), updated_at: iso(T0 + 5000) }), row('m9', { deleted_at: iso(T0) })];
    await pullFromCloud(U);
    expect(raw.prepare('SELECT id FROM morning_weights').all().map((r) => r.id)).toEqual(['m1']);
    expect(current()).toEqual(['m1']);
  });

  test('weighing again the same day moves the time here as well as in the cloud', async () => {
    const noon = new Date(2026, 5, 10, 12).getTime();
    await dbm.logMorningWeight(U, { weightKg: 80, loggedAt: noon - 4 * 3600000 });
    await dbm.logMorningWeight(U, { weightKg: 80.4, loggedAt: noon });
    expect({ ...raw.prepare('SELECT weight_kg, logged_at FROM morning_weights').get() }).toEqual({ weight_kg: 80.4, logged_at: noon });
  });
});

describe('copies carry a new updated_at when they are linked', () => {
  test('a workout copied from the library, and the days of a duplicated plan', async () => {
    const now = jest.spyOn(Date, 'now');
    let t = 1_800_000_000_000;
    now.mockImplementation(() => (t += 1000));
    try {
      const plan = await dbm.createProgramme(U, 'Plan', '', 0);
      const day = await dbm.createRoutine(U, 'Day 1', '', plan.id);
      raw.prepare('UPDATE routines SET programme_id = ? WHERE id = ?').run(plan.id, day.id);
      const copy = await dbm.copyRoutineFromLibrary(day.id, U);
      const stamp = (id) => ({ ...raw.prepare('SELECT created_at AS c, updated_at AS u FROM routines WHERE id = ?').get(id) });
      expect(stamp(copy.id).u).toBeGreaterThan(stamp(copy.id).c);
      const dup = await dbm.duplicatePlan(plan.id, U);
      const linked = raw.prepare('SELECT created_at AS c, updated_at AS u FROM routines WHERE programme_id = ?').all(dup.id);
      expect(linked.length).toBeGreaterThan(0);
      linked.forEach((r) => expect(r.u).toBeGreaterThan(r.c));
    } finally { now.mockRestore(); }
  });
});

describe('progression anchor week', () => {
  const block = (id, anchor) => raw.prepare(`INSERT INTO mesocycles
    (id, user_id, name, start_date, end_date, planned_weeks, is_active, created_at, updated_at, progression_anchor_week)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(id, U, id, '2026-06-01', '2026-07-01', 5, 1, T0, T0, anchor);

  test('goes up when set, and a phone without one never blanks the cloud', async () => {
    block('b1', 2);
    block('b2', null);
    mockCloud.tables.mesocycles = [{ id: 'b2', user_id: U, name: 'b2', progression_anchor_week: 3, updated_at: iso(T0) }];
    await bulkUploadLocalData(U, U);
    const anchors = Object.fromEntries(mockCloud.tables.mesocycles.map((m) => [m.id, m.progression_anchor_week]));
    expect(anchors).toEqual({ b1: 2, b2: 3 });
  });
});

describe('pulls past 1,000 rows', () => {
  test('every custom exercise and lift target arrives', async () => {
    const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    mockCloud.tables.custom_exercises = many(1003, (i) => ({ id: `c${i}`, user_id: U, name: `Custom ${i}`, updated_at: iso(T0), deleted_at: null }));
    mockCloud.tables.exercise_goals = many(1002, (i) => ({ id: `g${i}`, user_id: U, exercise_id: `c${i}`, target_weight: 100, target_reps: 5, updated_at: iso(T0), created_at: iso(T0), deleted_at: null }));
    await pullFromCloud(U);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 1').get().n).toBe(1003);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM exercise_goals').get().n).toBe(1002);
  });
});

describe('a failed pull is counted', () => {
  test('a refused read, and no signal at all; a table not in the cloud yet is not a failure', async () => {
    const during = async () => {
      const before = pullErrorTotals().count;
      await pullFromCloud(U);
      return pullErrorTotals().count - before;
    };
    expect(await during()).toBe(0);
    mockCloud.failTable = 'morning_weights';
    expect(await during()).toBeGreaterThan(0);
    mockCloud.failMessage = "Could not find the table 'public.morning_weights' in the schema cache";
    expect(await during()).toBe(0);
    mockCloud.failTable = null;
    mockCloud.offline = true;
    const before = pullErrorTotals();
    expect(await during()).toBeGreaterThan(0);
    expect(pullErrorTotals().network - before.network).toBe(pullErrorTotals().count - before.count);
  });
});

describe('preferences', () => {
  const KEY = '@volyume_meal_labels';
  const cloudValue = () => mockCloud.tables.user_prefs.find((r) => r.key === KEY)?.value;
  const setCloud = (value) => { mockCloud.tables.user_prefs = [{ id: KEY, key: KEY, user_id: U, value, updated_at: iso(Date.now()) }]; };

  test('a value unchanged here never goes over a newer one; a change made here does', async () => {
    setCloud('old');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(KEY)).toBe('old');
    setCloud('changed on the other phone');
    await bulkUploadLocalData(U, U);
    expect(cloudValue()).toBe('changed on the other phone');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(KEY)).toBe('changed on the other phone');

    await AsyncStorage.setItem(KEY, 'changed here');
    mockCloud.tables.user_prefs = [];
    await bulkUploadLocalData(U, U);
    expect(mockCloud.tables.user_prefs.some((r) => r.key === KEY && r.value === 'changed here')).toBe(true);
  });

  test('a restore reads them first and tells the open screen; later pulls read them once', async () => {
    const reads = [];
    mockCloud.onRead = (t) => reads.push(t);
    setCloud('mine');
    mockCloud.tables.workouts = [{ id: 'w1', user_id: U, started_at: iso(T0), is_completed: true, updated_at: iso(T0), deleted_at: null }];
    mockMarkDataPulled.mockClear();
    await pullFromCloud(U);
    // The body profile row (the Wellbeing check score) comes before everything, then the preferences.
    expect(reads.slice(0, 2)).toEqual(['user_body_profile', 'user_prefs']);
    expect(mockMarkDataPulled).toHaveBeenCalledTimes(1);
    reads.length = 0;
    await pullFromCloud(U);
    expect(reads.filter((t) => t === 'user_prefs')).toHaveLength(1);
  });
});

describe('a weigh-in saved while that day\'s delete is waiting out its Undo', () => {
  const {
    holdWeighInDelete, isWeighInDeleteHeld, releaseWeighInDelete,
  } = require('../heldWeighInDeletes');

  test('is no longer held, wherever it is saved from; another day still is', async () => {
    const day = new Date(2026, 5, 10, 8).getTime();
    await dbm.logMorningWeight(U, { weightKg: 80, loggedAt: day });
    await dbm.logMorningWeight(U, { weightKg: 79, loggedAt: day - 86400000 });
    const [today, before] = raw.prepare('SELECT id FROM morning_weights ORDER BY logged_at DESC').all().map((r) => r.id);
    holdWeighInDelete([today, before]);
    await dbm.logMorningWeight(U, { weightKg: 81, loggedAt: day + 3600000 });
    expect(isWeighInDeleteHeld(today)).toBe(false);
    expect(isWeighInDeleteHeld(before)).toBe(true);
    releaseWeighInDelete([before]);
    expect(isWeighInDeleteHeld(before)).toBe(false);
  });
});

test('a workout\'s sets that share a number come back in the order they were logged, whatever order a pull wrote them', async () => {
  await dbm.createWorkoutSet({ userId: U, workoutId: 'wOrder', exerciseId: 'second', setNumber: 1, actualReps: 5, weight: 10, createdAt: 2000 });
  await dbm.createWorkoutSet({ userId: U, workoutId: 'wOrder', exerciseId: 'first', setNumber: 1, actualReps: 5, weight: 10, createdAt: 1000 });
  expect((await dbm.getWorkoutSetsForWorkout('wOrder')).map((s) => s.exerciseId)).toEqual(['first', 'second']);
});
