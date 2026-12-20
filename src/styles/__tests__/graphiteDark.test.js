/**
 * Owner order 19 Dec 2026: the chosen box's fill is the barest amber wash (alpha.ghost); the edge stays 1 px in both palettes.
 *
 * Graphite: the DARK palette of the redesign, the default (owner order 18 Dec 2026, supersedes D1 "light only").
 * Pins: the default and the stale-choice rules, the light table byte-identical to the one shipped before dark
 * existed, every light key present in the dark table, and the same contrast and colour-vision pins the light
 * palette has (text 4.5:1, primary text 7:1, control outline 3:1, status inks 4.5:1 on every surface step, the
 * status and volume tones apart under protan, deutan and tritan vision), plus the flat-elevation rules.
 */
import { resolveTheme, redesignColors, redesignColorsDark, designColorDark, redesignTokens as dt, applyAccessibility, shadow } from '../theme';

const LIGHT_BEFORE_DARK_EXISTED = {
  'background': '#FFFFFF',
  'surface': '#F4F5F5',
  'surfaceElevated': '#FFFFFF',
  'surface2': '#E7E8E9',
  'surface3': '#DFE1E2',
  'border': '#7A8187',
  'borderLight': '#7A8187',
  // RE-PINNED (light audit T-007): the in-panel hairline was #E7E8E9 (1.1:1 on the #F4F5F5 panel); now #D3D5D7 (1.35:1). Pure colour literal.
  'borderSubtle': '#B0B4B8', // re-pinned 2026-12-20 (round 7, LP7-002): 1.9:1 on the panel (round 3, Y-001 had #C0C3C6): the in-panel hairline is 1.62:1 on the panel, was #D3D5D7 (1.35:1)
  'primary': '#191B1E',
  'primaryFill': '#191B1E',
  'primaryDim': '#5C6269',
  'primaryBg': 'rgba(25, 27, 30, 0.06)',
  'marker': '#F5A623',
  'markerTint': '#FFF4DF',
  'onPrimary': '#FFFFFF',
  'onError': '#FFFFFF',
  'success': '#0068A3',
  'successBg': 'rgba(0, 104, 163, 0.10)',
  'warning': '#574D00',
  'warningBg': 'rgba(240, 228, 66, 0.18)',
  'error': '#BF2727',
  'errorBg': 'rgba(198, 40, 40, 0.10)',
  'errorFill': '#C62828',
  'onSuccessBg': '#006096',
  'onErrorBg': '#AE2323',
  'textPrimary': '#191B1E',
  'textSecondary': '#5C6269',
  'textMuted': '#5C6269',
  'textDisabled': '#7A8187',
  'tabBar': '#FFFFFF',
  // RE-PINNED 2026-12-20 (round 5, LP-001): the light tab bar rule is the page rule #C0C3C6 (1.77:1 on white), was #E7E8E9 (1.1:1).
  'tabBarBorder': '#C0C3C6',
  'inputBg': '#F4F5F5',
  'gold': '#8A6D00',
  'appleBtnBg': '#000000',
  'appleBtnText': '#FFFFFF',
  'camera': '#000000',
  // RE-PINNED (design audit 2026-12-19, round 2): one key added, no value changed. The words on the scanner's black
  // camera surround, white in both themes (onPrimary is dark ink under Graphite and drew them dark on black).
  'onCamera': '#FFFFFF',
  'chipInk': '#000000',
  'celebrationEmber': '#FF6B35',
  'celebrationViolet': '#9C27B0',
  'chartLine': '#191B1E',
  'chartFill': 'rgba(25, 27, 30, 0.08)',
  'macroProtein': '#191B1E',
  'macroCarb': '#191B1E',
  'macroFat': '#191B1E',
  'macroFibre': '#5C6269',
  'scrim': 'rgba(25, 27, 30, 0.33)',
  'recovery': '#B5472F',
  'volumeMinimum': '#007152',
  'volumeBeyond': '#6D3FC0'
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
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
const dE = (a, b, v) => { const x = lab(a, v); const y = lab(b, v); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const over = (fg, alpha, bg) => {
  const f = hex(fg); const b = hex(bg);
  return `#${f.map((c, i) => Math.round((c * alpha + b[i] * (1 - alpha)) * 255).toString(16).padStart(2, '0')).join('')}`;
};
const alphaOf = (rgba) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(rgba)[1]);
const rgbHex = (rgba) => { const m = /rgba\((\d+),\s*(\d+),\s*(\d+)/.exec(rgba); return `#${[1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('')}`; };

const dark = resolveTheme({});
const c = dark.colors;
const SURFACES = [c.background, c.surface, c.surface2]; // the three owner steps
const ALL_STEPS = [...SURFACES, c.surface3];

describe('which palette resolves', () => {
  test('no saved appearance resolves Graphite dark, and resolvedTheme says so', () => {
    expect(dark.resolvedTheme).toBe('dark');
    expect(c.background).toBe('#1B1B19');
    expect(c.surface).toBe('#262623');
    expect(c.surface2).toBe('#30302C');
    expect(resolveTheme({ appearance: 'dark' }).colors).toEqual(c);
    expect(resolveTheme(undefined).resolvedTheme).toBe('dark');
  });

  test.each([
    [{ theme: 'light' }], [{ theme: 'system' }], [{ theme: 'dark' }],
    [{ theme: 'light', higherContrast: true, colorBlindSafe: true }], [{ appearance: 'something else' }],
  ])('a stale or odd saved choice %j still resolves dark', (prefs) => {
    const r = resolveTheme(prefs);
    expect(r.resolvedTheme).toBe('dark');
    expect(r.colors).toEqual(c);
  });

  test("appearance 'light' resolves the light table, byte-identical to the one shipped before dark existed", () => {
    const r = resolveTheme({ appearance: 'light' });
    expect(r.resolvedTheme).toBe('light');
    expect(r.colors).toEqual(LIGHT_BEFORE_DARK_EXISTED);
    expect(JSON.stringify(r.colors)).toBe(JSON.stringify(LIGHT_BEFORE_DARK_EXISTED));
  });

  test('the boot call applies the same result to the legacy singleton and to resolvedTheme', () => {
    applyAccessibility({});
    expect(require('../theme').resolvedTheme).toBe('dark');
    expect(require('../theme').colors.background).toBe('#1B1B19');
    applyAccessibility({ appearance: 'light' });
    expect(require('../theme').resolvedTheme).toBe('light');
    expect(dt.color.paper).toBe('#FFFFFF');
    applyAccessibility({});
    expect(dt.color.paper).toBe('#1B1B19');
  });
});

describe('the dark table mirrors the light table', () => {
  test('every key of redesignColors is in redesignColorsDark', () => {
    for (const k of Object.keys(redesignColors)) expect(Object.keys(redesignColorsDark)).toContain(k);
  });
  test('every light-tuned status and trophy token the light palette takes from lightColors has a dark value too', () => {
    for (const k of ['warningBg', 'errorBg', 'errorFill', 'onError', 'onErrorBg', 'gold', 'recovery', 'volumeBeyond']) {
      expect(redesignColorsDark[k]).toBeTruthy();
    }
  });
});

describe('the three-step depth and the one accent', () => {
  test('background, card and raised are the owner-given graphite steps, in order', () => {
    expect([designColorDark.paper, designColorDark.surface, designColorDark.raised]).toEqual(['#1B1B19', '#262623', '#30302C']);
    expect(luminance(c.background)).toBeLessThan(luminance(c.surface));
    expect(luminance(c.surface)).toBeLessThan(luminance(c.surface2));
  });
  test('no pure black or pure white in the table', () => {
    for (const v of Object.values(redesignColorsDark)) {
      expect(String(v).toUpperCase()).not.toBe('#000000');
      expect(String(v).toUpperCase()).not.toBe('#FFFFFF');
    }
  });
  test('amber stays the marker only; no text token is amber', () => {
    expect(c.marker).toBe('#F5A623');
    for (const k of ['primary', 'textPrimary', 'textSecondary', 'textMuted', 'textDisabled']) expect(c[k].toUpperCase()).not.toBe('#F5A623');
  });
  test('the cream primary fill is the brightest colour and carries graphite ink at 7:1 or better', () => {
    for (const k of ['textPrimary', 'primary', 'textSecondary']) expect(luminance(c.primaryFill)).toBeGreaterThan(luminance(c[k]) - 1e-9);
    expect(luminance(c.primaryFill)).toBeGreaterThan(luminance(c.textPrimary));
    expect(contrast(c.onPrimary, c.primaryFill)).toBeGreaterThanOrEqual(7);
  });
  test('warm greys: no blue-grey (blue never leads red) in the neutrals', () => {
    for (const k of ['background', 'surface', 'surface2', 'surface3', 'textPrimary', 'textSecondary', 'border', 'borderSubtle', 'textDisabled']) {
      const [r, , b] = hex(c[k]);
      expect(b).toBeLessThanOrEqual(r);
    }
  });
  test('the macro bars are one ink and the muted grey, as in light', () => {
    expect([c.macroProtein, c.macroCarb, c.macroFat]).toEqual([c.textPrimary, c.textPrimary, c.textPrimary]);
    expect(c.macroFibre).toBe(c.textMuted);
  });
});

describe('contrast on every surface step', () => {
  test('primary text is at least 7:1 and body text at least 4.5:1 on the three steps and the track', () => {
    for (const s of ALL_STEPS) {
      expect(contrast(c.textPrimary, s)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.primary, s)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.textSecondary, s)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textMuted, s)).toBeGreaterThanOrEqual(4.5);
    }
  });
  test('the control outline is at least 3:1 on the three steps and the track', () => {
    for (const s of ALL_STEPS) {
      expect(contrast(c.border, s)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.borderLight, s)).toBeGreaterThanOrEqual(3);
    }
  });
  test('the hairline is decoration: quiet, and not a control outline', () => {
    expect(contrast(c.borderSubtle, c.background)).toBeLessThan(1.5);
    expect(contrast(c.borderSubtle, c.surface)).toBeLessThan(3);
  });
  test('status and volume inks are at least 4.5:1 on every step', () => {
    for (const k of ['warning', 'error', 'success', 'gold', 'recovery', 'volumeMinimum', 'volumeBeyond', 'onSuccessBg', 'onErrorBg']) {
      for (const s of ALL_STEPS) expect([k, contrast(c[k], s) >= 4.5]).toEqual([k, true]);
    }
  });
  test('the on-tint inks clear 4.5:1 on their own tint over every step', () => {
    for (const [ink, tint] of [['onSuccessBg', 'successBg'], ['onErrorBg', 'errorBg'], ['warning', 'warningBg']]) {
      for (const s of ALL_STEPS) expect([ink, s, contrast(c[ink], over(rgbHex(c[tint]), alphaOf(c[tint]), s)) >= 4.5]).toEqual([ink, s, true]);
    }
  });
  test('the destructive fill carries its ink at 4.5:1', () => {
    expect(contrast(c.onError, c.errorFill)).toBeGreaterThanOrEqual(4.5);
  });
  test('the selected-chip amber tint holds off-white text and the amber outline at 3:1', () => {
    expect(contrast(c.textPrimary, c.markerTint)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.marker, c.markerTint)).toBeGreaterThanOrEqual(3);
  });
});

