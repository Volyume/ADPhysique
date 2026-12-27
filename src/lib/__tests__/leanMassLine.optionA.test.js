/**
 * Option A (founder approval, 27 Dec 2026): no coach cut and no same-goal recalculation lowers a calorie target under
 * the lean-mass energy line (30 kcal per kg of estimated lean mass), whether or not food is logged. Where set-up put a
 * target under the line, the coach holds it: never lower, never silently higher. No threshold is changed here.
 *
 * Runs the real functions. The people and cases are those of the diagnosis (14 people, 2 activity levels, 3 goals).
 */
import { runWeeklyCoach, getLatestEwma } from '../weeklyCoach';
import {
  calculateNutritionTargets, computeFFMFloor, kcalFloorForSex, computeAdaptiveTDEEAdjustment, computeEWMA,
} from '../nutritionEngine';
import { computeCalorieTargets, computeDietBreakTargets } from '../coachApply';
import { computeDietBreakReturnTargets } from '../dietBreak';

const DAY = 86400000;
const NOW = new Date('2026-12-20T08:00:00Z').getTime();
// The coaching phase and nutrition goal the check-in passes for each goal.
const PHASE = { recomp: 'recomp', mild_cut: 'mild_cut', aggressive_cut: 'mild_cut' };

const series = (kg, weeklyPct = 0) => Array.from({ length: 28 }, (_, i) => ({
  weightKg: kg + ((kg * weeklyPct) / 100 / 7) * (i - 27), loggedAt: NOW - (27 - i) * DAY,
}));
// The coach takes one small step on a maintenance or recomp goal only after three weeks of drift, so those people drift up.
const DRIFT = { priorWeekRates: [0.5, 0.5] };
const said = (over = {}) => ({
  energyScore: 4, recoveryScore: 4, sorenessScore: 1, stepsAdherence: 'hit', calsAdherence: 'hit',
  sorenessFlag: false, cycleOverride: false, ...over,
});

/** One stalled week, judged by the real coach. */
function week(person, target, over = {}) {
  return runWeeklyCoach({
    nowMs: NOW,
    checkin: said(),
    morningWeights: series(person.kg),
    bodyweightKg: person.kg, sex: person.sex, ageYears: person.age, heightCm: person.cm,
    bodyFatPercent: person.bf ?? null, bodyFatSource: person.bf ? 'dexa' : null,
    goalPhase: PHASE[person.goal], nutritionGoal: person.goal, weeksInPhase: 6,
    consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 4,
    currentCalTarget: target, currentMaintenanceKcal: person.maintenance,
    stepsEnabled: false, currentStepsTarget: 0, sessionsCompleted: 4, sessionsPlanned: 4,
    ...over,
  });
}
const targetsFor = (p, over = {}) => calculateNutritionTargets({
  sex: p.sex, ageYears: p.age, heightCm: p.cm, weightKg: p.kg, activityLevel: p.act ?? 'sedentary', goal: p.goal,
  bodyFatPercent: p.bf ?? null, bodyFatSource: p.bf ? 'dexa' : null,
  experienceLevel: 'intermediate', proteinApproach: 'optimised', ...over,
});
const lineFor = (p) => computeFFMFloor(p.kg, {
  sex: p.sex, bodyFatPercent: p.bf ?? null, bodyFatSource: p.bf ? 'dexa' : null,
}).floorKcal;
// The coach reads the line on her smoothed weight, so a drifting week is judged on the smoothed one here too.
const smoothed = (weights) => getLatestEwma(weights);
const logged = (kcal, days = 7) => ({
  recentIntakeAvgKcal: kcal, recentIntakeDaysLogged: days, fullDayIntakeAvgKcal: kcal, fullDaysLogged: days,
});
const cutOf = (out) => out.adjustments?.calories?.change ?? 0;
const heldRow = (out) => (out.heldDecisions ?? []).find((d) => d.type === 'ffm_floor');

