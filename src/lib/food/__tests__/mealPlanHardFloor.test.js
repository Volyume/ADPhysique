/**
 * Option A (founder approval, 27 Dec 2026): a generated meal plan never lands under the calorie floor, 1,200 for a woman
 * and 1,500 for a man. A target a coach cut had brought to the floor carried no warning, so its band ran 10% under it
 * and days landed at 1,196 and 1,497.
 */
let mockRow;
let mockActive = null;
const mockSave = jest.fn(async () => 'p1');
jest.mock('../../database', () => ({
  ...jest.requireActual('../../database'),
  getNutritionTargets: async () => mockRow,
}));
jest.mock('../db', () => ({
  ...jest.requireActual('../db'),
  getActiveMealPlan: async () => mockActive,
  saveActiveMealPlan: (...a) => mockSave(...a),
  updateMealPlan: jest.fn(async () => {}),
  listSavedMeals: async () => [],
  listRecipesForPlanning: async () => [],
}));

import { generateAndSaveMealPlan, generateAndSaveDayPlan, storedTargetToEngineTarget, reviewTargetChangeAgainstActivePlan } from '../mealPlanService';
import { kcalFloorForSex } from '../../nutritionEngine';

const rowAt = (kcal, sex) => {
  const proteinG = sex === 'female' ? 100 : 140;
  const fatG = sex === 'female' ? 40 : 45;
  return { targetKcal: kcal, kcalMin: Math.round(kcal * 0.9), kcalMax: Math.round(kcal * 1.1), proteinG, fatG, carbsG: Math.round((kcal - proteinG * 4 - fatG * 9) / 4), warnings: [] };
};
const profile = (sex, over = {}) => ({ sex, dietPattern: 'omnivore', mealsPerDay: 4, ...over });

describe.each([['female', [1200, 1208, 1250]], ['male', [1500, 1510, 1550]]])('%s', (sex, targets) => {
  const floor = kcalFloorForSex(sex);
  test.each(targets)('target %i: every day of every plan is at or above the floor', async (kcal) => {
    mockRow = rowAt(kcal, sex);
    const under = [];
    for (let seed = 1; seed <= 25; seed += 1) {
      const week = await generateAndSaveMealPlan('u1', profile(sex), { seed });
      week.plan.days.forEach((d) => { if (d.totals.kcal < floor) under.push([seed, d.totals.kcal]); });
      const day = await generateAndSaveDayPlan('u1', profile(sex), { seed });
      (day.plan.days ?? [day.plan.day]).forEach((d) => { if (d.totals.kcal < floor) under.push(['day', seed, d.totals.kcal]); });
    }
    expect(under).toEqual([]);
  });
  test('a plan moved to a new target is held at the floor as well', async () => {
    mockRow = rowAt(floor + 300, sex);
    const { plan } = await generateAndSaveMealPlan('u1', profile(sex), { seed: 3 });
    mockActive = { id: 'p1', plan };
    const review = await reviewTargetChangeAgainstActivePlan('u1', rowAt(floor, sex), profile(sex));
    mockActive = null;
    if (review.action === 'ADJUST') review.plan.days.forEach((d) => expect(d.totals.kcal).toBeGreaterThanOrEqual(floor));
    expect(review.error).toBeUndefined();
  });
});

test('the band: raised to the floor only where it reached under it, and never above the target', () => {
  const at = (kcal) => storedTargetToEngineTarget(rowAt(kcal, 'female'), { hardFloorKcal: 1200 });
  expect([at(1200).kcalMin, at(1200).floorApplied]).toEqual([1200, true]);
  expect([at(1250).kcalMin, at(1250).floorApplied]).toEqual([1200, false]);
  expect(at(2000)).toEqual(storedTargetToEngineTarget(rowAt(2000, 'female')));
});