describe('colour-vision pins, as in light', () => {
  const ink = { warning: c.warning, trophy: c.gold, error: c.error, success: c.success };
  for (const vision of ['none', 'protan', 'deutan']) {
    test(`the warning, trophy, error and success inks are at least 12 apart under ${vision} vision`, () => {
      const names = Object.keys(ink);
      for (let i = 0; i < names.length; i += 1) {
        for (let j = i + 1; j < names.length; j += 1) {
          expect([names[i], names[j], vision, dE(ink[names[i]], ink[names[j]], vision) >= 12]).toEqual([names[i], names[j], vision, true]);
        }
      }
    });
  }
  for (const vision of Object.keys(MACHADO)) {
    test(`the four volume tones are four colours at least 10 apart under ${vision} vision, none red`, () => {
      const tones = [c.textMuted, c.volumeMinimum, c.success, c.volumeBeyond];
      expect(new Set(tones).size).toBe(4);
      expect(tones).not.toContain(c.error);
      for (let i = 0; i < tones.length; i += 1) for (let j = i + 1; j < tones.length; j += 1) expect(dE(tones[i], tones[j], vision)).toBeGreaterThanOrEqual(10);
    });
  }
  test('success and error are at least 30 apart under normal, protan and deutan vision', () => {
    for (const v of ['none', 'protan', 'deutan']) expect(dE(c.success, c.error, v)).toBeGreaterThanOrEqual(30);
  });
});

