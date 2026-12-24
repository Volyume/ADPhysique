/** Engine review 2026-12-24, 4.5 and 3.7: who the engine never sets a deficit for, and a target that equals its macros. */
import { calculateNutritionTargets, deficitHoldReason, SAFE_MINIMUM_LINE } from '../nutritionEngine';
import { energyChoiceBounds, strictestBounds, resolveChosenTarget, floorInputsFromProfile } from '../energyChoice';
import { computeCalorieTargets } from '../coachApply';
import { classifyCalorieApply } from '../coachApplyView';

const CUTS = ['mild_cut', 'aggressive_cut'];
const targets = (over) => calculateNutritionTargets({
  sex: 'female', ageYears: 30, heightCm: 168, weightKg: 68, activityLevel: 'moderate', goal: 'mild_cut', ...over,
});

describe('4.5 no deficit under 18 or under a BMI of 18.5', () => {
  const GIRL = { ageYears: 14, heightCm: 155, weightKg: 45, activityLevel: 'sedentary' };
  test.each(CUTS)('the review\'s 14-year-old on %s starts at maintenance, and says so', (goal) => {
    const t = targets({ ...GIRL, goal });
    expect(t.targetKcal).toBeGreaterThanOrEqual(t.maintenanceKcal);
    expect(t.floorApplied).toBe(true);
    expect(t.warnings).toContain(SAFE_MINIMUM_LINE);
  });
  test('BMI under 18.5 the same; 18 and 18.5 exactly are outside the rule', () => {
    const low = targets({ heightCm: 170, weightKg: 52, goal: 'aggressive_cut' });
    expect(low.targetKcal).toBeGreaterThanOrEqual(low.maintenanceKcal);
    expect(deficitHoldReason({ ageYears: 17 })).toBe('under_18');
    expect(deficitHoldReason({ ageYears: 18, heightCm: 200, weightKg: 74 })).toBeNull();
    expect(deficitHoldReason({ heightCm: 200, weightKg: 73.9 })).toBe('low_bmi');
    expect(deficitHoldReason({})).toBeNull();
  });
  test('an adult cut is still a cut, and a teenager\'s other goals are untouched', () => {
    expect(targets().targetKcal).toBeLessThan(targets().maintenanceKcal);
    for (const goal of ['maintain', 'lean_gain', 'build']) expect(targets({ ...GIRL, goal }).floorApplied).toBe(false);
  });
  test('the energy slider cannot choose the deficit either', () => {
    const t = targets({ ...GIRL });
    const inputs = floorInputsFromProfile({ sex: 'female', weightKg: 45, ageYears: 14, heightCm: 155 });
    const b = strictestBounds({ targetKcal: t.targetKcal, maintenanceKcal: t.maintenanceKcal }, [inputs]);
    expect(resolveChosenTarget({ position: -1, suppressed: false, bounds: b, targetKcal: t.targetKcal })).toBeGreaterThanOrEqual(t.maintenanceKcal);
    const adult = energyChoiceBounds({ targetKcal: 2400, maintenanceKcal: 2400, sex: 'female', weightKg: 68, ageYears: 30, heightCm: 168 });
    expect(adult.min).toBeLessThan(2400);
  });
});

describe('the calorie target shown is what the macros add up to', () => {
  const kcalOf = (t) => t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
  const row = { targetKcal: 1700, proteinG: 252, fatG: 60, carbsG: 38 };
  test('protein and the fat floor over the new target: carbs 0 and the true total', () => {
    const out = computeCalorieTargets(row, -400, 'female', 90);
    expect(out.targets.carbsG).toBe(0);
    expect(out.newKcal).toBe(kcalOf(out.targets));
    expect(out.targets.targetKcal).toBe(out.newKcal);
    expect(out.newKcal).toBeGreaterThan(1300);
  });
  test('a reduction that cannot reduce is not offered, and the preview agrees with the apply', () => {
    const atFloor = { targetKcal: 1413, proteinG: 252, fatG: 45, carbsG: 0 };
    expect(computeCalorieTargets(atFloor, -70, 'female', 90)).toBeNull();
    expect(classifyCalorieApply(row, -400, 'female', 90).newKcal).toBe(computeCalorieTargets(row, -400, 'female', 90).newKcal);
    expect(classifyCalorieApply({ targetKcal: 1300, proteinG: 252, fatG: 48, carbsG: 0 }, 65, 'female', 90).kind).toBe('ok');
  });
});
