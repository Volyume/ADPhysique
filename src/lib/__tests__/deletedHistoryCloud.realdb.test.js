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
  for (const t of ['workouts', 'workout_sets', 'pending_sync_ops', 'morning_weights', 'peak_week_plans', 'programmes', 'routines']) raw.prepare(`DELETE FROM ${t}`).run();
  Object.assign(mockCloud, { offline: false, failTable: null, onRead: null });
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
