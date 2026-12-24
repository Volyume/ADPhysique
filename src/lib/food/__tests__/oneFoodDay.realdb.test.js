/**
 * One food log (LOC-742 plan section 3, Step 7; review item 56, the class of
 * item 1). The approved samples once drew one logged food on three different
 * days. In the app every screen reads the one food log, so the guard is this
 * journey: ONE food logged on ONE day, then every reader that Today, the
 * Diary, Trends and the weekly story use, against the REAL database layer
 * (node:sqlite through the real database.js and food/db.js), must agree on
 * which day it is, how many kilocalories it was, and that it is the only food.
 * Deleting it removes it from all of them together.
 *
 *   Diary          getFoodEntriesForDay + getRollupForDay
 *   Trends         getRollupsForRange (FoodInsightsScreen)
 *   Today          getRecentIntakeSummary (HomeScreen)
 *   Weekly story   getRecentIntakeSummary (WeeklyStoryScreen)
 */
const mockState = { realTx: false, inTx: false };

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
    withTransactionAsync: async (fn) => {
      if (!mockState.realTx) { await fn(); return; }
      raw.exec('BEGIN');
      mockState.inTx = true;
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        mockState.inTx = false;
      }
    },
    isInTransactionSync: () => mockState.inTx,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../../sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../../notifications/standDown', () => ({ standDownMeal: jest.fn(() => Promise.resolve(false)) }));
const mockConfirm = jest.fn(() => Promise.resolve());
jest.mock('../../notifications/scheduler', () => ({
  schedulePlannedMealConfirm: (...a) => mockConfirm(...a),
  relayMealRemindersFromPrefs: () => Promise.resolve(),
}));


const dbm = require('../../database');
const food = require('../db');

const DAY = '2026-11-24';
const OTHER_DAY = '2026-11-25';
const U = 'u-one-food-day';
const ONE_FOOD = {
  entryDate: DAY, mealSlot: 'meal_2', foodRef: 'custom:chicken', quantityG: 150,
  kcal: 248, proteinG: 46.5, carbsG: 0, fatG: 5.4, fibreG: 0,
};

let clock = new Date(2026, 10, 24, 13, 0).getTime();
beforeAll(async () => { await dbm.db(); mockState.realTx = true; });
beforeEach(() => { jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000)); });
afterEach(() => jest.restoreAllMocks());

async function everyReader() {
  const diaryEntries = await food.getFoodEntriesForDay(U, DAY);
  const diaryRollup = await food.getRollupForDay(U, DAY);
  const trends = await food.getRollupsForRange(U, '2026-11-18', '2026-11-30');
  const today = await food.getRecentIntakeSummary(U, DAY);
  const story = await food.getRecentIntakeSummary(U, '2026-11-30');
  return { diaryEntries, diaryRollup, trends, today, story };
}

describe('one food on one day reads the same everywhere', () => {
  test('the Diary, Trends, Today and the weekly story all see that day and that figure', async () => {
    await food.logFoodEntry(U, ONE_FOOD);
    const r = await everyReader();

    // Diary: one entry, on that day, in the meal it was logged to; the day total is its kcal.
    expect(r.diaryEntries).toHaveLength(1);
    expect(r.diaryEntries[0]).toMatchObject({ entry_date: DAY, meal_slot: 'meal_2', kcal: 248 });
    expect(r.diaryRollup).toMatchObject({ entry_date: DAY, kcal_total: 248, entries_count: 1 });

    // Trends: that day, once, with the same figure, and no other day.
    expect(r.trends.map((x) => x.entry_date)).toEqual([DAY]);
    expect(r.trends[0].kcal_total).toBe(248);

    // Today (the 7 days ending that day): one logged day, the same figure.
    expect(r.today).toEqual({
      avgKcal: 248, daysLogged: 1, days: [{ entryDate: DAY, kcalTotal: 248 }],
      // One food is not a day's eating, so the coach's own figure leaves the day out (fullDays.js).
      full: { avgKcal: null, daysLogged: 0, days: [], countsFullDays: true },
    });

    // The weekly story (the 7 days ending 30 Nov): the same day, the same figure.
    expect(r.story.days).toEqual([{ entryDate: DAY, kcalTotal: 248 }]);
    expect(r.story.avgKcal).toBe(248);
  });

  test('a second day is a second day in every reader, and the first day does not move', async () => {
    await food.logFoodEntry(U, { ...ONE_FOOD, entryDate: OTHER_DAY, kcal: 500, foodRef: 'custom:oats' });
    const r = await everyReader();
    expect(r.trends.map((x) => [x.entry_date, x.kcal_total])).toEqual([[DAY, 248], [OTHER_DAY, 500]]);
    expect(r.story.days.map((x) => x.entryDate)).toEqual([DAY, OTHER_DAY]);
    expect(r.story.daysLogged).toBe(2);
    expect(r.diaryRollup.kcal_total).toBe(248);
  });

  test('deleting the food removes it from every reader together', async () => {
    const [entry] = await food.getFoodEntriesForDay(U, DAY);
    await food.deleteFoodEntry(entry.id, U);
    const r = await everyReader();
    expect(r.diaryEntries).toHaveLength(0);
    expect(r.diaryRollup?.entries_count ?? 0).toBe(0);
    expect(r.trends.filter((x) => x.entries_count > 0).map((x) => x.entry_date)).toEqual([OTHER_DAY]);
    expect(r.story.days.map((x) => x.entryDate)).toEqual([OTHER_DAY]);
    expect(r.today.days).toEqual([]);
  });
});
