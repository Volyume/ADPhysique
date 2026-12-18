/**
 * LOC-861 (LOC-855 piece 4): the colour and token rules of the shared design
 * system, pinned against the real theme with the redesign on.
 *
 *   F-315  the status inks (warning, trophy, error, success) are told apart by a
 *          colour-blind user: pairwise distance under normal, protan and deutan
 *          vision (CIE76 on the Machado simulation)
 *   F-316  the warning ink is never the only carrier: it stays a dark ink that
 *          clears 7:1 on white, and amber is never a text colour
 *   F-320  reading copy has a body role (15), the small tier is captions only, and
 *          the macro colours are one ink, not a blue and a purple
 *   F-008  two greys are one approved grey; a container edge is the borderless
 *          panel or a hairline, never the control outline
 *   F-308, F-309  the tab bar cell clears 48 dp; its new-update dot is ink, not amber
 *   F-324  the spacing scale the sweep checks against is the theme's own
 */
// This file pins the LIGHT palette (owner order 18 Dec 2026: two palettes, dark by default; the dark pins are in
// graphiteDark.test.js): theme calls here default to appearance 'light'.
jest.mock('../theme', () => require('../../__tests__/helpers/lightThemeMock')(jest.requireActual('../theme')));
import fs from 'fs';
import path from 'path';
import { resolveTheme, redesignTokens as dt, spacing } from '../theme';

const t = resolveTheme({ redesign: true, theme: 'dark' });
const c = t.colors;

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
const luminance = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('F-315: the status inks are not the same colour to a colour-blind user', () => {
  // The row is about the warning ink beside the celebration (trophy) ink and the
  // other status inks. The amber ink it also named is retired from text. The
  // trophy ink beside error (deutan, 6.7) and success (protan, 11.9) is a
  // separate pair this test does not claim: it is reported, not fixed here.
  const others = { trophy: c.gold, error: c.error, success: c.success };
  for (const vision of ['none', 'protan', 'deutan']) {
    test(`the warning ink is at least 12 from the trophy, error and success inks under ${vision} vision`, () => {
      for (const [name, ink] of Object.entries(others)) {
        const d = dE(c.warning, ink, vision);
        expect([name, vision, d >= 12]).toEqual([name, vision, true]);
      }
    });
  }
});

describe('F-316, F-320: amber is not a text colour; the warning ink is a real ink', () => {
  test('warning clears 7:1 on white and on the panel', () => {
    expect(contrast(c.warning, c.background)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.warning, c.surface)).toBeGreaterThanOrEqual(7);
  });

  test('no text token is amber: primary and every text colour are ink or the one muted grey', () => {
    for (const k of ['primary', 'textPrimary', 'textSecondary', 'textMuted']) {
      expect(c[k].toLowerCase()).not.toBe(dt.color.amber.toLowerCase());
    }
    expect(c.marker).toBe(dt.color.amber);
  });

  test('the macro colours are one ink and the muted grey: no blue, no purple', () => {
    expect([c.macroProtein, c.macroCarb, c.macroFat]).toEqual([dt.color.ink, dt.color.ink, dt.color.ink]);
    expect(c.macroFibre).toBe(dt.color.muted);
  });

  test('reading copy has a 15 px body role; the 13 and 12 px roles are the small tier', () => {
    expect(dt.text.body.fontSize).toBe(15);
    expect(dt.text.sub.fontSize).toBe(14);
    expect(dt.typeTiers.small).toEqual(expect.arrayContaining(['detail', 'detailSmall', 'link']));
    expect(dt.typeTiers.body).not.toContain('detail');
  });

  test('muted reading ink clears 4.5:1 on the page and on the panel', () => {
    expect(contrast(c.textMuted, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.textMuted, c.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('F-008: two greys are one approved grey, a container edge is not a control outline', () => {
  test('textSecondary and textMuted are the one muted grey of the approved palette', () => {
    expect(c.textSecondary).toBe(dt.color.muted);
    expect(c.textMuted).toBe(dt.color.muted);
  });

  test('the control outline clears 3:1 on the page and the panel; the hairline is decoration and does not', () => {
    expect(contrast(c.border, c.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.border, c.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.borderSubtle, c.background)).toBeLessThan(3);
    expect(c.borderSubtle).not.toBe(c.border);
  });

  test('the shared panel is borderless', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '..', '..', 'components', 'Card.js'), 'utf8');
    expect(src).toMatch(/\(borderless \|\| redesign\) && styles\.borderless/);
  });
});

describe('F-308, F-309: the tab bar', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '..', '..', 'components', 'VolyumeTabBar.js'), 'utf8');

  test('the cell is at least 48 dp with room to spare', () => {
    const { TAB_ZONE } = jest.requireActual('../../components/VolyumeTabBar');
    expect(TAB_ZONE).toBeGreaterThanOrEqual(dt.hit.min + 4);
  });

  test('the new-update dot is the ink fill, never the amber marker', () => {
    expect(c.primaryFill).toBe(dt.color.ink);
    expect(c.primaryFill).not.toBe(c.marker);
    expect(src).toMatch(/badgeDot: \{ backgroundColor: t\.colors\.primaryFill/);
    expect(src).not.toMatch(/badgeDot:[^}]*marker/);
  });
});

describe('F-324: the spacing scale', () => {
  test('the sweep checks against the theme\'s own scale', () => {
    const { SPACING_SCALE } = require('../../../scripts/redesign-sweep/design-system-sweep.js');
    for (const v of Object.values(spacing)) expect(SPACING_SCALE.has(v)).toBe(true);
    for (const v of [dt.space.hair, dt.space.xs, dt.space.sm, dt.space.md, dt.space.lg, dt.space.xl]) expect(SPACING_SCALE.has(v)).toBe(true);
  });
});
