/**
 * contrastPins.test.js (LOC-873: F-285, F-312, F-313, F-369)
 *
 * What it pins, against the real theme, in every palette the app can resolve
 * (the redesign ON, which ships in 4.0.0 and is one light palette whatever the
 * theme choice says, and the redesign OFF light and dark tables that stay on
 * disk for a revert):
 *
 *   F-285, F-312  every text ink (primary, secondary, muted, error, success,
 *                 warning, and in the shipped palette the two volume band inks that
 *                 CoachReviewScreen reads as badge text) on every surface step:
 *                 4.5:1, with NO exceptions in the shipped palette. F-312 was fixed by
 *                 darkening error, success and the "building" blue (theme.js,
 *                 redesignColors); before that these pairs sat under the bar and were
 *                 only recorded
 *   F-313         the component-edge token (`border`) on every surface step: 3:1, no
 *                 exceptions in the shipped palette (the control outline was darkened)
 *   F-285         the non-text colours (chart line, record ink, recovery fill, volume
 *                 band fills) 3:1 on every surface step; chart line and text on the
 *                 amber row tint
 *   F-369         the record (trophy) ink told apart from the warning ink and
 *                 the muted ink under protan, deutan AND tritan vision, and
 *                 never carried by hue alone (every record type has its own glyph)
 *
 * How the shortfalls are held. In the SHIPPED palette (the redesign on) the exception
 * lists are empty: any pair under its bar fails, so a new token cannot slip in under it.
 * The two flag-off tables (light and dark) are the pre-4.0.0 palettes kept on disk for a
 * revert and not resolvable in the shipped app; their old shortfalls stay listed by name
 * with a floor (a listed pair must stay under its bar and not get worse; a fixed one
 * fails until its line goes). They are NOT claimed fixed.
 *
 * Not covered: text on a photo or a gradient, the translucent tints (primaryBg,
 * chartFill) laid over a surface, dark theme under the redesign (the flag
 * resolves the one light palette), and any colour a screen computes at run time.
 */
// This file pins the LIGHT palette (owner order 18 Dec 2026: two palettes, dark by default; the dark pins are in
// graphiteDark.test.js): theme calls here default to appearance 'light'.
jest.mock('../theme', () => require('../../__tests__/helpers/lightThemeMock')(jest.requireActual('../theme')));
import { resolveTheme } from '../theme';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

const SURFACES = ['background', 'surface', 'surfaceElevated', 'surface2', 'surface3'];
const TEXT = ['textPrimary', 'textSecondary', 'textMuted', 'error', 'success', 'warning'];
// Shipped palette only: tokens that are read as text or as a graphic. The volume band inks
// are badge text in CoachReviewScreen; gold (record ink), recovery and the bands are fills.
const TEXT_SHIPPED = [...TEXT, 'primaryDim', 'volumeMinimum', 'volumeBeyond'];
const GRAPHIC_SHIPPED = ['chartLine', 'gold', 'recovery', 'volumeMinimum', 'volumeBeyond', 'success', 'error'];
const TEXT_BAR = 4.5;
const EDGE_BAR = 3;

// Measured 5 Dec 2026. Floor = measured figure less 0.01. The shipped palette's lists are empty.
const PALETTES = [
  {
    name: 'redesign on (the shipped one light palette)',
    resolve: () => resolveTheme({ redesign: true, theme: 'light' }).colors,
    shipped: true,
    textBelow: {},
    edgeBelow: {},
  },
  {
    name: 'redesign off, light',
    resolve: () => resolveTheme({ redesign: false, theme: 'light' }).colors,
    textBelow: { 'success|surface2': 4.43, 'success|surface3': 4.12 },
    edgeBelow: { 'border|surfaceElevated': 2.98, 'border|surface2': 2.8, 'border|surface3': 2.6 },
  },
  {
    name: 'redesign off, dark',
    resolve: () => resolveTheme({ redesign: false, theme: 'dark' }).colors,
    textBelow: { 'error|surfaceElevated': 4.32, 'error|surface2': 3.9, 'error|surface3': 3.38, 'success|surface3': 4.48 },
    edgeBelow: { 'border|surface2': 2.81, 'border|surface3': 2.44 },
  },
];

