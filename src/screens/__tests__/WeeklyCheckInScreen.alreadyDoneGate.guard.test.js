/**
 * WeeklyCheckInScreen.alreadyDoneGate.guard.test.js
 *
 * Founder device report 2026-08-03 (cross-surface audit X10, first field
 * confirmation): they checked in on SUNDAY, their scheduled day, then opened
 * the Weekly check-in screen on MONDAY and were told "Your check-in day was
 * Sunday. You're one day late... Check in anyway / Wait for Sunday" -- while
 * Home correctly showed "6 days to your next check-in". The screen called the
 * user late for a review they had already submitted.
 *
 * The loader detected the submission correctly (`alreadyDone`, matched
 * against the day-late anchor week), but the gate ladder never consulted it:
 * the value only prefilled the form for same-day edits. A completed cycle
 * therefore fell into 'day_late' -- or 'need_weights' if weigh-ins dipped --
 * both of which demand action on a check-in that already exists.
 *
 * Source-level guard, matching the repo convention for screen gate wiring.
 */

import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(
  path.resolve(__dirname, '..', 'WeeklyCheckInScreen.js'),
  'utf8',
);

describe('a submitted check-in can never be reported as late (founder 2026-08-03)', () => {
  test('the ladder consults alreadyDone for the day-late case', () => {
    expect(SRC).toMatch(/if \(dayLate && alreadyDone\) \{/);
    expect(SRC).toMatch(/setGateState\('already_done'\)/);
  });

  test('it resolves BEFORE every data gate, so none can demand action on a done cycle', () => {
    // LOC-1205 (F-066): the data gates are gone (an early check-in opens the form), so the alreadyDone branch is
    // the only thing that can stop the form, and it still comes first.
    const ladderStart = SRC.indexOf("if (dayLate && alreadyDone)");
    expect(ladderStart).toBeGreaterThan(-1);
    const after = SRC.slice(ladderStart);
    for (const goneGate of ["setGateState('need_weights')", "setGateState('day_late')", "setGateState('too_soon')", "setGateState('wrong_day')"]) {
      expect(SRC).not.toContain(goneGate);
    }
    expect(after).toContain("setGateState('open')");
  });

  test('the already_done state renders a calm confirmation, not a demand', () => {
    expect(SRC).toMatch(/gateState === 'already_done'/);
    expect(SRC).toContain('all caught up');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(SRC).toContain('Your next check-in is on {dayName} as normal.');
  });

  test('it routes to the coach review the submission produced', () => {
    const block = SRC.split("gateState === 'already_done'")[1].split("gateState === 'load_error'")[0];
    expect(block).toContain("navigation.navigate('CoachOutput'");
    expect(block).toContain('localWeekStartMs(weekAnchorMs)');
  });

  test('same-day re-entry (the edit flow) is untouched', () => {
    // The prefill path and its banner survive: on the scheduled day the
    // ladder still opens the form with the saved answers loaded.
    expect(SRC).toContain('Re-entry: prefill');
    expect(SRC).toContain('You have checked in this week. Your answers are loaded. Edit them and resubmit to update.');
  });

  test('a one-day-late visit to a week that is not done opens the form, with no gate page (LOC-1205, F-066)', () => {
    expect(SRC).not.toContain("gateState === 'day_late'");
    expect(SRC).not.toContain('Wait for {dayName}');
  });
});