describe('dark carries elevation by surface step and outline, never by shadow', () => {
  test('the resolved shadow tokens paint nothing: opacity 0 and elevation 0, card and glow included', () => {
    for (const k of ['sm', 'md', 'lg', 'card']) {
      expect(dark.shadow[k].shadowOpacity).toBe(0);
      expect(dark.shadow[k].elevation).toBe(0);
    }
    expect(dark.shadow.glow.shadowOpacity).toBe(0);
    expect(dark.shadow.glow.elevation).toBe(0);
  });
  test('light keeps its shadows', () => {
    const l = resolveTheme({ appearance: 'light' });
    expect(l.shadow.sm.shadowOpacity).toBeGreaterThan(0);
    expect(l.shadow.card.shadowOpacity).toBeGreaterThan(0);
  });
  test('the legacy shadow singleton follows the boot appearance', () => {
    applyAccessibility({});
    expect(shadow.md.shadowOpacity).toBe(0);
    expect(shadow.md.elevation).toBe(0);
    expect(shadow.glow.shadowOpacity).toBe(0);
    applyAccessibility({ appearance: 'light' });
    expect(shadow.md.shadowOpacity).toBeGreaterThan(0);
    applyAccessibility({});
  });
  test('the scrim is a warm black at 55 to 65 percent', () => {
    expect(c.scrim).toBe(dark.colors.scrim);
    const a = alphaOf(c.scrim);
    expect(a).toBeGreaterThanOrEqual(0.55);
    expect(a).toBeLessThanOrEqual(0.65);
    const [r, g, b] = hex(rgbHex(c.scrim));
    expect(r).toBeGreaterThanOrEqual(b);
    expect(g).toBeGreaterThanOrEqual(b);
  });
});

