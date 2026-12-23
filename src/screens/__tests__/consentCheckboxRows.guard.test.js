/**
 * Source guard: Nutrition Targets uses the shared consent checkbox primitive,
 * and Article 9 (which had one until founder ruling D257, 2026-12-23) has no
 * tick box at all. These screens own the legal/body-data copy and state;
 * the component owns checkbox presentation and accessibility.
 */
const fs = require('fs');
const path = require('path');

const article9 = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');
const nutritionTargets = fs.readFileSync(path.join(__dirname, '..', 'NutritionTargetsScreen.js'), 'utf8');

describe('shared consent checkbox rows', () => {
  // Re-pinned 2026-12-23 (founder ruling D257: "I don't think I want a tick box and forcing users to scroll down
  // and find it"). Article 9 no longer has a tick box at all: the agreement sentence sits above one shared
  // button, "Agree and continue", in the fixed footer. What this pin protects is unchanged in spirit: the screen
  // draws no checkbox of its own, and the act of consenting is a shared component, not a bespoke control.
  test('Article 9 has no tick box: the agreement is a sentence above the shared Button (D257)', () => {
    expect(article9).not.toMatch(/ConsentCheckboxRow/);
    expect(article9).not.toMatch(/styles\.checkbox|styles\.checkboxChecked|accessibilityRole="checkbox"/);
    expect(article9).toMatch(/import Button from '\.\.\/components\/Button';/);
    expect(article9).toMatch(
      /styles\.agreement, live\.agreement\]\}>\s*I agree to Volyume using my health and nutrition data to coach me\.\s*<\/Text>\s*<Button\s+variant="emphatic"\s+title="Agree and continue"/,
    );
  });

  test('Article 9 secondary actions are hairline rows on one borderless panel, not underlined text links', () => {
    // F-021 (LOC-870) rewrote this pin. It required literal `size={16}` Ionicons
    // and the contained-box style keys (ctaGhost, declineLink, declineAction with
    // a border, which the design-system sweep forbids: icons come from the shared
    // `Icon` roles, containers are a borderless panel or hairline rows). The
    // intent stays: the policy link and "What if I do not agree?" are deliberate,
    // 48 dp, non-underlined controls with an icon, a label and a chevron.
    expect(article9).toMatch(/import Press from '\.\.\/components\/Press';/);
    expect(article9).toMatch(/import Icon from '\.\.\/components\/Icon';/);
    expect(article9).toMatch(/<Icon name="document-text-outline" role="row"/);
    expect(article9).toMatch(/<Icon name="help-circle-outline" role="row"/);
    expect(article9).toMatch(/label="Read the full privacy policy"\s*accessibilityRole="link"/);
    expect(article9).toMatch(/label="What if I do not agree\?"/);
    expect(article9).toMatch(/panelRow: \{[\s\S]*minHeight: touchTarget\.minimum \+ spacing\.xs,/);
    expect(article9).toMatch(/rowsPanel: \{[\s\S]*backgroundColor: colors\.surface,/);
    expect(article9).not.toMatch(/ctaGhost|declineLink|declineAction|TouchableOpacity|size=\{16\}/);
    expect(article9).not.toMatch(/textDecorationLine: 'underline'/);
  });

  // Re-pinned 2026-12-23 (D257): the panel that held the tick box went with it. The agreement sentence is plain
  // text in the footer, in the theme's own type and colour, with no box, outline or panel of its own.
  test('the Article 9 agreement sentence is plain themed text in the footer, with no panel or outline (D257)', () => {
    expect(article9).not.toMatch(/consentPanel/);
    expect(article9).toMatch(/agreement: \{\s*\.\.\.type\.bodySm,\s*color: colors\.textPrimary,\s*\}/);
    expect(article9).toMatch(/agreement: \{ \.\.\.t\.type\.bodySm, color: t\.colors\.textPrimary \}/);
    expect(article9).not.toMatch(/agreement: \{[^}]*(borderWidth|borderColor|backgroundColor): /);
  });

  test('Nutrition Targets uses the shared row in both body-data consent placements', () => {
    expect(nutritionTargets).toMatch(/import ConsentCheckboxRow from '\.\.\/components\/ConsentCheckboxRow';/);
    const uses = nutritionTargets.match(/<ConsentCheckboxRow[\s\S]*?accessibilityLabel="I consent to storing this data"[\s\S]*?\/>/g) || [];
    expect(uses).toHaveLength(2);
    expect(nutritionTargets).not.toMatch(/styles\.checkbox|styles\.checkboxChecked|styles\.consentRow|styles\.consentCheckLabel/);
  });
});
