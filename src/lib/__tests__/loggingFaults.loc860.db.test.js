/**
 * loggingFaults.loc860.db.test.js - LOC-860: what the logger's save path
 * stores, against real SQLite through the real init path (the same harness as
 * database.entryTyped.test.js).
 *
 * A deload-week entry that carries a prescribed target RIR is stored with a
 * null `rir` (F-169), and a per-side set is stored as ONE row whose
 * `left_reps` and `right_reps` hold its prescribed count (F-171). Both go
 * through loggedSetFields, the one function the screen's save uses.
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
jest.mock('../sync', () => ({ scheduleSync: () => {} }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { db, createWorkoutSet } = require('../database');
const { loggedSetFields } = require('../loggedSetFields');

let conn;
beforeAll(async () => { conn = await db(); });

const rowOf = (id) => conn.getFirstAsync('SELECT rir, left_reps, right_reps, actual_reps FROM workout_sets WHERE id = ?', [id]);
const base = { userId: 'u-860', workoutId: 'w-860', exerciseId: 'ex-860', actualReps: 8, weight: 60 };

describe('the stored row', () => {
  test('F-169: a deload-week entry seeded with a target RIR is stored with rir NULL', async () => {
    const entry = { weight: 60, reps: 8, setType: 'straight', targetRir: 3, rir: 3 };
    const performed = loggedSetFields({ entry });
    const set = await createWorkoutSet({ ...base, setNumber: 1, rir: performed.rir, leftReps: performed.leftReps, rightReps: performed.rightReps });
    expect((await rowOf(set.id)).rir).toBeNull();
  });

  test('F-171: a per-side set is one row carrying its count as both sides', async () => {
    const performed = loggedSetFields({ entry: { rir: null }, sideReps: 9 });
    const set = await createWorkoutSet({ ...base, setNumber: 2, actualReps: 9, rir: performed.rir, leftReps: performed.leftReps, rightReps: performed.rightReps });
    expect(await rowOf(set.id)).toMatchObject({ left_reps: 9, right_reps: 9, actual_reps: 9, rir: null });
    const rows = await conn.getAllAsync("SELECT id FROM workout_sets WHERE workout_id = 'w-860' AND set_number = 2");
    expect(rows).toHaveLength(1);
  });

  test('an ordinary set leaves both sides empty', async () => {
    const performed = loggedSetFields({ entry: {} });
    const set = await createWorkoutSet({ ...base, setNumber: 3, rir: performed.rir, leftReps: performed.leftReps, rightReps: performed.rightReps });
    expect(await rowOf(set.id)).toMatchObject({ left_reps: null, right_reps: null, rir: null });
  });
});
