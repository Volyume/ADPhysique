/**
 * Sugars and salt in the weekly nutrient card (2026-12-24): worked out from the
 * foods eaten, under the coverage floor the vitamins and minerals use, with no
 * limit or reference figure beside them.
 */
import fs from 'fs';
import path from 'path';
import { computeWeeklyLabelAverages, LABEL_NUTRIENTS } from '../micronutrientCoverage';
import { MICRO_COLUMNS } from '../micronutrients';

const item = (kcal, grams, food) => ({ kcal, grams, food });

test('averages per logged day, salt as sodium x 2.5, to one decimal', () => {
  const out = computeWeeklyLabelAverages([
    item(400, 200, { sugar_100g: 10, sodium_100g: 0.4 }),
    item(400, 100, { sugar_100g: 5, sodium_100g: 0.2 }),
  ], 2);
  expect(out.sugars).toMatchObject({ included: true, avgPerDay: 12.5 });
  expect(out.salt).toMatchObject({ included: true, avgPerDay: 1.3 });
});

test('a known zero counts; an unknown or impossible figure does not, and too little data shows nothing', () => {
  const zero = computeWeeklyLabelAverages([item(500, 100, { sugar_100g: 0 })], 1);
  expect(zero.sugars).toMatchObject({ included: true, avgPerDay: 0 });
  expect(zero.salt).toMatchObject({ included: false, avgPerDay: null });
  const slip = computeWeeklyLabelAverages([item(500, 100, { sodium_100g: 400 })], 1);
  expect(slip.salt.included).toBe(false);
  const thin = computeWeeklyLabelAverages([item(100, 100, { sugar_100g: 20 }), item(300, 100, {})], 1);
  expect(thin.sugars.included).toBe(false);
});

test('they add no database column, and the card draws them with the shared row and no reference figure', () => {
  for (const n of LABEL_NUTRIENTS) expect(MICRO_COLUMNS).not.toContain(n.column);
  const card = fs.readFileSync(path.resolve(__dirname, '../../../components/food/WeeklyMicronutrientsCard.js'), 'utf8');
  expect(card).toContain('<WeeklyRow key={n.key} nutrient={n} avg={result.labelAverages[n.key].avgPerDay} />');
  // The Display settings that hide sugar and salt on the food sheet hide them here.
  expect(card).toContain('labelShown[n.key] && result.labelAverages[n.key]?.included');
  const screen = fs.readFileSync(path.resolve(__dirname, '../../../screens/FoodInsightsScreen.js'), 'utf8');
  expect(screen).toContain('s.accessibility?.showSugar !== false');
  expect(screen).toContain('s.accessibility?.showSodium !== false');
  expect(LABEL_NUTRIENTS.every((n) => n.nrv === undefined)).toBe(true);
});
