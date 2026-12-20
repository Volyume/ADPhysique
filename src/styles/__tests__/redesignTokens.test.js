/**
 * Pins the LOC-742 redesign tokens (implementation plan section 3, Step 1) and
 * the one redesign flag against the REAL theme: the flag is on by default
 * (4.0.0) and an explicit override off still resolves the old palettes; while
 * on, the app resolves one light palette (owner ruling D1) whatever the saved
 * dark, match-phone, higher-contrast or colour-blind choice. Ports the contrast, type and touch-target cases of the
 * approved kit's previewTokens.test.js to `redesignTokens` in styles/theme.js.
 */
// This file pins the LIGHT palette (owner order 18 Dec 2026: two palettes, dark by default; the dark pins are in
// graphiteDark.test.js): theme calls here default to appearance 'light'.
jest.mock('../theme', () => require('../../__tests__/helpers/lightThemeMock')(jest.requireActual('../theme')));
import fs from 'fs';
import path from 'path';
import { resolveTheme, redesignTokens as dt, fontScaleCaps } from '../theme';
import { REDESIGN_ENABLED } from '../../lib/redesign';

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const on = (prefs = {}) => resolveTheme({ ...prefs, redesign: true });
const off = (prefs = {}) => resolveTheme({ ...prefs, redesign: false });

describe('the one redesign flag', () => {
  test('is on by default: the redesign ships on in 4.0.0, and the flag is still the one constant', () => {
    expect(REDESIGN_ENABLED).toBe(true);
    expect(fs.readFileSync(path.resolve(__dirname, '../../lib/redesign.js'), 'utf8')).toMatch(
      /export const REDESIGN_ENABLED = true;/,
    );
  });

  test('with no override, resolveTheme follows the flag (on: one light palette whatever the saved choice)', () => {
    // (The type tables hold closures, so compare the value tables, not the whole object.)
    for (const key of ['colors', 'fontSize', 'shadow', 'resolvedTheme']) {
      expect(resolveTheme({})[key]).toEqual(on({})[key]);
    }
    expect(resolveTheme({}).resolvedTheme).toBe('light');
    expect(resolveTheme({ theme: 'dark', higherContrast: true, colorBlindSafe: true }).colors).toEqual(
      on({}).colors,
    );
    // And an explicit `redesign: false` override still reaches the old dark default.
    expect(off({}).resolvedTheme).toBe('dark');
  });

  test('off, the old palettes still resolve as before (dark, light, high contrast, colour-blind safe)', () => {
    expect(off({}).colors.background).toBe('#0D0D0D');
    expect(off({ theme: 'light' }).colors.background).toBe('#FAFAF7');
    expect(off({ higherContrast: true }).colors.textSecondary).toBe('#D0D0D0');
    expect(off({ colorBlindSafe: true }).colors.success).toBe('#56B4E9');
    expect(off({}).colors.primary).toBe('#F5A623');
  });

  test('there is one flag: no second redesign constant in the source', () => {
    const lib = fs.readdirSync(path.resolve(__dirname, '../../lib')).filter((f) => f.endsWith('.js'));
    const hits = lib.filter((f) => /REDESIGN_[A-Z_]*\s*=\s*(true|false)/.test(
      fs.readFileSync(path.resolve(__dirname, '../../lib', f), 'utf8'),
    ));
    expect(hits).toEqual(['redesign.js']);
  });
});

describe('D1: on, the app is light only', () => {
  const saved = [
    {},
    { theme: 'dark' },
    { theme: 'light' },
    { theme: 'system' },
    { theme: 'dark', higherContrast: true },
    { theme: 'light', colorBlindSafe: true },
    { theme: 'system', higherContrast: true, colorBlindSafe: true },
  ];

  test.each(saved.map((p) => [JSON.stringify(p), p]))('saved choice %s resolves to the same light palette', (_n, prefs) => {
    const r = on(prefs);
    expect(r.resolvedTheme).toBe('light');
    expect(r.colors).toEqual(on({}).colors);
  });

  test('every token name the old palettes carry is still present, so no screen reads undefined', () => {
    const oldKeys = Object.keys(off({}).colors).sort();
    expect(Object.keys(on({}).colors).sort()).toEqual(oldKeys);
  });

  test('the old palette is not the redesign palette (the flag is a real switch)', () => {
    expect(on({}).colors.background).toBe(dt.color.paper);
    expect(off({}).colors.background).not.toBe(dt.color.paper);
  });

  test('the legacy singletons follow the same resolution (applyAccessibility goes through resolveTheme)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../theme.js'), 'utf8');
    expect(src).toMatch(/const resolved = resolveTheme\(prefs\);/);
  });
});

