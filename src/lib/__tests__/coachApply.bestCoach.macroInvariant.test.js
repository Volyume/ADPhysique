/** Engine review 2026-12-24, section 8 item 3: whoever the person is, a coach change leaves macros that add up. */
import { computeCalorieTargets } from '../coachApply';
import { calculateNutritionTargets, fatFloorG } from '../nutritionEngine';

const kcalOf = (t) => t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
const GOALS = ['mild_cut', 'aggressive_cut', 'maintain', 'recomp', 'lean_gain', 'build'];
const PEOPLE = ['male', 'female'].flatMap((sex) => [48, 60, 75, 95, 120, 150].map((weightKg) => ({
  sex, weightKg, ageYears: 35, heightCm: sex === 'male' ? 178 : 165, activityLevel: 'moderate',
})));

test.each(GOALS)('%s: the sum is the target, fat holds its floor and protein does not move, over twelve changes', (goal) => {
  let checked = 0;
  for (const p of PEOPLE) {
    for (const change of [-100, -50, 50, 100]) {
      let row = calculateNutritionTargets({ ...p, goal });
      for (let i = 0; i < 12; i += 1) {
        const out = computeCalorieTargets(row, change, p.sex, p.weightKg);
        if (!out) break;
        expect(Math.abs(kcalOf(out.targets) - out.newKcal)).toBeLessThanOrEqual(2);
        expect(out.targets.targetKcal).toBe(out.newKcal);
        expect(out.targets.fatG).toBeGreaterThanOrEqual(fatFloorG(p.weightKg));
        expect(out.targets.proteinG).toBe(row.proteinG);
        expect(out.newKcal).toBeGreaterThanOrEqual(p.sex === 'male' ? 1500 : 1200);
        row = out.targets;
        checked += 1;
      }
    }
  }
  expect(checked).toBeGreaterThan(200);
});
