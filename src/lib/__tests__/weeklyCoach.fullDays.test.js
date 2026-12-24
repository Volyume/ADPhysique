/**
 * A part-logged day is not a day's eating: what the coach decides, and what the safety system still reads.
 */
import { runWeeklyCoach } from '../weeklyCoach';
import {
  isFullDay, isFullDayOfEntries, coachFoodAnswer, coachingIntake,
} from '../food/fullDays';

const DAY = 86400000;
const NOW = new Date(2026, 10, 22, 9, 0).getTime();
const weights = (perWeek, start = 80) => Array.from({ length: 35 }, (_, i) => ({
  weightKg: +(start + (perWeek * i) / 7).toFixed(2), loggedAt: NOW - (34 - i) * DAY,
}));
const run = (o) => runWeeklyCoach({
  nowMs: NOW, goalPhase: 'mild_bulk', morningWeights: weights(0), sessionsCompleted: 4, sessionsPlanned: 4, weeksInPhase: 8,
  consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, currentCalTarget: 2900, currentMaintenanceKcal: 2700,
  bodyweightKg: 80, sex: 'male', checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit' }, ...o,
});
// Five full days on target and two breakfasts of 300 kcal.
const EVERY_DAY = { recentIntakeAvgKcal: Math.round((5 * 2900 + 600) / 7), recentIntakeDaysLogged: 7 };

test('a gain that has stalled is acted on when the full days were on target, not blamed on two breakfasts', () => {
  // What the coach was given until 2026-12-24: 2,157 kcal a day, so "this target has not been tried".
  const was = run({ ...EVERY_DAY, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'under' } });
  expect(was.adjustments.calories).toBeNull();
  expect(was.heldDecisions.map((h) => h.type)).toContain('target_not_tested');
  const now = run({ ...EVERY_DAY, fullDayIntakeAvgKcal: 2900, fullDaysLogged: 5 });
  expect(now.adjustments.calories.change).toBeGreaterThan(0);
  expect(now.context.nutrition.coverage).toMatchObject({ value: 5, countsFullDays: true });
});

test('three full days cannot judge the week, so "untracked" holds the change', () => {
  const out = run({ ...EVERY_DAY, fullDayIntakeAvgKcal: 2900, fullDaysLogged: 3, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'untracked' } });
  expect(out.adjustments.calories).toBeNull();
  expect(out.context.nutrition.coverage.signal).toBe('unknown');
});

test('the lean-mass floor still reads every logged day, and can also hold on the full days', () => {
  const cut = { goalPhase: 'mild_cut', currentCalTarget: 2200, currentMaintenanceKcal: 2700 };
  const everyDay = run({ ...cut, recentIntakeAvgKcal: 1500, recentIntakeDaysLogged: 7, fullDayIntakeAvgKcal: 2200, fullDaysLogged: 5 });
  expect(everyDay.ffmFloorContext.recentIntakeAvgKcal).toBe(1500);
  expect(everyDay.ffmFloorHeld).toBe(true);
  const fullOnly = run({ ...cut, currentCalTarget: 1600, recentIntakeAvgKcal: 1600, recentIntakeDaysLogged: 4, fullDayIntakeAvgKcal: 1600, fullDaysLogged: 4 });
  expect(fullOnly.ffmFloorHeld).toBe(true);
});

test('the detector and the check-in never see the full-days figure', () => {
  const read = (f) => require('fs').readFileSync(require('path').resolve(__dirname, f), 'utf8');
  const coach = read('../../screens/CoachOutputScreen.js');
  const history = coach.slice(coach.indexOf('const recentWeeklyHistory ='), coach.indexOf('const goalLockAdvanced'));
  expect(history).toMatch(/weekAvg = weekIntake\?\.avgKcal \?\? null/);
  expect(history).not.toMatch(/coachFoodAnswer|coachingIntake|\.full/);
  expect(read('../../screens/WeeklyCheckInScreen.js')).not.toMatch(/fullDays/);
  expect(read('../edPatternDetector.js')).not.toMatch(/fullDays/);
});

test('a day is full by 60% of the target or by three meals, and only once it is over', () => {
  const o = { targetKcal: 1200, todayKey: '2026-11-22' };
  const day = (kcal_total, meals_logged = 1, entry_date = '2026-11-21') => ({ entry_date, kcal_total, meals_logged });
  expect(isFullDay(day(720), o)).toBe(true);
  expect(isFullDay(day(719), o)).toBe(false);
  expect(isFullDay(day(600, 3), o)).toBe(true);
  expect(isFullDay(day(1200, 4, '2026-11-22'), o)).toBe(false);
  expect(isFullDay(day(0, 3), o)).toBe(false);
  const entries = [{ kcal: 300, meal_slot: 'meal_1' }, { kcal: 900, meal_slot: 'meal_2', is_planned: 1 }];
  expect(isFullDayOfEntries('2026-11-21', entries, o)).toBe(false);
});

test('the coach checks a "no" against the full days, and calls it not tracked when it cannot', () => {
  const read = (stored, avgKcal, full) => coachFoodAnswer(stored, { avgKcal, daysLogged: 7, full }, 2000);
  expect(read('no', 1500, { avgKcal: 1950, daysLogged: 5 })).toEqual({ answer: 'yes', avgKcal: 1950 });
  expect(read('no', 1500, { avgKcal: 1600, daysLogged: 6 })).toEqual({ answer: 'no', avgKcal: 1600 });
  expect(read('no', 1500, { avgKcal: 2000, daysLogged: 3 })).toEqual({ answer: 'untracked', avgKcal: null });
  expect(read('no', 2300, { avgKcal: 2400, daysLogged: 3 })).toEqual({ answer: 'no', avgKcal: 2300 }); // part days already pass the target
  expect(read('no', null, { avgKcal: null, daysLogged: 0 })).toEqual({ answer: 'no', avgKcal: null }); // no diary: as before
  expect(read('yes', 1500, { avgKcal: 1600, daysLogged: 6 }).answer).toBe('yes');
  expect(coachingIntake({ avgKcal: null, daysLogged: 0, readFailed: true })).toMatchObject({ daysLogged: 0 });
});
