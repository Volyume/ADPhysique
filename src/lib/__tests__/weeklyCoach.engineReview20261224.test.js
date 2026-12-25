/**
 * Engine review 2026-12-24, weekly coach bugs: 3.4 auto notes, 3.5 unknown
 * weeks, 3.6 direction, 3.19 reason, 3.20 same-day rows, 3.21 future rows.
 * Real engine, fixed clock.
 */
import fs from 'fs';
import path from 'path';
import { runWeeklyCoach, computeWeeklyTrendPct } from '../weeklyCoach';
import { robustTrackingLatest } from '../robustTrend';
import { consecutiveOffTargetWeeksFor } from '../offTargetChain';

const DAY = 86400000;
const NOW = Date.UTC(2026, 5, 22, 8, 0, 0);

/** Daily weigh-ins ending today, losing `kgPerWeek` (negative gains). */
const daily = (start, kgPerWeek, count = 35) => Array.from({ length: count }, (_, i) => ({
  weightKg: +(start - (i * kgPerWeek) / 7).toFixed(2),
  loggedAt: NOW - (count - 1 - i) * DAY,
}));
/** The same history with only the last `n` of the last eight days weighed. */
const onlyRecent = (rows, n) => rows.filter((_, i) => i < rows.length - 8 || i >= rows.length - n);

const checkin = (over = {}) => ({
  weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 2, sleepHours: 7.5,
  calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, cycleOverride: false, notes: null, ...over,
});
const inputs = (over = {}) => ({
  checkin: checkin(), morningWeights: daily(84, 0.32),
  sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0,
  goalPhase: 'mild_cut', weeksInPhase: 5, consecutiveOffTargetWeeks: 0, consecutivePoorRecoveryWeeks: 0,
  lastCalAdjustmentWeeksAgo: 99, currentCalTarget: 2200, stepsEnabled: false, currentStepsTarget: 0,
  bodyweightKg: 83, sex: 'male', recentWeeklyHistory: [], nowMs: NOW, ...over,
});

describe('3.4: the auto-appended sore and joint lines are not the person flagging an unusual week', () => {
  const SORE = 'Sore: chest, quads.';
  const JOINT = 'Joint pain flagged this week.';
  const under = { energy: 1, adherence: 'under', hasCheckin: true, hasFoodData: true };
  // Losing about 2% a week, energy 1, three low-energy under-eating weeks, weigh-ins on 4 of 7 days.
  const atRisk = (notes) => inputs({
    morningWeights: onlyRecent(daily(78, 1.4), 4), bodyweightKg: 71, sex: 'female', currentCalTarget: 1700,
    checkin: checkin({ energyScore: 1, calsAdherence: 'under', notes }),
    recentWeeklyHistory: [under, under, under],
  });
  const detector = (out) => ({
    fired: out.edPatternFired, signals: out.edPatternSignals, rapid: out.rapidWeightLossFlag,
    held: (out.heldDecisions ?? []).map((h) => h.type), calories: out.adjustments.calories,
  });

  test('the detector gives exactly the same result with the tick as without it, and it fires', () => {
    const without = runWeeklyCoach(atRisk(null));
    expect(without.edPatternFired).toBe(true);
    expect(detector(without).held).toContain('ed_pattern_lockout');
    for (const note of [SORE, JOINT, `${JOINT} ${SORE}`]) {
      const ticked = runWeeklyCoach(atRisk(note));
      expect(ticked.confidence).toBe(without.confidence);
      expect(detector(ticked)).toEqual(detector(without));
    }
  });

  test('a quiet week with a sore muscle ticked is the same review as without the tick', () => {
    const base = { morningWeights: onlyRecent(daily(84, 0.32), 4) };
    const plain = runWeeklyCoach(inputs(base));
    const ticked = runWeeklyCoach(inputs({ ...base, checkin: checkin({ notes: SORE }) }));
    expect(plain.hasEnoughData).toBe(true);
    expect(ticked).toEqual(plain);
  });

  test('words the person wrote still hold a thin week and lower a full one, as before', () => {
    for (const note of ['Unusual week, away for work', `Unusual week, away for work ${SORE}`]) {
      const thin = runWeeklyCoach(inputs({ morningWeights: onlyRecent(daily(84, 0.32), 4), checkin: checkin({ notes: note }) }));
      expect(thin.confidence).toBe('data_hold');
      expect(thin.whyThisWeek).toMatch(/^You left a note about this week/);
      expect(runWeeklyCoach(inputs({ checkin: checkin({ notes: note }) })).confidence).toBe('medium');
    }
    expect(runWeeklyCoach(inputs()).confidence).toBe('high');
  });
});

