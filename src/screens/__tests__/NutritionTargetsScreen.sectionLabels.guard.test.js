const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'NutritionTargetsScreen.js'), 'utf8');

describe('NutritionTargetsScreen section labels', () => {
  test('uses the shared SectionHeader (title scale, announced as a heading) for the form sections', () => {
    // LOC-975 (D3): the screen's own SectionHeading and ResultHead are the shared SectionHeader now.
    expect(source).toMatch(/import SectionHeader from '\.\.\/components\/SectionHeader';/);
    expect(source).toMatch(/<SectionHeader title="[^"]+" style=\{styles\.sectionHeading\} \/>/);
    expect(source).not.toMatch(/function SectionHeading|function ResultHead/);
    expect(source).not.toMatch(/return <Text style=\{styles\.sectionHeading\}>/);
    expect(source).not.toMatch(/sectionHeading:\s*\{[\s\S]{0,120}\.\.\.type\.title/);
  });

  test('body-fat input preserves the onboarding best-estimate baseline without exact-scan claims', () => {
    expect(source).toContain('Body fat estimate %');
    expect(source).toContain('Estimate source');
    expect(source).toContain("{ key: 'visual',  label: 'Best estimate' }");
    expect(source).toContain('Low confidence. Useful for a starting baseline, not a safety floor.');
    expect(source).toContain('bodyFatSource:      baselineBfSource');
    expect(source).not.toContain('Measured body fat %');
    expect(source).not.toContain('Leave body fat blank unless you have a measured value');
    expect(source).not.toContain("{ key: 'visual',  label: 'Visual' }");
    expect(source).not.toContain('Body fat estimated visually');
  });
});
