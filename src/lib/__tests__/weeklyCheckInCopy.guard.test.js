const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const CHECKIN = read('../../screens/WeeklyCheckInScreen.js');
const COACH_HUB = read('../../screens/YouScreen.js');
const { CHECKIN_OPEN_LINE } = require('../coachLedger');

describe('weekly check-in copy stays aligned with the gate rules', () => {
  test('too-soon copy never labels a mid-week baseline date as the chosen check-in day', () => {
    expect(CHECKIN).toMatch(/firstReviewUnlockDate\(earliestTs,\s*scheduledDay,\s*Date\.now\(\)\)/);
    expect(CHECKIN).toMatch(/firstCheckinLabel/);
    expect(CHECKIN).toMatch(/const parsedCheckinDay = Number\(prefs\.checkinDay\)/);
    expect(CHECKIN).toMatch(/const safeFirstCheckinLabel = firstCheckinLabel\?\.startsWith\(scheduledDayName\)/);
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(CHECKIN).toMatch(/Volyume waits for your next \{scheduledDayName\} after that, so each check-in compares like for like/);
    expect(CHECKIN).not.toMatch(/your chosen day/);
    expect(CHECKIN).not.toMatch(/first check-in lands on \{nextDayLabel\}/);
  });

  // RE-POINTED (D231, app layout rework batch 4): the "Weekly check-in" row and the
  // "Coaching decision" row are replaced by the one This week card. Until this
  // week's decision exists it carries the Weekly check-in row's own title, with
  // the same wording rules (the countdown and its neutral variants under calm
  // mode and an open ED flag are buildPendingCoachCopy's, unchanged); once it
  // exists it reads "This week's decision" and opens CoachOutput. The input
  // check-in and the output decision are still separate destinations.
  test('Coach hub separates the input check-in from the output coaching decision', () => {
    expect(COACH_HUB).toMatch(/buildPendingCoachCopy/);
    expect(COACH_HUB).toMatch(/navigation\.navigate\('WeeklyCheckIn'\)/);
    expect(COACH_HUB).toMatch(/navigation\.navigate\('CoachOutput', thisWeekDecision\?\.weekStart/);
    expect(COACH_HUB).not.toMatch(/label="Weekly check-in"/);
    expect(COACH_HUB).not.toMatch(/label="Coaching decision"/);
    // D13.1 (2026-07-09): shortened from "First check-in opens on <long date>"
    // (wrapped to a second line) to a short date.
    // R2-7 (remediation 2026-07-11, founder device walk build 2684): the card's
    // line is ONE calm line - the readiness title only, with the date as a calm
    // British day-and-month fact ("First check-in 19 July"), no colon, no
    // numeric DD/MM/YYYY. The explanatory sentence (pendingCoachCopy.body) is
    // not shown there; it lives on WeeklyCheckInScreen. Pin the one-line title
    // shape and that the body is not appended.
    expect(COACH_HUB).toMatch(/`First check-in \$\{formatShortDate\(readiness\.unlockDateMs\)\}`/);
    expect(COACH_HUB).toMatch(/day: 'numeric', month: 'long'/);
    expect(COACH_HUB).not.toMatch(/First check-in: /);
    // D231 lead review: a person past their first check-in reads the old row's
    // established line, never "First check-in", until the check-in is open.
    // RE-POINTED (LOC-866, F-069): the established line is the real due day (lib/coachHomeCopy.js
    // checkinDueLine, "Due in 5 days"), not a long sentence; still never "First check-in".
    expect(COACH_HUB).toMatch(/\} else if \(pastDecision\) \{\s*panelDetail = checkinDueLine\(coachReadiness\?\.ledger\?\.unlockDate\) \|\| 'Not open yet';/);
    expect(COACH_HUB).not.toMatch(/ESTABLISHED_CHECKIN_TITLE/);
    expect(COACH_HUB).not.toMatch(/\$\{pendingCoachCopy\.title\}\. \$\{pendingCoachCopy\.body\}/);
    // D231: "Weekly check-in is open" is shown as "Check-in is open". The
    // INTENT pinned here is that the Coach hub's open-check-in row speaks the
    // check-in's own words (the input), never the decision's. The wording lives
    // in one producer, coachLedger's CHECKIN_OPEN_LINE (also the Today card's
    // countdown line), so the guard asserts the constant's value and that this
    // row uses the constant, not a copy of the literal (LOC-951).
    expect(CHECKIN_OPEN_LINE).toBe('Check-in is open');
    expect(COACH_HUB).toMatch(/import \{[^}]*\bCHECKIN_OPEN_LINE\b[^}]*\} from '\.\.\/lib\/coachLedger'/);
    expect(COACH_HUB).toMatch(/title: CHECKIN_OPEN_LINE,\s*\n\s*open: true/);
    expect(COACH_HUB).not.toMatch(/title: 'Check-in is open'/);
    expect(COACH_HUB).not.toMatch(/title: 'Weekly check-in is open'/);
    expect(COACH_HUB).toMatch(/First check-in starts after your first morning weight/);
    expect(COACH_HUB).not.toMatch(/label="This week's review"/);
    expect(COACH_HUB).not.toMatch(/Ready for your first weekly review/);
    expect(COACH_HUB).not.toMatch(/Ready for your first check-in/);
  });

  test('shipped weekly check-in no longer exposes step-average collection', () => {
    expect(CHECKIN).toContain('stepsAvg: null');
    expect(CHECKIN).not.toMatch(/showSteps|stepsSummary|stepsManual|stepsOverride/);
    expect(CHECKIN).not.toMatch(/Average steps a day|Steps this week|step coaching|tracked on a device/);
  });
});
