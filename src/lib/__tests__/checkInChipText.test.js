/**
 * VC-16 and F-074: the weekly check-in's choices. Numeric scale options are
 * handed to the shared ScalePicker as the word with the number kept apart (the
 * picker draws it under the word), and speak "Below normal, 2 of 5"; the number
 * is never pasted into the label ("Low 1", "Below normal 2" wrapped unevenly and
 * were cut at large text). Word-valued options print and speak the word once
 * ("Yes", "No", "Didn't track"), never the stored value as well ("Yes yes",
 * "No no", "Didn't track untracked"). Only the display differs: the stored value
 * is the option's own value, which this module never touches.
 *
 * RE-PINNED (LOC-866, F-074): this suite pinned `chipRowOptionText`, whose label was
 * `${label}\n${value}` for the old Chip row. The producer is now
 * `scalePickerOption`, whose label is the word alone; the number is drawn by
 * ScalePicker `showValues`. The screen guard below reads WeeklyCheckInScreen.js so
 * it cannot go back to composing a label, and every option set stays all-numeric
 * or all-word.
 */
const fs = require('fs');
const path = require('path');
const { scalePickerOption, scalePickerOptions, isNumericScale } = require('../checkInChipText');

const SCREEN = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'WeeklyCheckInScreen.js'), 'utf8');

describe('scalePickerOption', () => {
  // Added 2026-12-20 (round 7, V7-001): a word option may print a shorter word; the spoken name keeps the full phrase.
  test('a word option with a short prints it and still speaks the full phrase, value untouched', () => {
    const o = scalePickerOption({ value: 'yes', label: 'Hit your target', short: 'On target' });
    expect(o).toEqual({ value: 'yes', label: 'On target', accessibilityLabel: 'Hit your target' });
  });

  test('numeric scale options keep the word alone and speak "of 5"', () => {
    expect(scalePickerOption({ value: 2, label: 'Below normal' })).toEqual({
      value: 2,
      label: 'Below normal',
      accessibilityLabel: 'Below normal, 2 of 5',
    });
    expect(scalePickerOption({ value: 5, label: 'Very high' }).label).toBe('Very high');
  });

  test('no label ever carries its number or a line break (F-074)', () => {
    for (const label of ['Low', 'Below normal', 'Normal', 'Good', 'High']) {
      const o = scalePickerOption({ value: 3, label });
      expect(o.label).toBe(label);
      expect(o.label).not.toMatch(/\d|\n/);
    }
  });

  test('word-valued options print the word once, with no value and no "of 5"', () => {
    const yes = scalePickerOption({ value: 'yes', label: 'Yes' });
    const no = scalePickerOption({ value: 'no', label: 'No' });
    const untracked = scalePickerOption({ value: 'untracked', label: "Didn't track" });
    expect(yes).toEqual({ value: 'yes', label: 'Yes', accessibilityLabel: 'Yes' });
    expect(no).toEqual({ value: 'no', label: 'No', accessibilityLabel: 'No' });
    expect(untracked).toEqual({ value: 'untracked', label: "Didn't track", accessibilityLabel: "Didn't track" });
    for (const r of [yes, no, untracked]) {
      expect(r.label).not.toMatch(/\n/);
      expect(r.label).not.toMatch(/yes yes|no no|untracked/i);
    }
  });

  test('isNumericScale tells a 1 to 5 scale from a word set', () => {
    expect(isNumericScale(scalePickerOptions([{ value: 1, label: 'Low' }, { value: 2, label: 'Mild' }]))).toBe(true);
    expect(isNumericScale(scalePickerOptions([{ value: 'yes', label: 'Yes' }]))).toBe(false);
    expect(isNumericScale([])).toBe(false);
  });
});

describe('the check-in screen', () => {
  test('builds its 1 to 5 and word option sets through the one producer and never composes a label', () => {
    expect(SCREEN).toMatch(/import \{ scalePickerOptions, isNumericScale \} from '\.\.\/lib\/checkInChipText';/);
    for (const name of ['ENERGY_OPTIONS', 'STRESS_OPTIONS', 'SORENESS_OPTIONS', 'EAT_OPTIONS']) {
      expect(SCREEN).toMatch(new RegExp(`const ${name} = scalePickerOptions\\(`));
    }
    expect(SCREEN).not.toMatch(/label=\{`\$\{opt\.label\}\\n\$\{opt\.value\}`\}/);
  });

  test('every inline option set is either all-numeric or all word-valued', () => {
    const sets = SCREEN.match(/scalePickerOptions\(\[[\s\S]*?\]\);/g) || [];
    // LOC-872 (F-079): the calorie answer's set is built from the vocabulary module
    // (words pinned in checkinVocabulary.guard.test.js), so it is not an inline literal.
    const fromVocabulary = SCREEN.match(/scalePickerOptions\(CALORIE_CHIP_OPTIONS/g) || [];
    expect(sets.length + fromVocabulary.length).toBeGreaterThanOrEqual(4);
    for (const set of sets) {
      const values = [...set.matchAll(/value: ('[a-z]+'|\d+)/g)].map((m) => m[1]);
      const numeric = values.filter((v) => /^\d+$/.test(v)).length;
      expect([0, values.length]).toContain(numeric);
    }
  });
});
