/**
 * Elite coaching standards round two, lane E3 P3 (2026-12-20). Real coach.
 *
 * Defect (reproduced against the real coach before the change): a person on
 * "Lose weight (fast)" (aggressive_cut, -22 %) losing a healthy 0.6 %
 * bodyweight a week for three weeks was judged against the steady cut's
 * -0.375 %/week, read as "dropping faster than the rate you chose", and the
 * coach ADDED 115 kcal. The fast cut is now judged against -0.6 %/week.
 * No floor, gate, caution or ED rule is touched; "nutritionGoal" omitted or
 * unknown behaves exactly as before.
 */
import { runWeeklyCoach, phaseConfig } from '../weeklyCoach';
import { MAX_SAFE_LOSS_RATE, HARD_GATE_LOSS_RATE } from '../nutritionEngine';

const NOW = Date.UTC(2026, 11, 14, 8);

function weights(start, pctPerWeek) {
  const perDay = (start * pctPerWeek) / 100 / 7;
  return Array.from({ length: 21 }, (_, i) => ({ weightKg: start - perDay * i, loggedAt: NOW - (20 - i) * 86400000 }));
}

function run({ pct = 0.6, bw = 80, sex = 'male', cal = 2300, energy = 4, goalPhase = 'mild_cut', nutritionGoal, off = 3, extra = {} } = {}) {
  return runWeeklyCoach({
    nowMs: NOW,
    checkin: { energyScore: energy, sorenessScore: 2, calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: null, notes: '' },
    morningWeights: weights(bw, pct), sessionsCompleted: 4, sessionsPlanned: 4,
    currentCalTarget: cal, goalPhase, weeksInPhase: 6, bodyweightKg: bw, sex,
    consecutiveOffTargetWeeks: off, lastCalAdjustmentWeeksAgo: 4,
    ...(nutritionGoal !== undefined ? { nutritionGoal } : {}),
    ...extra,
  });
}
const change = r => r.adjustments?.calories?.change ?? 0;
// trend.goalRatePct (2026-12-24) states the rate the person's own goal asks for, so it differs by definition here; every other byte is still compared.
const same = (a, b) => { const j = (o) => JSON.stringify(o, (k, v) => (k === 'goalRatePct' ? undefined : v)); expect(j(a)).toBe(j(b)); };

describe('P3 reproduction (key omitted = today)', () => {
  test('TODAY: a fast-cut user losing 0.6 %/week gets +100 kcal (115, rounded towards zero to the nearest 25, D268) "dropping faster than you chose"', () => {
    const r = run({});
    expect(r.trend.coachingRatePct).toBe(-0.62);
    expect(r.adjustments.calories.change).toBe(100);
    expect(r.adjustments.calories.note).toMatch(/dropping faster than the rate you chose/);
    expect(r.primary.reasonKey).toBe('off_target_cal_up');
  });
});

