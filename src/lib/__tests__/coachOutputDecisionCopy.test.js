/**
 * coachOutputDecisionCopy.test.js (LOC-866, LOC-855 piece 9, register row F-135).
 *
 * Pins the two pure helpers the Coaching decision screen's rebuild added to viewCopy.js, and the
 * one wording row F-135 needed there:
 *
 *  - decisionWeekRange: the decision writes its week range exactly as the weekly check-in does
 *    ("Mon 7 Sep – Sun 13 Sep", checkinDerive.formatWeekRange, no year), where the old line wrote
 *    "7 Sep to 13 Sep 2026" in capitals. A week that is not a real date reads as before.
 *  - LOC-1018 (DC4): whyRepeatsChangeReason is gone. It hid the engine's "why this week" on a training
 *    step-up; the approved Decision frame draws that reason too, so the screen always does (pinned
 *    in CoachOutputScreen.decisionFrame.test.js).
 *  - the sleep row is written "7.5 h a night", as the approved frame has it (LOC-1018, DC4; LOC-866
 *    had written it out in full).
 */
import { decisionWeekRange, buildWeekRows, weekRangeLabel } from '../coachOutput/viewCopy';
import { formatWeekRange } from '../checkinDerive';

describe('decisionWeekRange', () => {
  const monday = new Date(2026, 8, 7).getTime(); // Mon 7 Sep 2026, local

  test('is the weekly check-in\'s own range: weekdays, no year, an en dash', () => {
    expect(decisionWeekRange(monday)).toBe('Mon 7 Sep – Sun 13 Sep');
    expect(decisionWeekRange(monday)).toBe(formatWeekRange(new Date(monday)));
  });

  test('is not the old "7 Sep to 13 Sep 2026" line', () => {
    expect(weekRangeLabel(monday)).toBe('7 Sep to 13 Sep 2026'); // the shared helper other screens use is untouched
    expect(decisionWeekRange(monday)).not.toMatch(/ to |2026/);
  });

  test('a week that is not a date keeps the calm fallback', () => {
    expect(decisionWeekRange(null)).toBe('Week dates unavailable');
    expect(decisionWeekRange(undefined)).toBe('Week dates unavailable');
    expect(decisionWeekRange('not a date')).toBe('Week dates unavailable');
  });
});

describe('the "Your week" sleep row', () => {
  const sleepRow = (sleepHours) => buildWeekRows({ checkin: { sleepHours } }).find((r) => r.key === 'sleep');

  test('is written as the approved frame has it: "7.5 h a night"', () => {
    expect(sleepRow(7.5).value).toBe('7.5 h a night');
    expect(sleepRow(6.2).value).toBe('6.2 h a night');
    expect(sleepRow(7).value).not.toMatch(/hours/);
  });

  test('the sleep row is the only place the week rows write a sleep time, and no row writes "hours a night"', () => {
    const rows = buildWeekRows({
      sessionsCompleted: 3, sessionsPlanned: 4, prsThisWeek: 1,
      rate: { label: 'Coaching trend', value: '+0.2 lbs a week' },
      context: { nutrition: { coverage: { value: 5 } } },
      checkin: { sleepHours: 7.5, energyScore: 4, sorenessScore: 2, calsAdherence: 'yes' },
    });
    const values = rows.map((r) => r.value);
    expect(values).toEqual(expect.arrayContaining(['3 of 4', '5 of 7 days', '7.5 h a night']));
    for (const v of values) expect(v).not.toMatch(/hours a night/);
  });
});
