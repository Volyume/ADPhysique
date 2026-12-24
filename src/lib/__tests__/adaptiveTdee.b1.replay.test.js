/**
 * B1 replay corpus (Wave 3, founder-approved 2026-07-02).
 *
 * Deterministic before/after harness for the adherence-neutral mechanics
 * change: computeAdaptiveTDEEAdjustment consuming ACTUAL logged intake
 * instead of prescribedKcal x adherence-bucket, and the weekly resize
 * running from weights + rollups when the check-in was skipped.
 *
 * PHASE 1 (this commit): every assertion pins the CURRENT engine byte-for-
 * byte — the BEFORE baseline. PHASE 2 (the B1 implementation commit) updates
 * ONLY the scenarios whose behaviour is meant to change; the diff of that
 * commit IS the founder's delta report. Scenarios explicitly marked
 * "must never drift" keep their values forever (no-food-data users, floors,
 * blockers) — if the implementation moves one of those, B1 has leaked.
 *
 * EN-4 re-key (2026-07-02, after the B1 delta was signed off): the
 * integration fixture borrowed the DEAD 'mod_cut' vocabulary, which EN-4
 * deletes on founder ruling. Re-pinned on the live 'mild_cut' key with a
 * gentler slope so the SAME too-slow resize path fires, and the run clock
 * pinned via nowMs (the fixture previously floated on Date.now(), so the
 * snapshots were wall-clock-dependent). R1–R4 (the unit seam) and the
 * weightsSteadyCut/weightsStalled series are byte-untouched; R5/R6
 * snapshots were re-recorded in the SAME commit as this re-key, before the
 * EN-4 engine change, so the EN-4 implementation commit must not move them.
 */
import { computeAdaptiveTDEEAdjustment } from '../nutritionEngine';
import { runWeeklyCoach } from '../weeklyCoach';

const DAY = 86400000;
const NOW = new Date(2026, 5, 22, 8, 0, 0, 0).getTime(); // Mon 22 Jun 2026

// 28 daily weights easing 84.0 -> 82.6 kg (slow steady cut, ~0.35 kg/wk).
function weightsSteadyCut() {
  return Array.from({ length: 28 }, (_, i) => ({
    weightKg: +(84.0 - i * 0.05).toFixed(2),
    loggedAt: NOW - (27 - i) * DAY,
  }));
}
// 28 daily weights easing 83.5 -> 82.96 kg (~0.14 kg/wk, a too-slow cut for
// the mild_cut -0.375 %/wk target: the integration scenarios need the
// too-slow resize path to fire, exactly as it did under the old fixture).
function weightsSlowCut() {
  return Array.from({ length: 28 }, (_, i) => ({
    weightKg: +(83.5 - i * 0.02).toFixed(2),
    loggedAt: NOW - (27 - i) * DAY,
  }));
}
// 28 daily weights flat at 90 kg (stall on a supposed deficit).
function weightsStalled() {
  return Array.from({ length: 28 }, (_, i) => ({
    weightKg: 90.0,
    loggedAt: NOW - (27 - i) * DAY,
  }));
}
function ewmaFrom(weights) {
  // Mirror the exact series shaping runWeeklyCoach performs.
  const { computeEWMA } = require('../nutritionEngine');
  return computeEWMA(weights
    .filter(w => Number(w.weightKg) > 0)
    .sort((a, b) => a.loggedAt - b.loggedAt)
    .map(w => ({ weightKg: w.weightKg, date: new Date(w.loggedAt).toISOString() })));
}

const baseCoachInputs = (over = {}) => ({
  checkin: {
    weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, sleepHours: 7.5,
    calsAdherence: 'hit', stepsAdherence: 'hit', trainingPerformance: 'hit',
    jointPain: false, cycleOverride: false,
  },
  morningWeights: weightsSlowCut(),
  sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 1,
  goalPhase: 'mild_cut', weeksInPhase: 5,
  consecutiveOffTargetWeeks: 3, consecutivePoorRecoveryWeeks: 0,
  lastCalAdjustmentDirection: null, lastCalAdjustmentWeeksAgo: 99,
  // Maintenance chosen so the adaptive resize lands INSIDE the ±5 % cap:
  // R5 (bucket-based) and R6 (intake-based) must stay numerically distinct,
  // or the corpus can no longer show the intake seam doing the sizing.
  currentCalTarget: 2200, currentMaintenanceKcal: 2550,
  currentProteinG: 170, currentCarbsG: 200, currentFatG: 70,
  currentStepsTarget: 8000, stepsEnabled: false,
  bodyweightKg: 83, units: 'kg', sex: 'male',
  scoffPositive: false, recentWeeklyHistory: [], goalLockAdvanced: false,
  edPatternOpen: false, userTier: 'pro', hasUsedTrial: true,
  recentIntakeAvgKcal: null, recentIntakeDaysLogged: 0,
  nowMs: NOW,
  ...over,
});

