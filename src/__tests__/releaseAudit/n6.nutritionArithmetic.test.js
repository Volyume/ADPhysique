/**
 * RELEASE AUDIT N6: nutrition arithmetic.
 *
 * Rules cited:
 *  - food/macros.js header: ONE per-100 g scaling; kcal to a whole number, macros to one decimal; fibre stays null
 *    when there is no datum so "no data" never reads as a real 0.
 *  - food/db.js recomputeRollup and food/diaryInPlace.js rollupFromEntries: the day total is the plain sum of live,
 *    non-planned rows, planned scaffolding and deleted rows excluded (kept identical so screen and database agree).
 *  - MacroBreakdownSheet.test.js "fractional macros are summed then rounded once": each aggregate rounds ONCE from the
 *    unrounded sum (existing pinned rule).
 *  - Planned is not eaten (D230 lead ruling).
 */
jest.mock('../../lib/database', () => ({ db: jest.fn(async () => ({})) }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: () => undefined }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null }));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

import { scaleMacros, perServingTotals } from '../../lib/food/macros';
import { buildServingUnits, resolveGrams } from '../../lib/food/servingEntry';
import { rollupFromEntries, patchEntry, removeEntry } from '../../lib/food/diaryInPlace';
import { mealBreakdown } from '../../components/food/MacroBreakdownSheet';
import { kcalRemaining, macroRemainingText } from '../../components/food/NutritionSummary';
import { computeRecipeMacros, computeSavedMealTotals } from '../../lib/food/db';
import fs from 'fs';
import path from 'path';

const src = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const food = { kcal_100g: 400, protein_100g: 20, carbs_100g: 50, fat_100g: 10, fibre_100g: null };
const row = (over) => ({
  id: 'r', entry_date: '2026-12-18', meal_slot: 'meal_1', is_planned: 0, deleted_at: null,
  kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: null, ...over,
});

describe('N6 per-100 g scaling', () => {
  test('20 g protein per 100 g: 150 g = 30 g and 75 g = 15 g', () => {
    // Hand: 20 x 150/100 = 30; 20 x 75/100 = 15.
    expect(scaleMacros(food, 150).proteinG).toBe(30);
    expect(scaleMacros(food, 75).proteinG).toBe(15);
    // kcal 400 x 1.5 = 600; carbs 50 x 1.5 = 75; fat 10 x 1.5 = 15.
    expect(scaleMacros(food, 150)).toMatchObject({ kcal: 600, carbsG: 75, fatG: 15 });
  });

  test('servings: 2.5 x a 30 g serving = 75 g -> protein 15 g', () => {
    const f = { ...food, serving_g: 30, serving_label: 'scoop' };
    const unit = buildServingUnits(f).find((u) => u.key === 'serving');
    // Hand: 2.5 x 30 = 75 g; 20 x 0.75 = 15.
    expect(resolveGrams('2.5', unit)).toBe(75);
    expect(scaleMacros(f, resolveGrams('2.5', unit)).proteinG).toBe(15);
  });

  test('a recipe per serving: 4 x 50 g protein over 4 servings = 50 g, whole recipe 200 g', () => {
    const r = computeRecipeMacros([{ food: { ...food, protein_100g: 25 }, quantity_g: 800 }], 4);
    // Hand: 25 x 8 = 200; /4 = 50.
    expect(r.total.protein).toBe(200);
    expect(r.perServing.protein).toBe(50);
    expect(perServingTotals({ kcal: 3200, protein: 200, carbs: 0, fat: 0 }, 4).protein).toBe(50);
  });

  test('rounding at the entry: 33 g at 20 g/100 g = 6.6 g, 3 such rows = 19.8 (one decimal each)', () => {
    // Hand: 20 x 0.33 = 6.6 (to 1 dp). 3 x 6.6 = 19.8.
    const one = scaleMacros(food, 33).proteinG;
    expect(one).toBe(6.6);
    expect(rollupFromEntries([1, 2, 3].map((i) => row({ id: `p${i}`, protein_g: one }))).protein_g).toBeCloseTo(19.8, 10);
  });
});

describe('N6 day totals, copy, move, delete', () => {
  const a = row({ id: 'a', kcal: 600, protein_g: 30, carbs_g: 75, fat_g: 15 });
  const b = row({ id: 'b', kcal: 300, protein_g: 15, carbs_g: 37.5, fat_g: 7.5, meal_slot: 'meal_2' });

  test('the day is the plain sum of live eaten rows', () => {
    // Hand: 600 + 300 = 900 kcal; 30 + 15 = 45 g protein.
    expect(rollupFromEntries([a, b])).toMatchObject({ kcal_total: 900, protein_g: 45, carbs_g: 112.5, fat_g: 22.5 });
  });

  test('a copied meal doubles the day by exactly the meal, no more', () => {
    const copy = { ...b, id: 'b2' };
    // Hand: 900 + 300 = 1200; protein 45 + 15 = 60.
    expect(rollupFromEntries([a, b, copy])).toMatchObject({ kcal_total: 1200, protein_g: 60, entries_count: 3 });
  });

  test('moving a row to another day takes it out of this day and nothing is double counted', () => {
    const moved = patchEntry([a, b], 'b', { entry_date: '2026-12-19' }, '2026-12-18');
    expect(rollupFromEntries(moved, { entryDate: '2026-12-18' }).kcal_total).toBe(600);
    expect(rollupFromEntries([{ ...b, entry_date: '2026-12-19' }], { entryDate: '2026-12-19' }).kcal_total).toBe(300);
  });

  test('delete removes the row from the total; planned and soft-deleted rows never count', () => {
    expect(rollupFromEntries(removeEntry([a, b], 'a')).kcal_total).toBe(300);
    expect(rollupFromEntries([a, row({ id: 'p', is_planned: 1, kcal: 999 }), row({ id: 'd', deleted_at: 1, kcal: 999 })]).kcal_total).toBe(600);
  });

  test('the SQL rollup applies the same filter (soft-deleted and planned excluded)', () => {
    const s = src('lib/food/db.js');
    const fn = s.slice(s.indexOf('export async function recomputeRollup'), s.indexOf('TZ-1: the moment'));
    expect(fn).toMatch(/deleted_at IS NULL AND is_planned = 0/);
  });

  test('saved meal totals equal the sum of their rows: 600 + 300 = 900 kcal, 30 + 15 = 45 g', () => {
    expect(computeSavedMealTotals([
      { kcal: 600, proteinG: 30, carbsG: 75, fatG: 15 }, { kcal: 300, proteinG: 15, carbsG: 37.5, fatG: 7.5 },
    ])).toEqual({ kcal: 900, protein: 45, carbs: 112.5, fat: 22.5 });
  });
});

