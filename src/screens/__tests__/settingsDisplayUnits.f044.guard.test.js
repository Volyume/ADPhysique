/**
 * F-044 (LOC-870 piece 13): Display and Units.
 *
 * The register: section text and segmented controls sat flush against the card
 * border with no inner padding, and one row title was inconsistent ("Show salt"
 * beside "Fibre" and "Sugars"). The unit labels ("Stone", "kg", "lb") were
 * already fixed on base (SettingsUnitsScreen.js BODY_WEIGHT_UNIT_OPTIONS). The
 * unit-not-honoured half is pinned in lib/__tests__/units.defaultUnit.test.js.
 * Written to fail on the previous screens: the title sat directly in the panel.
 */
import fs from 'fs';
import path from 'path';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const DISPLAY = read('screens/SettingsDisplayScreen.js');
const UNITS = read('screens/SettingsUnitsScreen.js');
const DATA = read('screens/SettingsDataScreen.js');

// Owner order 19 Dec 2026: the group name is now the shared SectionHeader above the panel, not a bold title inside
// it. The padding rule stands for the sentence and the control that remain in the block.
describe('inner padding on the Appearance, Nutrients shown, Body weight and Energy blocks', () => {
  test('the Data screen\'s block is the reference: spacing.lg all round', () => {
    expect(DATA).toMatch(/<SettingsChoice label=\{CLIP_STRINGS\.settingsKeepLabel\}/);
    expect(DISPLAY).toMatch(/block: \{ padding: spacing\.lg \}/);
  });

  test.each([
    ['Display', DISPLAY, ['Appearance', 'Nutrients shown']],
    ['Units', UNITS, ['Body weight', 'Energy']],
  ])('%s: each title sits inside a spacing.lg block, not flush on the panel', (_n, src, titles) => {
    expect(src).toMatch(/block: \{ padding: spacing\.lg \}/);
    for (const t of titles) {
      const at = src.indexOf(`<SectionHeader title="${t}" />`);
      expect(at).toBeGreaterThan(0);
      const after = src.slice(at);
      expect(after.indexOf('<View style={[styles.section, live.section]}>')).toBeGreaterThan(0);
      expect(after.indexOf('<View style={local.block}>')).toBeGreaterThan(after.indexOf('<View style={[styles.section, live.section]}>'));
      expect(src).not.toContain(`>${t}</Text>`);
    }
  });
});

describe('Display: the salt switch is named like its neighbours', () => {
  test('"Salt", with "Fibre" and "Sugars", and the stored key is unchanged', () => {
    expect(DISPLAY).toMatch(/label="Salt"/);
    expect(DISPLAY).not.toMatch(/label="Show salt"/);
    expect(DISPLAY).toMatch(/label="Fibre"/);
    expect(DISPLAY).toMatch(/label="Sugars"/);
    expect(DISPLAY).toMatch(/setAccessibilityPref\('showSodium', v\)/);
    expect(DISPLAY).toContain('Shown as salt, the way UK packs label it.');
  });
});

describe('Units: the labels are already lower case (cited, unchanged)', () => {
  test('Stone, kg, lb with the stored values st, kg, lbs', () => {
    expect(UNITS).toMatch(/\{ value: 'st', label: 'Stone' \}/);
    expect(UNITS).toMatch(/\{ value: 'kg', label: 'kg' \}/);
    expect(UNITS).toMatch(/\{ value: 'lbs', label: 'lb' \}/);
  });
});
