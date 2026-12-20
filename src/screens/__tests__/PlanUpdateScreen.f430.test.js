/**
 * F-430 (LOC-866, LOC-855 piece 9): Adjust training (PlanUpdateScreen).
 *
 * The register found: an intro that said the goal is "set on the Coach tab" and then a first
 * button "Update goal and phase", labels in caps with parentheses ("COMPETING IN A CATEGORY?
 * (OPTIONAL)"), weak-point chips in Title Case with slashes, and uneven style cards.
 *
 * Source guard (the screen drives the store, plan engine and database) plus the real
 * weak-point label helper. Fails on the code before this change.
 */
const fs = require('fs');
const path = require('path');

const RAW = fs.readFileSync(path.resolve(__dirname, '../PlanUpdateScreen.js'), 'utf8');
const SRC = RAW.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const { weakPointDisplayLabel } = require('../../lib/weakPointLabels');
const { WEAK_POINT_MUSCLES } = require('../../lib/coachingGoals');

describe('F-430 the intro and the goal row agree', () => {
  test('one sentence says what the screen does; the goal pointer is a row with the same name', () => {
    // Re-pinned 2026-12-20: the old sentence left one word alone on a second line at 412 dp.
    expect(SRC).toContain('Change your setup. Your plan is rebuilt to match.');
    // The old intro opened with the sentence that sent the goal to another tab, then offered a button for it.
    expect(SRC).not.toMatch(/Your plan is rebuilt to match\. Your goal/);
    // LOC-1206 (F-141, owner decision 11 Dec 2026, replacing the LOC-1117 Q12 pointer row): Goal is
    // a field on this screen, changed in the same flow as the days and saved by the Coach tab's own
    // producer, so there is no row that sends the person to the other tab for it.
    // RE-PINNED 2026-12-20 (design round 5, V5-005): Goal is a value row (label left, value and chevron right) opening a ChoiceSheet.
    expect(SRC).toMatch(/<ValueRow[\s\S]{0,80}label="Goal"/);
    expect(SRC).toMatch(/<ChoiceSheet[\s\S]{0,160}title="Goal"/);
    expect(SRC).not.toMatch(/<FieldRow\s+label="Goal"/);
    expect(SRC).not.toMatch(/title="Update goal and phase"/);
    expect(SRC).toMatch(/saveGoalPhase\(/);
  });

  test('the header is "Adjust training plan", the name the Train and Coach rows use', () => {
    expect(SRC).toContain('<BackHeader title="Adjust training plan" />');
  });
});

describe('F-430 labels are sentence case, "optional" is a hint line', () => {
  test('no parenthetical "(optional...)" and no caps label', () => {
    expect(SRC).not.toMatch(/\(optional/i);
    expect(SRC).not.toMatch(/uppercase|textTransform|toUpperCase/);
    // LOC-1117 Q15: Competing is one labelled field like the others, no heading of its own.
    // RE-PINNED 2026-12-20 (design round 5, V5-005): Competing is a value row of the Goal panel.
    expect(SRC).toMatch(/<ValueRow[\s\S]{0,80}label="Competing category"/);
    // LOC-1117 Q15, Q16 (owner ruling): no paragraph under a heading; the picker for focus muscles holds up to 3.
    expect(SRC).not.toContain('Optional. Only matters if you are training for a physique competition.');
    expect(SRC).toContain('label="Focus muscles"');
    expect(SRC).toContain('accessibilityLabel="Focus muscles, up to 3"');
  });
});

describe('F-430 weak-point chips', () => {
  test('sentence case, no slash, for every canonical label', () => {
    for (const label of WEAK_POINT_MUSCLES) {
      const shown = weakPointDisplayLabel(label);
      expect(shown).not.toMatch(/\//);
      expect(shown).toBe(shown.charAt(0).toUpperCase() + shown.slice(1).toLowerCase());
    }
    expect(weakPointDisplayLabel('Chest')).toBe('Chest');
    expect(weakPointDisplayLabel('Upper Chest')).toBe('Upper chest');
    expect(weakPointDisplayLabel('Lats / Back Width')).toBe('Lats and back width');
    expect(weakPointDisplayLabel('Core / Abs')).toBe('Core and abs');
  });

  test('the chip shows the display label but still toggles the canonical one', () => {
    expect(SRC).toMatch(/label=\{weakPointDisplayLabel\(muscle\)\}/);
    expect(SRC).toMatch(/selected=\{planWeakPoints\.includes\(muscle\)\}/);
    expect(SRC).toMatch(/onPress=\{\(\) => toggleWeakPoint\(muscle\)\}/);
  });
});

describe('F-430 session length matches Workout settings', () => {
  test('"45 min" wording, in the one segmented control', () => {
    expect(SRC).toMatch(/\{ label: '45 min', value: 45 \}/);
    // RE-PINNED 2026-12-20 (design round 5, V5-005): the session length is a ChipRow (equal-width chips) under the Schedule header.
    expect(SRC).toMatch(/<ChipRow[\s\S]{0,200}SESSION_LENGTH_OPTIONS/);
  });
});

describe('F-430 hard bounds: the rebuild path is untouched', () => {
  test('the same primary action and sheet wiring', () => {
    // LOC-1206 ruling 1: every tick, a kettlebell-only one included, reviews a rebuild; the library
    // kit plan is its own secondary button.
    expect(SRC).toMatch(/onPress=\{goalOnly \? handleGoalOnlySave : handleRebuildPress\}/);
    expect(SRC).toMatch(/onPress=\{handleInstallKitPlan\}/);
    expect(SRC).toMatch(/<PlanPreviewSheet/);
    expect(SRC).toMatch(/onConfirm=\{handleConfirmRebuild\}/);
  });
});