const WOMAN = { sex: 'female', kg: 90, cm: 165, age: 40, act: 'sedentary', goal: 'aggressive_cut' };

describe('the diagnosed person: a woman of 90 kg whose set-up target is under the line', () => {
  const setUp = targetsFor(WOMAN);
  const person = { ...WOMAN, maintenance: setUp.maintenanceKcal };

  test('set-up still gives the target it gave before', () => {
    expect([setUp.maintenanceKcal, setUp.targetKcal, lineFor(WOMAN), lineFor({ ...WOMAN, kg: 89.7 })])
      .toEqual([1884, 1470, 1944, 1938]);
  });

  test.each([['no food logged', {}], ['3 days logged', logged(1470, 3)], ['7 days logged', logged(1470, 7)]])(
    '%s: over 15 stalled weeks the target never leaves where set-up put it', (_, food) => {
      let row = setUp;
      let since = 99;
      const path = [];
      for (let w = 2; w <= 16; w += 1) {
        const out = week({ ...person, kg: 89.7 }, row.targetKcal, {
          ...food, weeksInPhase: w, consecutiveOffTargetWeeks: w - 2, lastCalAdjustmentWeeksAgo: since,
        });
        path.push(row.targetKcal);
        since += 1;
        const next = cutOf(out) ? computeCalorieTargets(row, cutOf(out), 'female', 89.7) : null;
        if (next) { row = next.targets; since = 1; }
      }
      expect(path).toEqual(Array(15).fill(1470));
    },
  );

  test('the hold is said, with only figures that exist, and is not called a safety floor', () => {
    const out = week({ ...person, kg: 89.7 }, 1470);
    expect(out.ffmFloorHeld).toBe(true);
    const { reason } = heldRow(out);
    expect(reason).toBe('Calorie target held. We estimate your lean mass needs about 1938 kcal a day. Your target is already at or below that estimate, so your coach will not take it lower.');
    expect(out.whyThisWeek).toMatch(/lean mass/);
    expect(`${reason} ${out.whyThisWeek}`).not.toMatch(/safety floor|averaged|null|NaN|undefined|\u2014/);
    expect(out.heldDecisions.filter((d) => d.type === 'calories')).toEqual([]);
    expect(out.ffmFloorContext).toMatchObject({ floorKcal: 1938, recentIntakeAvgKcal: null });
  });

  test('with food logged, the reason gives the average as well, each figure with its unit', () => {
    const { reason } = heldRow(week({ ...person, kg: 89.7 }, 1470, logged(1470)));
    expect(reason).toBe('Calorie target held. We estimate your lean mass needs about 1938 kcal a day, and you have averaged 1470 kcal. Your target is already at or below that estimate, so your coach will not take it lower.');
  });

  test('a rapid-loss raise is untouched', () => {
    const falling = Array.from({ length: 28 }, (_, i) => ({ weightKg: 95 - i * 0.2, loggedAt: NOW - (27 - i) * DAY }));
    const out = week(person, 1470, { morningWeights: falling, checkin: said({ energyScore: 1, recoveryScore: 2 }) });
    expect(cutOf(out)).toBeGreaterThan(0);
    expect(out.ffmFloorHeld).toBe(false);
  });
});

