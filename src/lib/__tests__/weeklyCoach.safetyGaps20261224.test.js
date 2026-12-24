/**
 * Engine review 2026-12-24, section 4 (owner order: "fix the safety system
 * gaps too"), and rulings 3.17, 3.21 and 3.22. Every change here may only make
 * the engine MORE protective. Real engine, fixed clock.
 */
import {
  runWeeklyCoach, computeWeeklyTrendPct, withoutImplausibleWeighIns, assessDataConfidence,
} from '../weeklyCoach';
import { SAFE_MINIMUM_LINE } from '../nutritionEngine';
import { MIN_WEIGH_INS } from '../trialActivation';
import { MIN_WEIGH_INS as CONTEXT_MIN } from '../coachContext';
import { consecutiveOffTargetWeeksFor } from '../offTargetChain';

const DAY = 86400000;
const NOW = Date.UTC(2026, 5, 22, 8, 0, 0);
const daily = (end, kgPerWeek, count = 35) => Array.from({ length: count }, (_, i) => ({
  weightKg: +(end + ((count - 1 - i) * kgPerWeek) / 7).toFixed(2),
  loggedAt: NOW - (count - 1 - i) * DAY,
}));
/** The same history with only the last `n` of the last eight days weighed. */
const onlyRecent = (rows, n) => rows.filter((_, i) => i < rows.length - 8 || i >= rows.length - n);
const checkin = (over = {}) => ({
  weekStart: NOW - 7 * DAY, energyScore: 1, sorenessScore: 2, sleepHours: 7.5,
  calsAdherence: 'under', trainingPerformance: 'hit', jointPain: false, cycleOverride: false, notes: null, ...over,
});
const under = { energy: 1, adherence: 'under', hasCheckin: true, hasFoodData: true };
const calm = { energy: 4, adherence: 'hit', hasCheckin: true, hasFoodData: true };
// The review's own case: woman, 62 kg, 1,400 kcal, losing about 2.2% a week, energy 1.
const atRisk = (over = {}) => ({
  checkin: checkin(), morningWeights: daily(62, 1.6), sessionsCompleted: 4, sessionsPlanned: 4,
  goalPhase: 'mild_cut', weeksInPhase: 5, currentCalTarget: 1400, currentMaintenanceKcal: 1800,
  bodyweightKg: 62, sex: 'female', stepsEnabled: false, currentStepsTarget: 0,
  recentWeeklyHistory: [under, under, under], nowMs: NOW, ...over,
});
const types = (out) => (out.heldDecisions ?? []).map((h) => h.type);

