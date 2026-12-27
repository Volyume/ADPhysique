/**
 * Option A (founder approval, 27 Dec 2026), the parts outside the weekly decision: Apply, a same-goal recalculation,
 * the words, and the report. The coach itself is in leanMassLine.optionA.test.js.
 */
import { computeCalorieTargets, computeDietBreakTargets } from '../coachApply';
import { classifyCalorieApply, leanMassLineOf } from '../coachApplyView';
import { calorieChangeMade } from '../coachOutput/caloriesAsDrawn';
import { computeDietBreakReturnTargets } from '../dietBreak';
import { calculateNutritionTargets, energyAvailabilityCaution } from '../nutritionEngine';
import { holdRecalculatedTargets, leanMassLineKcal, lowestRecalculated } from '../leanMassLine';
import * as WORDS from '../leanMassWords';
import { targetWasFloored } from '../food/mealPlanAssembler';
import { coverFigures } from '../hideNumbers';

const WOMAN = { sex: 'female', weightKg: 90, heightCm: 165, ageYears: 40, activityLevel: 'sedentary', goal: 'aggressive_cut', experienceLevel: 'intermediate', proteinApproach: 'optimised' };
const row = calculateNutritionTargets(WOMAN);
const LINE = leanMassLineKcal([WOMAN]);

describe('Apply checks the line again', () => {
  const at = (targetKcal) => ({ ...row, targetKcal });
  test('a suggestion that no longer fits is refused, not resized; one that fits is applied as it was', () => {
    const limits = { leanMassLineKcal: LINE };
    expect(computeCalorieTargets(at(1470), -50, 'female', 90, limits)).toBeNull();
    expect(classifyCalorieApply(at(1470), -50, 'female', 90, limits).kind).toBe('lean_mass_hold');
    expect(classifyCalorieApply(at(1970), -50, 'female', 90, limits).kind).toBe('lean_mass_hold');
    expect(classifyCalorieApply(at(2300), -100, 'female', 90, limits)).toEqual(classifyCalorieApply(at(2300), -100, 'female', 90));
    expect(classifyCalorieApply(at(1470), 100, 'female', 90, limits)).toEqual(classifyCalorieApply(at(1470), 100, 'female', 90));
    // At the hard floor the floor still speaks.
    expect(classifyCalorieApply(at(1200), -50, 'female', 90, limits).kind).toBe('floor_hold');
  });
  test('a review saved before it carried the line is checked against the profile, and home draws no change for it', () => {
    const saved = { adjustments: { calories: { change: -50 } } };
    expect(leanMassLineOf(saved, { sex: 'female', weightKg: 90 })).toBe(1944);
    expect(leanMassLineOf({ leanMassLineKcal: 1938 }, { sex: 'female', weightKg: 90 })).toBe(1938);
    expect(leanMassLineOf(saved, {})).toBeNull();
    expect(calorieChangeMade(saved, { nutrition: at(1470), sex: 'female', bodyweightKg: 90 })).toBe(0);
    expect(calorieChangeMade(saved, { nutrition: at(2300), sex: 'female', bodyweightKg: 90 })).toBeNull(); // null: the review's own figure stands
  });
  test('the end of a diet break still goes back to the target held before it', () => {
    const up = computeDietBreakTargets(row, 'female', row.maintenanceKcal, 90);
    expect(computeDietBreakReturnTargets(up.targets, up.newKcal - row.targetKcal, 'female', 90).newKcal).toBe(row.targetKcal);
  });
});

describe('a recalculation with the goal unchanged', () => {
  const lower = calculateNutritionTargets({ ...WOMAN, effectiveMaintenanceResidualKcal: -84 });
  const hold = (currentKcal, next = lower) => holdRecalculatedTargets(next, { currentKcal, lineKcal: LINE, inputs: WOMAN });
  test('the diagnosed step down no longer happens, and the figures drawn agree with the target', () => {
    expect(lower.targetKcal).toBeLessThan(1470);
    const held = hold(1470);
    expect(held.targetKcal).toBe(1470);
    expect(Math.abs(held.proteinG * 4 + held.carbsG * 4 + held.fatG * 9 - 1470)).toBeLessThanOrEqual(2);
    expect([held.kcalMin, held.kcalMax]).toEqual([1323, 1617]);
    expect(held.warnings).toContain(WORDS.LEAN_MASS_RECALC_LINE);
    expect(held.eaCaution).toEqual(energyAvailabilityCaution(1470, lower.maintenanceKcal, { weightKg: 90, sex: 'female' }));
    expect(held.targetRateKgPerWeek).toBeGreaterThan(lower.targetRateKgPerWeek);
  });
  test('it never raises: a target already lower is held where it is, one above comes down to the line only', () => {
    expect(hold(1420).targetKcal).toBe(Math.max(1420, lower.targetKcal));
    expect(hold(2300).targetKcal).toBe(LINE);
    expect(lowestRecalculated(null, LINE)).toBe(0);
    expect(lowestRecalculated(1470, null)).toBe(0);
    const higher = calculateNutritionTargets({ ...WOMAN, activityLevel: 'active', goal: 'recomp' });
    expect(hold(1470, higher)).toBe(higher);
    expect(hold(null)).toBe(lower);
  });
  test('the line it adds does not mark the target as one raised to a floor', () => {
    expect(targetWasFloored({ warnings: [WORDS.LEAN_MASS_RECALC_LINE] })).toBe(false);
  });
});

describe('set-up', () => {
  test('assigns what it assigned, and says when it is under the line', () => {
    expect([row.targetKcal, row.eaCaution.underLeanMassLine]).toEqual([1470, true]);
    expect(energyAvailabilityCaution(LINE, 2500, { weightKg: 90, sex: 'female' }).underLeanMassLine).toBe(false);
  });
});

test('the words: no safety floor, no dash, and Hide numbers covers every figure', () => {
  const lines = [
    WORDS.leanMassHoldWords({ lineKcal: 1938, averagedKcal: 1470, targetKcal: 1470 }),
    WORDS.leanMassHoldWords({ lineKcal: 1938, averagedKcal: 1470, targetKcal: 2300 }),
    WORDS.leanMassHoldWords({ lineKcal: 1938, targetKcal: 1950 }),
    WORDS.leanMassStopWords(1938), WORDS.LEAN_MASS_TARGET_WHY, WORDS.LEAN_MASS_RECALC_LINE, WORDS.LEAN_MASS_APPLY_LINE,
  ];
  for (const l of lines) {
    expect(l).not.toMatch(/safety floor|safe minimum|\u2014|\u2013|undefined|null/);
    expect(coverFigures(true, l)).not.toMatch(/\d/);
  }
});