describe('a target above the line', () => {
  const p = { ...WOMAN, goal: 'aggressive_cut', maintenance: 2591 };
  test('far above it, the cut is what it always was', () => {
    const out = week(p, 2300);
    expect(cutOf(out)).toBeLessThan(0);
    expect(2300 + cutOf(out)).toBeGreaterThan(1944);
    expect(out.ffmFloorHeld).toBe(false);
    expect(out.adjustments.calories.note).not.toMatch(/lean mass/);
  });
  test.each([1995, 2005, 2020])('%i: the cut stops at the line, not through it, and says so', (target) => {
    const out = week(p, target);
    expect(cutOf(out)).toBeLessThanOrEqual(-50);
    expect(target + cutOf(out)).toBeGreaterThanOrEqual(1944);
    expect(target + cutOf(out)).toBeLessThan(1944 + 25);
    expect(out.ffmFloorHeld).toBe(false);
    expect(out.adjustments.calories.note).toMatch(/We estimate your lean mass needs about 1944 kcal a day, so this change goes no lower than that\./);
  });
  test('closer to the line than the smallest change the coach makes: held, and never called at or below it', () => {
    const out = week(p, 1960);
    expect(cutOf(out)).toBe(0);
    expect(heldRow(out).reason).toMatch(/Your target is already close to that estimate/);
  });
  test('logged food at or under the line still cancels the cut outright', () => {
    const out = week(p, 2300, logged(1900));
    expect([cutOf(out), out.ffmFloorHeld]).toEqual([0, true]);
    expect(heldRow(out).reason).not.toMatch(/already at or below that estimate/);
  });
  test('logged food above the line leaves the cut as it was', () => {
    expect(cutOf(week(p, 2300, logged(2300)))).toBeLessThan(0);
  });
});

describe('a surplus brought down, and an open eating-pattern flag', () => {
  test('gaining too fast: the reduction stops at the line as well', () => {
    const p = { ...WOMAN, goal: 'lean_gain', maintenance: 1884 };
    const gaining = { goalPhase: 'mild_bulk', morningWeights: series(90, 1.2), weeksInPhase: 12, priorWeekRates: [1.2, 1.2] };
    expect(cutOf(week(p, 2400, gaining))).toBeLessThan(0);
    const line = lineFor({ ...p, kg: smoothed(gaining.morningWeights) });
    const out = week(p, 2020, gaining);
    expect(cutOf(out)).toBeLessThan(0);
    expect(2020 + cutOf(out)).toBeGreaterThanOrEqual(line);
    expect(out.leanMassLineKcal).toBe(line);
    expect(cutOf(week(p, line + 20, gaining))).toBe(0);
    expect(cutOf(week(p, line - 100, gaining))).toBe(0);
  });
  test('the flag speaks alone: no lean-mass figure beside it', () => {
    const out = week({ ...WOMAN, maintenance: 1884 }, 1470, { edPatternOpen: true });
    expect(cutOf(out)).toBe(0);
    expect(heldRow(out)).toBeUndefined();
  });
  test('a diet break for a person who does not log is still asked about at its end', () => {
    const dietBreak = { breakAt: NOW - 7 * DAY, weeks: 1, raiseKcal: 414, levelKcal: 1884, canReturn: true, endsAtMs: NOW - DAY, resolvedAtMs: null, snoozedUntilMs: null, settlesUntilMs: null };
    const out = week({ ...WOMAN, maintenance: 1884 }, 1884, { dietBreak });
    expect(out.dietBreakReturn).toMatchObject({ raiseKcal: 414 });
    expect(out.ffmFloorHeld).toBe(false);
  });
});

describe('the sizing function names the figure the same way', () => {
  test('its held line', () => {
    const ewmaData = computeEWMA(Array.from({ length: 28 }, (_, i) => ({ date: new Date(NOW - (27 - i) * DAY).toISOString(), weightKg: 90 })));
    const out = computeAdaptiveTDEEAdjustment({
      ewmaData, prescribedKcal: 1470, currentTDEEEstimate: 1884, adherenceFactor: 1,
      actualIntakeKcal: 1470, ffmFloorContext: { weightKg: 90, recentIntakeAvgKcal: 1470, recentIntakeDaysLogged: 7, sex: 'female' },
    });
    expect(out.floorHeld).toBe(true);
    expect(out.insight).toMatch(/lean mass needs about 1944 kcal/);
    expect(out.insight).not.toMatch(/safety floor/);
  });
});

