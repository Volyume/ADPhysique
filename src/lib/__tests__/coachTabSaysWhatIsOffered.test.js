/**
 * coachTabSaysWhatIsOffered.test.js (QA, 27 Dec 2026): the Coach tab's one line says everything the decision offers, and the
 * calorie change that would really be made, never the figure from before the floor.
 */
import { calorieChangeMade } from '../coachOutput/caloriesAsDrawn';
import { decisionAsDrawn, decisionNumbersLine, decisionVerdictLine } from '../coachHomeCopy';
import { classifyCalorieApply } from '../coachApplyView';
import { DIET_BREAK_SET_LABEL } from '../coachDecisionLabels';
import { runWeeklyCoach } from '../weeklyCoach';

const DAY = 86400000;
const line = (d, opts = {}) => decisionNumbersLine(d, { suppressed: false, ...opts });
const cutter = (target, over = {}) => runWeeklyCoach({
  checkin: { weekStart: Date.now() - 7 * DAY, energyScore: 4, sorenessScore: 2, stressScore: 2, calsAdherence: 'hit', trainingPerformance: 'as_expected', jointPain: false },
  morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: Date.now() - (34 - i) * DAY, weightKg: 85 })),
  sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0, goalPhase: 'mild_cut', weeksInPhase: 5, sex: 'male', consecutiveOffTargetWeeks: 4,
  currentCalTarget: target, currentStepsTarget: 0, bodyweightKg: 85, units: 'kg', lastCheckinAt: Date.now(),
  currentProteinG: 180, currentFatG: 50, currentCarbsG: 80, ...over,
});

test('a stalled ten week cut: both offers are on the line', () => {
  const d = cutter(2200, { weeksInPhase: 10 });
  expect(d.dietBreakSuggested).toBe(true);
  expect(d.adjustments.calories.change).toBeLessThan(0);
  expect(line(d)).toBe(`Calorie target ${d.adjustments.calories.change} kcal \u00b7 Diet break suggested`);
  expect(line({ ...d, declinedAdjustments: { dietBreak: { declinedAt: 1 } } })).not.toMatch(/diet break/i);
  expect(line({ ...d, appliedAdjustments: { dietBreak: { appliedAt: 1 } } })).toContain(DIET_BREAK_SET_LABEL);
  expect(decisionNumbersLine(d, { suppressed: true })).toBeNull();
});

test('a diet break with no calorie change is not "Targets unchanged"', () => {
  expect(line({ dietBreakSuggested: true, adjustments: { calories: { change: 0 } } })).toBe('Calorie target unchanged \u00b7 Diet break suggested');
});

describe('a cut at or near the calorie floor', () => {
  // A light man: the lean-mass line (Option A, 27 Dec 2026) sits under his 1500 floor, so the floor is what stops the cut.
  const light = { bodyweightKg: 55, morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: Date.now() - (34 - i) * DAY, weightKg: 55 })) };
  const said = (target) => {
    const d = cutter(target, light);
    const nutrition = { targetKcal: target };
    const drawn = decisionAsDrawn(d, { calorieChange: calorieChangeMade(d, { nutrition, sex: 'male', bodyweightKg: 55 }) });
    return { d, line: line(drawn), verdict: decisionVerdictLine(drawn, { suppressed: false }), check: classifyCalorieApply(nutrition, d.adjustments.calories.change, 'male', 55) };
  };
  test('at the floor nothing changes, and neither line says it does', () => {
    const s = said(1500);
    expect(s.d.adjustments.calories.change).toBeLessThan(0);
    expect(s.check.kind).toBe('floor_hold');
    expect([s.line, s.verdict]).toEqual(['Targets unchanged', 'No changes this week']);
  });
  test('just above it, the line says the part that is made', () => {
    const s = said(1540);
    expect(s.d.adjustments.calories.change).toBeLessThan(-40);
    expect(s.line).toContain('Calorie target -40 kcal');
  });
  test('clear of it, the figure is the decision\'s own', () => {
    const s = said(2200);
    expect(s.line).toContain(`Calorie target ${s.d.adjustments.calories.change} kcal`);
  });
  test('once applied, the receipt says what was made, whatever the target is now', () => {
    const d = { adjustments: { calories: { change: -75, applied: true, newKcal: 1500, clampedToFloor: true } },
      appliedAdjustments: { calories: { appliedAt: 1, newKcal: 1500, clampedToFloor: true, intervention: { direction: -1, magnitude: 40 } } } };
    const drawn = decisionAsDrawn(d, { calorieChange: calorieChangeMade(d, { nutrition: { targetKcal: 1500 }, sex: 'male' }) });
    expect(line(drawn)).toBe('Calorie target -40 kcal');
  });
  test('with no target to read, nothing is worked out', () => {
    expect(calorieChangeMade({ adjustments: { calories: { change: -75 } } }, { nutrition: null, sex: 'male' })).toBeNull();
  });
});
