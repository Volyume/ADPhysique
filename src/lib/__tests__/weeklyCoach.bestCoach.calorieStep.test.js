/** Best coach 5.1 item 3 (D268): a calorie change a person can eat to, or none. */
import { runWeeklyCoach } from '../weeklyCoach';
import { tidyStep } from '../bestCoach/calorieStep';

const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 9, 8);
const run = (weeklyPct, over = {}) => runWeeklyCoach({
  nowMs: NOW, checkin: { energyScore: 3, sorenessScore: 3, calsAdherence: 'hit' }, stepsEnabled: false,
  morningWeights: Array.from({ length: 28 }, (_, i) => ({ weightKg: 80 + ((80 * weeklyPct) / 100 / 7) * (i - 27), loggedAt: NOW - (27 - i) * DAY })),
  sessionsCompleted: 4, sessionsPlanned: 4, goalPhase: 'mild_cut', weeksInPhase: 8, bodyweightKg: 80, sex: 'male', ageYears: 30, heightCm: 180,
  currentCalTarget: 2300, currentMaintenanceKcal: 2650, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, ...over,
});

test('nearest 25 towards zero, nothing under 50, a protective increase never dropped', () => {
  expect([118, 115, 74, 50, 49, -118, -49, 0].map((c) => tidyStep(c))).toEqual([100, 100, 50, 50, 0, -100, 0, 0]);
  expect(tidyStep(19, { protective: true })).toBe(50);
  expect(tidyStep(-19, { protective: true })).toBe(0);
  expect(tidyStep(NaN)).toBe(0);
});
test('property: never past the 5% cap, always a multiple of 25, never under 50', () => {
  for (let target = 1200; target <= 4000; target += 130) {
    for (const pct of [-1.2, -0.9, 0, 0.3]) {
      const c = run(pct, { currentCalTarget: target, currentMaintenanceKcal: target + 300 }).adjustments.calories?.change ?? 0;
      if (!c) continue;
      expect(Math.abs(c)).toBeLessThanOrEqual(Math.round(target * 0.05));
      expect(Math.abs(c) % 25).toBe(0);
      expect(Math.abs(c)).toBeGreaterThanOrEqual(50);
    }
  }
});
test('a change too small to make is said as a hold and starts no two-week wait', () => {
  // Maintenance on file already agrees with the trend, so the energy balance asks for almost nothing.
  const hit = [-0.2, -0.15, -0.1].flatMap((p) => [2380, 2420, 2460, 2500].map((m) => run(p, { currentMaintenanceKcal: m })))
    .find((o) => o.heldDecisions.some((h) => h.code === 'step_too_small'));
  expect(hit).toBeDefined();
  expect(hit.adjustments.calories).toBeNull();
});
test('the rapid-loss increase is not rounded', () => {
  const raises = [-1.7, -1.8, -1.9, -2.1].map((p) => run(p, { checkin: { energyScore: 1, sorenessScore: 2, calsAdherence: 'hit' } }));
  for (const o of raises) {
    expect(o.rapidLossCorrectionApplied).toBe(true);
    expect(o.adjustments.calories.change).toBeGreaterThanOrEqual(125);
  }
  expect(raises.some((o) => o.adjustments.calories.change % 25 !== 0)).toBe(true);
});
