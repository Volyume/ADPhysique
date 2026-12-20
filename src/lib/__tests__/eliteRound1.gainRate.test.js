/**
 * Elite coaching standards round one, N1 (2026-12-20): the coach's GAINING goal
 * rate follows the lifter's experience by the same factor as the surplus
 * (nutritionEngine SURPLUS_EXP_MULT, one table). Cutting, recomp and
 * maintenance are never scaled; an unknown experience reads as intermediate.
 * Real engine.
 */
import { phaseConfig, runWeeklyCoach } from '../weeklyCoach';
import { surplusExperienceFactor, calculateNutritionTargets } from '../nutritionEngine';

const MULT = {
  beginner:     { lean_gain: 1.30, build: 1.25 },
  intermediate: { lean_gain: 1.00, build: 1.00 },
  advanced:     { lean_gain: 0.65, build: 0.80 },
  competitive:  { lean_gain: 0.50, build: 0.65 },
};

describe('N1 goal rate per experience x phase', () => {
  for (const [exp, m] of Object.entries(MULT)) {
    test(`${exp}: mild_bulk 0.1875 x ${m.lean_gain}, mod_bulk / bulk 0.375 x ${m.build}`, () => {
      expect(phaseConfig('mild_bulk', exp).goalRatePct).toBeCloseTo(0.1875 * m.lean_gain, 10);
      expect(phaseConfig('mod_bulk', exp).goalRatePct).toBeCloseTo(0.375 * m.build, 10);
      expect(phaseConfig('bulk', exp).goalRatePct).toBeCloseTo(0.375 * m.build, 10); // the alias
    });
  }

  test('unknown or missing experience is intermediate: nothing changes', () => {
    for (const exp of [null, undefined, '', 'wizard', 42]) {
      expect(phaseConfig('mild_bulk', exp).goalRatePct).toBe(0.1875);
      expect(phaseConfig('mod_bulk', exp).goalRatePct).toBe(0.375);
    }
    expect(phaseConfig('mild_bulk').goalRatePct).toBe(0.1875);
  });

  test('one table: the helper reads the SAME factor calculateNutritionTargets applies to the surplus', () => {
    const kcal = (experienceLevel) => calculateNutritionTargets({
      weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male', activityLevel: 'moderate',
      goal: 'lean_gain', experienceLevel,
    });
    const base = kcal('intermediate');
    const adv = kcal('advanced');
    // advanced surplus is 0.65 of intermediate (maintenance identical), so the kcal gap follows the helper
    const surplus = (t) => t.targetKcal - t.maintenanceKcal;
    expect(surplus(adv) / surplus(base)).toBeCloseTo(surplusExperienceFactor('advanced', 'mild_bulk'), 1);
    expect(surplusExperienceFactor('advanced', 'mild_bulk')).toBe(0.65);
    expect(surplusExperienceFactor('beginner', 'mod_bulk')).toBe(1.25);
  });

  test('INVARIANT: cutting, recomp and maintenance are byte-identical for every experience', () => {
    for (const phase of ['mild_cut', 'recomp', 'maint', 'cut', 'aggressive_cut', 'unknown_phase']) {
      const base = phaseConfig(phase);
      for (const exp of Object.keys(MULT)) {
        expect(phaseConfig(phase, exp)).toEqual(base);
        expect(surplusExperienceFactor(exp, phase)).toBe(1);
      }
    }
    expect(phaseConfig('mild_cut').goalRatePct).toBe(-0.375);
    expect(phaseConfig('recomp').goalRatePct).toBe(-0.125);
    expect(phaseConfig('maint').goalRatePct).toBe(0);
  });

  test('the shared table itself is untouched', () => {
    for (const [exp, m] of Object.entries(MULT)) {
      expect(surplusExperienceFactor(exp, 'lean_gain')).toBe(m.lean_gain);
      expect(surplusExperienceFactor(exp, 'build')).toBe(m.build);
    }
  });

  test('an advanced lifter gaining faster than their small surplus allows is judged off target; the same week is on target for an intermediate', () => {
    const weights = Array.from({ length: 14 }, (_, i) => ({ weightKg: 80 + (i * 0.40 * 0.8) / 7, loggedAt: Date.now() - (13 - i) * 86400000 }));
    const run = (experienceLevel) => runWeeklyCoach({
      checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: null, notes: '' },
      morningWeights: weights, sessionsCompleted: 4, sessionsPlanned: 4,
      currentCalTarget: 3000, goalPhase: 'mild_bulk', weeksInPhase: 6, bodyweightKg: 80, sex: 'male',
      ...(experienceLevel ? { experienceLevel } : {}),
    });
    const inter = run(null);
    const intermediateExplicit = run('intermediate');
    expect(JSON.stringify(intermediateExplicit)).toBe(JSON.stringify(inter));
    const adv = run('advanced');
    expect(inter.trend.onTarget).toBe(true);
    expect(adv.trend.onTarget).toBe(false);
    expect(adv.trend.coachingRatePct).toBe(inter.trend.coachingRatePct); // same measured week, different yardstick
  });

  test('deterministic', () => {
    expect(phaseConfig('mod_bulk', 'advanced')).toEqual(phaseConfig('mod_bulk', 'advanced'));
  });
});