describe('3.5: a week with no verdict is not an off-target week', () => {
  const W = 7 * DAY;
  const next = (lastOutput) => consecutiveOffTargetWeeksFor({ lastOutput, weekStart: NOW, nowMs: NOW });

  test('two data holds in a row leave the count at 0', () => {
    const hold = runWeeklyCoach(inputs({ morningWeights: onlyRecent(daily(84, 0), 2) }));
    expect(hold.confidence).toBe('data_hold');
    expect(hold.trend.onTarget).toBeNull();
    expect(next({ ...hold, weekStart: NOW - W, consecutiveOffTargetWeeks: 0 })).toBe(0);
    expect(next({ ...hold, weekStart: NOW - W, consecutiveOffTargetWeeks: 1 })).toBe(0);
  });

  test('a review with no readable rate stores null on every path, a measured one its verdict', () => {
    const fresh = daily(84, 0, 6); // nothing 7 days old to compare with
    expect(runWeeklyCoach(inputs({ morningWeights: fresh })).trend.onTarget).toBeNull();
    expect(runWeeklyCoach(inputs({ morningWeights: fresh, weeksInPhase: 1 })).trend.onTarget).toBeNull();
    expect(runWeeklyCoach(inputs({ morningWeights: fresh, sessionsCompleted: 1 })).trend.onTarget).toBeNull();
    const off = runWeeklyCoach(inputs({ morningWeights: daily(84, 0) }));
    expect(off.trend.onTarget).toBe(false);
    expect(next({ ...off, weekStart: NOW - W, consecutiveOffTargetWeeks: 1 })).toBe(2);
    expect(runWeeklyCoach(inputs()).trend.onTarget).toBe(true);
  });
});

describe('3.6: the off-target run is one direction', () => {
  const slow = { morningWeights: daily(84, 0), consecutiveOffTargetWeeks: 2 };

  test('two weeks the same way change calories; a week the other way restarts the run', () => {
    const same = runWeeklyCoach(inputs({ ...slow, lastOffTargetDirection: 1 }));
    expect(same.trend.offTargetDirection).toBe(1);
    expect(same.adjustments.calories.change).toBeLessThan(0);
    expect(same.consecutiveOffTargetWeeks).toBe(2);

    const flipped = runWeeklyCoach(inputs({ ...slow, lastOffTargetDirection: -1 }));
    expect(flipped.adjustments.calories).toBeNull();
    expect(flipped.consecutiveOffTargetWeeks).toBe(0);
  });

  test('an older saved review with no direction counts as it did', () => {
    expect(runWeeklyCoach(inputs(slow)).adjustments.calories.change).toBeLessThan(0);
  });

  test('the rapid-loss increase never waits for the run', () => {
    const fast = { morningWeights: daily(90, 1.6), checkin: checkin({ energyScore: 1 }), consecutiveOffTargetWeeks: 2 };
    const a = runWeeklyCoach(inputs({ ...fast, lastOffTargetDirection: -1 }));
    const b = runWeeklyCoach(inputs({ ...fast, lastOffTargetDirection: 1 }));
    expect(b.rapidLossCorrectionApplied).toBe(true);
    expect(b.adjustments.calories).toEqual(a.adjustments.calories);
  });

  test('the screen passes the last direction in and saves the engine\'s own count', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
    expect(src).toMatch(/lastOffTargetDirection: chainOutput\?\.trend\?\.offTargetDirection/);
    expect(src).toMatch(/consecutiveOffTargetWeeks: r\.consecutiveOffTargetWeeks \?\? consecutiveOffTargetWeeks/);
  });
});

