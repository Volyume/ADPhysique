/**
 * A part-logged day is not a day's eating (D285).
 * The real database layer: what the coach's average counts, and what the safety reads still see.
 */
jest.mock('../../dbCrypto', () => {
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
jest.mock('../../sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

const dbm = require('../../database');
const food = require('../db');
const { __raw: raw } = require('../../dbCrypto');

const TODAY = '2026-11-25'; // a Wednesday
const NOON = new Date(2026, 10, 25, 12, 0).getTime();
const PAST = ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24'];

beforeAll(async () => { await dbm.db(); });
beforeEach(() => { jest.spyOn(Date, 'now').mockReturnValue(NOON); });
afterEach(() => jest.restoreAllMocks());

const setTarget = (u, kcal) => raw.prepare('INSERT INTO nutrition_targets (id, user_id, target_kcal) VALUES (?, ?, ?)').run(`t-${u}`, u, kcal);
let n = 0;
async function logDay(u, day, meals, planned = 0) {
  meals.forEach((kcal, i) => {
    n += 1;
    raw.prepare(`INSERT INTO food_entries (id, user_id, entry_date, meal_slot, food_ref, quantity_g, kcal, protein_g, carbs_g, fat_g,
      logged_at, created_at, updated_at, is_planned) VALUES (?, ?, ?, ?, 'x', 100, ?, 0, 0, 0, 1, 1, 1, ?)`)
      .run(`e${n}`, u, day, `meal_${i + 1}`, kcal, planned);
  });
  await food.recomputeRollup(u, day);
}

test('two breakfast-only days and this morning are left out of the average; the safety figures still hold them', async () => {
  setTarget('part', 2300);
  for (const d of PAST.slice(0, 5)) await logDay('part', d, [500, 800, 1000]);
  for (const d of PAST.slice(5)) await logDay('part', d, [300]);
  await logDay('part', TODAY, [300]);
  const r = await food.getRecentIntakeSummary('part');
  expect(r.full).toMatchObject({ avgKcal: 2300, daysLogged: 5 });
  // Every logged day of the seven ending today: 4 x 2,300 and 3 x 300.
  expect(r).toMatchObject({ avgKcal: 1443, daysLogged: 7 });
});

test('today is never a full day, however much is logged, and the seven days are the seven that are over', async () => {
  setTarget('today', 2000);
  for (const d of [...PAST, TODAY]) await logDay('today', d, [700, 700, 600]);
  const r = await food.getRecentIntakeSummary('today');
  expect(r.full.days.map((d) => d.entryDate)).toEqual(PAST);
  expect(r.days.map((d) => d.entryDate)).toEqual([...PAST.slice(1), TODAY]);
});

test('a week that is over reads its own seven days', async () => {
  setTarget('week', 2000);
  for (const d of PAST) await logDay('week', d, [700, 700, 600]);
  const r = await food.getRecentIntakeSummary('week', '2026-11-22');
  expect(r.full.days.map((d) => d.entryDate)).toEqual(PAST.slice(0, 5));
});

test('someone who really eats little is never dropped: 1,200 and 700 kcal days, at any target', async () => {
  setTarget('floor', 1200);
  setTarget('low', 2200);
  for (const u of ['floor', 'low']) {
    await logDay(u, PAST[0], [300, 400, 500]); // 1,200: under 60% of 2,200, kept by its three meals
    await logDay(u, PAST[1], [200, 200, 300]); // 700
  }
  await logDay('floor', PAST[2], [500, 700]); // 1,200 in two meals: the whole target
  expect((await food.getRecentIntakeSummary('floor')).full).toMatchObject({ daysLogged: 3, avgKcal: 1033 });
  expect((await food.getRecentIntakeSummary('low')).full).toMatchObject({ daysLogged: 2, avgKcal: 950 });
});

test('planned meals and deleted food do not make a day whole; with no target only the meals count', async () => {
  await logDay('plan', PAST[0], [300]);
  await logDay('plan', PAST[0], [1, 500, 700], 1);
  await logDay('plan', PAST[1], [400, 500, 600]);
  await logDay('plan', PAST[2], [2500]);
  expect((await food.getRecentIntakeSummary('plan')).full.days.map((d) => d.entryDate)).toEqual([PAST[1]]);
});
