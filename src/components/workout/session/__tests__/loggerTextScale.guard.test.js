/**
 * F-310 (LOC-855 piece 20c-1): the logger's navigation and button text is not
 * capped at 1.3x.
 *
 * The register named ExerciseSection.js:97 (a 1.3 cap on the exercise section's
 * chrome). That file was deleted when the logger was rebuilt (LOC-863, commit
 * 019969cc0), and the shared chrome that carried the same cap (Button and Chip
 * labels) now takes the `button` and `label` roles at the reading cap of 2.0
 * under the redesign (Chip.js, LOC-976 D8; Button.js's redesign label role). This
 * pins that the logger surfaces stay that way: no explicit text-size cap and no
 * chrome or numeral capped role anywhere in the logger's own files, so large text
 * reaches 200% on its buttons, rows and sheets.
 */
const fs = require('fs');
const path = require('path');
const { fontScaleCaps, redesignTokens } = require('../../../../styles/theme');

const ROOT = path.join(__dirname, '..', '..', '..', '..');
const FILES = [
  'screens/ActiveWorkoutScreen.js',
  ...fs.readdirSync(path.join(ROOT, 'components/workout/session')).filter((f) => f.endsWith('.js')).map((f) => `components/workout/session/${f}`),
  ...fs.readdirSync(path.join(ROOT, 'components/workout/exerciseDetail')).filter((f) => f.endsWith('.js')).map((f) => `components/workout/exerciseDetail/${f}`),
];
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('F-310: the logger draws no 1.3x text cap', () => {
  test('ExerciseSection.js, the file the register named, is gone', () => {
    expect(fs.existsSync(path.join(ROOT, 'components/workout/ExerciseSection.js'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'components/workout/session/ExerciseSection.js'))).toBe(false);
  });

  test.each(FILES)('%s sets no explicit numeric text-size cap and uses no chrome or numeral role', (f) => {
    const src = read(f);
    expect(src).not.toMatch(/maxFontSizeMultiplier=\{\s*[0-9.]+\s*\}/);
    expect(src).not.toMatch(/fontScaleCaps\.(chrome|numeral)/);
    expect(src).not.toMatch(/role="(screenTitle|tab|tabActive|axisLabel|switchLabel|switchLabelActive)"/);
  });

  test('the shared Button and Chip labels the logger uses sit at the reading cap under the redesign', () => {
    expect(fontScaleCaps.reading).toBe(2);
    expect(redesignTokens.text.button.maxFontSizeMultiplier ?? redesignTokens.text.button.cap).toBe(fontScaleCaps.reading);
    expect(redesignTokens.text.label.maxFontSizeMultiplier ?? redesignTokens.text.label.cap).toBe(fontScaleCaps.reading);
  });
});