describe('P3 the fix', () => {
  test('(a) 0.6 %/week on the fast cut: on target, the coach holds, no calorie increase', () => {
    const r = run({ nutritionGoal: 'aggressive_cut' });
    expect(r.trend.onTarget).toBe(true);
    expect(r.adjustments.calories).toBeNull();
    expect(change(r)).toBe(0);
    expect(r.primary.reasonKey).not.toBe('off_target_cal_up');
  });

  test('the goal rate is -0.6 %/week, strictly inside the 0.8 %/week max-safe-loss caution', () => {
    const p = phaseConfig('mild_cut', null, 'aggressive_cut');
    expect(p.goalRatePct).toBe(-0.6);
    expect(Math.abs(p.goalRatePct)).toBeLessThan(MAX_SAFE_LOSS_RATE * 100);
    expect(p.isCut).toBe(true);
    expect(phaseConfig('mild_cut').goalRatePct).toBe(-0.375);
    expect(phaseConfig('mild_cut', null, 'mild_cut').goalRatePct).toBe(-0.375);
  });

  test('(b) 0.85 %/week: still corrected as too fast, exactly as today (past the 0.8 % caution)', () => {
    expect(0.85).toBeGreaterThan(MAX_SAFE_LOSS_RATE * 100);
    const before = run({ pct: 0.85 });
    const after = run({ pct: 0.85, nutritionGoal: 'aggressive_cut' });
    expect(change(before)).toBeGreaterThan(0);
    same(after.adjustments.calories, before.adjustments.calories);
    expect(after.primary).toEqual(before.primary);
  });

  test('(c) 1.5 %/week and above with low energy: the rapid-loss gate fires, byte-identical to today', () => {
    expect(HARD_GATE_LOSS_RATE).toBe(0.015);
    for (const pct of [1.5, 1.8, 2.0]) {
      const before = run({ pct, energy: 2, off: 0 });
      const after = run({ pct, energy: 2, off: 0, nutritionGoal: 'aggressive_cut' });
      if (pct >= 1.6) expect(before.rapidLossCorrectionApplied).toBe(true);
      same(after, before);
    }
    // with good energy the gate reads the same either way as well
    same(run({ pct: 1.6, nutritionGoal: 'aggressive_cut' }), run({ pct: 1.6 }));
  });

  test('(d) no fixture ever lands below the sex floor because of this change (cut decisions are identical to today)', () => {
    for (const sex of ['male', 'female']) {
      const floor = sex === 'male' ? 1500 : 1200;
      for (const cal of [floor, floor + 100]) {
        for (const pct of [0, 0.1, 0.3, 0.6, 0.9, 1.2]) {
          const b = run({ sex, cal, pct }); const a = run({ sex, cal, pct, nutritionGoal: 'aggressive_cut' });
          if (change(a) < 0) expect(change(a)).toBe(change(b));
          expect(cal + change(a)).toBeGreaterThanOrEqual(Math.min(cal + change(b), cal));
        }
      }
    }
  });

  test('(d) the FFM floor still holds a cut for the fast cut, identical to today', () => {
    const extra = { recentIntakeAvgKcal: 1400, recentIntakeDaysLogged: 7, bodyFatPercent: 25, bodyFatSource: 'dexa' };
    for (const pct of [0.1, 0.2]) {
      const b = run({ pct, cal: 1800, extra }); const a = run({ pct, cal: 1800, extra, nutritionGoal: 'aggressive_cut' });
      same(a, b);
      expect(change(a)).toBeGreaterThanOrEqual(0);
    }
  });

  test('(e) property: loss 0 to 2 %/week x both sexes x three bodyweights x energy: the new rule never cuts where today would not, and never cuts differently', () => {
    // What is proved (252 cases). Let old = today's change, new = the change with the fast-cut goal.
    //  1. new >= min(old, 0): the fix never lowers calories below what today would leave them
    //     (today's own cut, if any, is the floor of the comparison), so no new deficit is created.
    //  2. new < 0 implies new == old: a calorie CUT is only ever today's cut, byte for byte.
    //  3. new != old only when old was an upward "dropping faster than you chose" correction
    //     and new is a hold (0): the one decision the fix exists to stop.
    //  4. target >= min(old target, current target): so never lower than the sex floor the old
    //     rule respected (the floors themselves are not in this code path and are unchanged).
    let cases = 0; let differs = 0;
    for (const sex of ['male', 'female']) for (const bw of [55, 80, 110]) for (const energy of [2, 4]) {
      for (let k = 0; k <= 20; k++) {
        const pct = k / 10;
        const cal = (sex === 'male' ? 1500 : 1200) + 400;
        const b = run({ sex, bw, pct, cal, energy }); const a = run({ sex, bw, pct, cal, energy, nutritionGoal: 'aggressive_cut' });
        cases += 1;
        expect(change(a)).toBeGreaterThanOrEqual(Math.min(change(b), 0));
        if (change(a) < 0) expect(change(a)).toBe(change(b));
        expect(cal + change(a)).toBeGreaterThanOrEqual(Math.min(cal + change(b), cal));
        if (change(a) !== change(b)) {
          differs += 1;
          expect(change(b)).toBeGreaterThan(0);
          expect(change(a)).toBe(0);
          expect(b.rapidLossCorrectionApplied).toBe(false); // never the safety correction
        }
      }
    }
    expect(cases).toBe(252);
    expect(differs).toBeGreaterThan(0); // the property is not vacuous
  });

  test('(f) every non-fast-cut decision is byte-identical: mild_cut, recomp, maintain, gain, unknown / missing key', () => {
    for (const goalPhase of ['mild_cut', 'recomp', 'maint', 'mild_bulk', 'mod_bulk', 'bulk']) {
      for (const pct of [-0.4, 0, 0.3, 0.6, 1.0]) {
        const base = run({ goalPhase, pct });
        for (const key of [null, undefined, '', 'mild_cut', 'recomp', 'maintain', 'lean_gain', 'build', 'bogus', 7]) {
          same(run({ goalPhase, pct, nutritionGoal: key }), base);
        }
        if (goalPhase !== 'mild_cut') same(run({ goalPhase, pct, nutritionGoal: 'aggressive_cut' }), base);
      }
    }
  });

  test('(g) calm mode and an open ED flag give exactly today\'s output', () => {
    for (const pct of [0.3, 0.6, 0.85, 1.6]) {
      for (const extra of [{ calmMode: true }, { edPatternOpen: true }, { calmMode: true, edPatternOpen: true }]) {
        same(run({ pct, extra, nutritionGoal: 'aggressive_cut' }), run({ pct, extra }));
      }
    }
  });
});

describe('P3 (h): a week in which the safety detector fires is judged exactly as before the rule', () => {
  // Two stacked signals (low energy for three weeks, under-eating for three weeks) fire the detector inside the run.
  const history = [0, 1, 2].map(() => ({ energy: 2, adherence: 'under', hasCheckin: true, hasFoodData: true }));
  test('the detector fires in this fixture, and the fast-cut key changes nothing at all', () => {
    for (const pct of [0.45, 0.6, 0.7, 0.85]) {
      const before = run({ pct, energy: 2, extra: { recentWeeklyHistory: history } });
      const after = run({ pct, energy: 2, nutritionGoal: 'aggressive_cut', extra: { recentWeeklyHistory: history } });
      expect(before.edPatternFired).toBe(true);
      same(after, before);
    }
  });
  test('without the detector firing the same fixture does differ at 0.6 %/week (the test above is not vacuous)', () => {
    const before = run({ pct: 0.6 });
    const after = run({ pct: 0.6, nutritionGoal: 'aggressive_cut' });
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });
});