describe('B1 replay corpus — computeAdaptiveTDEEAdjustment (unit seam)', () => {
  const ewmaCut = ewmaFrom(weightsSteadyCut());
  const ewmaStall = ewmaFrom(weightsStalled());

  test('R1 [must never drift] no-food-data cutter, adherence hit: bucket estimate stands', () => {
    const r = computeAdaptiveTDEEAdjustment({
      ewmaData: ewmaCut, prescribedKcal: 2200, currentTDEEEstimate: 2800, adherenceFactor: 1.0,
    });
    expect(r).toMatchSnapshot('R1');
  });

  test('R2 [must never drift] no-food-data stall, adherence under (0.9 bucket)', () => {
    const r = computeAdaptiveTDEEAdjustment({
      ewmaData: ewmaStall, prescribedKcal: 2000, currentTDEEEstimate: 2600, adherenceFactor: 0.9,
    });
    expect(r).toMatchSnapshot('R2');
  });

  test('R3 [expected to change in phase 2] stall WITH logged intake 2450 vs bucket estimate', () => {
    // Today the model cannot see the 2450; it estimates 2000x1.1=2200 from the
    // 'over' bucket. Phase 2 will feed actualIntakeKcal=2450 and this snapshot
    // will be updated — that update IS the delta the founder signs off.
    const r = computeAdaptiveTDEEAdjustment({
      ewmaData: ewmaStall, prescribedKcal: 2000, currentTDEEEstimate: 2600, adherenceFactor: 1.1,
      actualIntakeKcal: 2450, recentIntakeDaysLogged: 6,
    });
    expect(r).toMatchSnapshot('R3');
  });

  test('R4 [must never drift] insufficient data shape unchanged', () => {
    expect(computeAdaptiveTDEEAdjustment({
      ewmaData: ewmaCut.slice(0, 5), prescribedKcal: 2200, currentTDEEEstimate: 2800, adherenceFactor: 1.0,
    })).toEqual({ adjustmentKcal: 0, confidence: 'insufficient_data', insight: null, floorHeld: false });
  });
});

describe('B1 replay corpus — runWeeklyCoach (integration seam)', () => {
  test('R5 [must never drift] tracked check-in, no food diary: full output stable', () => {
    const out = runWeeklyCoach(baseCoachInputs());
    expect({
      calories: out.adjustments?.calories ?? null,
      confidence: out.confidence,
      rapid: out.rapidWeightLossFlag ?? false,
      held: (out.heldDecisions ?? []).map(d => d.type),
    }).toMatchSnapshot('R5');
  });

  test('R6 [expected to change in phase 2] check-in SKIPPED but 6 days of food logged: today no resize fires', () => {
    const out = runWeeklyCoach(baseCoachInputs({
      checkin: null,
      recentIntakeAvgKcal: 2250, recentIntakeDaysLogged: 6,
      // Founder decision 2026-07-02: the stand-in needs a completed check-in
      // within 14 days. R6 models ONE skipped week (last week's check-in
      // exists), so the resize still fires and the snapshot is unchanged.
      lastCheckinAt: NOW - 7 * DAY,
    }));
    expect({
      calories: out.adjustments?.calories ?? null,
      confidence: out.confidence,
      held: (out.heldDecisions ?? []).map(d => d.type),
    }).toMatchSnapshot('R6');
  });

  test('D268: at 2,350 kcal the same resize comes to 23 kcal, under the 50 kcal minimum, and is held', () => {
    const out = runWeeklyCoach(baseCoachInputs({
      checkin: null, recentIntakeAvgKcal: 2350, recentIntakeDaysLogged: 6, lastCheckinAt: NOW - 7 * DAY,
    }));
    expect(out.adjustments?.calories ?? null).toBeNull();
    expect(out.heldDecisions.map((d) => d.code)).toContain('step_too_small');
  });

  test('R7 [must never drift] check-in skipped AND no food data: never adjusts, before or after', () => {
    const out = runWeeklyCoach(baseCoachInputs({ checkin: null }));
    expect(out.adjustments?.calories?.change ?? 0).toBe(0);
  });

  test('R8 [must never drift] scoffPositive blocks the resize regardless of food data', () => {
    const out = runWeeklyCoach(baseCoachInputs({
      scoffPositive: true, recentIntakeAvgKcal: 2350, recentIntakeDaysLogged: 6,
    }));
    expect(out.adjustments?.calories?.change ?? 0).toBe(0);
  });

  test('R9 [must never drift] open ED pattern: no downward adjustment with or without food data', () => {
    const out = runWeeklyCoach(baseCoachInputs({
      edPatternOpen: true, recentIntakeAvgKcal: 2350, recentIntakeDaysLogged: 6,
    }));
    expect((out.adjustments?.calories?.change ?? 0) <= 0 ? (out.adjustments?.calories?.change ?? 0) === 0 : true).toBe(true);
    expect(out.adjustments?.calories?.change ?? 0).toBeGreaterThanOrEqual(0);
  });
});

