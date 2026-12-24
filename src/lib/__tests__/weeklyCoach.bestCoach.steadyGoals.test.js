/** Best coach 2.8 (D267): maintenance and recomp get one small symmetric step after three weeks of drift. */
import { runWeeklyCoach } from '../weeklyCoach';
import { steadyGoalStep, STEADY_STEP_KCAL } from '../bestCoach/steadyGoals';

const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 9, 8);
const run = (weeklyPct, over = {}) => runWeeklyCoach({
  nowMs: NOW, checkin: { energyScore: 3, sorenessScore: 3, calsAdherence: 'hit' }, stepsEnabled: false,
  morningWeights: Array.from({ length: 28 }, (_, i) => ({ weightKg: 80 + ((80 * weeklyPct) / 100 / 7) * (i - 27), loggedAt: NOW - (27 - i) * DAY })),
  sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'maint', weeksInPhase: 8, bodyweightKg: 80, sex: 'male', ageYears: 30, heightCm: 180,
  currentCalTarget: 2600, currentMaintenanceKcal: 2600, lastCalAdjustmentWeeksAgo: 99, ...over,
});
const change = (o) => o.adjustments.calories?.change ?? 0;

test('three weeks up: one small step down. Three weeks down: the same step up', () => {
  const up = run(0.5, { priorWeekRates: [0.5, 0.5] });
  expect(change(up)).toBe(-STEADY_STEP_KCAL);
  expect(up.adjustments.calories.note).toMatch(/^Your weight has drifted up over the last three weeks/);
  expect(change(run(-0.5, { priorWeekRates: [-0.5, -0.5] }))).toBe(STEADY_STEP_KCAL);
});
test('two weeks, or weeks on both sides, change nothing', () => {
  expect(change(run(0.5))).toBe(0);
  expect(change(run(0.5, { priorWeekRates: [0.5] }))).toBe(0);
  expect(change(run(0.5, { priorWeekRates: [0.9, -0.05] }))).toBe(0);
});
test('the step never grows: not from the energy balance, not after one that did not work', () => {
  expect(change(run(1.2, { priorWeekRates: [1.2, 1.2], currentMaintenanceKcal: 1800 }))).toBe(-STEADY_STEP_KCAL);
});
test('recomp: one step under its start is the limit, and no maintenance figure means no reduction', () => {
  const drift = { goalPhase: 'recomp', priorWeekRates: [0.5, 0.5] };
  expect(change(run(0.5, { ...drift, currentCalTarget: 2470 }))).toBe(-STEADY_STEP_KCAL);
  expect(change(run(0.5, { ...drift, currentCalTarget: 2370 }))).toBe(0);
  expect(change(run(0.5, { ...drift, currentMaintenanceKcal: null }))).toBe(0);
  expect(steadyGoalStep({ goalPhase: 'mild_cut', trailingOff: true, unanimous: true, direction: 1, targetKcal: 2000, maintenanceKcal: 2500 })).toBe(0);
});
test.each([
  ['a recent change', { lastCalAdjustmentWeeksAgo: 1 }], ['a positive screener', { scoffPositive: true }], ['an open flag', { edPatternOpen: true }],
  ['under 18', { ageYears: 16 }], ['a low BMI', { heightCm: 215 }], ['a failed food read', { intakeReadFailed: true }],
  ['intake at the floor', { recentIntakeAvgKcal: 1500, recentIntakeDaysLogged: 7 }],
])('%s stays senior to a reduction', (_n, over) => {
  expect(change(run(0.5, { priorWeekRates: [0.5, 0.5], ...over }))).toBe(0);
});
test('one off week after two good ones says why nothing moves', () => {
  const o = run(0.35, { priorWeekRates: [0.02, -0.05] });
  expect(change(o)).toBe(0);
  expect(o.heldDecisions.filter((h) => h.type === 'calories').map((h) => h.code)).toEqual(['three_weeks_close']);
});
