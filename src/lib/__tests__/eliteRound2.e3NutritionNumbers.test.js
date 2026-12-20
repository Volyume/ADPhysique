/**
 * Elite coaching standards round two, lane E3 (2026-12-20), P1 + P2. Real engine.
 * P1: protein in gaining and maintenance comes down to the evidence range;
 *     cutting and recomp are exactly as before; calories do not move.
 * P2: the "bulk" surplus is 14 % (was 17 %), experience scaling unchanged.
 */
import {
  PROTEIN_APPROACHES, calculateNutritionTargets, surplusPercentFor, proteinRangeLabel,
} from '../nutritionEngine';

const NEW_BW = {
  standard:  { lean_gain: 2.0, build: 2.0, maintain: 2.0 },
  optimised: { lean_gain: 2.2, build: 2.2, maintain: 2.1 },
  advanced:  { lean_gain: 2.4, build: 2.4, maintain: 2.2 },
};
const NEW_LBM = {
  standard:  { lean_gain: 2.3, build: 2.3, maintain: 2.3 },
  optimised: { lean_gain: 2.5, build: 2.5, maintain: 2.4 },
  advanced:  { lean_gain: 2.7, build: 2.7, maintain: 2.5 },
};
const NEW_FLOOR = { standard: 1.8, optimised: 2.0, advanced: 2.2 };
// Unchanged (the old numbers, pinned here so they can never drift).
const KEPT_BW = {
  standard:  { recomp: 2.2, mild_cut: 2.5, aggressive_cut: 2.7 },
  optimised: { recomp: 2.6, mild_cut: 2.8, aggressive_cut: 3.0 },
  advanced:  { recomp: 2.8, mild_cut: 3.0, aggressive_cut: 3.2 },
};
const KEPT_LBM = {
  standard:  { recomp: 2.6, mild_cut: 2.8, aggressive_cut: 3.0 },
  optimised: { recomp: 2.9, mild_cut: 3.1, aggressive_cut: 3.2 },
  advanced:  { recomp: 3.1, mild_cut: 3.2, aggressive_cut: 3.3 },
};
const OLD_FLOOR = { standard: 2.0, optimised: 2.2, advanced: 2.5 };