describe('3.19: the reason agrees with the calorie change', () => {
  const bulk = (over) => inputs({
    goalPhase: 'mild_bulk', morningWeights: daily(70, 0.2), bodyweightKg: 69, currentCalTarget: 2200,
    checkin: checkin({ energyScore: 1 }), ...over,
  });
  test('an increase in a low-recovery week gives the calorie reason', () => {
    const out = runWeeklyCoach(bulk({ consecutiveOffTargetWeeks: 3 }));
    expect(out.adjustments.calories.change).toBeGreaterThan(0);
    expect(out.primary).toEqual({ domain: 'calories', reasonKey: 'off_target_cal_up' });
    expect(out.whyThisWeek).not.toMatch(/stays the same/);
  });
  test('with no change the recovery reason stands', () => {
    const out = runWeeklyCoach(bulk({ consecutiveOffTargetWeeks: 0 }));
    expect(out.adjustments.calories).toBeNull();
    expect(out.primary.reasonKey).toBe('recovery_lagging');
  });
});

describe('3.20: the decision trend reads one weight per local day', () => {
  test('six saves of one morning are one reading, the latest', () => {
    const base = daily(82, 0, 21).slice(0, 20);
    const once = [...base, { weightKg: 84, loggedAt: NOW }];
    const six = [...base, ...Array.from({ length: 6 }, (_, i) => ({ weightKg: 84, loggedAt: NOW - i * 60000 }))];
    expect(robustTrackingLatest(six)).toBe(robustTrackingLatest(once));
    expect(robustTrackingLatest([{ weightKg: 99, loggedAt: NOW - 60000 }, ...once])).toBe(robustTrackingLatest(once));
  });
});

describe('3.21: a future-dated weigh-in is not evidence for the decision', () => {
  const future = { weightKg: 60, loggedAt: NOW + 3 * DAY };
  test('the verdict and the coaching rate are those of the real rows', () => {
    const rows = daily(82, 0);
    expect(computeWeeklyTrendPct([...rows, future], 82, NOW)).toBeCloseTo(0);
    const clean = runWeeklyCoach(inputs({ morningWeights: rows, bodyweightKg: 82 }));
    const skewed = runWeeklyCoach(inputs({ morningWeights: [...rows, future], bodyweightKg: 82 }));
    expect(skewed.trend.coachingRatePct).toBe(clean.trend.coachingRatePct);
    expect(skewed.trend.offTargetDirection).toBe(clean.trend.offTargetDirection);
  });
  test('it never becomes the only comparison either', () => {
    const rows = [{ weightKg: 82, loggedAt: NOW - 9 * DAY }, { weightKg: 82, loggedAt: NOW - DAY }];
    expect(runWeeklyCoach(inputs({ morningWeights: [...rows, future, { ...future, loggedAt: NOW + 4 * DAY }] })).trend.onTarget).toBeNull();
  });
});

describe('3.18: the phase week is counted in local days', () => {
  test('the screen uses whole civil days, right across the March clock change', () => {
    const { civilDayDifference } = require('../dayKey');
    const start = new Date(2026, 2, 23).getTime();
    const at = new Date(2026, 2, 30, 0, 30).getTime();
    expect(Math.floor(civilDayDifference(at, start) / 7) + 1).toBe(2);
    const src = fs.readFileSync(path.join(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
    expect(src).toMatch(/Math\.floor\(civilDayDifference\(clockMs, phaseStartedAt\) \/ 7\) \+ 1/);
  });
});