describe('4.1 the three early returns run the rapid-loss read and the detector first', () => {
  const EXITS = {
    'under half the sessions done': { sessionsCompleted: 1 },
    'the first week of a phase': { weeksInPhase: 1 },
    'weigh-ins on two days only': { morningWeights: onlyRecent(daily(62, 3), 2) }, // six unweighed days damp the read
  };
  const full = runWeeklyCoach(atRisk());

  test('the full review is the yardstick: flag, detector, lockout and increase', () => {
    expect(full.rapidWeightLossFlag).toBe(true);
    expect(full.edPatternFired).toBe(true);
    expect(full.adjustments.calories.change).toBeGreaterThanOrEqual(125);
  });

  test.each(Object.entries(EXITS))('%s: the same protection', (_name, over) => {
    const out = runWeeklyCoach(atRisk(over));
    expect(out.rapidWeightLossFlag).toBe(true);
    expect(out.edPatternFired).toBe(true);
    expect(out.edPatternSignals.s1).toBe(true);
    expect(types(out)).toEqual(['ed_pattern_lockout', 'rapid_loss_corrected']);
    expect(out.heldDecisions[0].reason).toBe(full.heldDecisions[0].reason);
    expect(out.adjustments.calories.change).toBeGreaterThanOrEqual(125);
    for (const o of [out, full]) {
      const card = o.heldDecisions.find((h) => h.type === 'rapid_loss_corrected');
      expect(card.reason).toMatch(new RegExp(`^Calorie target raised by ${o.adjustments.calories.change} kcal\\. Weight dropped [\\d.]+% this week with low energy; the standard two-week wait is bypassed\\.$`));
      expect(card.kcalDelta).toBe(o.adjustments.calories.change);
    }
    expect(out.adjustments.calories.note).toBe(full.adjustments.calories.note);
    expect(out.rapidLossCorrectionApplied).toBe(true);
    expect(out.autoApplyHoldActive).toBe(true);
    // The screen shows the card, the alert and Apply on a full review only.
    expect(out.hasEnoughData).toBe(true);
    expect(out.whyThisWeek).toMatch(/calories go up now/);
    // The week's own training answer is untouched: still a hold.
    expect(out.adjustments.training.signal).toBe('hold');
  });

  test.each(Object.entries(EXITS))('%s: an open flag keeps its card and is never cleared', (_name, over) => {
    const quiet = { checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm, calm], edPatternOpen: true };
    const rows = daily(62, 0);
    const out = runWeeklyCoach(atRisk({ ...quiet, morningWeights: rows, ...over, ...(over.morningWeights ? { morningWeights: onlyRecent(rows, 2) } : {}) }));
    expect(types(out)).toEqual(['ed_pattern_lockout']);
    expect(out.edPatternClearedThisWeek).toBe(false);
    expect(out.adjustments.calories).toBeNull();
    expect(out.autoApplyHoldActive).toBe(true);
  });

  test('with nothing to protect against the three reviews are what they were', () => {
    const quiet = { checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm, calm], morningWeights: daily(62, 0.3) };
    const missed = runWeeklyCoach(atRisk({ ...quiet, sessionsCompleted: 1 }));
    expect(missed.primary.reasonKey).toBe('stabilise_sessions');
    expect(missed).not.toHaveProperty('edPatternFired');
    expect(runWeeklyCoach(atRisk({ ...quiet, weeksInPhase: 1 })).hasEnoughData).toBe(false);
    const hold = runWeeklyCoach(atRisk({ ...quiet, morningWeights: onlyRecent(daily(62, 0.3), 2) }));
    expect(hold.confidence).toBe('data_hold');
    expect(hold.hasEnoughData).toBe(false);
    expect(hold.autoApplyHoldActive).toBe(false);
  });

  test('the wellbeing screen and the cycle flag still hold the calorie change, as on a full review', () => {
    for (const over of [{ scoffPositive: true }, { checkin: checkin({ cycleOverride: true }) }]) {
      expect(runWeeklyCoach(atRisk({ sessionsCompleted: 1, ...over })).adjustments.calories).toBeNull();
      expect(runWeeklyCoach(atRisk(over)).adjustments.calories).toBeNull();
    }
  });
});

