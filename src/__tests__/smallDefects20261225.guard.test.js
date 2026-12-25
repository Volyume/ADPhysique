/**
 * smallDefects20261225.guard.test.js: a batch of small, visible defects (25 December 2026). Each block pins the fix at
 * its cause: the listed applied calorie change is checked against the real row builders, the rest against source.
 */
import fs from 'fs';
import path from 'path';
import { decisionNumbersLine, carriedCalorieChange } from '../lib/coachHomeCopy';
import { calorieRow, dietBreakRow, APPLIED_EARLIER_DETAIL, DIET_BREAK_SET_LABEL } from '../lib/coachDecisionLabels';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('an applied calorie change stays listed after a later check-in', () => {
  const receipt = { appliedAt: 1, intervention: { direction: -1, magnitude: 100 } };

  test('the later decision proposes no calorie change: the applied one is still a row', () => {
    for (const calories of [null, { change: 0, note: 'Held.' }]) {
      const row = calorieRow({ adjustments: { calories }, appliedAdjustments: { calories: receipt } });
      expect(row.label).toContain('-100');
      expect(row.detail).toBe(APPLIED_EARLIER_DETAIL);
    }
  });

  test('nothing applied and nothing proposed is still no row', () => {
    expect(calorieRow({ adjustments: { calories: null } })).toBeNull();
    expect(dietBreakRow({ adjustments: {} })).toBeNull();
  });

  test('an applied diet break is a row', () => {
    const row = dietBreakRow({ appliedAdjustments: { dietBreak: { appliedAt: 1, newKcal: 2500 } } });
    expect(row).toEqual({ label: DIET_BREAK_SET_LABEL, detail: APPLIED_EARLIER_DETAIL });
  });

  test('Coaching history keeps a week whose only content is such a receipt', () => {
    const screen = read('screens/CoachHeldHistoryScreen.js');
    expect(screen).toContain('w.appliedAdjustments?.calories ||');
    expect(screen).toContain('w.appliedAdjustments?.dietBreak;');
  });
});

test('the logger table is told the unit weights are read in, so a row is not spoken as kilograms to a pound lifter', () => {
  const table = read('screens/ActiveWorkoutScreen.js').split('<SetTable')[1].split('/>')[0];
  expect(table).toContain("units={loadLb ? 'lbs' : units}");
});

test('the Volume rows draw no unexplained end mark', () => {
  expect(read('screens/VolumeHeatmapScreen.js')).toContain('endTick={false}');
});

test('the workouts-left clause names the week it counts', () => {
  expect(read('screens/VolumeHeatmapScreen.js')).toContain('left in this plan week');
});

test('Save and Cancel use the shared pair, level when Save shows its reason', () => {
  for (const file of ['components/workout/summary/SaveWorkoutSheet.js', 'components/food/SavedMealEditSheet.js']) {
    const source = read(file);
    expect(source).toContain('<ButtonPair');
    expect(source).toContain('alignTop');
  }
});

test('a starting body fat the plan cannot use says so, open or closed', () => {
  const screen = read('screens/ProOnboardingScreen.js');
  expect(screen).toContain('error={bodyFatError}');
  expect(screen).toContain('<FieldError message={bodyFatError} />');
});

test('the methodology page states what was scored, not the state of the body', () => {
  const page = read('screens/MethodologyScreen.js');
  expect(page).not.toContain('recovery is strong');
  expect(page).toContain('If your energy and soreness scores are poor');
});

test('the Coach tab line states the same carried change, never "Targets unchanged"', () => {
  const decision = { adjustments: { training: { signal: 'hold' } }, appliedAdjustments: { calories: { intervention: { direction: -1, magnitude: 100 } } } };
  expect(decisionNumbersLine(decision, { suppressed: false })).toContain('-100');
  expect(decisionNumbersLine(decision, { suppressed: true })).toBeNull();
  expect(carriedCalorieChange(decision)).toBe(-100);
  // The Coach tab drops a carried cut wherever it drops a proposed one (under 18, or a low BMI).
  expect(read('screens/YouScreen.js')).toContain('(carriedCalorieChange(decision) ||');
});
