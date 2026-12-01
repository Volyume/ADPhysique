/**
 * VC-16: the weekly check-in's chips. Numeric scale options keep their number
 * under the word ("Low\n1"); word-valued options print the word once ("Yes",
 * "No", "Didn't track"), never the stored value as well ("Yes yes", "No no",
 * "Didn't track untracked"). Only the display differs: the stored value is
 * the option's own value, which this module never touches. The last test
 * reads WeeklyCheckInScreen.js so the screen cannot go back to printing
 * `${opt.label}\n${opt.value}` for every option.
 */
const fs = require('fs');
const path = require('path');
const { chipRowOptionText } = require('../checkInChipText');

const SCREEN = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'WeeklyCheckInScreen.js'), 'utf8');

describe('chipRowOptionText', () => {
  test('numeric scale options keep their number and speak "of 5"', () => {
    expect(chipRowOptionText({ value: 2, label: 'Below normal' })).toEqual({
      label: 'Below normal\n2',
      accessibilityLabel: 'Below normal, 2 of 5',
    });
    expect(chipRowOptionText({ value: 5, label: 'Very high' }).label).toBe('Very high\n5');
  });

  test('word-valued options print the word once, with no value and no "of 5"', () => {
    const yes = chipRowOptionText({ value: 'yes', label: 'Yes' });
    const no = chipRowOptionText({ value: 'no', label: 'No' });
    const untracked = chipRowOptionText({ value: 'untracked', label: "Didn't track" });
    expect(yes).toEqual({ label: 'Yes', accessibilityLabel: 'Yes' });
    expect(no).toEqual({ label: 'No', accessibilityLabel: 'No' });
    expect(untracked).toEqual({ label: "Didn't track", accessibilityLabel: "Didn't track" });
    for (const r of [yes, no, untracked]) {
      expect(r.label).not.toMatch(/\n/);
      expect(r.label).not.toMatch(/yes yes|no no|untracked/i);
    }
  });

  test('the check-in screen prints through it and never composes the label itself', () => {
    expect(SCREEN).toMatch(/const text = chipRowOptionText\(opt\);/);
    expect(SCREEN).toMatch(/label=\{text\.label\}/);
    expect(SCREEN).not.toMatch(/label=\{`\$\{opt\.label\}\\n\$\{opt\.value\}`\}/);
  });

  test('every ChipRow option set in the screen is either all-numeric or all word-valued', () => {
    // The yes/no/untracked row is the only word-valued one today; this fails
    // if a mixed row (a number and a word together) is ever added.
    const rows = SCREEN.match(/<ChipRow\s+options=\{\[[\s\S]*?\]\}/g) || [];
    expect(rows.length).toBeGreaterThanOrEqual(6);
    for (const row of rows) {
      const values = [...row.matchAll(/value: ('[a-z]+'|\d+)/g)].map((m) => m[1]);
      const numeric = values.filter((v) => /^\d+$/.test(v)).length;
      expect([0, values.length]).toContain(numeric);
    }
  });
});
