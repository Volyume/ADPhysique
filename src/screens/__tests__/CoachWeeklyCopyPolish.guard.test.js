const fs = require('fs');
const path = require('path');

const coachReviewSource = fs.readFileSync(path.join(__dirname, '..', 'CoachReviewScreen.js'), 'utf8');
const weeklyCheckInSource = fs.readFileSync(path.join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');

describe('Coach and weekly check-in copy polish', () => {
  test('Coach review uses ASCII-safe separators in insight rows', () => {
    expect(coachReviewSource).not.toMatch(/\u00b7/);
    // RE-POINTED under LOC-399 (P1-07): the " - " joins became the one middle-dot join (DOT_JOIN from
    // format.js), which is still ASCII-safe in the source because the character lives in format.js only.
    expect(coachReviewSource).toContain("`${win.exerciseName}${DOT_JOIN}${win.detail}`");
    // RE-PINNED under D219 lane A5 (design 5.3): the muscle rows read the one judgement, so the
    // row says the band ("Biceps - focus range"), still with an ASCII hyphen, never an upper limit.
    expect(coachReviewSource).toContain("`${muscleDisplayName(muscle)}${DOT_JOIN}${j.label.toLowerCase()}`");
    expect(coachReviewSource).not.toContain('approaching the upper limit');
  });

  test('weekly check-in avoids fragile punctuation and gives a direct reminders action', () => {
    expect(weeklyCheckInSource).not.toMatch(/\u2026|\u2192/);
    expect(weeklyCheckInSource).toContain('Anything Volyume should take into account this week...');
    expect(weeklyCheckInSource).not.toContain('Settings &gt; Coaching reminders');
    // LOC-1205 (F-066): the 'Change check-in day' gate page is gone with the gate; no check-in gate page offers it.
    expect(weeklyCheckInSource).not.toContain('Change check-in day');
    // RE-POINTED (LOC-866, F-077): the gate's quiet action is a text action built from
    // the gate's `quiet={{ title, onPress }}`, and it keeps its spoken name.
    expect(weeklyCheckInSource).toMatch(/<TextAction label=\{quietAction\.title\} onPress=\{quietAction\.onPress\} accessibilityLabel=\{quietAction\.title\} \/>/);
  });

  test('fast check-in detail escape is a contained secondary action, not an amber text link', () => {
    // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): the JSX
    // call site now reads the live theme (color={t.colors.textSecondary})
    // instead of the frozen static import; the frozen `styles` block asserted
    // below (fastExpandBtn/fastExpandText) is byte-identical to before, so
    // this is a mechanical update, not a weakening.
    // RE-POINTED (LOC-866, F-077): "Add more detail" is now the kit's tertiary text
    // action under the one main button (no second boxed button, no local style, no
    // amber text), so the pin is that it is a TextAction and nothing local remains.
    // RE-PINNED 19 Dec 2026 (design round 2): the fast card's primary is a submit, and "Add more detail" is a standalone
    // action rather than the quiet half of a pair, so under the design law it is the kit's secondary Button (still a
    // contained control, never an amber text link). The title says "contained secondary action" and now matches.
    expect(weeklyCheckInSource).toMatch(/<Button\s+variant="secondary"\s+title="Add more detail"/);
    expect(weeklyCheckInSource).not.toMatch(/fastExpandBtn|fastExpandText|create-outline/);
  });
});
