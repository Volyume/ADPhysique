/**
 * Elite coaching standards round one, N2 (2026-12-20): with no body-fat figure
 * and a BMI of 30 or more (height needed) protein is the approach's LEAN rate x
 * estimated lean mass (weight x the sex fallback fraction), never more than the
 * bodyweight-basis result. Calories are identical; approach tables, labels and
 * floors untouched. Real engine.
 */
import { calculateNutritionTargets, PROTEIN_APPROACHES } from '../nutritionEngine';

const base = {
  ageYears: 35, activityLevel: 'moderate', goal: 'mild_cut', proteinApproach: 'optimised',
};
const run = (o) => calculateNutritionTargets({ ...base, ...o });
const bwGrams = (approach, goal, kg) => Math.round(Math.max(PROTEIN_APPROACHES[approach].bw[goal] * kg, PROTEIN_APPROACHES[approach].floor * kg));

describe('N2 named cases (optimised, mild cut)', () => {
  test('110 kg / 175 cm man (BMI 35.9): about 308 g -> lean-based 266 g', () => {
    const before = bwGrams('optimised', 'mild_cut', 110); // 2.8 x 110
    expect(before).toBe(308);
    const t = run({ sex: 'male', weightKg: 110, heightCm: 175 });
    // 3.1 g/kg lean x (110 x 0.78 = 85.8 kg lean) = 265.98
    expect(t.proteinG).toBe(266);
    expect(t.proteinG).toBeLessThan(before);
    expect(t.proteinBasis).toBe('bodyweight');
    // per kg of the estimated lean mass this is now the table's own 3.1, not 3.6
    expect(t.proteinG / (110 * 0.78)).toBeCloseTo(3.1, 1);
  });

  test('95 kg / 160 cm woman (BMI 37.1): 266 g -> lean-based 212 g', () => {
    const before = bwGrams('optimised', 'mild_cut', 95); // 2.8 x 95 = 266
    expect(before).toBe(266);
    const t = run({ sex: 'female', weightKg: 95, heightCm: 160 });
    // 3.1 x (95 x 0.72 = 68.4) = 212.04
    expect(t.proteinG).toBe(212);
  });

  test('calories are identical and the freed energy lands in carbohydrate', () => {
    // Same person, same height, the pre-change grams reproduced with a custom 2.8 g/kg rate.
    const lean = run({ sex: 'male', weightKg: 110, heightCm: 175 });
    const before = run({ sex: 'male', weightKg: 110, heightCm: 175, proteinApproach: 'custom', customProteinGPerKg: 2.8 });
    expect(before.proteinG).toBe(308);
    expect(lean.targetKcal).toBe(before.targetKcal);
    expect(lean.kcalMin).toBe(before.kcalMin);
    expect(lean.fatG).toBe(before.fatG);
    expect(lean.carbsG).toBeGreaterThan(before.carbsG);
    const kcal = (t) => t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
    expect(Math.abs(kcal(lean) - kcal(before))).toBeLessThan(12);
  });
});

