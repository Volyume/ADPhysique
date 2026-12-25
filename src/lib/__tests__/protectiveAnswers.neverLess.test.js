/**
 * The pregnancy or after-birth answer never costs calories: over thousands of made-up weeks, the review with the answer gives at
 * least the calories the same week gets without it, and every raise is still there (second review, 25 Dec 2026).
 * The seed is fixed, so a failure repeats.
 */
import { runWeeklyCoach } from '../weeklyCoach';
import { reviewShown } from '../deficitHold';

const DAY = 86400000;
const NOW = new Date(2026, 11, 21, 9).getTime();
const CASES = 4000;

let state = 20261225;
const rnd = () => { // mulberry32
  state = (state + 0x6D2B79F5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + rnd() * (b - a);

function week() {
  const kg = between(50, 110);
  const pctPerWeek = pick([between(-3.5, -1.4), between(-1.4, 0.2), between(0, 1.2)]);
  const days = pick([0, 3, 8, 21, 35, 60, 60]);
  const maintenance = Math.round(between(1700, 3200));
  const target = Math.round(maintenance * between(0.75, 1.2));
  const eaten = pick([null, target, target, Math.round(target * between(0.6, 1.2))]);
  return {
    checkin: { energyScore: pick([null, 1, 2, 3, 4, 4, 5]), sorenessScore: pick([1, 2, 3, 4, 5]), calsAdherence: pick(['yes', 'yes', 'yes', 'under', 'over', 'untracked', null]), trainingPerformance: pick(['hit', 'exceeded', 'missed']), cycleOverride: rnd() < 0.1 },
    morningWeights: Array.from({ length: days }, (_, i) => ({ weightKg: kg * (1 - (pctPerWeek / 700) * (days - 1 - i)) + between(-0.2, 0.2), loggedAt: NOW - (days - 1 - i) * DAY })),
    sessionsCompleted: pick([0, 2, 4]), sessionsPlanned: 4,
    goalPhase: pick(['maint', 'recomp', 'mild_bulk', 'mod_bulk', 'mild_cut', 'aggressive_cut']),
    weeksInPhase: pick([1, 5, 9, 14]), consecutiveOffTargetWeeks: pick([0, 2, 3, 5]), lastCalAdjustmentWeeksAgo: pick([1, 2, 4, 9]),
    priorWeekRates: pick([undefined, [pctPerWeek, pctPerWeek], [0, 0]]),
    currentCalTarget: target, currentMaintenanceKcal: pick([maintenance, null]), currentProteinG: 140, currentCarbsG: 250, currentFatG: 70,
    bodyweightKg: kg, sex: pick(['female', 'female', 'male']), ageYears: pick([16, 25, 38]), heightCm: Math.round(between(150, 190)),
    recentIntakeAvgKcal: eaten, recentIntakeDaysLogged: eaten ? pick([3, 5, 7]) : 0, fullDayIntakeAvgKcal: eaten, fullDaysLogged: eaten ? pick([3, 5, 7]) : 0,
    intakeReadFailed: rnd() < 0.05, scoffScore: pick([0, 0, 0, 0, 0, 3]), edPatternOpen: rnd() < 0.08, consecutivePoorRecoveryWeeks: pick([0, 0, 2]),
    nowMs: NOW,
  };
}
const kcal = (out) => out.adjustments?.calories?.change ?? 0;

test(`${CASES} weeks: never fewer calories with the answer, and no raise lost`, () => {
  const seen = { raises: 0, bulkRaises: 0, rapidBulk: 0, cutsHeld: 0 };
  const worse = [];
  for (let i = 0; i < CASES; i += 1) {
    const input = week();
    const without = runWeeklyCoach(input);
    const held = runWeeklyCoach({ ...input, pregnancy: pick(['pregnant', 'postnatal', 'unknown']) });
    const [a, b] = [kcal(without), kcal(held)];
    if (b < a || b < 0) worse.push({ i, a, b, phase: input.goalPhase });
    if (a > 0) seen.raises += 1;
    if (a > 0 && /bulk/.test(input.goalPhase)) seen.bulkRaises += 1;
    if (/bulk/.test(input.goalPhase) && held.rapidLossCorrectionApplied) seen.rapidBulk += 1;
    if (a < 0) seen.cutsHeld += 1;
    if (b > 0 && !held.rapidLossCorrectionApplied) {
      const shown = reviewShown(held, 'pregnancy');
      expect(`${shown.whyThisWeek ?? ''} ${shown.adjustments.calories.note}`).not.toMatch(/weight|rate you chose/i);
    }
  }
  if (process.env.SHOW_SEEN) process.stdout.write(`${JSON.stringify({ worse: worse.length, ...seen })}\n`);
  expect(worse).toEqual([]);
  // The comparison is only worth something if each kind of week came up.
  for (const [kind, n] of Object.entries(seen)) expect([kind, n > 20]).toEqual([kind, true]);
});

test.each(['mild_bulk', 'mod_bulk'])('%s, a fast drop and low energy: the answer keeps the raise', (goalPhase) => {
  const input = {
    checkin: { energyScore: 1, sorenessScore: 2, calsAdherence: 'yes' }, goalPhase, weeksInPhase: 8, consecutiveOffTargetWeeks: 5, lastCalAdjustmentWeeksAgo: 9,
    morningWeights: Array.from({ length: 60 }, (_, i) => ({ weightKg: 80 - 0.25 * i, loggedAt: NOW - (59 - i) * DAY })),
    sessionsCompleted: 4, sessionsPlanned: 4, currentCalTarget: 2000, currentMaintenanceKcal: 2200, bodyweightKg: 65, sex: 'female', ageYears: 30, heightCm: 168, nowMs: NOW,
  };
  const without = runWeeklyCoach(input);
  const held = runWeeklyCoach({ ...input, pregnancy: 'pregnant' });
  expect([without.rapidWeightLossFlag, held.rapidWeightLossFlag, held.rapidLossCorrectionApplied]).toEqual([true, true, true]);
  expect(kcal(without)).toBeGreaterThan(0);
  expect(kcal(held)).toBeGreaterThanOrEqual(kcal(without));
});
