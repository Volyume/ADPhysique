/**
 * LOC-876 s8 / F-434 (owner answer 11 Dec 2026): the wellbeing check form.
 * Written to FAIL if:
 *  - the intro again claims the answers are "stored only on this device"
 *    (the result IS saved to the account; the one privacy sentence at the
 *    foot says exactly what is kept where);
 *  - the "Answer all five questions to save." hint drops below the Save
 *    button (it was below the fold beside a disabled button);
 *  - an unanswered Yes/No choice is drawn in the muted colour that reads as
 *    disabled.
 * Source-level, like WellbeingCheckScreen.scoffRadios.guard.test.js beside it.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '../WellbeingCheckScreen.js'), 'utf8');

describe('F-434: wellbeing check copy and chips', () => {
  test('one true privacy statement: no device-only claim in the intro', () => {
    expect(SRC).not.toMatch(/stored only on this device/);
    expect(SRC).toMatch(/Only the overall result is saved to your account/);
  });

  test('the save hint is drawn before the Save button', () => {
    const hint = SRC.indexOf('Answer all five questions to save.');
    const save = SRC.indexOf('title="Save answers"');
    expect(hint).toBeGreaterThan(-1);
    expect(save).toBeGreaterThan(-1);
    expect(hint).toBeLessThan(save);
  });

  test('unanswered choices use the primary text colour, not the muted one', () => {
    expect(SRC).toMatch(/btnText: \{\s*\.\.\.t\.type\.label,\s*color: t\.colors\.textPrimary/);
    expect(SRC).toMatch(/btnText: \{ \.\.\.t\.type\.label, color: t\.colors\.textPrimary \}/);
    expect(SRC).not.toMatch(/btnText:[^}]*textMuted/);
  });
});
