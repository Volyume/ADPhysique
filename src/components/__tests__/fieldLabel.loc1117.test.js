// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Pins the one field-label role on the redesign path (LOC-1117, review of 4741b8047).
 * Why: Adjust training plan and Create your own drew three label styles on one form (a legacy caption on the shared
 * Dropdown, bold section titles, the TextField label). The Dropdown's label must be the `label` role in the secondary
 * ink, as TextField's is, and a screen labels a control with no label prop through FieldLabel, never a SectionLabel title.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

describe('one field-label role', () => {
  const dropdown = read('components/Dropdown.js');
  const fieldLabel = read('components/FieldLabel.js');
  const planUpdate = read('screens/PlanUpdateScreen.js');
  const manual = read('screens/ManualBuilderScreen.js');

  const idiom = read('styles/fieldIdiom.js');
  const textField = read('components/TextField.js');
  const fieldRow = read('components/FieldRow.js');

  test('the frame decides: a muted detail label over a label-role value', () => {
    expect(idiom).toMatch(/FIELD_LABEL_ROLE = 'detail'/);
    expect(idiom).toMatch(/FIELD_VALUE_ROLE = 'label'/);
  });

  test('Dropdown label and value read the shared roles on the redesign path', () => {
    expect(dropdown).toMatch(/hairline = t\.redesign \? \{[\s\S]*?fieldLabel: \{ \.\.\.roleText\(FIELD_LABEL_ROLE\), color: t\.colors\.textMuted,/);
    expect(dropdown).toMatch(/dropdownValue: \{ \.\.\.roleText\(FIELD_VALUE_ROLE\)/);
  });

  test('TextField draws the same redesign label', () => {
    expect(textField).toMatch(/t\.redesign \? \{ \.\.\.roleText\(FIELD_LABEL_ROLE\), color: t\.colors\.textMuted \}/);
  });

  test('FieldLabel and FieldRow read the shared roles', () => {
    expect(fieldLabel).toMatch(/designRole\(FIELD_LABEL_ROLE, t\.colors\.textMuted\)/);
    expect(fieldRow).toMatch(/designRole\(FIELD_LABEL_ROLE, t\.colors\.textMuted\)/);
    expect(fieldRow).toMatch(/designRole\(FIELD_VALUE_ROLE, t\.colors\.textPrimary\)/);
  });

  test('Adjust training plan draws Training style and Focus muscles as FieldRow, not NavRow', () => {
    expect(planUpdate).not.toMatch(/NavRow/);
    // LOC-1206 (F-141): Goal is a Dropdown field now (the phase is changed here); F-151: no Recovery field.
    for (const name of ['Training style', 'Focus muscles']) {
      // RE-PINNED 2026-12-20 (design round 5, V5-005): value rows (ValueRow) replace FieldRow.
      expect(planUpdate).toMatch(new RegExp(`<ValueRow[^>]*\\s+label="${name}"`));
    }
  });

  test('Adjust training plan labels every field with the one role (no SectionLabel titles)', () => {
    expect(planUpdate).not.toMatch(/SectionLabel/);
    for (const name of ['Goal', 'Experience', 'Competing category']) {
      expect(planUpdate).toContain(`label="${name}"`);
    }
    // Re-pinned 2026-12-20 (design round 4, X-017): Equipment is a section of its own, headed by a SectionHeader.
    expect(planUpdate).toContain('title="Equipment"');
    for (const name of ['Training days per week', 'Workout length']) {
      expect(planUpdate).toMatch(new RegExp(`<FieldLabel[^>]*>${name}</FieldLabel>`));
    }
  });

  test('Create your own labels Training days per week with FieldLabel', () => {
    expect(manual).toMatch(/<FieldLabel>Training days per week<\/FieldLabel>/);
  });
});