// The check itself, so it can be run on a deliberately worse palette too. Returns the
// pairs that break the pin: a pair under its bar that is not listed, a listed pair that
// has been fixed (delete the line) and a listed pair that got worse than its floor.
function pinFailures(c, tokens, bar, below) {
  const failures = [];
  for (const token of tokens) {
    for (const s of SURFACES) {
      const r = contrast(c[token], c[s]);
      const key = `${token}|${s}`;
      if (key in below) {
        if (r >= bar) failures.push(`${key}: ${r.toFixed(2)} now clears ${bar}, remove it from the list`);
        else if (r < below[key]) failures.push(`${key}: ${r.toFixed(2)} is worse than its floor ${below[key]}`);
      } else if (r < bar) failures.push(`${key}: ${r.toFixed(2)} is under ${bar} and not listed`);
    }
  }
  return failures;
}

describe.each(PALETTES)('F-285, F-312, F-313: $name', ({ resolve, textBelow, edgeBelow, shipped }) => {
  const c = resolve();

  test('every text ink on every surface step: 4.5:1 where it holds, the listed shortfalls stay at their floor', () => {
    expect(pinFailures(c, shipped ? TEXT_SHIPPED : TEXT, TEXT_BAR, textBelow)).toEqual([]);
  });

  if (shipped) {
    test('the non-text colours (chart line, record ink, recovery, volume bands, status fills) clear 3:1 on every surface step', () => {
      expect(pinFailures(c, GRAPHIC_SHIPPED, EDGE_BAR, {})).toEqual([]);
    });
  }

  test('the component edge (border) on every surface step: 3:1 where it holds, the listed shortfalls stay at their floor', () => {
    expect(pinFailures(c, ['border'], EDGE_BAR, edgeBelow)).toEqual([]);
  });

  test('the decorative hairline (borderSubtle) is not asked to clear 3:1, so it is never the only edge of a control', () => {
    for (const s of ['background', 'surface']) expect(contrast(c.borderSubtle, c[s])).toBeLessThan(EDGE_BAR);
  });

  test('the chart line clears 3:1 on the page and the card, and text clears 4.5:1 on the amber row tint', () => {
    expect(contrast(c.chartLine, c.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.chartLine, c.surface)).toBeGreaterThanOrEqual(3);
    if (/^#[0-9a-f]{6}$/i.test(c.markerTint)) {
      for (const k of ['textPrimary', 'textSecondary']) expect(contrast(c[k], c.markerTint)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('the pin fails on a deliberately worse palette', () => {
  const [on, legacyLight] = PALETTES;
  const OLD = { error: '#C62828', success: '#2E7D32', border: '#858B91', volumeMinimum: '#1E78B4' }; // the values before F-312 and F-313 were fixed

  test('the old status inks and control outline are reported, each by pair (this is the fail-before)', () => {
    const before = { ...on.resolve(), ...OLD };
    const text = pinFailures(before, TEXT_SHIPPED, TEXT_BAR, {});
    for (const pair of ['error|surface3', 'success|surface2', 'success|surface3', 'volumeMinimum|surface2', 'volumeMinimum|surface3']) {
      expect(text.some((f) => f.startsWith(pair) && /not listed/.test(f))).toBe(true);
    }
    const edge = pinFailures(before, ['border'], EDGE_BAR, {});
    expect(edge.some((f) => f.startsWith('border|surface2'))).toBe(true);
    expect(edge.some((f) => f.startsWith('border|surface3'))).toBe(true);
  });

  test('a light green success ink and a pale border are reported on the shipped palette', () => {
    const worse = { ...on.resolve(), success: '#5FA064', border: '#B4B8BC' };
    expect(pinFailures(worse, TEXT_SHIPPED, TEXT_BAR, {}).some((f) => f.startsWith('success|background') && /not listed/.test(f))).toBe(true);
    expect(pinFailures(worse, ['border'], EDGE_BAR, {}).some((f) => f.startsWith('border|background') && /not listed/.test(f))).toBe(true);
  });

  test('a graphic colour under 3:1 is reported', () => {
    expect(pinFailures({ ...on.resolve(), gold: '#D9C98A' }, GRAPHIC_SHIPPED, EDGE_BAR, {}).some((f) => f.startsWith('gold|background'))).toBe(true);
  });

  test('on a flag-off table, a listed pair that gets worse than its floor is reported, and one that is fixed asks for its line to go', () => {
    const worse = { ...legacyLight.resolve(), success: '#33803A' };
    expect(pinFailures(worse, TEXT, TEXT_BAR, legacyLight.textBelow).some((f) => /worse than its floor/.test(f) || /not listed/.test(f))).toBe(true);
    const fixed = { ...legacyLight.resolve(), success: '#1B5E20' }; // dark green, clears everywhere
    expect(pinFailures(fixed, TEXT, TEXT_BAR, legacyLight.textBelow).some((f) => /remove it from the list/.test(f))).toBe(true);
  });
});

// ── F-369: the record colour under tritanopia ─────────────────────────────
const MACHADO = {
  none: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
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
const dE = (a, b, vision) => { const x = lab(a, vision); const y = lab(b, vision); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

describe('F-369: the record (trophy) ink under protan, deutan and tritan vision', () => {
  // Measured 5 Dec 2026, redesign on (CIE76 on the Machado 2009 severity 1.0
  // simulation, the method theme.test.js uses): the record ink #8A6D00 is
  //   from the warning ink #574D00     18.2 protan, 20.2 deutan, 18.9 TRITAN (20.8 normal)
  //   from the muted ink #5C6269       56.7 protan, 57.7 deutan, 28.7 TRITAN (59.1 normal)
  //   from the error ink #BF2727       28.8 protan,  8.4 DEUTAN, 57.2 tritan (58.3 normal)
  //   from the success ink #2A722E     15.0 PROTAN, 25.6 deutan, 49.7 tritan (46.4 normal)
  //   (LOC-1095: success is now the darkened Okabe-Ito blue #0068A3, 87.8 protan,
  //   94.7 deutan, 51.5 tritan, 93.0 normal from the record ink)
  // (the error and success inks were #C62828 and #2E7D32 until F-312 darkened them; the
  // record ink is further from the new pair under protan and deutan, a little nearer
  // under normal and tritan vision)
  // The earlier candidate #E8D7A8 was only 4.5 from the warning ink under tritanopia;
  // this one is 18.9. The two low pairs (error under deutan, success under protan)
  // pre-date this piece and are floors here, reported on LOC-873.
  const c = resolveTheme({ redesign: true, theme: 'light' }).colors;
  const VISIONS = ['none', 'protan', 'deutan', 'tritan'];

  test.each(VISIONS)('the record ink is at least 12 from the warning ink and the muted ink under %s vision', (vision) => {
    expect(dE(c.gold, c.warning, vision)).toBeGreaterThanOrEqual(12);
    expect(dE(c.gold, c.textMuted, vision)).toBeGreaterThanOrEqual(12);
  });

  test('tritanopia figure of the record ink beside the warning ink is recorded, not unknown', () => {
    expect(Math.round(dE(c.gold, c.warning, 'tritan') * 10) / 10).toBeCloseTo(18.9, 0);
  });

  test.each(VISIONS)('the record ink against the error and success inks does not get worse than measured, under %s vision', (vision) => {
    const floorError = { none: 58, protan: 28, deutan: 8, tritan: 57 }[vision];
    const floorSuccess = { none: 46, protan: 14.5, deutan: 25, tritan: 49 }[vision];
    expect(dE(c.gold, c.error, vision)).toBeGreaterThanOrEqual(floorError);
    expect(dE(c.gold, c.success, vision)).toBeGreaterThanOrEqual(floorSuccess);
  });

  // RETIRED (LOC-1095 combine): the glyph-per-record test read RecordLine.recordGlyph; main deleted the record
  // line (LOC-1016, L2: "every set stays, no record line"), and recordFeedback.test.js pins that it stays gone.
});
