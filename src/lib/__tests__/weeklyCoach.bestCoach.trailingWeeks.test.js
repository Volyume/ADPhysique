/** Best coach 2.1 (D265): calories are judged on the average of three weekly rates. */
import { runWeeklyCoach } from '../weeklyCoach';
import { priorWeekRates, trailingVerdict, earlyRepeatReviews } from '../bestCoach/trailingWeeks';
import { calorieChangeLine, calorieHoldLine } from '../coachOutput/coachLines';

const DAY = 86400000;
const WEEK = 7 * DAY;
const NOW = Date.UTC(2026, 10, 9, 8);
const MON = NOW;
const review = (n, rate, over = {}) => ({ weekStart: MON - n * WEEK, goalPhase: 'mild_cut', trend: { coachingRatePct: rate }, ...over });

const run = (weeklyPct, over = {}) => runWeeklyCoach({
  nowMs: NOW, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit' }, stepsEnabled: false,
  morningWeights: Array.from({ length: 28 }, (_, i) => ({ weightKg: 80 - ((80 * weeklyPct) / 100 / 7) * -(i - 27), loggedAt: NOW - (27 - i) * DAY })),
  sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'mild_cut', weeksInPhase: 8, bodyweightKg: 80, sex: 'male',
  currentCalTarget: 2300, currentMaintenanceKcal: 2650, consecutiveOffTargetWeeks: 0, lastCalAdjustmentWeeksAgo: 6, ...over,
});
const change = (o) => o.adjustments.calories?.change ?? 0;

describe('the rates that may be read', () => {
  test('two adjacent weeks, newest first, this week\'s own row skipped', () => {
    expect(priorWeekRates([review(0, -9), review(1, -0.1), review(2, -0.2), review(3, -0.3)], { weekStart: MON, goalPhase: 'mild_cut' })).toEqual([-0.1, -0.2]);
  });
  test.each([
    ['a missed week', [review(2, -0.1), review(3, -0.2)], []],
    ['another goal', [review(1, -0.1), review(2, 0.2, { goalPhase: 'mild_bulk' })], [-0.1]],
    ['a week with no verdict', [review(1, null), review(2, -0.2)], []],
  ])('stops at %s', (_n, history, out) => {
    expect(priorWeekRates(history, { weekStart: MON, goalPhase: 'mild_cut' })).toEqual(out);
  });
  test('an early repeat check-in is stepped over, not counted twice', () => {
    const checkins = [
      { weekStart: MON - WEEK, createdAt: MON - 7 * DAY }, { weekStart: MON - 2 * WEEK, createdAt: MON - 8 * DAY }, { weekStart: MON - 3 * WEEK, createdAt: MON - 21 * DAY },
    ];
    expect(priorWeekRates([review(1, -0.1), review(2, -0.11), review(3, -0.3)], { weekStart: MON, goalPhase: 'mild_cut', isRepeat: earlyRepeatReviews(checkins) })).toEqual([-0.1, -0.3]);
  });
});

describe('the verdict', () => {
  const v = (rates, over = {}) => trailingVerdict({ ratePct: rates[0], priorRates: rates.slice(1), goalRatePct: -0.375, bandPct: 0.15, ...over });
  test('needs three weeks', () => expect(v([0, 0])).toBeNull());
  test('steadily slow is off; one slow week is not; an average a hair outside the band is not', () => {
    expect(v([-0.1, -0.15, -0.1]).off).toBe(true);
    expect(v([-0.1, -0.35, -0.4]).off).toBe(false);
    expect(v([-0.2, -0.2, -0.2]).off).toBe(false);
  });
  test('a latest week that has come right waits', () => expect(v([-0.4, 0.1, 0.1]).off).toBe(false));
  test('thinner weeks ask for more', () => {
    expect(v([-0.15, -0.15, -0.15]).off).toBe(true);
    expect(v([-0.15, -0.15, -0.15], { thin: true }).off).toBe(false);
  });
});

describe('in the engine', () => {
  test('the review\'s own case: slow, near the band edge, slow: the count had reset and now the average acts', () => {
    const before = run(-0.1);
    const after = run(-0.1, { priorWeekRates: [-0.24, -0.05] });
    expect(change(before)).toBe(0);
    expect(change(after)).toBeLessThan(0);
    expect(after.trend.trailingRatePct).toBeCloseTo(-0.13, 1);
    expect(calorieChangeLine(after, { bodyWeightUnits: 'kg', newKcal: 2200 })).toMatch(/^Over the last three weeks your weight trend has averaged down 0\.1 kg a week\. Your plan aims for about 0\.3 kg a week\./);
  });
  test('one slow week after two good ones changes nothing, and says why', () => {
    const o = run(-0.1, { priorWeekRates: [-0.38, -0.4], consecutiveOffTargetWeeks: 2 });
    expect(change(o)).toBe(0);
    expect(o.heldDecisions.find((h) => h.type === 'calories').code).toBe('three_weeks_close');
    expect(calorieHoldLine(o, { bodyWeightUnits: 'kg' })).toMatch(/That is close enough, so your calorie target stays at 2,300 kcal/);
  });
  test('every gate stays senior: cooldown, screener, cycle week, untracked food, floor, under 18', () => {
    const slow = { priorWeekRates: [-0.1, -0.1] };
    expect(change(run(-0.1, slow))).toBeLessThan(0);
    expect(change(run(-0.1, { ...slow, lastCalAdjustmentWeeksAgo: 1 }))).toBe(0);
    expect(change(run(-0.1, { ...slow, scoffPositive: true }))).toBe(0);
    expect(change(run(-0.1, { ...slow, edPatternOpen: true }))).toBe(0);
    expect(change(run(-0.1, { ...slow, ageYears: 16, heightCm: 175 }))).toBe(0);
    expect(change(run(-0.1, { ...slow, intakeReadFailed: true }))).toBe(0);
    expect(change(run(-0.1, { ...slow, recentIntakeAvgKcal: 1500, recentIntakeDaysLogged: 7 }))).toBe(0);
    expect(change(run(-0.1, { ...slow, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'untracked' } }))).toBe(0);
    expect(change(run(-0.1, { ...slow, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit', cycleOverride: true } }))).toBe(0);
  });
  test('a settling gain phase is never overruled by its own water weeks', () => {
    const o = run(0.9, { goalPhase: 'mild_bulk', weeksInPhase: 3, priorWeekRates: [0.9, 0.9] });
    expect(change(o)).toBe(0);
    expect(run(0.5, { goalPhase: 'mild_bulk', weeksInPhase: 5, priorWeekRates: [1.2, 1.2] }).trend.trailingRatePct).toBeUndefined();
  });
  test('without the input the engine is as it was', () => {
    const strip = (o) => JSON.stringify(o);
    expect(strip(run(-0.1, { priorWeekRates: null }))).toBe(strip(run(-0.1)));
  });
});