describe('contrast against the real theme (WCAG 2.2)', () => {
  const c = on({}).colors;

  test('ink and muted text clear 4.5:1 on white, the grey panel and the chip fill', () => {
    for (const text of [c.textPrimary, c.textSecondary, c.textMuted]) {
      for (const bg of [c.background, c.surface, c.surfaceElevated, c.surface2]) {
        expect(ratio(text, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test('white on the charcoal button clears 4.5:1 and the amber marker on it clears 3:1', () => {
    expect(c.primaryFill).toBe(dt.color.ink);
    expect(ratio(c.onPrimary, c.primaryFill)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.marker, c.primaryFill)).toBeGreaterThanOrEqual(3);
  });

  test('S9: the field and Scan outline clears 3:1 against white; the hairline does not and is decoration only', () => {
    expect(ratio(c.border, c.background)).toBeGreaterThanOrEqual(3);
    expect(ratio(c.borderSubtle, c.background)).toBeLessThan(3);
  });

  test('amber on white is below 3:1, so it can only ever be a marker beside words', () => {
    expect(ratio(c.marker, c.background)).toBeLessThan(3);
  });

  test('amber is never a text or accent-ink colour: marker is amber, primary and every text token are not', () => {
    expect(c.marker).toBe(dt.color.amber);
    for (const key of ['primary', 'primaryFill', 'primaryDim', 'textPrimary', 'textSecondary', 'textMuted', 'textDisabled', 'chartLine']) {
      expect(c[key].toUpperCase()).not.toBe(dt.color.amber);
    }
    // The macro bars are one ink, named by their labels, not by hue.
    for (const key of ['macroProtein', 'macroCarb', 'macroFat']) expect(c[key]).toBe(dt.color.ink);
  });
});

describe('type', () => {
  test('one typeface (Inter), three faces: regular, medium, semibold', () => {
    const families = new Set(Object.values(dt.text).map((r) => r.fontFamily));
    expect([...families].sort()).toEqual(['Inter-Medium', 'Inter-Regular', 'Inter-SemiBold']);
  });

  // LOC-1024 (F-310): navigation text (the screen title and the tab labels) now honours the
  // full 2x like the reading roles; only the fixed-geometry switch segments and axis labels keep
  // the numeral cap. The 1.3 chrome cap is no longer used by any role, only by the kcal ring,
  // the camera overlay and the share card, which cannot reflow.
  test('reading roles, titles honour text size up to 2x, fixed-column tab labels and switch segments up to 1.3x', () => {
    expect(dt.cap).toBe(fontScaleCaps);
    expect(dt.cap).toEqual({ reading: 2, chrome: 1.3, numeral: 1.15, control: 1.5 }); // control added 2026-12-20 (round 4, Q-007)
    expect(new Set(Object.values(dt.text).map((r) => r.cap))).toEqual(new Set([2, 1.3, 1.15])); // 1.3 added 2026-12-20 (round 4, Q-007): switch segments
    expect(dt.text.screenTitle.cap).toBe(2);
    expect(dt.text.tab.cap).toBe(1.15);
    expect(dt.text.tabActive.cap).toBe(1.15);
    expect(dt.text.switchLabel.cap).toBe(1.3); // re-pinned 2026-12-20 (round 4, Q-007): segment labels read the chrome cap, was 1.15 (1.5 touched neighbours at 360)
    expect(dt.text.body.cap).toBe(2);
    // Review item 3: a figure scales as far as the label beside it.
    for (const role of ['big', 'bigCompact', 'stat', 'value', 'valueSmall']) expect(dt.text[role].cap).toBe(2);
  });

  test('numeric roles use tabular figures, and the five-tab label is 11', () => {
    for (const r of ['big', 'bigCompact', 'stat', 'value', 'valueSmall']) expect(dt.text[r].tabular).toBe(true);
    expect(dt.text.tab.fontSize).toBe(11);
  });

  test('every role carries an absolute line height at least as tall as its size', () => {
    for (const r of Object.values(dt.text)) expect(r.lineHeight).toBeGreaterThanOrEqual(r.fontSize);
  });

  test('on, the existing roles fold the display, bold and extra-bold faces into semibold; off, they are as before', () => {
    const roles = ['display', 'hero', 'h1', 'h2', 'h3', 'title', 'body', 'bodyStrong', 'label', 'overline', 'caption', 'micro'];
    const allowed = new Set(['Inter-Regular', 'Inter-Medium', 'Inter-SemiBold']);
    const t = on({}).type;
    for (const r of roles) expect(allowed.has(t[r].fontFamily)).toBe(true);
    for (const weight of ['bold', 'heavy', 'black']) {
      const w = t.w('body', weight);
      expect(w.fontFamily).toBe('Inter-SemiBold');
      expect(w.fontWeight).toBe('600');
    }
    expect(off({}).type.display.fontFamily).toBe('InterDisplay-Bold');
    expect(off({}).type.w('body', 'bold').fontFamily).toBe('Inter-Bold');
  });
});

describe('touch targets and spacing', () => {
  test('S3: the minimum hit area is 48 on Android and 44 on iOS, and slop closes the gap without resizing', () => {
    expect([44, 48]).toContain(dt.hit.min);
    const slop = dt.hit.slop(44);
    expect(44 + slop.top + slop.bottom).toBeGreaterThanOrEqual(dt.hit.min);
    expect(dt.hit.slop(60)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  test('page side padding is 24 on a 412 phone and 16 at 360 or less', () => {
    expect(dt.space.pageSide(412)).toBe(24);
    expect(dt.space.pageSide(360)).toBe(16);
  });

  test('the table is frozen', () => {
    expect(Object.isFrozen(dt)).toBe(true);
    expect(Object.isFrozen(dt.color)).toBe(true);
    expect(Object.isFrozen(dt.text)).toBe(true);
  });
});

describe('the Display settings follow the flag', () => {
  // RE-ANCHORED (LOC-870, F-044): the Appearance title now sits inside the padded
  // `local.block`; the hide-while-flag-on rule is unchanged.
  test('Higher contrast and Colour-blind are hidden while the flag is on; Appearance is the two-option Dark or Light row', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../screens/SettingsDisplayScreen.js'), 'utf8');
    expect(src).toMatch(/import \{ REDESIGN_ENABLED \} from '\.\.\/lib\/redesign';/);
    // Owner order 18 Dec 2026 (supersedes D1): the Appearance row is shown, with Dark and Light on the `appearance` key.
    // RE-ANCHORED (owner order 19 Dec 2026): the Appearance title is a SectionHeader above the section panel.
    expect(src).toMatch(/<SectionHeader title="Appearance" \/>\s*<View style=\{\[styles\.section, live\.section\]\}>\s*<View style=\{local\.block\}>/);
    expect(src).not.toMatch(/\{!REDESIGN_ENABLED && \(\s*<SectionHeader title="Appearance" \/>/);
    // With the flag on the choice is exactly Dark and Light, on the `appearance` key.
    expect(src).toMatch(/const APPEARANCE_OPTIONS = \[\s*\{ value: 'dark', label: 'Dark' \},\s*\{ value: 'light', label: 'Light' \},\s*\];/);
    expect(src).toMatch(/REDESIGN_ENABLED \? APPEARANCE_OPTIONS : THEME_OPTIONS/);
    expect(src).toMatch(/\{!REDESIGN_ENABLED && \(\s*<SettingRow\s+icon="contrast-outline"/);
    expect(src).toMatch(/\{!REDESIGN_ENABLED && \(\s*<SettingRow\s+icon="eye-outline"/);
  });
});
