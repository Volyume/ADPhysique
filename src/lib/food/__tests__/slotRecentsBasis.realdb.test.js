/**
 * The remembered portion of a food with a raw/cooked pair (cookYield.js).
 *
 * food_slot_recents holds grams and no weight state, and every reader (one-tap
 * log, the plate, the sheet's prefill, "Around this time") takes them on the
 * food's own per-100g basis. So 200 g of chicken weighed RAW must be remembered
 * as the 150 g it cooks to; remembered as 200 g, the next tap logged a third
 * more food than was eaten. Run against the REAL database layer.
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
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }) };
});
jest.mock('expo-sqlite');
jest.mock('../../sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../../notifications/standDown', () => ({ standDownMeal: jest.fn(() => Promise.resolve(false)) }));

const food = require('../db');
const { buildSlotRecentPayload, buildFoodEntryPayload } = require('../loggingPayloads');
const { CURATED_FOODS } = require('../curatedFoods');
const { todayLocalKey } = require('../../dayKey');

const REF = 'curated:chicken_breast';
const chicken = {
  food_ref: REF,
  kcal_100g: CURATED_FOODS.chicken_breast.kcal,
  protein_100g: CURATED_FOODS.chicken_breast.protein,
  carbs_100g: CURATED_FOODS.chicken_breast.carbs,
  fat_100g: CURATED_FOODS.chicken_breast.fat,
};
const DAY = todayLocalKey();

async function log(u, quantityG, weightState, foodRef = REF) {
  const id = await food.logFoodEntry(u, buildFoodEntryPayload({
    entryDate: DAY, mealSlot: 'meal_1', foodRef, quantityG, food: { ...chicken, food_ref: foodRef }, weightState,
  }));
  await food.upsertSlotRecent(u, buildSlotRecentPayload({ mealSlot: 'meal_1', foodRef, quantityG, weightState }));
  return id;
}
const remembered = async (u) => (await food.getSlotRecents(u, 'meal_1'))[0].last_quantity_g;

test('raw grams are remembered as the cooked weight they make, on log and on rebuild', async () => {
  const first = await log('u-raw', 200, 'raw');
  expect(await remembered('u-raw')).toBe(150);
  await log('u-raw', 90, 'cooked');
  expect(await remembered('u-raw')).toBe(90);
  // Deleting the newest rebuilds the memory from the diary: the same 150 g.
  const rows = await food.getFoodEntriesForDay('u-raw', DAY);
  await food.deleteFoodEntry(rows.find((r) => r.id !== first).id, 'u-raw');
  expect(await remembered('u-raw')).toBe(150);
});

test('a one-tap repeat of the remembered portion carries the calories that were eaten', async () => {
  await log('u-tap', 200, 'raw');
  const [eaten] = await food.getFoodEntriesForDay('u-tap', DAY);
  const again = buildFoodEntryPayload({ foodRef: REF, food: chicken, quantityG: await remembered('u-tap') });
  expect(again.kcal).toBeCloseTo(eaten.kcal, 0);
});

test('"Around this time" evidence is on the same basis', async () => {
  await log('u-clock', 200, 'raw');
  const [row] = await food.getEntriesForClockWindow('u-clock', { fromDate: DAY, toDate: DAY });
  expect(row.quantity_g).toBe(150);
  expect(Object.keys(row).sort()).toEqual(['eaten_at', 'entry_date', 'food_ref', 'quantity_g']);
});

test.each([
  ['cooked', REF], ['as_weighed', REF], [undefined, REF], [null, REF], ['raw', 'global:chicken'], ['raw', 'curated:oats'],
])('grams already on the food\'s own basis are kept exactly (%s, %s)', async (state, ref) => {
  const u = `u-${state}-${ref}`;
  await log(u, 182.5, state, ref);
  expect(await remembered(u)).toBe(182.5);
});
