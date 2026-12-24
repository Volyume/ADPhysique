/** Engine review 2026-12-24, 3.7: a coach calorie change keeps the macros adding up to the target, fat at or above its floor. */
import { computeCalorieTargets, computeDietBreakTargets } from '../coachApply';
import { fatFloorG } from '../nutritionEngine';

const kcalOf = (t) => t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;

describe('3.7 macros after a coach change', () => {
  test('eight reductions of 5%: the sum stays the target and fat never passes its floor', () => {
    let row = { targetKcal: 1780, proteinG: 168, fatG: 48, carbsG: 169, tdee: 2050 };
    for (let i = 0; i < 8; i += 1) {
      const out = computeCalorieTargets(row, -Math.round(row.targetKcal * 0.05), 'female', 60);
      if (!out) break;
      row = out.targets;
      expect(Math.abs(kcalOf(row) - row.targetKcal)).toBeLessThanOrEqual(2);
      expect(row.fatG).toBeGreaterThanOrEqual(40);
      expect(row.proteinG).toBe(168);
    }
    expect(row).toMatchObject({ targetKcal: 1200, fatG: 40, carbsG: 42 });
  });

  test('the floor is half a gram per kg above 80 kg, and an increase adds up too', () => {
    const row = { targetKcal: 2400, proteinG: 200, fatG: 52, carbsG: 283 };
    expect(computeCalorieTargets(row, -120, 'male', 100).targets.fatG).toBe(50);
    expect(computeCalorieTargets(row, -120, 'male').targets.fatG).toBe(49);
    const up = computeCalorieTargets(row, 120, 'male', 100).targets;
    expect(Math.abs(kcalOf(up) - 2520)).toBeLessThanOrEqual(2);
    const brk = computeDietBreakTargets({ ...row, tdee: 2800 }, 'male', undefined, 100).targets;
    expect(Math.abs(kcalOf(brk) - 2800)).toBeLessThanOrEqual(2);
  });

  test('carbohydrate never goes below zero and the floor is the engine\'s own', () => {
    expect(computeCalorieTargets({ targetKcal: 1500, proteinG: 252, fatG: 48, carbsG: 20 }, -100, 'female', 90).targets.carbsG).toBe(0);
    expect(fatFloorG(60)).toBe(40);
    expect(fatFloorG(100)).toBe(50);
  });
});
