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
    expect(SRC).toContain('Adjust your training setup and rebuild the plan around it.');
    // The old intro opened with the sentence that sent the goal to another tab, then offered a button for it.
    expect(SRC).not.toMatch(/Adjust your training setup and rebuild the plan around it\. Your goal/);
    expect(SRC).toMatch(/<NavRow\s+icon="coach"\s+label="Update goal and phase"/);
    expect(SRC).not.toMatch(/title="Update goal and phase"/);
    expect(SRC).toContain('Your goal, phase, protein target and calorie and macro targets are set on the Coach tab.');
    expect(SRC).toMatch(/navigateCrossTab\(navigation, 'ProfileTab', 'ProGoalSetup'\)/);
  });

  test('the header is "Adjust training plan", the name the Train and Coach rows use', () => {
    expect(SRC).toContain('<BackHeader title="Adjust training plan" />');
  });
});

describe('F-430 labels are sentence case, "optional" is a hint line', () => {
  test('no parenthetical "(optional...)" and no caps label', () => {
    expect(SRC).not.toMatch(/\(optional/i);
    expect(SRC).not.toMatch(/uppercase|textTransform|toUpperCase/);
    expect(SRC).toMatch(/<SectionLabel variant="title"[^>]*>Competing in a category\?<\/SectionLabel>/);
    expect(SRC).toContain('Optional. Only matters if you are training for a physique competition.');
    expect(SRC).toContain('Optional, up to 3.');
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
  test('"45 min" wording, in the wrapping picker', () => {
    expect(SRC).toMatch(/\{ label: '45 min', value: 45 \}/);
    expect(SRC).toMatch(/<ScalePicker[\s\S]{0,200}SESSION_LENGTH_OPTIONS/);
  });
});

describe('F-430 hard bounds: the rebuild path is untouched', () => {
  test('the same primary action and sheet wiring', () => {
    expect(SRC).toMatch(/onPress=\{libraryKit \? handleInstallKitPlan : handleRebuildPress\}/);
    expect(SRC).toMatch(/<PlanPreviewSheet/);
    expect(SRC).toMatch(/onConfirm=\{handleConfirmRebuild\}/);
  });
});
