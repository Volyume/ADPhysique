/**
 * Correcting a finished session is all or nothing, on real SQLite with real
 * transactions. Before, each write stood alone: a save that failed part-way
 * left the new sets behind, and trying again added them a second time.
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
    withTransactionAsync: async (fn) => {
      raw.exec('BEGIN');
      try { await fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
    isInTransactionSync: () => raw.isTransaction === true,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../sync', () => ({ syncWorkout: jest.fn(async () => {}), deleteWorkoutSetFromCloud: jest.fn(async () => true) }));
jest.mock('../widgets/writer', () => ({ writeWidgetSnapshot: jest.fn(async () => {}) }));

const dbm = require('../database');
const { applySessionCorrection, draftFromRows } = require('../sessionCorrection');

const U = 'u';
const T0 = new Date(2026, 5, 10, 10).getTime();
let raw;
const stored = () => raw.prepare('SELECT exercise_id, set_number, weight, created_at FROM workout_sets ORDER BY created_at').all().map((r) => ({ ...r }));

beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });

test('a save that fails part-way changes nothing, and trying again adds each set once', async () => {
  raw.prepare('INSERT INTO workouts (id, user_id, started_at, ended_at, is_completed, created_at, updated_at) VALUES (?,?,?,?,1,?,?)').run('w1', U, T0, T0 + 1000, T0, T0);
  for (const n of [1, 2]) await dbm.createWorkoutSet({ userId: U, workoutId: 'w1', exerciseId: 'bench', exerciseName: 'Bench', setNumber: n, actualReps: 5, weight: 100, createdAt: T0 + n });
  const originalRows = await dbm.getWorkoutSetsForWorkout('w1');
  const workout = await dbm.getWorkoutById('w1');
  const sets = draftFromRows(originalRows);
  sets[0] = { ...sets[0], weight: '80' };
  const draft = {
    startedAt: T0 - 86400000, notes: '', sets: [sets[0], { ...sets[1], id: null, key: 'new', weight: '90' }],
  };
  const before = stored();
  const save = () => applySessionCorrection({ userId: U, workout, originalRows, draft });

  raw.exec("CREATE TRIGGER stop_it BEFORE UPDATE OF set_count ON workouts BEGIN SELECT RAISE(ABORT, 'disk full'); END");
  await expect(save()).rejects.toThrow(/disk full/);
  expect(stored()).toEqual(before);

  raw.exec('DROP TRIGGER stop_it');
  const res = await save();
  expect(res.setCount).toBe(2);
  expect(stored().map((r) => [r.set_number, r.weight])).toEqual([[1, 80], [2, 90]]);
  // The queue is free again: an ordinary logged set is not left waiting.
  await dbm.createWorkoutSet({ userId: U, workoutId: 'w1', exerciseId: 'bench', setNumber: 3, actualReps: 5, weight: 70 });
  expect(stored()).toHaveLength(3);
});
