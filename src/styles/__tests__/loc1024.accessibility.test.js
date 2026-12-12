/**
 * LOC-1024 (LOC-855 piece 20b, p11): the owner's accessibility ruling of 11 Dec 2026.
 *
 *   F-310  navigation and button text follows the phone's text size to 200%: the tab labels, the
 *          screen title, Button, Chip and SectionLabel read the reading cap (2.0), not the 1.3
 *          chrome cap; the tab bar re-flows to three cells a row once text is scaled so a
 *          2.0x label has room; the keypad bar already reads the action role
 *   F-314  success and error are told apart by a colour-blind user (normal, protan, deutan), and a
 *          status is never carried by hue alone
 *   F-368  the colour-vision-safe palette is on by default: the redesign palette IS that palette,
 *          and the stored default is on
 *
 * Each assertion fails on the code before this change (success was #2E7D32 beside error #C62828,
 * 19 and 16 apart under protan and deutan; the chrome cap was 1.3 on every navigation role).
 */
import fs from 'fs';
import path from 'path';
import { resolveTheme, redesignTokens as dt, fontScaleCaps } from '../theme';
import { cellsPerRow, TAB_REFLOW_FONT_SCALE } from '../../components/VolyumeTabBar';

const c = resolveTheme({ redesign: true, theme: 'light' }).colors;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const MACHADO = {
  none: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
function lab(h, vision) {
  const l = hex(h).map(lin);
  const [r, g, b] = MACHADO[vision].map((row) => Math.max(0, Math.min(1, row[0] * l[0] + row[1] * l[1] + row[2] * l[2])));
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (x) => (x > 0.008856 ? Math.cbrt(x) : 7.787 * x + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a, b, vision) => {
  const x = lab(a, vision);
  const y = lab(b, vision);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');

describe('F-314: success and error are two different colours to a colour-blind user', () => {
  for (const vision of ['none', 'protan', 'deutan']) {
    test(`success and error are at least 40 apart under ${vision} vision`, () => {
      expect(dE(c.success, c.error, vision)).toBeGreaterThanOrEqual(40);
    });
    test(`the "just enough" band is told apart from success under ${vision} vision`, () => {
      expect(dE(c.volumeMinimum, c.success, vision)).toBeGreaterThanOrEqual(12);
    });
  }

  test('the flag-off colour-blind table is the same success as the one palette now', () => {
    expect(c.success).toBe(resolveTheme({ redesign: false, theme: 'light', colorBlindSafe: true }).colors.success);
  });

  test('FieldError and the toasts say the state in words and a glyph, not hue alone', () => {
    expect(read('components', 'FieldError.js')).toMatch(/alert-circle/);
    expect(read('components', 'Toast.js')).toMatch(/checkmark-circle/);
  });
});

describe('F-368: the colour-vision-safe palette is on by default', () => {
  test('the stored default is on, and an explicit saved choice still wins on hydration', () => {
    const store = read('store', 'useAppStore.js');
    expect(store).toMatch(/colorBlindSafe: true,/);
    expect(store).not.toMatch(/colorBlindSafe: false,/);
    expect(store).toMatch(/\.\.\.get\(\)\.accessibility, \.\.\.parsed/);
  });

  test('the redesign palette ignores the saved switch because it is already the safe palette', () => {
    const off = resolveTheme({ redesign: true, theme: 'light', colorBlindSafe: false }).colors;
    const on = resolveTheme({ redesign: true, theme: 'light', colorBlindSafe: true }).colors;
    expect(off.success).toBe('#0068A3');
    expect({ ...off }).toEqual({ ...on });
  });

  test('amber is still never a text colour in the safe palette', () => {
    for (const k of ['primary', 'textPrimary', 'textSecondary', 'textMuted', 'success', 'error', 'warning']) {
      expect(c[k].toLowerCase()).not.toBe(dt.color.amber.toLowerCase());
    }
  });
});

describe('F-310: navigation and buttons follow the text size to 200%', () => {
  test('every navigation role reads the reading cap', () => {
    expect(fontScaleCaps.reading).toBe(2);
    for (const role of ['screenTitle', 'tab', 'tabActive', 'action', 'button', 'label']) {
      expect([role, dt.text[role].cap]).toEqual([role, 2]);
    }
  });

  test('Button, Chip, SectionLabel and the tab bar no longer read the 1.3 chrome cap', () => {
    for (const file of ['Button.js', 'Chip.js', 'SectionLabel.js', 'VolyumeTabBar.js']) {
      expect([file, /fontScaleCaps\.chrome/.test(read('components', file))]).toEqual([file, false]);
    }
  });

  test('the keypad bar draws its action in the reading-cap role', () => {
    expect(read('components', 'workout', 'session', 'KeyboardBar.js')).toMatch(/<Type role="action"/);
  });

  test('the stale Chip comment no longer says the default is the 1.3 chrome value', () => {
    expect(read('components', 'Chip.js')).not.toMatch(/chrome value \(fontScaleCaps\.chrome, 1\.3\)/);
  });

  test('the tab bar lays five cells out three to a row once text is scaled past the reflow line', () => {
    expect(TAB_REFLOW_FONT_SCALE).toBe(1.15);
    expect(cellsPerRow(1, 5)).toBe(5);
    expect(cellsPerRow(1.15, 5)).toBe(5);
    expect(cellsPerRow(1.3, 5)).toBe(3);
    expect(cellsPerRow(2, 5)).toBe(3);
    expect(cellsPerRow(2, 3)).toBe(3);
  });
});
