/**
 * Deletions, restores and corrections against the cloud copy.
 *
 * Real SQLite (node:sqlite) through the REAL database.js, syncQueue.js and
 * sync.js; the cloud is a small in-memory PostgREST stand-in. Each block was
 * written to fail on the code before it:
 *  - "Clear workout history" removed only this phone's rows, so the next pull
 *    (and every later sign-in) brought the sessions back;
 *  - a pull brought back a set whose cloud delete was still queued;
 *  - a queued weigh-in replayed over a later correction of it;
 *  - a peak week edit not yet pushed was reverted by the pull;
 *  - a session restored from a backup kept the cloud's deleted mark, so the
 *    next pull deleted it again;
 *  - a sign-in restore wrote the plan before its sessions, so Home read (and
 *    the plan rebuild could act on) a plan with none.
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
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ healthConsent: true, user: { id: 'u' } }) },
}));

// The cloud: tables of rows, with the filters these paths use.
const mockCloud = { tables: {}, offline: false, failTable: null, onRead: null };
jest.mock('../supabase', () => {
  const from = (table) => {
    const filters = [];
    let op = { kind: 'select' };
    const run = () => {
      if (mockCloud.offline) throw new Error('Network request failed');
      if (mockCloud.failTable === table) return { data: null, error: { message: 'boom' } };
      if (op.kind === 'select') mockCloud.onRead?.(table);
      const all = mockCloud.tables[table] ?? (mockCloud.tables[table] = []);
      const hit = all.filter((r) => filters.every((f) => f(r)));
      if (op.kind === 'delete') mockCloud.tables[table] = all.filter((r) => !hit.includes(r));
      if (op.kind === 'update') hit.forEach((r) => Object.assign(r, op.patch));
      if (op.kind === 'upsert') {
        mockCloud.onUpsert?.(table, [].concat(op.rows));
        for (const row of [].concat(op.rows)) {
          const old = all.find((r) => r.id === row.id);
          if (!old) all.push({ ...row });
          else if (!(Date.parse(row.updated_at) < Date.parse(old.updated_at))) Object.assign(old, row);
        }
      }
      return { data: op.kind === 'select' ? hit.map((r) => ({ ...r })) : null, error: null };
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
const { drainSyncQueue, enqueueSyncOp, getPendingDeleteOpCount } = require('../syncQueue');
const { pullFromCloud, bulkUploadLocalData, cancelScheduledSync } = require('../sync');
const { getSupabaseClient } = require('../supabase');

const U = 'u';
const T0 = Date.now() - 5 * 86400000;
const iso = (ms) => new Date(ms).toISOString();
let raw;

function seedCloud() {
  mockCloud.tables = {
    workouts: ['w1', 'w2'].map((id) => ({
      id, user_id: U, started_at: iso(T0), ended_at: iso(T0 + 1000), is_completed: true, updated_at: iso(T0), deleted_at: null,
    })),
    workout_sets: ['w1', 'w2'].flatMap((w) => [1, 2].map((n) => ({
      id: `${w}-s${n}`, user_id: U, workout_id: w, exercise_id: 'ex', set_number: n, actual_reps: 8, weight: 100, updated_at: iso(T0),
    }))),
  };
}
const localIds = (table) => raw.prepare(`SELECT id FROM ${table} WHERE user_id = ? ORDER BY id`).all(U).map((r) => r.id);
const drain = async () => {
  raw.prepare('UPDATE pending_sync_ops SET next_attempt_at = 0').run();
  await drainSyncQueue(getSupabaseClient(), U);
};
const settle = () => new Promise((r) => setTimeout(r, 20));

beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });
beforeEach(async () => {
  await AsyncStorage.clear();
  for (const t of ['workouts', 'workout_sets', 'pending_sync_ops', 'morning_weights', 'peak_week_plans', 'programmes', 'routines', 'session_resolutions']) raw.prepare(`DELETE FROM ${t}`).run();
  Object.assign(mockCloud, { offline: false, failTable: null, onRead: null, onUpsert: null });
  seedCloud();
});
afterEach(() => cancelScheduledSync());

describe('Clear workout history', () => {
  test('offline: the delete is queued, a pull brings nothing back, and the drain removes the cloud copy', async () => {
    await pullFromCloud(U);
    expect(localIds('workouts')).toEqual(['w1', 'w2']);

    mockCloud.offline = true;
    await dbm.clearWorkoutHistory(U);
    await settle();
    expect(localIds('workouts')).toEqual([]);
    expect(await getPendingDeleteOpCount(U)).toEqual({ ok: true, count: 1 });

    mockCloud.offline = false;
    await pullFromCloud(U);
    expect(localIds('workouts')).toEqual([]);
    expect(localIds('workout_sets')).toEqual([]);

    await drain();
    expect(mockCloud.tables.workout_sets).toEqual([]);
    expect(mockCloud.tables.workouts.every((w) => w.deleted_at)).toBe(true);
    expect(await getPendingDeleteOpCount(U)).toEqual({ ok: true, count: 0 });

    await AsyncStorage.clear(); // a later sign-in: no cursors, a full pull
    await pullFromCloud(U);
    expect(localIds('workouts')).toEqual([]);
  });

  test('a session logged after the clear is not touched by a late replay', async () => {
    await pullFromCloud(U);
    mockCloud.offline = true;
    await dbm.clearWorkoutHistory(U);
    await settle();
    mockCloud.offline = false;
    mockCloud.tables.workouts.push({ id: 'new', user_id: U, is_completed: true, started_at: iso(Date.now()), updated_at: iso(Date.now()), deleted_at: null });
    await drain();
    expect(mockCloud.tables.workouts.find((w) => w.id === 'new').deleted_at).toBeNull();
  });
});

describe('Clear workout history and the plan week', () => {
  const DAY = 86400000;
  const live = () => raw.prepare('SELECT routine_id AS r, resolution AS s FROM session_resolutions WHERE deleted_at IS NULL ORDER BY routine_id').all().map((x) => `${x.r}:${x.s}`);
  const seed = () => {
    mockCloud.tables.programmes = [{ id: 'plan', user_id: U, name: 'Plan', is_active: true, updated_at: iso(T0) }];
    mockCloud.tables.routines = ['r1', 'r2'].map((id) => ({ id, user_id: U, name: id, programme_id: 'plan', updated_at: iso(T0) }));
    mockCloud.tables.mesocycles = [{ id: 'b1', user_id: U, name: 'Block', start_date: iso(Date.now() - DAY).slice(0, 10), end_date: iso(Date.now() + 40 * DAY).slice(0, 10), planned_weeks: 6, is_active: true, progression_anchor_week: 1, block_ledger: { version: 1 }, created_at: iso(T0), updated_at: iso(T0) }];
    mockCloud.tables.mesocycle_weeks = [1, 2].map((n) => ({ id: `k${n}`, user_id: U, mesocycle_id: 'b1', week_number: n, updated_at: iso(T0) }));
    mockCloud.tables.workouts.forEach((w, i) => Object.assign(w, { routine_id: `r${i + 1}`, mesocycle_id: 'b1', mesocycle_week_id: 'k1' }));
    mockCloud.tables.session_resolutions = [1, 2].map((n) => ({
      id: `sr_k1_r${n}`, user_id: U, mesocycle_week_id: 'k1', routine_id: `r${n}`, mesocycle_id: 'b1', resolution: 'ended_early', workout_id: `w${n}`,
      resolved_at: iso(T0), created_at: iso(T0), updated_at: iso(T0), deleted_at: null,
    }));
  };
  const position = () => require('../programmePosition').resolveProgrammePosition(U);
  afterEach(() => { for (const t of ['mesocycles', 'mesocycle_weeks']) raw.prepare(`DELETE FROM ${t}`).run(); });

  test('the cleared sessions are to do again, the block keeps its place, and the cloud agrees', async () => {
    seed();
    await pullFromCloud(U);
    expect((await position()).weekResolved).toBe(true);

    mockCloud.offline = true;
    await dbm.clearWorkoutHistory(U);
    await settle();
    expect(live()).toEqual([]);
    mockCloud.offline = false;
    await pullFromCloud(U); // the cloud's marks are still live here
    expect(live()).toEqual([]);

    const after = await position();
    expect(after).toMatchObject({ weekResolved: false, activeWeekIndex: 1, candidateFloorWeek: 1, legacyBlock: false });
    expect(after.sessions.map((s) => s.state)).toEqual(['outstanding', 'outstanding']);
    expect(raw.prepare('SELECT block_ledger AS l FROM mesocycles').get().l).toBe('{"version":1}');

    await bulkUploadLocalData(U, U);
    expect(mockCloud.tables.session_resolutions.every((r) => r.deleted_at)).toBe(true);
    raw.prepare('DELETE FROM session_resolutions').run();
    await AsyncStorage.clear(); // another phone, or a later sign-in
    await pullFromCloud(U);
    expect(live()).toEqual([]);
  });

  test('a phone that still holds the marks loses them on its next pull', async () => {
    seed();
    await pullFromCloud(U);
    expect(live()).toHaveLength(2);
    mockCloud.tables.session_resolutions.forEach((r) => Object.assign(r, { deleted_at: iso(Date.now()), updated_at: iso(Date.now()) }));
    await pullFromCloud(U);
    expect(live()).toEqual([]);
  });

  test('a workout in progress is left alone and everything else goes', async () => {
    await pullFromCloud(U);
    const now = Date.now();
    raw.prepare('INSERT INTO workouts (id, user_id, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)').run('open', U, now, now, now);
    raw.prepare('INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)').run('open-s1', U, 'open', 'ex', now, now);
    // Its row and set are already in the cloud, and both sessions have a video.
    mockCloud.tables.workouts.push({ id: 'open', user_id: U, started_at: iso(now), is_completed: false, updated_at: iso(now) });
    mockCloud.tables.workout_sets.push({ id: 'open-s1', user_id: U, workout_id: 'open', exercise_id: 'ex', set_number: 1, updated_at: iso(now) });
    for (const w of ['w1', 'open']) {
      raw.prepare('INSERT INTO workout_clips (id, user_id, workout_id, uri, duration_ms, created_at, source) VALUES (?, ?, ?, ?, 1000, ?, ?)').run(`clip-${w}`, U, w, `file:///clips/${w}.mp4`, now, 'camera');
    }
    await dbm.clearWorkoutHistory(U, { keepWorkoutId: 'open' });
    await settle();
    await drain();
    await pullFromCloud(U);
    expect(localIds('workouts')).toEqual(['open']);
    expect(localIds('workout_sets')).toEqual(['open-s1']);
    expect(localIds('workout_clips')).toEqual(['clip-open']);
    raw.prepare('DELETE FROM workout_clips').run();
    const gone = Object.fromEntries(mockCloud.tables.workouts.map((w) => [w.id, !!w.deleted_at]));
    expect(gone).toEqual({ w1: true, w2: true, open: false });
    expect(mockCloud.tables.workout_sets.find((x) => x.id === 'open-s1').deleted_at ?? null).toBeNull();
  });

  test('a cleared session can be skipped or ended early again', async () => {
    await pullFromCloud(U);
    await dbm.clearWorkoutHistory(U);
    await bulkUploadLocalData(U, U);
    await settle();
    await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: 'r1', mesocycleId: 'b1', resolution: 'skipped_by_user' });
    await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: 'r2', mesocycleId: 'b1', resolution: 'ended_early', workoutId: 'w9' });
    await bulkUploadLocalData(U, U);
    await pullFromCloud(U);
    expect(live()).toEqual(['r1:skipped_by_user', 'r2:ended_early']);
    expect(mockCloud.tables.session_resolutions.every((r) => r.deleted_at === null)).toBe(true);
  });

  test('a skip stays, and marks left by an earlier clear go even with no workouts', async () => {
    await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: 'r1', resolution: 'skipped_by_user' });
    await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: 'r2', resolution: 'ended_early', workoutId: 'gone' });
    await dbm.clearWorkoutHistory(U);
    expect(live()).toEqual(['r1:skipped_by_user']);
  });

  test('a backup restored after the clear brings the marks back for good', async () => {
    seed();
    await pullFromCloud(U);
    const tables = Object.fromEntries(dbm.BACKUP_TABLES.map((t) => [t, []]));
    for (const t of ['programmes', 'routines', 'mesocycles', 'mesocycle_weeks', 'workouts', 'workout_sets', 'session_resolutions']) {
      tables[t] = raw.prepare(`SELECT * FROM ${t}`).all().map((r) => ({ ...r, user_id: U }));
    }
    await dbm.clearWorkoutHistory(U);
    await settle();
    await bulkUploadLocalData(U, U);
    await new Promise((r) => setTimeout(r, 5));
    await dbm.restoreAllTables({ tables }, U);
    await pullFromCloud(U);
    expect(live()).toEqual(['r1:ended_early', 'r2:ended_early']);
    await bulkUploadLocalData(U, U);
    expect(mockCloud.tables.session_resolutions.every((r) => r.deleted_at === null)).toBe(true);
  });
});

test('a pull does not bring back a set whose cloud delete is still queued', async () => {
  await pullFromCloud(U);
  raw.prepare('DELETE FROM workout_sets WHERE id = ?').run('w1-s2');
  await enqueueSyncOp('workout_set_delete', 'w1-s2', U);
  await pullFromCloud(U); // the newest session is pulled again every time
  expect(localIds('workout_sets')).toEqual(['w1-s1', 'w2-s1', 'w2-s2']);
});

test('a queued weigh-in replayed late does not beat the correction made since', async () => {
  mockCloud.tables.morning_weights = [];
  mockCloud.offline = true;
  const id = await dbm.logMorningWeight(U, { weightKg: 98 });
  await settle();
  mockCloud.offline = false;
  await dbm.updateMorningWeightById(U, id, { weightKg: 89 });
  mockCloud.tables.morning_weights = [{ id, user_id: U, weight_kg: 89, updated_at: iso(Date.now()) }];
  await drain();
  expect(mockCloud.tables.morning_weights[0].weight_kg).toBe(89);
});

test('a peak week edit not yet pushed is not reverted by the older cloud row', async () => {
  const cloudRow = { id: 'p1', show_date: '2027-05-01', status: 'active', created_at: iso(T0), updated_at: iso(T0) };
  await dbm.insertOrUpdatePeakWeekPlanFromCloud(U, cloudRow);
  await dbm.setPeakWeekShowDate(U, '2027-06-12');
  await dbm.insertOrUpdatePeakWeekPlanFromCloud(U, cloudRow);
  expect((await dbm.getActivePeakWeekPlan(U)).showDate).toBe('2027-06-12');
  await dbm.insertOrUpdatePeakWeekPlanFromCloud(U, { ...cloudRow, show_date: '2027-07-01', updated_at: iso(Date.now() + 1000) });
  expect((await dbm.getActivePeakWeekPlan(U)).showDate).toBe('2027-07-01');
});

test('sessions restored from a backup after a clear stay restored', async () => {
  await pullFromCloud(U);
  const tables = Object.fromEntries(dbm.BACKUP_TABLES.map((t) => [t, []]));
  tables.workouts = raw.prepare('SELECT * FROM workouts').all().map((r) => ({ ...r }));
  tables.workout_sets = raw.prepare('SELECT * FROM workout_sets').all().map((r) => ({ ...r }));
  await dbm.clearWorkoutHistory(U);
  await settle();
  expect(mockCloud.tables.workouts.every((w) => w.deleted_at)).toBe(true);

  await new Promise((r) => setTimeout(r, 5));
  await dbm.restoreAllTables({ tables }, U);
  await pullFromCloud(U); // before the queued op has run
  expect(localIds('workouts')).toEqual(['w1', 'w2']);
  await drain();
  expect(mockCloud.tables.workouts.every((w) => w.deleted_at === null)).toBe(true);
  await pullFromCloud(U);
  expect(localIds('workouts')).toEqual(['w1', 'w2']);
});

test('a restore keeps the queued deletes of sessions that are not in the backup', async () => {
  await pullFromCloud(U);
  const tables = Object.fromEntries(dbm.BACKUP_TABLES.map((t) => [t, []]));
  tables.workouts = raw.prepare("SELECT * FROM workouts WHERE id = 'w1'").all().map((r) => ({ ...r }));
  mockCloud.offline = true;
  await dbm.clearWorkoutHistory(U); // queues w1 and w2
  await settle();
  await enqueueSyncOp('workout_set_delete', 'gone-set', U);
  await dbm.restoreAllTables({ tables }, U);
  // 3, not 2: the restore's own op is counted too, so signing out cannot wipe it before it uploads.
  expect(await getPendingDeleteOpCount(U)).toEqual({ ok: true, count: 3 });
  mockCloud.offline = false;
  await drain();
  const deleted = Object.fromEntries(mockCloud.tables.workouts.map((w) => [w.id, !!w.deleted_at]));
  expect(deleted).toEqual({ w1: false, w2: true });
});

test('a newer cloud block keeps this phone\'s progression anchor', async () => {
  const block = { id: 'b1', name: 'Block', start_date: '2026-12-01', end_date: '2027-01-12', planned_weeks: 6, is_active: true };
  await dbm.insertMesocycleFromCloud(U, { ...block, updated_at: iso(T0) });
  raw.prepare('UPDATE mesocycles SET progression_anchor_week = 1 WHERE id = ?').run('b1');
  await dbm.insertMesocycleFromCloud(U, { ...block, name: 'Renamed', updated_at: iso(T0 + 1000) });
  expect({ ...raw.prepare('SELECT name, progression_anchor_week AS anchor FROM mesocycles WHERE id = ?').get('b1') })
    .toEqual({ name: 'Renamed', anchor: 1 });
});

describe('a sign-in restore', () => {
  beforeEach(() => {
    mockCloud.tables.programmes = [{ id: 'plan', user_id: U, name: 'Plan', is_active: true, updated_at: iso(T0) }];
    mockCloud.tables.routines = [{ id: 'r1', user_id: U, name: 'Day 1', programme_id: 'plan', updated_at: iso(T0) }];
  });

  test('the plan is never readable before its sessions', async () => {
    const seen = [];
    mockCloud.onRead = () => seen.push([localIds('programmes').length, localIds('routines').length]);
    await pullFromCloud(U);
    expect(localIds('programmes')).toEqual(['plan']);
    expect(seen.filter(([plans, routines]) => plans > 0 && routines === 0)).toEqual([]);
  });

  test('when the sessions cannot be read the plan waits for the next pull', async () => {
    mockCloud.failTable = 'routines';
    await pullFromCloud(U);
    expect(localIds('programmes')).toEqual([]);
    mockCloud.failTable = null;
    await pullFromCloud(U);
    expect(localIds('programmes')).toEqual(['plan']);
    expect(localIds('routines')).toEqual(['r1']);
  });

  test('weigh-ins survive a push, a wiped phone and a restore', async () => {
    await dbm.logMorningWeight(U, { weightKg: 90, loggedAt: Date.now() - 86400000 });
    await dbm.logMorningWeight(U, { weightKg: 91 });
    await settle();
    await bulkUploadLocalData(U, U);
    raw.prepare('DELETE FROM morning_weights').run();
    await AsyncStorage.clear();
    await pullFromCloud(U);
    expect((await dbm.getMorningWeightsLast14Days(U)).map((w) => w.weightKg)).toEqual([90, 91]);
  });
});

describe('deleting one session that was ended early', () => {
  const marks = () => raw.prepare('SELECT routine_id AS r FROM session_resolutions WHERE deleted_at IS NULL ORDER BY routine_id').all().map((x) => x.r);
  const setUp = async () => {
    await pullFromCloud(U);
    for (const n of [1, 2]) await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: `r${n}`, resolution: 'ended_early', workoutId: `w${n}` });
    await dbm.recordSessionResolution(U, { mesocycleWeekId: 'k1', routineId: 'r3', resolution: 'skipped_by_user' });
    await bulkUploadLocalData(U, U);
  };

  test('its mark goes with it, here and in the cloud, and no other mark does', async () => {
    await setUp();
    await dbm.deleteWorkoutAndSets(U, 'w1');
    expect(marks()).toEqual(['r2', 'r3']);
    await bulkUploadLocalData(U, U);
    await pullFromCloud(U);
    expect(marks()).toEqual(['r2', 'r3']);
    const cloud = Object.fromEntries(mockCloud.tables.session_resolutions.map((r) => [r.routine_id, !!r.deleted_at]));
    expect(cloud).toEqual({ r1: true, r2: false, r3: false });
  });

  test('Undo keeps the session and its mark, here and in the cloud', async () => {
    const { scheduleSessionDelete, cancelSessionDelete } = require('../pendingSessionDelete');
    await setUp();
    scheduleSessionDelete('w1', () => dbm.deleteWorkoutAndSets(U, 'w1'), 10);
    cancelSessionDelete('w1');
    await settle();
    await bulkUploadLocalData(U, U);
    expect(localIds('workouts')).toEqual(['w1', 'w2']);
    expect(marks()).toEqual(['r1', 'r2', 'r3']);
    expect(mockCloud.tables.session_resolutions.every((r) => !r.deleted_at)).toBe(true);
    // The same delete, not undone, does take the mark.
    scheduleSessionDelete('w1', () => dbm.deleteWorkoutAndSets(U, 'w1'), 10);
    await settle(); await settle();
    expect(marks()).toEqual(['r2', 'r3']);
  });
});

describe('a sync round sends only the plan rows that changed', () => {
  const sent = () => {
    const ids = { routines: [], routine_exercises: [] };
    mockCloud.onUpsert = (table, rows) => { ids[table]?.push(...rows.map((r) => r.id)); };
    return ids;
  };
  const setUp = async () => {
    mockCloud.tables.routines = ['r1', 'r2'].map((id) => ({ id, user_id: U, name: id, is_active: 1, updated_at: iso(T0) }));
    mockCloud.tables.routine_exercises = ['r1', 'r2'].map((r) => ({ id: `${r}-e`, user_id: U, routine_id: r, exercise_id: 'ex', updated_at: iso(T0) }));
    await pullFromCloud(U);
  };
  afterEach(() => { raw.prepare('DELETE FROM routine_exercises').run(); });

  test('the first round is complete and an unchanged second one sends none', async () => {
    await setUp();
    const first = sent();
    await bulkUploadLocalData(U, U);
    expect(first).toEqual({ routines: ['r1', 'r2'], routine_exercises: ['r1-e', 'r2-e'] });
    const second = sent();
    await bulkUploadLocalData(U, U);
    expect(second).toEqual({ routines: [], routine_exercises: [] });
  });

  test('a change to one row sends that row, even when its stamp did not move', async () => {
    await setUp();
    await bulkUploadLocalData(U, U);
    raw.prepare('UPDATE routine_exercises SET recommended_sets = 5 WHERE id = ?').run('r1-e');
    raw.prepare('UPDATE routines SET name = ? WHERE id = ?').run('Push', 'r2');
    const ids = sent();
    await bulkUploadLocalData(U, U);
    expect(ids).toEqual({ routines: ['r2'], routine_exercises: ['r1-e'] });
  });

  test('a refused row is offered again', async () => {
    await setUp();
    mockCloud.failTable = 'routine_exercises';
    expect((await bulkUploadLocalData(U, U)).errors).toBeGreaterThan(0);
    mockCloud.failTable = null;
    const ids = sent();
    await bulkUploadLocalData(U, U);
    expect(ids).toEqual({ routines: [], routine_exercises: ['r1-e', 'r2-e'] });
  });

  test('a new sign-in and a restored backup send everything again', async () => {
    const { clearWatermarksForUser, clearPushWatermarksForUser } = require('../sync/watermark');
    await setUp();
    for (const forget of [clearWatermarksForUser, clearPushWatermarksForUser]) {
      await bulkUploadLocalData(U, U);
      await forget(U);
      const ids = sent();
      await bulkUploadLocalData(U, U);
      expect(ids).toEqual({ routines: ['r1', 'r2'], routine_exercises: ['r1-e', 'r2-e'] });
    }
  });
});

describe('a plan\'s folder arriving from the cloud', () => {
  const plan = (over) => ({
    id: 'p1', user_id: U, name: 'Plan', is_active: true, created_at: iso(T0), updated_at: iso(T0), deleted_at: null, folder_id: 'f1', ...over,
  });
  const local = () => ({ ...raw.prepare('SELECT folder_id, updated_at FROM programmes WHERE id = ?').get('p1') });

  // Stamped as edited now, the plan was pushed as a change and pulled again, so
  // one sync round started the next for as long as the app was open.
  test('it is filed without marking the plan as edited here', async () => {
    mockCloud.tables.programmes = [plan()];
    await pullFromCloud(U);
    expect(local()).toEqual({ folder_id: 'f1', updated_at: T0 });
    await pullFromCloud(U);
    expect(local()).toEqual({ folder_id: 'f1', updated_at: T0 });
  });

  test('a newer move made on another phone is taken', async () => {
    mockCloud.tables.programmes = [plan()];
    await pullFromCloud(U);
    Object.assign(mockCloud.tables.programmes[0], { folder_id: null, updated_at: iso(T0 + 5000) });
    await pullFromCloud(U);
    expect(local()).toEqual({ folder_id: null, updated_at: T0 + 5000 });
  });

  test('a move made here and not yet sent is kept', async () => {
    mockCloud.tables.programmes = [plan()];
    await pullFromCloud(U);
    await dbm.setPlanFolder('p1', 'f2');
    await pullFromCloud(U);
    expect(local().folder_id).toBe('f2');
  });
});
