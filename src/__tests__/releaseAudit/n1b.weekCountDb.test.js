/**
 * RELEASE AUDIT N1 (N-02): the calendar-week "finished" count that the coach, check-in, weekly story, widgets and
 * review read (database.getWeeklySessionStats) must say the same "done of planned" as Today (LOC-1118: finished =
 * completed + ended early, one per required plan session).
 *
 * Real in-memory SQLite, as capabilityAdherence.test.js does.
 */
jest.mock('../../lib/dbCrypto', () => {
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
jest.mock('../../lib/sync', () => ({ scheduleSync: () => {} }));

const { db, getWeeklySessionStats } = require('../../lib/database');

const U = 'u-n02';
const WEEK = Date.UTC(2026, 5, 7, 23, 0); // Mon 8 Jun 2026 00:00 BST
const H = 3600000;
let n = 0;
async function plan(id, routineIds) {
  const d = await db();
  await d.runAsync('INSERT INTO programmes (id, user_id, name, is_active, is_library, created_at, updated_at) VALUES (?, ?, ?, 1, 0, 1, 1)', [id, U, 'Plan']);
  for (const r of routineIds) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('INSERT INTO routines (id, user_id, name, is_active, programme_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, 1, 1)', [r, U, r, id]);
  }
}
async function done(routineId, at) {
  const d = await db();
  n += 1;
  const id = `w${n}`;
  await d.runAsync('INSERT INTO workouts (id, user_id, routine_id, name, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)', [id, U, routineId, 'S', at, at, at]);
  await d.runAsync("INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, actual_reps, weight, created_at) VALUES (?, ?, ?, 'x', 1, 5, 50, ?)", [`s${n}`, U, id, at]);
}

describe('N-02 getWeeklySessionStats.finished follows the plan-session rule', () => {
  beforeAll(async () => {
    await db();
    await plan('p1', ['A', 'B', 'C', 'D']);
    await done('A', WEEK + 1 * H);
    await done('A', WEEK + 30 * H); // the same session done twice
    await done('B', WEEK + 50 * H);
    await done('C', WEEK + 70 * H);
  });

  test('a duplicate of one planned session counts once: A, A, B, C of a 4-session plan = 3 of 4 (as Today says)', async () => {
    // Hand: distinct plan sessions finished = {A, B, C} = 3; planned = 4 routines.
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.planned).toBe(4);
    expect(s.finished).toBe(3);
  });

  test('an unplanned extra workout never takes the count past the plan: + a blank workout still 3 of 4', async () => {
    await done(null, WEEK + 90 * H);
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.finished).toBe(3);
  });

  test('the fourth distinct session reads 4 of 4 and the count never exceeds the plan', async () => {
    await done('D', WEEK + 110 * H);
    await done('D', WEEK + 120 * H);
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.finished).toBe(4);
    expect(s.finished).toBeLessThanOrEqual(s.planned);
  });
});
