/**
 * F-081 (owner "Yes" 11 Dec 2026, register s7, LOC-1216): cap the
 * adherence-scaled cut when the food diary holds fewer than 5 logged days.
 *
 * runWeeklyCoach sizes the adaptive calorie change from an intake estimate
 * of prescribedKcal x adherenceFactor whenever the diary is too thin to use
 * the real intake. An 'under' answer used to scale that estimate by 0.9
 * with no diary-days input, so a thin diary could size a LARGER cut. These
 * tests run the REAL engine and record the factor it hands the adaptive
 * seam: below 5 diary days it may never fall below 1.0; from 5 days it is
 * unchanged (the logged intake replaces it there anyway).
 */
const calls = [];
jest.mock('../nutritionEngine', () => {
  const actual = jest.requireActual('../nutritionEngine');
  return {
    ...actual,
    computeAdaptiveTDEEAdjustment: (args) => {
      calls.push(args);
      return actual.computeAdaptiveTDEEAdjustment(args);
    },
  };
});
// eslint-disable-next-line import/first
import { runWeeklyCoach } from '../weeklyCoach';

const DAY = 86400000;
const NOW = new Date(2026, 5, 22, 8, 0, 0, 0).getTime();

function weightsSlowCut() {
  return Array.from({ length: 28 }, (_, i) => ({
    weightKg: +(83.5 - i * 0.02).toFixed(2),
    loggedAt: NOW - (27 - i) * DAY,
  }));
}

const inputs = (calsAdherence, recentIntakeDaysLogged) => ({
  checkin: {
    weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, sleepHours: 7.5,
    calsAdherence, stepsAdherence: 'hit', trainingPerformance: 'hit',
    jointPain: false, cycleOverride: false,
  },
  morningWeights: weightsSlowCut(),
  sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 1,
  goalPhase: 'mild_cut', weeksInPhase: 5,
  consecutiveOffTargetWeeks: 3, consecutivePoorRecoveryWeeks: 0,
  lastCalAdjustmentDirection: null, lastCalAdjustmentWeeksAgo: 99,
  currentCalTarget: 2200, currentMaintenanceKcal: 2550,
  currentProteinG: 170, currentCarbsG: 200, currentFatG: 70,
  currentStepsTarget: 8000, stepsEnabled: false,
  bodyweightKg: 83, units: 'kg', sex: 'male',
  scoffPositive: false, recentWeeklyHistory: [], goalLockAdvanced: false,
  edPatternOpen: false, userTier: 'pro', hasUsedTrial: true,
  recentIntakeAvgKcal: recentIntakeDaysLogged > 0 ? 2000 : null,
  recentIntakeDaysLogged,
  nowMs: NOW,
});

function factorFor(calsAdherence, days) {
  calls.length = 0;
  runWeeklyCoach(inputs(calsAdherence, days));
  expect(calls.length).toBeGreaterThan(0);
  return calls[0].adherenceFactor;
}

describe('F-081: thin-diary cap on the adherence-scaled cut', () => {
  test.each([0, 1, 2, 3, 4])("an 'under' week with %i diary days never scales intake below 1.0", (days) => {
    expect(factorFor('under', days)).toBe(1.0);
  });

  test("an 'under' week with 5 or more diary days keeps its 0.9 bucket (the logged intake replaces it)", () => {
    expect(factorFor('under', 5)).toBe(0.9);
    expect(factorFor('under', 7)).toBe(0.9);
  });

  test("an 'over' week keeps 1.1 at any diary depth (it can only soften a cut)", () => {
    expect(factorFor('over', 0)).toBe(1.1);
    expect(factorFor('over', 6)).toBe(1.1);
  });

  test('invariant: below 5 diary days no adherence answer sizes a factor below 1.0', () => {
    for (const a of ['under', 'hit', 'over']) {
      for (const d of [0, 1, 2, 3, 4]) expect(factorFor(a, d)).toBeGreaterThanOrEqual(1.0);
    }
  });

  test("a thin-diary 'under' week cuts no harder than the same week answered 'hit'", () => {
    const under = runWeeklyCoach(inputs('under', 2)).adjustments?.calories?.change ?? 0;
    const hit = runWeeklyCoach(inputs('hit', 2)).adjustments?.calories?.change ?? 0;
    expect(under).toBeGreaterThanOrEqual(hit);
  });
});
