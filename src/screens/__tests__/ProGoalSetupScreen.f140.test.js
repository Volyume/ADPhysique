/**
 * F-140 (LOC-866, LOC-855 piece 9): Update goal and phase (ProGoalSetupScreen).
 *
 * The register found: shouty caps over the focus question, a cramped "Optimised 2.2 to 3.0
 * g/kg" beside the "Suggested" badge, the weight shown in stone and pounds on a kg set-up,
 * an intro that sends to the Train tab while the other path sends to Coach, a big secondary
 * button mid-form competing with the one main action, and a footnote ("Changing your goals
 * updates your plan targets immediately") that read as if the button had no review.
 *
 * Source guard (the screen drives the store, plan engine and database; the layout convention
 * is a source guard) plus a render of the real ApproachOption's pieces is not possible
 * without exporting it, so the guards read the file. They fail on the code before this change.
 */
const fs = require('fs');
const path = require('path');

const RAW = fs.readFileSync(path.resolve(__dirname, '../ProGoalSetupScreen.js'), 'utf8');
const SRC = RAW.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('F-140 headings and the one main action', () => {
  test('the focus question is a sentence-case title through SectionLabel, never upper-case', () => {
    expect(SRC).toMatch(/<SectionLabel variant="title"[^>]*>What are you focused on right now\?<\/SectionLabel>/);
    expect(SRC).not.toMatch(/uppercase|textTransform|toUpperCase/);
  });

  test('"Adjust training" is a hairline row, not a second big button; one Button remains', () => {
    expect(SRC).toMatch(/<NavRow\s+icon="train"\s+label="Adjust training plan"/);
    expect(SRC).not.toMatch(/variant="secondary"/);
    expect((SRC.match(/<Button\b/g) || []).length).toBe(1);
    expect(SRC).toMatch(/title=\{primaryLabel\}/);
    expect(SRC).toMatch(/const primaryLabel = 'Review and save';/);
  });

  test('the row and the words agree on the destination, and the cross-tab jump still works', () => {
    expect(SRC).toMatch(/navigateCrossTab\(navigation, 'PlansTab', 'PlanUpdate'\)/);
    expect(SRC).toContain('Opens the Train tab');
    expect(SRC).toContain('are set on the Train tab, which also changes your goal.');
  });

  test('a disabled main button says why', () => {
    expect(SRC).toMatch(/disabledReason="Choose what you are focused on to continue"/);
  });

  test('the footnote agrees with the button: the new targets are shown first and nothing is saved until confirmed', () => {
    expect(SRC).not.toContain('Changing your goals updates your plan targets immediately.');
    // RE-PINNED 2026-12-24 (trust fault): the button used to save before the review it promised.
    expect(SRC).toContain('Next you see your new calorie and protein targets. Nothing is saved until you confirm.');
  });
});

describe('F-140 protein cards', () => {
  test('range and the Suggested tag are on separate lines, and Suggested is text, not colour', () => {
    expect(SRC).toMatch(/<Type role="detail" tone="muted">\{keepRangeUnbroken\(approach\.range\)\}<\/Type>/); // LOC-1085 (M8)
    expect(SRC).toMatch(/\{suggested \? <Type role="detail">Suggested<\/Type> : null\}/);
    expect(SRC).not.toMatch(/suggestedBadge/);
    // The spoken name carries the tag too.
    expect(SRC).toMatch(/\$\{suggested \? ', suggested' : ''\}/);
  });

  test('the chosen card uses the shared selected grammar, as a radio', () => {
    expect(SRC).toMatch(/selectedChoice\(theme, active/);
    expect(SRC).toMatch(/accessibilityRole="radio"/);
    expect(SRC).not.toMatch(/TouchableOpacity/);
  });
});

describe('F-140 weight unit', () => {
  test('the weight is written in the person\'s own unit by the one formatter, profile choice first', () => {
    expect(SRC).toMatch(/const weightUnit = userProfile\?\.bodyWeightUnits \|\| bodyWeightUnits \|\| 'st';/);
    expect(SRC).toMatch(/formatBodyWeight\(displayWeightKg, weightUnit\)/);
    expect(SRC).not.toMatch(/formatBodyWeightShort/);
  });

  test('the unit rule on the real formatter: kg is "82.4 kg", never stones', () => {
    const { formatBodyWeight } = require('../../lib/units');
    const kg = 82.4;
    expect(formatBodyWeight(kg, 'kg')).toBe('82.4 kg');
    expect(formatBodyWeight(kg, 'st')).toMatch(/st/);
  });
});

describe('F-140 hard bounds: the save is untouched', () => {
  test('the same writes run, and the summary hand-off is unchanged', () => {
    // LOC-1206 (F-141): the phase save was lifted, unchanged, into src/lib/goalPhaseSave.js so
    // Adjust training plan runs the very same producer. The writes are pinned where they now live.
    const PHASE_SAVE = fs.readFileSync(path.resolve(__dirname, '../../lib/goalPhaseSave.js'), 'utf8');
    for (const call of [
      'await saveLocalProfile(user.id, updatedProfile);',
      'await saveNutritionTargets(user.id, nextTargets);',
    ]) expect(PHASE_SAVE).toContain(call);
    // RE-PINNED 2026-12-24: the form previews and pushes the review, so Back keeps the edits; the review saves.
    expect(SRC).toContain('await previewGoalPhase({');
    expect(SRC).not.toContain('saveGoalPhase({');
    expect(SRC).toContain("navigation.navigate('GoalChangeSummary', {");
  });
});