describe('4.2 the rapid-loss increase applies in full', () => {
  test.each([1200, 1400, 2200])('at a %i kcal target it is never under 125', (currentCalTarget) => {
    const out = runWeeklyCoach(atRisk({ currentCalTarget }));
    const pct = out.heldDecisions.find((h) => h.type === 'rapid_loss_corrected').weeklyLossPct;
    const design = Math.min(300, Math.round(125 + Math.max(0, -1.5 - pct) * 150));
    expect(Math.abs(out.adjustments.calories.change - design)).toBeLessThanOrEqual(1);
    expect(out.adjustments.calories.change).toBeGreaterThanOrEqual(125);
  });
  test('the ceiling is still 300, and an ordinary change is still capped at 5%', () => {
    expect(runWeeklyCoach(atRisk({ morningWeights: daily(62, 3.5) })).adjustments.calories.change).toBe(300);
    const slow = runWeeklyCoach(atRisk({
      checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm], morningWeights: daily(62, 0),
      consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(slow.adjustments.calories.change).toBe(-50); // 5% of 1,400 is 70; rounded towards zero to the nearest 25 (D268)
  });
});

describe('4.3 one mistyped weigh-in decides nothing on its own', () => {
  const steady = daily(82, 0, 30);
  const typed = (rows, daysAgo, kg) => rows.map((r) => (r.loggedAt === NOW - daysAgo * DAY ? { ...r, weightKg: kg } : r));
  const history = [{ ...under, adherence: 'hit' }, { ...under, adherence: 'hit' }];
  const run = (morningWeights, over = {}) => runWeeklyCoach(atRisk({
    checkin: checkin({ energyScore: 2, calsAdherence: 'hit' }), morningWeights, bodyweightKg: 82, sex: 'male',
    currentCalTarget: 2200, currentMaintenanceKcal: 2600, recentWeeklyHistory: history, ...over,
  }));

  test('the review\'s case, thirty days at 82 kg then 68: no hold, no flag, no increase', () => {
    const out = run(typed(steady, 0, 68));
    expect(out.rapidWeightLossFlag).toBe(false);
    expect(out.edPatternFired).toBe(false);
    expect(out.adjustments.calories?.change ?? 0).toBeLessThanOrEqual(0);
  });

  test('a real rapid loss is found whichever way today was mistyped', () => {
    const losing = daily(82, 1.9, 30);
    const real = computeWeeklyTrendPct(losing, 82, NOW);
    expect(real).toBeLessThanOrEqual(-1.5);
    for (const kg of [68, 98, 182]) {
      expect(computeWeeklyTrendPct(typed(losing, 0, kg), 82, NOW)).toBeLessThanOrEqual(-1.5);
      expect(run(typed(losing, 0, kg)).rapidWeightLossFlag).toBe(true);
      expect(run(typed(losing, 0, kg)).edPatternFired).toBe(true);
    }
    // Mistyped at the comparison point a week ago, which used to hide the loss.
    expect(run(typed(losing, 7, 60)).rapidWeightLossFlag).toBe(true);
  });

  test('a mistyped high reading cannot close an open hold', () => {
    const losing = typed(daily(82, 1.9, 30), 0, 98);
    const out = run(losing, { checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm], edPatternOpen: true });
    expect(out.edPatternClearedThisWeek).toBe(false);
  });

  test('a second day that agrees is believed, and so is a change across a gap', () => {
    const twice = typed(typed(steady, 0, 76), 1, 76);
    expect(withoutImplausibleWeighIns(twice)).toBe(twice);
    const gap = [90, 90, 90].map((weightKg, i) => ({ weightKg, loggedAt: NOW - (40 - i) * DAY })).concat({ weightKg: 80, loggedAt: NOW });
    expect(withoutImplausibleWeighIns(gap)).toBe(gap);
  });

  test('a reading left out still counts as a day weighed', () => {
    const rows = typed(onlyRecent(steady, 3), 0, 68);
    expect(run(rows).confidence).not.toBe('data_hold');
  });
});

describe('3.21 a future-dated weigh-in never reaches the rapid-loss read', () => {
  const future = [1, 2, 3].map((d) => ({ weightKg: 62, loggedAt: NOW + d * DAY }));
  test('it cannot fire the correction, and it cannot hide a real one', () => {
    const quiet = { checkin: checkin({ energyScore: 1, calsAdherence: 'hit' }), recentWeeklyHistory: [], bodyweightKg: 82, currentCalTarget: 2200 };
    const flat = daily(82, 0);
    const base = runWeeklyCoach(atRisk({ ...quiet, morningWeights: flat }));
    const skewed = runWeeklyCoach(atRisk({ ...quiet, morningWeights: [...flat, ...future] }));
    expect(skewed).toEqual(base);
    expect(skewed.rapidWeightLossFlag).toBe(false);
    const high = future.map((f) => ({ ...f, weightKg: 70 }));
    expect(runWeeklyCoach(atRisk({ morningWeights: [...daily(62, 1.6), ...high] })).rapidWeightLossFlag).toBe(true);
  });
});

describe('4.4 fast loss outside a cut is answered like a cut', () => {
  test.each(['maint', 'recomp'])('%s gets the same increase, straight away', (goalPhase) => {
    const cut = runWeeklyCoach(atRisk());
    const out = runWeeklyCoach(atRisk({ goalPhase }));
    expect(out.adjustments.calories).toEqual(cut.adjustments.calories);
    expect(out.rapidLossCorrectionApplied).toBe(true);
    expect(types(out)).toContain('rapid_loss_corrected');
    expect(out.whyThisWeek).not.toMatch(/stays the same/);
  });
  test('a normal-energy week on maintenance is still no calorie change', () => {
    expect(runWeeklyCoach(atRisk({ goalPhase: 'maint', checkin: checkin({ energyScore: 4 }) })).adjustments.calories).toBeNull();
  });
});

describe('4.5 no reduction under 18 or under a BMI of 18.5', () => {
  // Off target for three weeks and eating to plan: an adult is reduced.
  const slow = (over) => runWeeklyCoach(atRisk({
    checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm], morningWeights: daily(62, 0),
    consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, ageYears: 30, heightCm: 168, ...over,
  }));
  test('the adult case is unchanged', () => { expect(slow().adjustments.calories.change).toBeLessThan(0); });
  test.each([
    ['17 years old', { ageYears: 17 }],
    ['BMI under 18.5', { heightCm: 185 }],
    ['17 with no maintenance figure', { ageYears: 17, currentMaintenanceKcal: null }],
  ])('%s: held, in the existing safety wording', (_n, over) => {
    const out = slow(over);
    expect(out.adjustments.calories).toBeNull();
    expect(out.heldDecisions).toContainEqual({ type: 'calories', reason: SAFE_MINIMUM_LINE });
  });
  test('an unknown age or height never invents a hold, and an increase is never held', () => {
    expect(slow({ ageYears: null, heightCm: null }).adjustments.calories.change).toBeLessThan(0);
    expect(runWeeklyCoach(atRisk({ ageYears: 15, heightCm: 168 })).adjustments.calories.change).toBeGreaterThanOrEqual(125);
  });
  test('a surplus may still come down as far as maintenance', () => {
    const gain = (currentMaintenanceKcal) => slow({
      ageYears: 17, goalPhase: 'mild_bulk', morningWeights: daily(62, -0.9), currentCalTarget: 2400, currentMaintenanceKcal, weeksInPhase: 8,
    }).adjustments.calories;
    expect(gain(2000).change).toBeLessThan(0);
    expect(gain(2395)).toBeNull();
  });
});

