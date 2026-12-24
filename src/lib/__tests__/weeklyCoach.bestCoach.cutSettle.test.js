/** Best coach 2.7 (D266): the first three weeks of a cut are read as water; the rapid-loss gate stays senior. */
import { runWeeklyCoach } from '../weeklyCoach';
import { cutIsSettling, withoutSettlingWeeks, CUT_SETTLE_WEEKS } from '../bestCoach/cutSettle';

const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 9, 8);
const run = (weeklyPct, over = {}) => runWeeklyCoach({
  nowMs: NOW, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit' }, stepsEnabled: false,
  morningWeights: Array.from({ length: 28 }, (_, i) => ({ weightKg: 80 + ((80 * weeklyPct) / 100 / 7) * (i - 27), loggedAt: NOW - (27 - i) * DAY })),
  sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'mild_cut', weeksInPhase: 3, bodyweightKg: 80, sex: 'male', ageYears: 30, heightCm: 180,
  currentCalTarget: 2300, currentMaintenanceKcal: 2650, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, ...over,
});
const change = (o) => o.adjustments.calories?.change ?? 0;

test('a fast first three weeks is held, said to be water, and never called right on plan', () => {
  const o = run(-0.8, { checkin: { energyScore: 3, sorenessScore: 3, calsAdherence: 'hit' } });
  expect(change(o)).toBe(0);
  expect(o.trend).toMatchObject({ onTarget: true, inBand: false, offTargetDirection: null });
  expect(o.heldDecisions.find((h) => h.type === 'calories').reason).toMatch(/lose water as well as fat/);
  expect(o.whyThisWeek).toMatch(/not judging the rate yet/);
  expect(JSON.stringify(o)).not.toMatch(/right where your plan aims/);
});
test('from week 4 the same week is read as too fast again', () => expect(change(run(-0.8, { weeksInPhase: CUT_SETTLE_WEEKS + 1 }))).toBeGreaterThan(0));
test('a slow first weeks is not excused: only a fast one is', () => expect(run(-0.05).trend.onTarget).toBe(false));
test('a loss past 1% a week is never put down to water', () => expect(change(run(-1.2))).toBeGreaterThan(0));

describe('the safety system stays senior', () => {
  test('the rapid-loss raise fires exactly as it does without the rule', () => {
    const early = run(-2, { checkin: { energyScore: 1, sorenessScore: 2, calsAdherence: 'hit' } });
    const later = run(-2, { weeksInPhase: 8, checkin: { energyScore: 1, sorenessScore: 2, calsAdherence: 'hit' } });
    expect(early.rapidLossCorrectionApplied).toBe(true);
    expect(early.adjustments.calories).toEqual(later.adjustments.calories);
  });
  test.each([
    ['calm mode', { calmMode: true }], ['an open flag', { edPatternOpen: true }], ['a positive screener', { scoffPositive: true }],
    ['under 18', { ageYears: 16 }], ['a low BMI', { heightCm: 215 }],
    ['low energy', { checkin: { energyScore: 2, sorenessScore: 2, calsAdherence: 'hit' } }],
  ])('off under %s: the week reads too fast, as before', (_n, over) => {
    const o = run(-0.8, over);
    expect(o.trend.onTarget).toBe(false);
    expect(JSON.stringify(o)).not.toMatch(/lose water as well as fat/);
  });
  test('the rule needs to be told it is clear', () => {
    expect(cutIsSettling({ isCut: true, weeksInPhase: 2, ratePct: -0.8, goalRatePct: -0.375 })).toBe(false);
  });
});
test('a water week does not enter the three-week average', () => {
  expect(withoutSettlingWeeks([-0.4, -0.7], { weeksInPhase: 5, goalRatePct: -0.375 })).toEqual([-0.4]);
  expect(withoutSettlingWeeks([-0.4, -1.3], { weeksInPhase: 5, goalRatePct: -0.375 })).toEqual([-0.4, -1.3]);
  expect(withoutSettlingWeeks([-0.7, -0.7], { weeksInPhase: 8, goalRatePct: -0.375 })).toEqual([-0.7, -0.7]);
});