describe('Graphite dark: polish pass tokens (owner polish 18 Dec 2026)', () => {
  const c = redesignColorsDark;
  test('the glyph on the cream primary fill reaches 3:1 (plain amber was 1.9:1); light keeps its amber', () => {
    expect(contrast(c.markerOnPrimary, c.primaryFill)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.marker, c.primaryFill)).toBeLessThan(3);
    expect(redesignColors.markerOnPrimary).toBeUndefined();
  });
  test('done is quiet: the track tone with an off-white tick, never the cream fill', () => {
    expect(designColorDark.doneFill).toBe(designColorDark.track);
    expect(designColorDark.doneFill).not.toBe(c.primaryFill);
    expect(contrast(designColorDark.onDone, designColorDark.doneFill)).toBeGreaterThanOrEqual(4.5);
  });
  test('the notification dot and the chosen edge are amber in dark, ink in light', () => {
    expect(designColorDark.dot).toBe(designColorDark.amber);
    expect(designColorDark.selectedEdge).toBe(1);
    expect(designColorDark.selectedEdgeColor).toBe(designColorDark.amber);
  });
  test('a chosen box is the amber tint with a 1 px amber outline and off-white words', () => {
    const { selectedChoice } = require('../selected');
    const t = resolveTheme({ appearance: 'dark' });
    const box = selectedChoice(t, true, { horizontal: 12, vertical: 8 }).box;
    expect(box.borderWidth).toBe(1);
    expect(box.borderColor).toBe(c.marker);
    // Owner order 19 Dec 2026: the barest amber wash (alpha.ghost), no heavy brown fill; light keeps a thin ink edge.
    expect(box.backgroundColor).toBe('rgba(245, 166, 35, 0.08)');
    const light = selectedChoice(resolveTheme({ appearance: 'light' }), true, { horizontal: 12, vertical: 8 }).box;
    expect(light.borderWidth).toBe(2); // light chosen edge 2 px (lead ruling, light audit T-002)
  });
});
