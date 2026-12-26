// 2026-12-26 (diary order): food_entries.sort_index was appended (a nullable column), so every offset from the head
// below moved by one again (the same mechanical +1 re-anchor).
/**
 * Lift targets restore (Sentry VOLYUME-3R, 2026-12-21).
 *
 * Every pulled target threw "table exercise_goals has no column named
 * target_reps", so none restored. Against the REAL database.js and sync.js on an
 * in-memory SQLite: the pull applies, a delete is a tombstone that travels, the
 * newer updated_at wins, and an upgraded database gains the columns.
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
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../supabase', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
// The legacy pull fails closed without Article 9 consent.
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => ({ healthConsent: true }) },
}));
jest.mock('../engineTelemetry', () => ({ track: () => Promise.resolve() }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: () => Promise.resolve() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
  getAllKeys: jest.fn().mockResolvedValue([]),
  multiGet: jest.fn().mockResolvedValue([]),
  multiSet: jest.fn().mockResolvedValue(undefined),
  multiRemove: jest.fn().mockResolvedValue(undefined),
}));

const { DatabaseSync } = require('node:sqlite');
const { getSupabaseClient } = require('../supabase');
const dbm = require('../database');
const sync = require('../sync');
const { canonicalExerciseId } = require('../exercise/canonicalId');

let conn;
let seq = 0;
const freshUser = () => `user-goals-${++seq}`;
const iso = (ms) => new Date(ms).toISOString();

const cloudGoal = (over = {}) => ({
  id: 'cg-1', user_id: 'u', exercise_id: 'ex-1', target_weight: 120, target_reps: null,
  target_date: null, notes: null, created_at: iso(1000), updated_at: iso(2000),
  deleted_at: null, achieved_at: null, ...over,
});

const rowsFor = (u) => conn.getAllAsync('SELECT * FROM exercise_goals WHERE user_id = ? ORDER BY id', [u]);

// A client whose reads answer `cloudRows` for exercise_goals (honouring the
// deleted_at filter the pull asks for) and nothing else, and which records
// every exercise_goals upsert.
function client(cloudRows = []) {
  const pushed = [];
  const from = (table) => {
    let rows = table === 'exercise_goals' ? cloudRows : [];
    const chain = new Proxy({}, {
      get(_t, prop) {
        if (prop === 'then') return (resolve) => resolve({ data: rows, error: null });
        if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: null, error: null });
        if (prop === 'is') return (col, v) => { rows = rows.filter((r) => (r[col] ?? null) === v); return chain; };
        if (prop === 'upsert') {
          return (payload) => {
            if (table === 'exercise_goals') pushed.push(...[].concat(payload));
            return chain;
          };
        }
        return () => chain;
      },
    });
    return chain;
  };
  getSupabaseClient.mockReturnValue({
    from,
    rpc: async () => ({ data: null, error: null }),
    auth: { getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }) },
  });
  return pushed;
}

const pull = async (u, rows) => { client(rows); await sync.pullFromCloud(u); };
const push = async (u) => { const pushed = client(); await sync.bulkUploadLocalData(u, u); return pushed; };

beforeAll(async () => { conn = await dbm.db(); });

test('a pulled cloud target restores', async () => {
  const u = freshUser();
  await pull(u, [cloudGoal({ id: `g-${u}`, target_date: '1764547200000' })]);
  const goal = await dbm.getExerciseGoal(u, 'ex-1');
  expect(goal).toMatchObject({
    id: `g-${u}`, targetWeight: 120, targetDate: 1764547200000, createdAt: 1000, updatedAt: 2000,
  });
});

test('a deleted target stays deleted when an older cloud copy is pulled', async () => {
  const u = freshUser();
  const id = await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  await dbm.deleteExerciseGoal(u, 'ex-1');
  await pull(u, [cloudGoal({ id })]);
  expect(await dbm.getExerciseGoal(u, 'ex-1')).toBeNull();
  expect(await rowsFor(u)).toHaveLength(1);
});

test('the push carries the tombstone, and the target date as text', async () => {
  const u = freshUser();
  await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100, targetDate: 1764547200000 });
  await dbm.deleteExerciseGoal(u, 'ex-1');
  const [row] = await push(u);
  const [local] = await rowsFor(u);
  expect(row.deleted_at).toBe(iso(local.deleted_at));
  expect(row.updated_at).toBe(iso(local.updated_at));
  expect(row.target_date).toBe('1764547200000');
  expect(row.achieved_at).toBeNull();
});

test('a newer cloud tombstone deletes the local target; a tombstone for a new device stays hidden', async () => {
  const u = freshUser();
  const id = await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  const later = Date.now() + 60000;
  await pull(u, [
    cloudGoal({ id, updated_at: iso(later), deleted_at: iso(later) }),
    cloudGoal({ id: `other-${u}`, exercise_id: 'ex-2', deleted_at: iso(2000) }),
  ]);
  expect(await dbm.getExerciseGoal(u, 'ex-1')).toBeNull();
  expect(await dbm.getExerciseGoal(u, 'ex-2')).toBeNull();
});

test('save after delete revives the same id', async () => {
  const u = freshUser();
  const id = await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  await dbm.markGoalAchieved(id);
  await dbm.deleteExerciseGoal(u, 'ex-1');
  expect(await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 110 })).toBe(id);
  expect(await dbm.getExerciseGoal(u, 'ex-1')).toMatchObject({ id, targetWeight: 110, deletedAt: null, achievedAt: null });
});

test('an older cloud row does not overwrite a newer local one', async () => {
  const u = freshUser();
  const id = await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  await pull(u, [cloudGoal({ id, target_weight: 55 })]);
  expect((await dbm.getExerciseGoal(u, 'ex-1')).targetWeight).toBe(100);
});

test('a local row with no updated_at gives way to the cloud row', async () => {
  const u = freshUser();
  await conn.runAsync('INSERT INTO exercise_goals (id, user_id, exercise_id, target_weight, created_at) VALUES (?, ?, ?, 90, 1)', [`g-${u}`, u, 'ex-1']);
  await pull(u, [cloudGoal({ id: `g-${u}` })]);
  expect((await dbm.getExerciseGoal(u, 'ex-1')).targetWeight).toBe(120);
});

test('a different cloud id for the same exercise leaves one row, the newer', async () => {
  const u = freshUser();
  await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  await pull(u, [cloudGoal({ id: `older-${u}`, target_weight: 50 })]);
  expect(await rowsFor(u)).toHaveLength(1);
  expect((await dbm.getExerciseGoal(u, 'ex-1')).targetWeight).toBe(100);
  await pull(u, [cloudGoal({ id: `newer-${u}`, target_weight: 130, updated_at: iso(Date.now() + 60000) })]);
  const rows = await rowsFor(u);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ id: `newer-${u}`, target_weight: 130 });
});

test('achieved_at goes up and comes back on a second phone', async () => {
  const u = freshUser();
  const id = await dbm.saveExerciseGoal(u, 'ex-1', { targetWeight: 100 });
  await dbm.markGoalAchieved(id);
  const [row] = await push(u);
  const [local] = await rowsFor(u);
  expect(local.updated_at).toBeGreaterThanOrEqual(local.achieved_at);
  expect(row.achieved_at).toBe(iso(local.achieved_at));
  await conn.runAsync('DELETE FROM exercise_goals WHERE user_id = ?', [u]);
  await pull(u, [{ ...row }]);
  expect((await dbm.getExerciseGoal(u, 'ex-1')).achievedAt).toBe(local.achieved_at);
});

test('a target pulled under a retired exercise id lands on the survivor', async () => {
  const u = freshUser();
  const retired = canonicalExerciseId('Lateral Raise Machine');
  await pull(u, [cloudGoal({ id: `g-${u}`, exercise_id: retired })]);
  expect(await dbm.getExerciseGoal(u, canonicalExerciseId('Machine Lateral Raise'))).not.toBeNull();
});

test('the retired-id repair and the exercise merge keep the live target over a tombstone', async () => {
  const u = freshUser();
  const retired = canonicalExerciseId('Lateral Raise Machine');
  const survivor = canonicalExerciseId('Machine Lateral Raise');
  await dbm.saveExerciseGoal(u, survivor, { targetWeight: 40 });
  await dbm.deleteExerciseGoal(u, survivor);
  await dbm.saveExerciseGoal(u, retired, { targetWeight: 50 });
  await dbm.repairRetiredExerciseReferences();
  expect((await dbm.getExerciseGoal(u, survivor))?.targetWeight).toBe(50);

  await dbm.saveExerciseGoal(u, 'merge-to', { targetWeight: 60 });
  await dbm.deleteExerciseGoal(u, 'merge-to');
  await dbm.saveExerciseGoal(u, 'merge-from', { targetWeight: 70 });
  await dbm.mergeExerciseIdInto('merge-from', 'merge-to');
  expect((await dbm.getExerciseGoal(u, 'merge-to'))?.targetWeight).toBe(70);
});

// An upgraded row is stamped with its own last known change (reached, else set). Left empty it would count as older
// than the copy an earlier build pushed, and the first pull would replace it with that copy, which has no "reached".
test('an upgraded database gains the two columns, keeps its rows and stamps them with their last change', async () => {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`CREATE TABLE exercise_goals (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, exercise_id TEXT NOT NULL,
    target_weight REAL NOT NULL, target_date INTEGER, created_at INTEGER NOT NULL,
    achieved_at INTEGER, UNIQUE(user_id, exercise_id))`);
  raw.exec('CREATE TABLE user_body_profile (id TEXT PRIMARY KEY)'); // the scoff_score_at step ALTERs this table
  raw.exec('CREATE TABLE food_entries (id TEXT PRIMARY KEY)'); // the sort_index step ALTERs this table
  raw.exec("INSERT INTO exercise_goals VALUES ('g', 'u', 'e', 100, NULL, 5, 6)");
  raw.exec("INSERT INTO exercise_goals VALUES ('h', 'u', 'f', 80, NULL, 7, NULL)");
  raw.exec(`PRAGMA user_version = ${dbm.CURRENT_SCHEMA_VERSION - 3}`);
  await dbm.runMigrations({
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
  });
  expect(raw.prepare('SELECT * FROM exercise_goals').all()).toEqual([
    { id: 'g', user_id: 'u', exercise_id: 'e', target_weight: 100, target_date: null, created_at: 5, achieved_at: 6, updated_at: 6, deleted_at: null },
    { id: 'h', user_id: 'u', exercise_id: 'f', target_weight: 80, target_date: null, created_at: 7, achieved_at: null, updated_at: 7, deleted_at: null },
  ]);
});
