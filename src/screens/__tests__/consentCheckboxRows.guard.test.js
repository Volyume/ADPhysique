/**
 * Source guard: Article 9 and Nutrition Targets should share the consent
 * checkbox primitive. These screens own the legal/body-data copy and state;
 * the component owns checkbox presentation and accessibility.
 */
const fs = require('fs');
const path = require('path');

const article9 = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');
const nutritionTargets = fs.readFileSync(path.join(__dirname, '..', 'NutritionTargetsScreen.js'), 'utf8');

describe('shared consent checkbox rows', () => {
  test('Article 9 uses the shared consent row for explicit health-data consent', () => {
    // F-021: variant="card" became "inline" inside the screen's own panel (see below).
    expect(article9).toMatch(/import ConsentCheckboxRow from '\.\.\/components\/ConsentCheckboxRow';/);
    expect(article9).toMatch(
      /<ConsentCheckboxRow[\s\S]*checked=\{agreed\}[\s\S]*onPress=\{\(\) => setAgreed\(v => !v\)\}[\s\S]*variant="inline"[\s\S]*size="md"/,
    );
    expect(article9).not.toMatch(/styles\.checkbox|styles\.checkboxChecked|accessibilityRole="checkbox"/);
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

  test('Article 9 uses the shared checkbox row inside a borderless panel (F-021)', () => {
    // The row's own `card` variant draws an outline; the panel is the screen's own.
    expect(article9).toMatch(/consentPanel: \{[\s\S]*backgroundColor: colors\.surface,\s*\}/);
    // Re-pinned 2026-12-20: founder-approved presentation change (the light panel recipe: the shared quiet panelEdge, 0 wide in dark; no bespoke outline).
    expect(article9).not.toMatch(/consentPanel: \{[^}]*(borderWidth|borderColor): /);
    expect(article9).toMatch(/consentPanel: \{ backgroundColor: t\.colors\.surface, \.\.\.edge/);
  });

  test('Nutrition Targets uses the shared row in both body-data consent placements', () => {
    expect(nutritionTargets).toMatch(/import ConsentCheckboxRow from '\.\.\/components\/ConsentCheckboxRow';/);
    const uses = nutritionTargets.match(/<ConsentCheckboxRow[\s\S]*?accessibilityLabel="I consent to storing this data"[\s\S]*?\/>/g) || [];
    expect(uses).toHaveLength(2);
    expect(nutritionTargets).not.toMatch(/styles\.checkbox|styles\.checkboxChecked|styles\.consentRow|styles\.consentCheckLabel/);
  });
});