// ── The sweep ────────────────────────────────────────────────────────────────
const bodies = [
  ...[50, 60, 75, 90, 110, 140].flatMap((kg) => [
    { id: `F${kg}`, sex: 'female', kg, cm: 165, age: 40 }, { id: `M${kg}`, sex: 'male', kg, cm: 178, age: 40 },
  ]),
  { id: 'F45short', sex: 'female', kg: 45, cm: 148, age: 55 },
  { id: 'M150tall', sex: 'male', kg: 150, cm: 200, age: 40 },
];
const measuredFat = (b) => {
  const bmi = b.kg / (b.cm / 100) ** 2;
  return Math.round(Math.min(55, Math.max(8, 1.2 * bmi + 0.23 * b.age - (b.sex === 'male' ? 16.2 : 5.4))));
};
const cases = [false, true].flatMap((measured) => bodies.flatMap((b) => ['sedentary', 'active'].flatMap((act) => (
  ['recomp', 'mild_cut', 'aggressive_cut'].map((goal) => ({ ...b, act, goal, bf: measured ? measuredFat(b) : null, measured }))))));

describe('the sweep: 84 cases, with and without a measured body fat', () => {
  test('no coach path lowers a target under the line, and no path goes under a hard floor', () => {
    const seen = { cases: 0, under: 0, heldUnlogged: 0, cutLogged: 0, cutUnlogged: 0 };
    for (const c of cases) {
      const t = targetsFor(c);
      const drifting = c.goal === 'recomp' ? { ...DRIFT, morningWeights: series(c.kg, 0.5) } : {};
      const line = lineFor({ ...c, kg: drifting.morningWeights ? smoothed(drifting.morningWeights) : c.kg });
      const hard = kcalFloorForSex(c.sex);
      const p = { ...c, maintenance: t.maintenanceKcal };
      const name = `${c.id} ${c.act} ${c.goal} ${c.measured}`;
      seen.cases += 1;
      if (t.targetKcal < line) seen.under += 1;
      expect([name, t.targetKcal >= hard]).toEqual([name, true]);
      for (const food of [{}, logged(t.targetKcal, 3), logged(t.targetKcal, 7), logged(line + 200, 7)]) {
        let row = t;
        // Repeated to the end: every cut the coach would make, each one applied.
        for (let i = 0; i < 60; i += 1) {
          const out = week(p, row.targetKcal, { ...food, ...drifting });
          const change = cutOf(out);
          if (change > 0) break; // a raise is not a cut
          const next = change ? computeCalorieTargets(row, change, c.sex, c.kg) : null;
          if (i === 0 && !food.recentIntakeDaysLogged) {
            if (change < 0) seen.cutUnlogged += 1;
            if (out.ffmFloorHeld) seen.heldUnlogged += 1;
          }
          if (i === 0 && food.recentIntakeDaysLogged === 7 && change < 0) seen.cutLogged += 1;
          if (!next) break;
          // Never through the line, and one already under it does not move at all.
          expect([name, next.newKcal >= Math.min(line, row.targetKcal), next.newKcal >= hard]).toEqual([name, true, true]);
          expect([name, row.targetKcal > line]).toEqual([name, true]);
          row = next.targets;
        }
        expect([name, row.targetKcal >= Math.min(line, t.targetKcal)]).toEqual([name, true]);
      }
      // A diet break up, then back: back to the target held before it, never lower (unchanged by this rule).
      const up = computeDietBreakTargets(t, c.sex, t.maintenanceKcal, c.kg);
      if (up) {
        const back = computeDietBreakReturnTargets(up.targets, up.newKcal - t.targetKcal, c.sex, c.kg);
        if (back) expect([name, back.newKcal >= t.targetKcal]).toEqual([name, true]);
      }
    }
    // The sweep really exercised both: cuts still made above the line, and holds with nothing logged.
    expect(seen.cases).toBe(168);
    for (const k of ['under', 'heldUnlogged', 'cutLogged', 'cutUnlogged']) expect([k, seen[k] > 20]).toEqual([k, true]);
  });
});