describe('B1 stand-in window (Wave-3 review, founder decision 2026-07-02)', () => {
  // The food-diary stand-in only unfreezes recalibration while a completed
  // check-in exists within the last 14 days. One skipped week adjusts (R6);
  // a user whose wellbeing capture has gone dark returns to the old freeze,
  // because the cycle flag, energy score and most ED-detector signals only
  // exist inside a check-in. Missing lastCheckinAt fails toward the freeze.
  const skippedWithFood = (over = {}) => baseCoachInputs({
    checkin: null,
    recentIntakeAvgKcal: 2250, recentIntakeDaysLogged: 6,
    ...over,
  });

  test('R10 check-in skipped and none completed within 14 days: FROZEN', () => {
    const out = runWeeklyCoach(skippedWithFood({ lastCheckinAt: NOW - 20 * DAY }));
    expect(out.adjustments?.calories ?? null).toBeNull();
  });

  test('no lastCheckinAt supplied at all: fails toward the freeze', () => {
    const out = runWeeklyCoach(skippedWithFood());
    expect(out.adjustments?.calories ?? null).toBeNull();
  });

  test('a check-in 13 days ago keeps the stand-in alive; 15 days ago does not', () => {
    const alive = runWeeklyCoach(skippedWithFood({ lastCheckinAt: NOW - 13 * DAY }));
    expect(alive.adjustments?.calories?.change ?? 0).toBeLessThan(0);
    const dark = runWeeklyCoach(skippedWithFood({ lastCheckinAt: NOW - 15 * DAY }));
    expect(dark.adjustments?.calories ?? null).toBeNull();
  });

  test("this week's own check-in bypasses the window (untracked cals + food diary still adjusts)", () => {
    const out = runWeeklyCoach(baseCoachInputs({
      checkin: { ...baseCoachInputs().checkin, calsAdherence: 'untracked' },
      recentIntakeAvgKcal: 2250, recentIntakeDaysLogged: 6,
      // No lastCheckinAt: the live check-in itself is the wellbeing capture.
    }));
    expect(out.adjustments?.calories?.change ?? 0).toBeLessThan(0);
  });

  // C6 P-4 (D97-20): "completed" means a row with check-in ANSWERS. The
  // sleep-only row a workout summary writes (tier-blind: Free users
  // generate them by training) is not wellbeing capture, so it can
  // neither stand as this week's check-in nor hold the 14-day window
  // open - a never-checked-in upgrader with a rich food diary stays
  // FROZEN until they complete a real check-in. Stricter only.
  test('P-4: a sleep-only "this week" row cannot bypass the window', () => {
    const out = runWeeklyCoach(baseCoachInputs({
      checkin: {
        weekStart: NOW - 1 * DAY, sleepHours: 7,
        energyScore: null, sorenessScore: null, calsAdherence: null,
      },
      recentIntakeAvgKcal: 2350, recentIntakeDaysLogged: 6,
    }));
    expect(out.adjustments?.calories ?? null).toBeNull();
  });

  test('P-4: a sleep-only row inside the 14-day window does not keep the stand-in alive either', () => {
    // The caller (CoachOutputScreen) now derives lastCheckinAt from rows
    // WITH answers, so a sleep-only history supplies null - identical to
    // the fails-toward-the-freeze case above. Pinned at the source level
    // because the filter lives at the caller.
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(
      path.join(__dirname, '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8',
    );
    expect(src).toMatch(/const completed = recentCheckins\.find\(\(ci\) =>\s*ci\.energyScore != null \|\| ci\.sorenessScore != null \|\| ci\.calsAdherence != null\)/);
  });
});