describe('N2 boundaries and invariants', () => {
  test('BMI 29.9 is unchanged; BMI 30 switches', () => {
    // 175 cm: BMI 30 at 91.875 kg. 91.8 kg -> 29.98, 92 kg -> 30.04
    const under = run({ sex: 'male', weightKg: 91.5, heightCm: 175 });
    expect(under.proteinG).toBe(bwGrams('optimised', 'mild_cut', 91.5));
    const at = run({ sex: 'male', weightKg: 92, heightCm: 175 });
    expect(at.proteinG).toBeLessThan(bwGrams('optimised', 'mild_cut', 92));
  });

  test('height missing or unusable: no change', () => {
    // D275: a height of 0 or less makes the calorie target so low that the carbohydrate room applies: 2.2 x 110.
    for (const [heightCm, grams] of [[undefined, 308], [null, 308], [NaN, 308], [0, 242], [-170, 242]]) {
      const t = run({ sex: 'male', weightKg: 110, heightCm });
      expect(t.proteinG).toBe(grams);
    }
  });

  test('body fat known (baseline source): unchanged, still lean-mass basis', () => {
    const t = run({ sex: 'male', weightKg: 110, heightCm: 175, bodyFatPercent: 30, bodyFatSource: 'manual' });
    const noBmi = run({ sex: 'male', weightKg: 110, heightCm: undefined, bodyFatPercent: 30, bodyFatSource: 'manual' });
    expect(t.proteinG).toBe(noBmi.proteinG);
    expect(t.proteinBasis).toBe('lbm');
  });

  test('custom protein rate is never touched', () => {
    const t = run({ sex: 'male', weightKg: 110, heightCm: 175, proteinApproach: 'custom', customProteinGPerKg: 2.4 });
    expect(t.proteinG).toBe(Math.round(Math.max(2.4 * 110, PROTEIN_APPROACHES.custom.floor * 110)));
  });

  test('PROPERTY over sexes, goals, approaches, weights and heights: protein never rises, calories identical, floors respected', () => {
    for (const sex of ['male', 'female']) for (const goal of ['lean_gain', 'build', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut'])
      for (const proteinApproach of ['standard', 'optimised', 'advanced'])
        for (const weightKg of [60, 80, 95, 110, 140]) for (const heightCm of [150, 165, 175, 190]) {
          const t = run({ sex, goal, proteinApproach, weightKg, heightCm });
          const bwRate = PROTEIN_APPROACHES[proteinApproach].bw[goal];
          const old = run({ sex, goal, proteinApproach: 'custom', customProteinGPerKg: bwRate, weightKg, heightCm });
          const oldG = Math.round(Math.max(bwRate * weightKg, PROTEIN_APPROACHES[proteinApproach].floor * weightKg));
          // never more protein than the bodyweight-basis result, never below the approach floor
          expect(t.proteinG).toBeLessThanOrEqual(oldG);
          expect(t.proteinG).toBeGreaterThanOrEqual(Math.round(PROTEIN_APPROACHES[proteinApproach].floor * weightKg) - 1);
          // total calories identical to the custom rate that reproduces the old grams (it never changes the energy target)
          // (the one exception: when the old grams used up every calorie and carbohydrate was already at its zero
          // floor, the old total ran PAST the target; the lean-based grams bring it back down, never up)
          expect(t.targetKcal).toBeLessThanOrEqual(old.targetKcal);
          if (old.carbsG > 0) expect(t.targetKcal).toBe(old.targetKcal);
          const bmi = weightKg / ((heightCm / 100) ** 2);
          // D275: a cut short of carbohydrate eases protein, to exactly 130 g of carbohydrate or the approach floor.
          const easedForCarbs = goal.endsWith('_cut') && proteinApproach !== 'advanced' && t.proteinG < oldG
            && (Math.abs(t.carbsG - 130) <= 1 || (t.carbsG < 130 && t.proteinG === Math.round(PROTEIN_APPROACHES[proteinApproach].floor * weightKg)));
          if (bmi < 30 && !easedForCarbs) expect(t.proteinG).toBe(oldG);
        }
  });

  test('approach tables, labels and floors are untouched', () => {
    expect(PROTEIN_APPROACHES.optimised.bw.mild_cut).toBe(2.8);
    expect(PROTEIN_APPROACHES.optimised.lbm.mild_cut).toBe(3.1);
    // Re-pinned 2026-12-20: elite coaching standards round two (E3 P1): the range is now computed from the
    // table (2.1 is the new maintenance rate) and the gaining / maintenance protein floor is 2.0; the
    // cutting / recomp floor keeps the old 2.2 as legacyFloor.
    expect(PROTEIN_APPROACHES.optimised.range).toBe('2.1–3.0 g/kg');
    expect(PROTEIN_APPROACHES.optimised.floor).toBe(2.0);
    expect(PROTEIN_APPROACHES.optimised.legacyFloor).toBe(2.2);
  });

  test('deterministic', () => {
    expect(run({ sex: 'male', weightKg: 110, heightCm: 175 })).toEqual(run({ sex: 'male', weightKg: 110, heightCm: 175 }));
  });
});
