/**
 * F-143 (LOC-866, LOC-855 piece 9): Coaching reminders.
 *
 * The register found: an overline above each card that says what the card title says
 * ("Morning weight" over "Morning weight reminder"), two time formats ("7 AM" and
 * "7.30 pm", and "6 PM:30" built for a time with minutes), the chosen time echoed three
 * times (a "Notification at" line, a "Reminder every" line, a toast and an inline "Saved"),
 * hour and day chips that run off the edge, and a voice that switches between "we'll" and
 * the product name.
 *
 * Pins, against the real time formatter and the screen source (the screen pulls in the live
 * store, notifications and native modules; the house convention for layout is a source guard):
 *   - one formatter writes every time ("7 am", "7.30 pm") and never "6 PM:30";
 *   - no SectionLabel above a card, the card title is the only title;
 *   - the echo lines and the inline "Saved" line are gone, the toast stays;
 *   - choices are ScalePicker (wrapping), not a horizontal ScrollView; the weekday chips are the kit ChipRow, four then
 *     three, every chip one width;
 *   - no "we'll" and no product name as the actor;
 *   - while weigh-in reminders are held back the screen states no reminder time, and what is
 *     scheduled is untouched (the schedule calls are the ones the older guards pin).
 * It fails on the code before this change.
 */
const fs = require('fs');
const path = require('path');

// LOC-1027 (F-039): CoachingRemindersScreen is gone; its screen is the Reminders screen, its state is the hook that
// moved out of it, and its scheduling is the module the hook calls. The pins below read all three, unchanged.
const RAW = [
  '../NotificationSettingsScreen.js',
  '../../components/reminders/useCoachingReminders.js',
  '../../lib/notifications/coachingReminderSchedule.js',
].map((f) => fs.readFileSync(path.resolve(__dirname, f), 'utf8')).join('\n');
// Comments may still name the old lines; the guards read the code and strings only.
const SRC = RAW.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const { formatClock, formatNextFire } = require('../../lib/reminderClock');

describe('F-143 one time format', () => {
  test('whole hours and half hours are written the same way everywhere', () => {
    expect(formatClock(7)).toBe('7 am');
    expect(formatClock(12)).toBe('12 pm');
    expect(formatClock(0)).toBe('12 am');
    expect(formatClock(19, 30)).toBe('7.30 pm');
    expect(formatClock(18, 5)).toBe('6.05 pm');
  });

  test('the next check-in line never builds "6 PM:30"', () => {
    const when = formatNextFire(new Date(2026, 8, 24, 18, 30));
    expect(when).toBe('Thursday 24 Sep at 6.30 pm');
    expect(when).not.toMatch(/PM:|AM:/);
    expect(formatNextFire(new Date(2026, 8, 24, 18, 0))).toBe('Thursday 24 Sep at 6 pm');
  });

  test('the screen formats through the one helper and holds no upper-case AM or PM', () => {
    expect(SRC).toMatch(/from '\.\.\/lib\/reminderClock'/);
    expect(SRC).not.toMatch(/\$\{hour\} AM|\$\{hour - 12\} PM|'12 AM'|'12 PM'/);
    expect(SRC).not.toMatch(/function formatNextFire|function formatDayHour/);
  });
});

describe('F-143 said once', () => {
  test('no overline above a card that repeats its title', () => {
    // RE-PINNED (LOC-866, rebase onto LOC-870): the screen's panels are the shared Settings parts now, whose
    // section header is SectionHeader; none stands above a card whose title says the same.
    expect(SRC).not.toMatch(/import SectionLabel/);
    expect(SRC).not.toMatch(/<SectionLabel/);
    // LOC-1027: the one Reminders screen has a SectionHeader per group (Weigh-in, Check-in, ...), never one above a
    // card that says the same; the header titles are group names, not card titles.
    expect(SRC).not.toMatch(/SectionHeader title="(?:Morning weight|Weekly check-in)/);
  });

  test('the selection is not echoed: no "Notification at", no "Reminder every", no inline Saved', () => {
    expect(SRC).not.toMatch(/Notification at/);
    expect(SRC).not.toMatch(/Reminder every/);
    expect(SRC).not.toMatch(/>Saved</);
    expect(SRC).not.toMatch(/savedTimer|setSaved/);
    expect(SRC).toContain("toast.show('Reminder schedule saved'");
  });
});

describe('F-143 choices wrap and the voice is one voice', () => {
  test('hours and days use the wrapping picker, never a clipped horizontal scroller', () => {
    // The check-in weekdays moved from ScalePicker to the kit ChipRow in 4 + 3 columns so all seven are one width.
    // RE-PINNED 19 Dec 2026 (design round 2, R2/R8): the seven weekday chips now share ONE line at 360 and 412 (columns 7,
    // two-letter labels, the full day name still spoken); ChipRow itself breaks the row at large text, so it still wraps
    // rather than clips. No horizontal scroller and no ScrollView, as below.
    expect(SRC).toMatch(/<ChipRow\s+columns=\{7\}/);
    expect(SRC).toContain('accessibilityLabel: `Check-in day ${d}`');
    expect(SRC).not.toMatch(/horizontal/);
    expect(SRC).not.toMatch(/ScrollView/);
  });

  test('plain second person and "your coach", not "we\'ll" or the product name', () => {
    expect(SRC).not.toMatch(/we'll|we will|\bVolyume (?:enough|will|sends)/i);
    // RE-PINNED 2026-12-20 (design round 5, X-029/V5 copy): the long notes were cut to one line each, still second
    // person and still about the weekly check-in.
    expect(SRC).toContain('One evening nudge if planned meals are not marked as eaten.');
    expect(SRC).toContain('Three or more readings a week opens the weekly check-in.');
  });
});

describe('F-143 no time stated that the app will not send', () => {
  test('the screen reads the shared weigh-in verdict, fails closed, and hides the time notes while held', () => {
    expect(SRC).toMatch(/weightRemindersAllowedNow/);
    expect(RAW).toMatch(/setWeighInHeld\(true\); \/\* fail closed/);
    expect(SRC).toMatch(/morningShift\.shifted && !coaching\.weighInHeld/);
    expect(SRC).toContain('Weigh-in reminders are paused for now, so none will be sent.');
    // Nothing about why: no calm, flag or screening wording in the held note.
    const note = SRC.slice(SRC.indexOf('Weigh-in reminders are paused'), SRC.indexOf('Weigh-in reminders are paused') + 140);
    expect(note).not.toMatch(/calm|flag|screen|eating|SCOFF/i);
  });

  test('scheduling is untouched: the same cancels and schedules run', () => {
    expect(SRC).toMatch(/await cancelMorningNotification\(\);/);
    expect(SRC).toMatch(/await scheduleMorningWeightNotification\(/);
    expect(SRC).toMatch(/await scheduleEveningWeightReminder\(/);
    expect(SRC).toMatch(/await scheduleCheckinReminder\(/);
  });
});
