/**
 * Adversarial bug hunt, 2026-12-24: small pins for the food and body-weight
 * figures that were wrong. The screen checks read source, as the repo's other
 * guards do.
 */
import fs from 'fs';
import path from 'path';
import { parseDecimalInput } from '../parseDecimalInput';
import { weightChartTooltipTitle } from '../bodyMetricsDisplay';
import { stoneLbsToKg } from '../units';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

describe('a comma after a leading zero is a decimal, whatever follows it', () => {
  test.each([['0,125', 0.125], ['0,250', 0.25], ['-0,125', -0.125], ['0,5', 0.5]])('%s', (typed, n) => {
    expect(parseDecimalInput(typed)).toBeCloseTo(n, 6);
  });
  test('grouping is unchanged', () => {
    expect(parseDecimalInput('1,234')).toBe(1234);
    expect(parseDecimalInput('10,000')).toBe(10000);
    expect(parseDecimalInput('1,234,567')).toBe(1234567);
  });
});

// 25 Dec 2026: a stone reader's chart reads in stones and pounds; still no long decimal from the stored kilograms.
test('the weight chart names a stone weigh-in as it was typed, and a kilogram one to one decimal', () => {
  expect(weightChartTooltipTitle(stoneLbsToKg('12', '13'), 'st')).toBe('12 st 13 lb');
  expect(weightChartTooltipTitle(82.34567, 'kg')).toBe('82.3 kg');
});

test('the recipe preview reads the servings the way the save does', () => {
  const src = read('screens/RecipeBuilderScreen.js');
  expect(src).toMatch(/computeRecipeMacros\(ingredients, parseDecimalInput\(totalServings\)\)/);
  expect(src).not.toMatch(/Number\(totalServings\)/);
});

test('every diary Undo that restores an entry reports a failure', () => {
  const src = read('screens/DiaryScreen.js');
  const swipe = src.slice(0, src.indexOf('D138 contract: no optimistic removal')).slice(-1500);
  expect(swipe).toMatch(/restoreFoodEntry/);
  expect(swipe).toMatch(/That entry was not brought back\. Try again in a moment\./);
});

test('food search never drops the raw or cooked choice made in the sheet', () => {
  const src = read('screens/FoodSearchScreen.js');
  expect(src).toMatch(/quantity_g: nativeGramsForRef\(food\.food_ref, quantityG, weightState\)/);
  expect(src).toMatch(/async function onLineEditSave\(\{ quantityG, weightState \}\)/);
  expect(src).toMatch(/grams: nativeGramsForRef\(r\.food\?\.food_ref, quantityG, weightState\)/);
});

test('a weigh-in saved on a day whose delete is still waiting commits that delete first', () => {
  const src = read('screens/BodyMetricsScreen.js');
  const run = src.slice(src.indexOf('async function runSave('), src.indexOf('function refusedField('));
  expect(run).toMatch(/await commitPendingDeletesOn\(dayKey\)/);
  expect(run.indexOf('commitPendingDeletesOn')).toBeLessThan(run.indexOf('saveNew(data, dayKey)'));
});

test('opening today\'s weigh-in in pounds keeps the tenth', () => {
  expect(read('components/TodayStrip.js')).toMatch(/setWeightInput\(String\(Math\.round\(kgToLbs\(kg\) \* 10\) \/ 10\)\)/);
});