describe('P1 protein tables', () => {
  for (const ap of ['standard', 'optimised', 'advanced']) {
    test(`${ap}: every phase on both bases`, () => {
      const t = PROTEIN_APPROACHES[ap];
      for (const g of ['lean_gain', 'build', 'maintain']) {
        expect(t.bw[g]).toBe(NEW_BW[ap][g]);
        expect(t.lbm[g]).toBe(NEW_LBM[ap][g]);
      }
      for (const g of ['recomp', 'mild_cut', 'aggressive_cut']) {
        expect(t.bw[g]).toBe(KEPT_BW[ap][g]);
        expect(t.lbm[g]).toBe(KEPT_LBM[ap][g]);
      }
      expect(t.floor).toBe(NEW_FLOOR[ap]);
    });
  }

  test('range strings are computed from the table and read 2.0-2.7 / 2.1-3.0 / 2.2-3.2', () => {
    expect(PROTEIN_APPROACHES.standard.range).toBe('2.0–2.7 g/kg');
    expect(PROTEIN_APPROACHES.optimised.range).toBe('2.1–3.0 g/kg');
    expect(PROTEIN_APPROACHES.advanced.range).toBe('2.2–3.2 g/kg');
    for (const ap of ['standard', 'optimised', 'advanced']) {
      const v = Object.values(PROTEIN_APPROACHES[ap].bw);
      expect(PROTEIN_APPROACHES[ap].range).toBe(`${Math.min(...v).toFixed(1)}–${Math.max(...v).toFixed(1)} g/kg`);
      expect(proteinRangeLabel(ap)).toBe(PROTEIN_APPROACHES[ap].range);
    }
    expect(PROTEIN_APPROACHES.custom.range).toBe('Your value');
  });

  test('80 kg, 180 cm, 15 % body fat man on lean gain: before -> after', () => {
    const r = calculateNutritionTargets({
      weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male', activityLevel: 'moderate',
      bodyFatPercent: 15, bodyFatSource: 'dexa', goal: 'lean_gain',
    });
    // before (optimised, HEAD a77cdf3c): protein 190 g, carbs 414 g, fat 80 g, 3135 kcal
    expect(r.proteinG).toBe(170);
    expect(r.carbsG).toBe(434);   // the freed 80 kcal goes to carbohydrate
    expect(r.fatG).toBe(80);
    expect(r.targetKcal).toBe(3135);
  });

  test('every approach x phase: grams are the table rate on the lean mass (or the floor), calories unchanged', () => {
    const before = { // kcal before this lane (P2 moves build, so build is not in the P1 kcal invariant)
      lean_gain: 3135, maintain: 2850, recomp: 2708, mild_cut: 2480, aggressive_cut: 2223,
    };
    const base = { weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male', activityLevel: 'moderate', bodyFatPercent: 15, bodyFatSource: 'dexa' };
    for (const ap of ['standard', 'optimised', 'advanced']) {
      for (const [g, kcal] of Object.entries(before)) {
        const r = calculateNutritionTargets({ ...base, goal: g, proteinApproach: ap });
        expect(r.targetKcal).toBe(kcal);
        const rate = PROTEIN_APPROACHES[ap].lbm[g];
        const fl = (['lean_gain', 'build', 'maintain'].includes(g) ? NEW_FLOOR[ap] : OLD_FLOOR[ap]) * 80;
        expect(r.proteinG).toBe(Math.round(Math.max(rate * 68, fl)));
      }
    }
  });

  test('no-body-fat path: bodyweight rate, new for gaining/maintenance', () => {
    const base = { weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male', activityLevel: 'moderate' };
    expect(calculateNutritionTargets({ ...base, goal: 'maintain', proteinApproach: 'optimised' }).proteinG).toBe(Math.round(2.1 * 80));
    expect(calculateNutritionTargets({ ...base, goal: 'lean_gain', proteinApproach: 'advanced' }).proteinG).toBe(Math.round(2.4 * 80));
  });

  test('INVARIANT: cut and recomp protein is identical to before, including where the floor binds', () => {
    // 40 % body fat: lean mass 48 kg, so the lean-mass grams fall under the floor and the floor decides.
    const base = { weightKg: 80, heightCm: 175, ageYears: 40, sex: 'male', activityLevel: 'moderate', bodyFatPercent: 40, bodyFatSource: 'dexa' };
    for (const ap of ['standard', 'optimised', 'advanced']) {
      for (const g of ['recomp', 'mild_cut', 'aggressive_cut']) {
        const r = calculateNutritionTargets({ ...base, goal: g, proteinApproach: ap });
        const leanG = PROTEIN_APPROACHES[ap].lbm[g] * 48;
        expect(r.proteinG).toBe(Math.round(Math.max(leanG, OLD_FLOOR[ap] * 80)));
      }
      // and the lowered floor does bind for gaining at the same body: 1.8 / 2.0 / 2.2 g/kg
      const gain = calculateNutritionTargets({ ...base, goal: 'lean_gain', proteinApproach: ap });
      expect(gain.proteinG).toBe(Math.round(Math.max(PROTEIN_APPROACHES[ap].lbm.lean_gain * 48, NEW_FLOOR[ap] * 80)));
    }
  });

  test('INVARIANT: the protein floor never reaches the calorie figure, the calorie floor or the FFM floor', () => {
    const base = { weightKg: 55, heightCm: 160, ageYears: 30, sex: 'female', activityLevel: 'light', bodyFatPercent: 30, bodyFatSource: 'dexa' };
    for (const g of ['lean_gain', 'build', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut']) {
      const kcals = ['standard', 'optimised', 'advanced'].map(ap => calculateNutritionTargets({ ...base, goal: g, proteinApproach: ap }).targetKcal);
      expect(new Set(kcals).size).toBe(1);          // the approach (and so its floor) never moves calories
      expect(kcals[0]).toBeGreaterThanOrEqual(1200); // sex floor still holds for the cut
    }
  });
});

describe('P2 bulk surplus 17 % -> 14 %', () => {
  const man = { weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male', activityLevel: 'moderate', bodyFatPercent: 15, bodyFatSource: 'dexa' };
  // maintenance for this fixture is 2850 kcal; before = 17 % scaled.
  const BEFORE_BUILD = { beginner: 3456, intermediate: 3335, advanced: 3238, competitive: 3165 };
  const AFTER_BUILD = { beginner: 3349, intermediate: 3249, advanced: 3169, competitive: 3109 };
  const MULT = { beginner: 1.25, intermediate: 1, advanced: 0.8, competitive: 0.65 };

  for (const ex of Object.keys(MULT)) {
    test(`${ex}: build kcal ${BEFORE_BUILD[ex]} -> ${AFTER_BUILD[ex]}; lean_gain unchanged`, () => {
      const b = calculateNutritionTargets({ ...man, goal: 'build', experienceLevel: ex });
      expect(b.maintenanceKcal).toBe(2850);
      expect(b.targetKcal).toBe(AFTER_BUILD[ex]);
      expect(b.targetKcal).toBe(Math.round(2850 * (1 + 0.14 * MULT[ex])));
      const lg = calculateNutritionTargets({ ...man, goal: 'lean_gain', experienceLevel: ex });
      const lgMult = { beginner: 1.3, intermediate: 1, advanced: 0.65, competitive: 0.5 }[ex];
      expect(lg.targetKcal).toBe(Math.round(2850 * (1 + 0.10 * lgMult)));
    });
  }

  test('a 3000 kcal maintenance: per experience surplus', () => {
    const kcal = ex => Math.round(3000 * (1 + 0.14 * MULT[ex]));
    expect([kcal('beginner'), kcal('intermediate'), kcal('advanced'), kcal('competitive')]).toEqual([3525, 3420, 3336, 3273]);
  });

  test('the percentage a screen states is derived from the same constants, whole percent', () => {
    expect(surplusPercentFor('build', 'intermediate')).toBe(14);
    expect(surplusPercentFor('build', 'beginner')).toBe(18);
    expect(surplusPercentFor('build', 'advanced')).toBe(11);
    expect(surplusPercentFor('build', 'competitive')).toBe(9);
    expect(surplusPercentFor('lean_gain', 'intermediate')).toBe(10);
    expect(surplusPercentFor('lean_gain', 'advanced')).toBe(7);
    expect(surplusPercentFor('build', undefined)).toBe(14); // unknown experience reads as intermediate
    // and it is the surplus the engine really applies
    for (const ex of Object.keys(MULT)) {
      const r = calculateNutritionTargets({ ...man, goal: 'build', experienceLevel: ex });
      expect(Math.round(((r.targetKcal - r.maintenanceKcal) / r.maintenanceKcal) * 100)).toBe(surplusPercentFor('build', ex));
    }
  });

  test('INVARIANT: non-gaining goals have no surplus and cut / maintain / recomp kcal are unchanged', () => {
    for (const g of ['maintain', 'recomp', 'mild_cut', 'aggressive_cut', 'nonsense']) expect(surplusPercentFor(g, 'beginner')).toBeNull();
    const kcal = g => calculateNutritionTargets({ ...man, goal: g }).targetKcal;
    expect([kcal('maintain'), kcal('recomp'), kcal('mild_cut'), kcal('aggressive_cut')]).toEqual([2850, 2708, 2480, 2223]);
  });
});
