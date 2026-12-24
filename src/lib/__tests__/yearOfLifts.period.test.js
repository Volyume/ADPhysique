/**
 * The period Year of lifts reads (getYearOfLiftsData), on real SQLite through
 * the real database.js.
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
jest.mock('../sync', () => ({ scheduleSync: jest.fn(), syncMorningWeight: jest.fn(() => Promise.resolve()) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../notifications/standDown', () => ({
  standDownMeal: jest.fn(() => Promise.resolve(false)),
  standDownWeighIn: jest.fn(() => Promise.resolve()),
}));
jest.mock('../notifications/scheduler', () => ({
  schedulePlannedMealConfirm: () => Promise.resolve(),
  relayMealRemindersFromPrefs: () => Promise.resolve(),
}));

const dbm = require('../database');

const U = 'u-year';
const DAY = 86400000;

async function workout(id, daysAgo) {
  const d = await dbm.db();
  const at = Date.now() - daysAgo * DAY;
  await d.runAsync(
    'INSERT INTO workouts (id, user_id, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
    [id, U, at, at, at],
  );
}
beforeEach(async () => {
  const d = await dbm.db();
  await d.runAsync('DELETE FROM workouts WHERE user_id = ?', [U]);
});

test('under a year: the period starts at the first workout and the rate uses its weeks', async () => {
  await workout('a', 28);
  await workout('b', 21);
  await workout('c', 14);
  await workout('d', 7);
  const data = await dbm.getYearOfLiftsData(U);
  expect(data.partial).toBe(true);
  expect(data.comparable).toBe(false);
  expect(Math.round((Date.now() - data.yearStart) / DAY)).toBe(28);
  expect(data.avgSessionsPerWeek).toBe(1);
});
test('under a fortnight: no weekly rate', async () => {
  await workout('a', 5);
  expect((await dbm.getYearOfLiftsData(U)).avgSessionsPerWeek).toBeNull();
});
test('a year and a month: the yearly figures, but no year-on-year until there are two', async () => {
  await workout('a', 395);
  await workout('b', 3);
  const data = await dbm.getYearOfLiftsData(U);
  expect(data.partial).toBe(false);
  expect(data.comparable).toBe(false);
});
test('two full years: comparable', async () => {
  await workout('a', 740);
  await workout('b', 3);
  expect((await dbm.getYearOfLiftsData(U)).comparable).toBe(true);
});