describe('3.17 one number of weigh-in days', () => {
  test('the rule, the published figure and the context say 3, and nobody with 3 is asked for 3 or 4', () => {
    expect(assessDataConfidence({ weigh_ins: MIN_WEIGH_INS - 1, weeksInPhase: 5 }).level).toBe('data_hold');
    expect(assessDataConfidence({ weigh_ins: MIN_WEIGH_INS, weeksInPhase: 5, adherenceKnown: true }).level).not.toBe('data_hold');
    expect(MIN_WEIGH_INS).toBe(3);
    expect(CONTEXT_MIN).toBe(MIN_WEIGH_INS);
    const out = runWeeklyCoach(atRisk({ morningWeights: daily(62, 0, 3), checkin: checkin({ energyScore: 4 }), recentWeeklyHistory: [] }));
    expect(out.dataNote).toBe('Keep logging your morning weight. Your coach needs a few more weigh-ins before it can read your trend.');
  });
});

describe('3.22 the wait that is said is the wait that happens', () => {
  const slow = (consecutiveOffTargetWeeks) => runWeeklyCoach(atRisk({
    checkin: checkin({ energyScore: 4, calsAdherence: 'hit' }), recentWeeklyHistory: [calm, calm], morningWeights: daily(62, 0),
    lastCalAdjustmentWeeksAgo: 99, consecutiveOffTargetWeeks,
  }));
  test('"N more weeks" is exactly how many later reviews it takes', () => {
    for (const start of [0, 1]) {
      const said = Number(/waits for (\d+) more week/.exec(slow(start).heldDecisions.find((h) => h.type === 'calories').reason)[1]);
      let later = 0;
      let count = start;
      while (!slow(count).adjustments.calories) { count += 1; later += 1; }
      expect(later).toBe(said);
    }
  });
});

describe('a review saved with no verdict before the fix is unknown, not off target', () => {
  const W = 7 * DAY;
  const next = (over) => consecutiveOffTargetWeeksFor({ lastOutput: { weekStart: NOW - W, consecutiveOffTargetWeeks: 1, ...over }, weekStart: NOW, nowMs: NOW });
  test('told apart by what the saved row lacks', () => {
    expect(next({ confidence: 'data_hold', trend: { onTarget: false, delta: null } })).toBe(0);
    expect(next({ confidence: 'high', trend: { onTarget: false, delta: null, coachingRatePct: null } })).toBe(0);
    expect(next({ confidence: 'high', trend: { onTarget: false, delta: -0.1, coachingRatePct: -0.1 } })).toBe(2);
    expect(next({ trend: { onTarget: false } })).toBe(2);
  });
});
