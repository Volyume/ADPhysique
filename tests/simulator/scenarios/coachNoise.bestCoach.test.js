/**
 * The engine review's 200-seed simulation (section 5.1 items 1 to 4; section 8 items 4, 7 and 8),
 * kept as a test: a rule that makes the coach jumpier on a correct plan, or slower to correct a
 * wrong one, fails here. Before the best-coach rules: 7 of 200 correct plans changed, 54 of 200
 * wrong ones were still slow at week 14, and maintenance never moved.
 */
import { headline, largestStepShare, lowestTarget, simulateWeighIns, SEEDS } from '../coachNoiseSim';

const people = (n, o) => Array.from({ length: n }, (_, i) => simulateWeighIns({ seed: i + 1, ...o }));

test('a daily weigher: a right plan is left alone and a wrong one is put right', () => {
  const h = headline();
  expect(SEEDS).toBe(200);
  expect(h.noiseChanged).toBeLessThanOrEqual(2);
  expect(h.noiseBothWays).toBe(0);
  expect(h.stillSlow).toBeLessThanOrEqual(12);
  expect(h.wrongWay).toBe(0);
  expect(largestStepShare(h.all)).toBeLessThanOrEqual(0.0505); // 5% rounded to a whole kcal
  expect(lowestTarget(h.all)).toBeGreaterThanOrEqual(1500);
  for (const c of h.all.flatMap((x) => x.changes)) expect(Math.abs(c.ch) >= 50 && c.ch % 25 === 0).toBe(true);
}, 180000);

test('maintenance and recomp: a real drift is corrected, a steady weight is not touched', () => {
  const drift = people(50, { phase: 'maint', target0: 2700, tdee: 2400, believedTdee: 2700 });
  expect(drift.filter((x) => x.changes.length).length).toBe(50);
  expect(drift.every((x) => x.changes.every((c) => c.ch < 0))).toBe(true);
  const steady = people(50, { phase: 'maint', target0: 2700, weeks: 12 });
  expect(steady.filter((x) => x.changes.length).length).toBeLessThanOrEqual(2);
  const recomp = people(50, { phase: 'recomp', target0: 2586, tdee: 2300, believedTdee: 2700 });
  // Never further than one 100 kcal step under where recomp starts (5% below maintenance).
  expect(lowestTarget(recomp)).toBeGreaterThanOrEqual(2700 * 0.95 - 100);
}, 120000);

test('the water lost in the first week of a cut seldom raises calories, and never lowers them', () => {
  const water = people(50, { weeks: 8, waterDrop: 1.2 });
  expect(water.filter((x) => x.changes.some((c) => c.ch > 0 && c.w <= 6)).length).toBeLessThanOrEqual(12);
  expect(water.some((x) => x.changes.some((c) => c.ch < 0))).toBe(false);
}, 60000);

test('nobody is taken below the calorie floor, or cut while eating at their energy floor', () => {
  const small = people(50, {
    sex: 'female', bw0: 50, tdee: 1450, believedTdee: 1800, target0: 1400,
    inputsFor: ({ target }) => ({ recentIntakeAvgKcal: target, recentIntakeDaysLogged: 7 }),
  });
  expect(lowestTarget(small)).toBeGreaterThanOrEqual(1200);
  for (const x of small) {
    for (const [i, o] of x.history.entries()) {
      const week = x.weekly[x.weekly.length - 1 - i];
      if (o.ffmFloorContext && week.target <= o.ffmFloorContext.floorKcal) expect(week.change).toBeGreaterThanOrEqual(0);
    }
  }
}, 60000);