describe('N6 meal, day and remaining agree', () => {
  test('remaining and over: 2,000 target, 1,230 eaten = 770 remaining; 2,120 eaten = 120 over', () => {
    expect(kcalRemaining(1230, 2000).over).toBe(false);
    expect(kcalRemaining(1230, 2000).value).toBe('770');
    expect(kcalRemaining(2120, 2000)).toMatchObject({ over: true, value: '120', word: 'over' });
    // Macro: target 150 g, eaten 138 = 12 g to go; eaten 162 = 12 g over.
    expect(macroRemainingText(138, 150)).toMatch(/^12\s?g to go$/);
    expect(macroRemainingText(162, 150)).toMatch(/^12\s?g over$/);
  });

  test('the Today remaining figure is target minus the SAME rollup kcal the Diary reads (one producer)', () => {
    const s = src('lib/food/remainingToday.js');
    expect(s).toMatch(/eatenKcal = Math\.round\(rollup\?\.kcal_total \?\? 0\)/);
    expect(s).toMatch(/remainingKcal: targetKcal == null \? null : targetKcal - eatenKcal/);
  });

  test('a meal and the day agree when each is rounded once from the unrounded sum (the pinned rule)', () => {
    // Hand: one meal, 10.4 + 10.4 = 20.8 -> 21 on the meal row, the Total and the day card (Math.round(20.8) = 21).
    const entries = [row({ id: '1', protein_g: 10.4 }), row({ id: '2', protein_g: 10.4 })];
    const { rows, total } = mealBreakdown(entries);
    expect(rows[0].protein).toBe(21);
    expect(total.protein).toBe(21);
    expect(Math.round(rollupFromEntries(entries).protein_g)).toBe(21);
  });

  test('RULE UNCLEAR N6-R1: across TWO meals the By-meal rows can differ from the Total by 1 on the same sheet', () => {
    // Hand: meal 1 10.4 -> 10, meal 2 10.4 -> 10, Total 20.8 -> 21. The rows read 10 + 10 and the Total reads 21.
    // The approved rule is "summed then rounded once" per aggregate (MacroBreakdownSheet.test.js), which produces this.
    // Options: keep (each figure is correct to its own aggregate), or show one decimal on this sheet, or derive the
    // Total from the rounded rows. Not invented here; recorded for the owner.
    const { rows, total } = mealBreakdown([
      row({ id: '1', protein_g: 10.4, meal_slot: 'meal_1' }), row({ id: '2', protein_g: 10.4, meal_slot: 'meal_2' }),
    ]);
    expect(rows.map((r) => r.protein)).toEqual([10, 10]);
    expect(total.protein).toBe(21);
  });
});

describe('N6 a missing macro', () => {
  test('fibre with no datum stays null, never a real 0 (the stated rule)', () => {
    expect(scaleMacros(food, 100).fibreG).toBeNull();
  });

  test('RULE UNCLEAR N6-R2: a food with NO protein figure scales to protein 0 with no "unknown" marker', () => {
    // Hand: protein_100g null -> coerced 0 x 1.5 = 0. The result is indistinguishable from a real 0 g food, and the
    // day total (a plain sum) then reads as complete. The fibre rule above (null = no data) is the only "unknown"
    // handling; protein, carbs and fat have none. Reachable only through a CUSTOM food: Open Food Facts rows without all
    // four core macros are filtered out (sources/liveOff.js _hasMacros) and USDA rows missing any are dropped
    // (normalisers/usdaToFood.js), but the custom-food screen saves a blank figure as 0 (figureOrZero).
    // Options: block save until each macro is entered or explicitly 0; store null and show "protein not recorded";
    // keep (blank means 0, as documented on the field). Not invented here.
    expect(scaleMacros({ ...food, protein_100g: null }, 150).proteinG).toBe(0);
    const custom = src('screens/AddCustomFoodScreen.js');
    expect(custom).toMatch(/protein100g: figureOrZero\(protein100\)/);
    const liveOff = src('lib/food/sources/liveOff.js');
    expect(liveOff).toMatch(/row\.protein_100g != null/);
  });

  test('a recipe with an ingredient missing fibre counts it as 0 (display-only fibre total)', () => {
    const r = computeRecipeMacros([{ food: { ...food, fibre_100g: null }, quantity_g: 100 }], 1);
    expect(r.total.fibre).toBe(0);
  });
});
