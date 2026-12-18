/**
 * Tests for the foundation token additions: withAlpha(), the scrim token,
 * and the type / lineHeight / letterSpacing roles. The type roles are
 * getters so they must reflect the larger-text fontSize swap that
 * applyAccessibility performs in place.
 *
 * RE-PINNED for LOC-852 (the redesign flag ships ON in 4.0.0, owner ruling D1:
 * one light palette; dark, match-phone, higher-contrast and colour-blind-safe
 * are retired while the flag is on). Where a test pinned the OLD palette tables
 * it now states which world it is in:
 *   - FLAG ON (the default, what ships): asserts the approved values, and that
 *     the theme, higher-contrast and colour-blind choices do not change a colour;
 *   - FLAG OFF: the old tables still exist on disk (a revert is a one-line
 *     change), so the original pins stay, run through the explicit
 *     `redesign: false` override that resolveTheme/applyAccessibility take.
 * Every test that reads the live `colors` singleton sets its palette first, so
 * none depends on the order of the tests before it.
 */
// This file pins the LIGHT palette (owner order 18 Dec 2026: two palettes, dark by default; the dark pins are in
// graphiteDark.test.js): theme calls here default to appearance 'light'.
jest.mock('../theme', () => require('../../__tests__/helpers/lightThemeMock')(jest.requireActual('../theme')));
import {
  colors,
  fontSize,
  spacing,
  radius,
  circle,
  motion,
  withAlpha,
  lineHeight,
  letterSpacing,
  type,
  num,
  applyAccessibility,
  resolvedTheme,
  resolveTheme,
} from '../theme';
import { fontFamily } from '../fontFamily';

// The explicit flag-off override (the tables the flag-off app still resolves).
const FLAG_OFF = Object.freeze({ redesign: false });

describe('withAlpha', () => {
  test('6-digit hex → rgba', () => {
    expect(withAlpha('#F59E0B', 0.5)).toBe('rgba(245, 158, 11, 0.5)');
  });
  test('3-digit hex expands then → rgba', () => {
    expect(withAlpha('#abc', 1)).toBe('rgba(170, 187, 204, 1)');
  });
  test('8-digit hex drops existing alpha', () => {
    expect(withAlpha('#F59E0BCC', 0.2)).toBe('rgba(245, 158, 11, 0.2)');
  });
  test('rgb() input gets the alpha', () => {
    expect(withAlpha('rgb(10, 20, 30)', 0.4)).toBe('rgba(10, 20, 30, 0.4)');
  });
  test('rgba() input is re-alpha-d (handles the rgba primaries)', () => {
    expect(withAlpha('rgba(245, 158, 11, 0.10)', 0.8)).toBe('rgba(245, 158, 11, 0.8)');
  });
  test('alpha is clamped to 0..1', () => {
    expect(withAlpha('#000000', 5)).toBe('rgba(0, 0, 0, 1)');
    expect(withAlpha('#000000', -2)).toBe('rgba(0, 0, 0, 0)');
  });
  test('non-string / malformed input returns input unchanged', () => {
    expect(withAlpha(null, 0.5)).toBe(null);
    expect(withAlpha('not-a-colour', 0.5)).toBe('not-a-colour');
  });
});

describe('scrim token', () => {
  afterEach(() => applyAccessibility({}));
  test('flag on: exists and is a single backdrop value (the charcoal ink at 33%)', () => {
    applyAccessibility({});
    expect(colors.scrim).toBe('rgba(25, 27, 30, 0.33)');
  });
  test('flag on: survives an accessibility reset, and higher contrast does not change it', () => {
    applyAccessibility({ higherContrast: true });
    expect(colors.scrim).toBe('rgba(25, 27, 30, 0.33)');
    applyAccessibility({}); // reset
    expect(colors.scrim).toBe('rgba(25, 27, 30, 0.33)');
  });
  test('flag off: the old black 55% backdrop, also through an accessibility reset', () => {
    applyAccessibility(FLAG_OFF);
    expect(colors.scrim).toBe('rgba(0, 0, 0, 0.55)');
    applyAccessibility({ ...FLAG_OFF, higherContrast: true });
    expect(colors.scrim).toBe('rgba(0, 0, 0, 0.55)');
  });
});

describe('type roles', () => {
  test('body bundles family + size + lineHeight + letterSpacing', () => {
    expect(type.body).toEqual({
      fontFamily: fontFamily.regular,
      fontSize: 16,
      lineHeight: Math.round(16 * lineHeight.normal),
      letterSpacing: letterSpacing.body,
    });
  });
  test('display stays sharp without synthetic Android weight or tracking (flag on: Inter semibold, the display cut folds to it)', () => {
    expect(type.display.letterSpacing).toBe(letterSpacing.display);
    expect(type.display.fontWeight).toBeUndefined();
    expect(type.display.fontFamily).toBe(fontFamily.semibold);
    expect(resolveTheme({}).type.display.fontFamily).toBe(fontFamily.semibold);
  });
  test('display, flag off: the old InterDisplay-Bold cut, still without synthetic weight or tracking', () => {
    const old = resolveTheme(FLAG_OFF).type.display;
    expect(old.fontFamily).toBe(fontFamily.displayBold);
    expect(old.fontWeight).toBeUndefined();
    expect(old.letterSpacing).toBe(letterSpacing.display);
  });
  test('overline is the shared section-label role and tracks at the overline token (D3 2026-07-09)', () => {
    expect(type.overline).toEqual({
      fontFamily: fontFamily.medium,
      fontSize: 11,
      lineHeight: Math.round(11 * lineHeight.snug),
      // D3 (DECISIONS-2026-07-09): uppercase 10-12px micro-labels track
      // slightly open (letterSpacing.overline = 0.5) for legibility. Was 0
      // pre-campaign; this is the sanctioned role value, not drift.
      letterSpacing: letterSpacing.overline,
      textTransform: 'uppercase',
    });
  });

  test('core hierarchy avoids blocky synthetic bold weights on Android', () => {
    expect(type.h2.fontFamily).toBe(fontFamily.semibold);
    expect(type.h3.fontFamily).toBe(fontFamily.medium);
    expect(type.title.fontFamily).toBe(fontFamily.medium);
    expect(type.bodyStrong.fontFamily).toBe(fontFamily.medium);
    expect(type.h2.fontWeight).toBeUndefined();
    expect(type.title.fontWeight).toBeUndefined();
  });

  test('roles reflect the larger-text swap (getters, not snapshots)', () => {
    const baseBody = type.body.fontSize;
    applyAccessibility({ largerText: true });
    expect(type.body.fontSize).toBe(fontSize.md); // mutated md (×1.2)
    expect(type.body.fontSize).toBeGreaterThan(baseBody);
    // lineHeight scales with the bigger fontSize too
    expect(type.body.lineHeight).toBe(Math.round(fontSize.md * lineHeight.normal));
    applyAccessibility({}); // reset
    expect(type.body.fontSize).toBe(baseBody);
  });
});

describe('num() tabular-numeral helper', () => {
  test('wraps a type role with tabular-nums', () => {
    expect(num('title')).toEqual({ ...type.title, fontVariant: ['tabular-nums'] });
  });
  test('defaults to body and is reachable as type.num', () => {
    expect(num().fontVariant).toEqual(['tabular-nums']);
    expect(type.num('display').fontVariant).toEqual(['tabular-nums']);
  });
  test('unknown role falls back to body, never throws', () => {
    expect(num('nope').fontSize).toBe(type.body.fontSize);
  });
});

describe('surface elevation ladder', () => {
  // compare the red channel as a luminance proxy
  const red = h => parseInt(h.slice(1, 3), 16);
  afterEach(() => applyAccessibility({}));
  test('flag off: steps get lighter from background up (the old dark ladder)', () => {
    applyAccessibility(FLAG_OFF);
    expect(red(colors.background)).toBeLessThan(red(colors.surface));
    expect(red(colors.surface)).toBeLessThan(red(colors.surfaceElevated));
    expect(red(colors.surfaceElevated)).toBeLessThan(red(colors.surface2));
    expect(red(colors.surface2)).toBeLessThan(red(colors.surface3));
  });
  test('flag on: the light ladder starts at white paper and steps darker (panel, line, track); a raised card is paper again', () => {
    applyAccessibility({});
    expect(colors.background).toBe('#FFFFFF');
    expect(colors.surfaceElevated).toBe(colors.background);
    expect(red(colors.surface)).toBeLessThan(red(colors.background));
    expect(red(colors.surface2)).toBeLessThan(red(colors.surface));
    expect(red(colors.surface3)).toBeLessThan(red(colors.surface2));
  });
  test('new depth tokens exist', () => {
    applyAccessibility({});
    expect(colors.surfaceElevated).toBeDefined();
    expect(colors.borderSubtle).toBeDefined();
  });
  test('flag off: accent has a deepened large-fill variant', () => {
    applyAccessibility(FLAG_OFF);
    expect(colors.primary).toBe('#F5A623');
    expect(colors.primaryFill).toBe('#E08C0B');
  });
  test('flag on: the accent is the charcoal ink (one charcoal fill); amber is the marker only', () => {
    applyAccessibility({});
    expect(colors.primary).toBe('#191B1E');
    expect(colors.primary).toBe(colors.textPrimary);
    expect(colors.primaryFill).toBe('#191B1E');
    expect(colors.marker).toBe('#F5A623');
  });
});

describe('dark theme contrast', () => {
  function relLum(hex) {
    const h = String(hex).replace('#', '');
    const ch = (i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  }
  function ratio(a, b) {
    const la = relLum(a);
    const lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  afterEach(() => applyAccessibility({}));

  test('text roles clear their WCAG bars on every core dark surface', () => {
    applyAccessibility({ theme: 'dark' });
    const surfaces = [
      colors.background,
      colors.surface,
      colors.surfaceElevated,
      colors.surface2,
      colors.surface3,
    ];

    for (const s of surfaces) {
      expect(ratio(colors.textPrimary, s)).toBeGreaterThanOrEqual(7);
      expect(ratio(colors.textSecondary, s)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(colors.textMuted, s)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('disabled text remains a disabled-only token, not muted body copy', () => {
    expect(colors.textDisabled).not.toBe(colors.textMuted);
    expect(ratio(colors.textDisabled, colors.background)).toBeLessThan(4.5);
    expect(ratio(colors.textMuted, colors.surface3)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('spacing / radius additions', () => {
  test('spacing gained hair and xs2 steps, still ordered', () => {
    expect(spacing.hair).toBe(1);
    expect(spacing.xs2).toBe(6);
    expect(spacing.hair).toBeLessThan(spacing.xxs);
    expect(spacing.xs).toBeLessThan(spacing.xs2);
    expect(spacing.xs2).toBeLessThan(spacing.sm);
  });
  test('radius gained an xs step', () => {
    expect(radius.xs).toBe(4);
    expect(radius.xs).toBeLessThan(radius.sm);
  });
  test('circle() halves and rounds a size', () => {
    expect(circle(36)).toBe(18);
    expect(circle(56)).toBe(28);
    expect(circle(25)).toBe(13);
  });
});

describe('motion tokens', () => {
  test('durations are ordered micro < state < enter < hero', () => {
    expect(motion.micro).toBeLessThan(motion.state);
    expect(motion.state).toBeLessThan(motion.enter);
    expect(motion.enter).toBeLessThan(motion.hero);
  });
  test('easing curves are 4-point cubic-bezier arrays', () => {
    for (const c of [motion.easeStandard, motion.easeDecelerate, motion.easeAccelerate]) {
      expect(Array.isArray(c)).toBe(true);
      expect(c).toHaveLength(4);
    }
  });
  test('spring config has stiffness/damping/mass', () => {
    expect(motion.spring).toEqual({ stiffness: 150, damping: 18, mass: 1 });
  });
});

describe('lineHeight / letterSpacing scales', () => {
  test('lineHeight steps are ordered', () => {
    expect(lineHeight.tight).toBeLessThan(lineHeight.snug);
    expect(lineHeight.snug).toBeLessThan(lineHeight.normal);
    expect(lineHeight.normal).toBeLessThan(lineHeight.relaxed);
  });
  test('letterSpacing stays neutral across type roles', () => {
    expect(letterSpacing.display).toBe(0);
    expect(letterSpacing.heading).toBe(0);
    expect(letterSpacing.body).toBe(0);
    expect(letterSpacing.label).toBe(0);
    expect(letterSpacing.caption).toBe(0);
  });
});

// ─── AY-2/D7: on-tint ink tokens ────────────────────────────────────────────
// design-usability-audit-2026-07-09/coverage-04-accessibility.md AY-2: the
// flat `success`/`error` inks fail 4.5:1 body text once composited on a real
// surface behind their own semi-transparent `successBg`/`errorBg` tint (e.g.
// AthleteProfileScreen's status pills, sitting on a Card's `surface`).
// `onSuccessBg`/`onErrorBg` are the dedicated on-tint ink, pinned here (same
// WCAG 2.x method as the rest of this file) to clear 4.5:1 against their OWN
// `*Bg` tint composited on EVERY surface-ladder step, in both themes and both
// colour-blind-safe variants, so a badge/banner is safe at any elevation.
describe('AY-2 on-tint ink tokens (successBg/errorBg text)', () => {
  function relLum(hex) {
    const h = String(hex).replace('#', '');
    const ch = (i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  }
  function ratio(a, b) {
    const la = relLum(a);
    const lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  // Composite an rgba() tint over an opaque hex surface (same maths as the
  // real renderer: alpha-blend, no gamma correction needed pre-luminance).
  function composite(rgbaStr, surfaceHex) {
    const m = rgbaStr.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,?\s*([\d.]+)?\s*\)/);
    const [, r, g, b, a = '1'] = m;
    const sh = surfaceHex.replace('#', '');
    const sr = parseInt(sh.slice(0, 2), 16);
    const sg = parseInt(sh.slice(2, 4), 16);
    const sb = parseInt(sh.slice(4, 6), 16);
    const alpha = parseFloat(a);
    const blend = (fg, bg) => Math.round(fg * alpha + bg * (1 - alpha));
    const toHex = (v) => v.toString(16).padStart(2, '0');
    return `#${toHex(blend(parseFloat(r), sr))}${toHex(blend(parseFloat(g), sg))}${toHex(blend(parseFloat(b), sb))}`;
  }

  afterEach(() => applyAccessibility({}));

  function expectInkClearsAtEveryElevation(ink, tintRgba) {
    const surfaces = [
      colors.background,
      colors.surface,
      colors.surfaceElevated,
      colors.surface2,
      colors.surface3,
    ];
    for (const s of surfaces) {
      expect(ratio(ink, composite(tintRgba, s))).toBeGreaterThanOrEqual(4.5);
    }
  }

  test('dark: onErrorBg clears 4.5:1 on errorBg at every elevation (was 4.09:1 on surface)', () => {
    applyAccessibility({ theme: 'dark' });
    expectInkClearsAtEveryElevation(colors.onErrorBg, colors.errorBg);
  });

  test('dark: onSuccessBg clears 4.5:1 on successBg at every elevation', () => {
    applyAccessibility({ theme: 'dark' });
    expectInkClearsAtEveryElevation(colors.onSuccessBg, colors.successBg);
  });

  test('light: onSuccessBg clears 4.5:1 on successBg at every elevation (was 4.36:1 on surface, failed at every step)', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expectInkClearsAtEveryElevation(colors.onSuccessBg, colors.successBg);
  });

  test('light: onErrorBg clears 4.5:1 on errorBg at every elevation', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expectInkClearsAtEveryElevation(colors.onErrorBg, colors.errorBg);
  });

  test('flag off, colour-blind-safe: onSuccessBg/onErrorBg are re-derived for the swapped hue, not left as the default green/red ink', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'dark', colorBlindSafe: true });
    expect(colors.onSuccessBg).not.toBe('#77C27A');
    expect(colors.onErrorBg).not.toBe('#F88A82');
    expectInkClearsAtEveryElevation(colors.onSuccessBg, colors.successBg);
    expectInkClearsAtEveryElevation(colors.onErrorBg, colors.errorBg);

    applyAccessibility({ ...FLAG_OFF, theme: 'light', colorBlindSafe: true });
    expect(colors.onSuccessBg).not.toBe('#266729');
    expect(colors.onErrorBg).not.toBe('#AE2323');
    expectInkClearsAtEveryElevation(colors.onSuccessBg, colors.successBg);
    expectInkClearsAtEveryElevation(colors.onErrorBg, colors.errorBg);
  });

  test('flag on: colour-blind-safe is retired, so the on-tint inks are the one palette\'s and still clear 4.5:1 at every elevation', () => {
    applyAccessibility({});
    const { onSuccessBg, onErrorBg } = colors;
    applyAccessibility({ theme: 'dark', colorBlindSafe: true });
    expect(colors.onSuccessBg).toBe(onSuccessBg);
    expect(colors.onErrorBg).toBe(onErrorBg);
    expectInkClearsAtEveryElevation(colors.onSuccessBg, colors.successBg);
    expectInkClearsAtEveryElevation(colors.onErrorBg, colors.errorBg);
  });
});

// ─── COMP-029 light theme: contrast + composition ──────────────────────────
// The standout move (blueprint §4f): the light table's WCAG ratios are
// executable, so it can never silently drift below its bar on a future edit.
// All ratios computed with the WCAG 2.x relative-luminance formula.
describe('COMP-029 light theme', () => {
  function relLum(hex) {
    const h = String(hex).replace('#', '');
    const ch = (i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  }
  function ratio(a, b) {
    const la = relLum(a);
    const lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  afterEach(() => applyAccessibility({})); // reset to dark for the rest of the file

  test('flag off: resolvedTheme reflects the chosen palette (absent => dark)', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'light' });
    expect(resolvedTheme).toBe('light');
    expect(colors.background).toBe('#FAFAF7');
    applyAccessibility({ ...FLAG_OFF, theme: 'dark' });
    expect(resolvedTheme).toBe('dark');
    expect(colors.background).toBe('#0D0D0D');
    applyAccessibility(FLAG_OFF);
    expect(resolvedTheme).toBe('dark'); // no theme key => dark, no user changes
  });

  test('flag on: one light palette, whatever theme was chosen (dark and match-phone included)', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expect(resolvedTheme).toBe('light');
    expect(colors.background).toBe('#FFFFFF');
    const light = { ...colors };
    for (const theme of ['dark', 'system', undefined]) {
      applyAccessibility({ theme });
      expect(resolvedTheme).toBe('light');
      expect({ ...colors }).toEqual(light);
    }
    applyAccessibility({});
    expect(resolvedTheme).toBe('light');
    expect(colors.background).toBe('#FFFFFF');
  });

  test('light text roles clear their WCAG bars on every surface', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    const { surface, background, surface2, surface3 } = colors;
    const surfaces = [surface, background, surface2, surface3];
    // Body text AAA-ish.
    expect(ratio(colors.textPrimary, surface)).toBeGreaterThanOrEqual(7);
    expect(ratio(colors.textSecondary, surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.textSecondary, background)).toBeGreaterThanOrEqual(4.5);
    // textMuted and the amber primary INK must clear 4.5:1 on EVERY surface.
    for (const s of surfaces) {
      expect(ratio(colors.textMuted, s)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(colors.primary, s)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('light status + trophy inks clear 4.5:1 on white', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    for (const role of ['success', 'warning', 'error', 'gold']) {
      expect(ratio(colors[role], '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    }
    // warning stays distinct from the amber primary ink (COMP-027 separation).
    expect(colors.warning).not.toBe(colors.primary);
  });

  test('onPrimary ink clears the bright amber FILL in both themes', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expect(ratio(colors.onPrimary, colors.primaryFill)).toBeGreaterThanOrEqual(4.5);
    applyAccessibility({});
    expect(ratio(colors.onPrimary, colors.primaryFill)).toBeGreaterThanOrEqual(4.5);
  });

  test('onError ink clears the destructive FILL at 4.5:1 in every palette (AX-06)', () => {
    // The destructive label is 13/16px semibold, NOT WCAG "large text", so the
    // bar is 4.5:1 (not the 3:1 this test previously, wrongly, encoded). The
    // button fill is errorFill (deeper than the `error` ink) precisely so white
    // onError clears 4.5:1 in dark, light and both colour-blind palettes.
    applyAccessibility({});
    expect(ratio(colors.onError, colors.errorFill)).toBeGreaterThanOrEqual(4.5);
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expect(ratio(colors.onError, colors.errorFill)).toBeGreaterThanOrEqual(4.5);
    applyAccessibility({ theme: 'dark', colorBlindSafe: true });
    expect(ratio(colors.onError, colors.errorFill)).toBeGreaterThanOrEqual(4.5);
    applyAccessibility({ appearance: 'light', theme: 'light', colorBlindSafe: true });
    expect(ratio(colors.onError, colors.errorFill)).toBeGreaterThanOrEqual(4.5);
  });

  test('flag off: light borders + chart line clear the 3:1 non-text bar', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'light' });
    expect(ratio(colors.border, colors.surface)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.border, colors.background)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.chartLine, '#FFFFFF')).toBeGreaterThanOrEqual(3);
  });

  test('flag on: the outline and the chart line clear 3:1 on the white ground and the outline clears it on the grey panel', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    expect(ratio(colors.border, colors.background)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.chartLine, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.border, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  // Macro CATEGORY bar tints (founder decision 2026-06-29). The bars are a
  // graphical element, so each tint must clear the 3:1 non-text bar against the
  // bar track (surface2) in BOTH themes, and none may be a traffic-light state
  // colour (a macro bar must never read as adherence good/bad). This is the
  // executable contract behind the comment in theme.js.
  test('macro category tints clear 3:1 on the bar track and are never a state colour', () => {
    const macros = ['macroProtein', 'macroCarb', 'macroFat', 'macroFibre'];
    applyAccessibility({ appearance: 'light', theme: 'light' });
    for (const m of macros) expect(ratio(colors[m], colors.surface2)).toBeGreaterThanOrEqual(3);
    applyAccessibility({});
    for (const m of macros) expect(ratio(colors[m], colors.surface2)).toBeGreaterThanOrEqual(3);
    for (const m of macros) {
      expect(colors[m]).not.toBe(colors.success);
      expect(colors[m]).not.toBe(colors.warning);
      expect(colors[m]).not.toBe(colors.error);
    }
  });

  test('flag off: light + higher-contrast lifts text further (composition order)', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'light', higherContrast: true });
    expect(colors.background).toBe('#FAFAF7'); // theme landed first
    expect(colors.textSecondary).toBe('#3D3D3B'); // then the light HC table
    expect(ratio(colors.textSecondary, colors.background)).toBeGreaterThanOrEqual(7);
  });

  test('flag on: higher contrast is retired, so light + higher-contrast is the one light palette unchanged', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    const plain = { ...colors };
    applyAccessibility({ appearance: 'light', theme: 'light', higherContrast: true });
    expect({ ...colors }).toEqual(plain);
    expect(colors.background).toBe('#FFFFFF');
    expect(ratio(colors.textSecondary, colors.background)).toBeGreaterThanOrEqual(4.5);
  });

  test('flag off: light + colour-blind-safe uses the Okabe-Ito light hues', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'light', colorBlindSafe: true });
    expect(colors.success).toBe('#0068A3');
    expect(colors.error).toBe('#9C4D76');
    expect(ratio(colors.success, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.error, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  // LOC-1024 (F-314, F-368): the one palette IS the colour-vision-safe one, so the saved switch is
  // still not read (the palette is the same either way) but success is now the Okabe-Ito blue.
  test('flag on: the one palette is the colour-vision-safe one whatever the saved switch says, and success and error clear 4.5:1 on white', () => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    const plain = { ...colors };
    applyAccessibility({ appearance: 'light', theme: 'light', colorBlindSafe: true });
    expect({ ...colors }).toEqual(plain);
    applyAccessibility({ appearance: 'light', theme: 'light', colorBlindSafe: false });
    expect({ ...colors }).toEqual(plain);
    expect(colors.success).toBe('#0068A3');
    expect(ratio(colors.success, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.error, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  test('flag off: dark theme is unchanged: HC + CVD tables reproduce the prior values', () => {
    applyAccessibility({ ...FLAG_OFF, higherContrast: true });
    expect(colors.background).toBe('#0D0D0D');
    expect(colors.textSecondary).toBe('#D0D0D0');
    expect(colors.border).toBe('#999999');
    applyAccessibility({ ...FLAG_OFF, colorBlindSafe: true });
    expect(colors.success).toBe('#56B4E9');
    expect(colors.error).toBe('#CC79A7');
  });

  test('flag on: the dark HC + CVD tables are not read (no dark background, no swapped hues)', () => {
    applyAccessibility({ higherContrast: true });
    expect(colors.background).toBe('#FFFFFF');
    expect(colors.border).not.toBe('#999999');
    applyAccessibility({ colorBlindSafe: true });
    expect(colors.success).not.toBe('#56B4E9');
    expect(colors.error).not.toBe('#CC79A7');
  });
});

// ─── D214: the recovery hue and the "Just enough" band token ───────────────
// Progress, recovery heatmap and Consistency audit (2026-10-01). Both tokens
// are graphical fills (WCAG 1.4.11, 3:1 against the surface they sit on); the
// recovery hue must be neither the amber nor the error red; the "Just
// enough" band must differ from success under every palette, by lightness
// as well as hue, because the colour-blind-safe tables used to make them one
// hex (VH-1). The recovered and no-session states of the recovery figure are
// quiet by design (surface3 fill with a solid hairline; no fill with a dashed
// hairline), so their boundary, the border token, is what clears 3:1.
describe('D214 recovery and volume-minimum tokens', () => {
  function relLum(hex) {
    const h = String(hex).replace('#', '');
    const ch = (i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  }
  function ratio(a, b) {
    const la = relLum(a);
    const lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  afterEach(() => applyAccessibility({}));

  const palettes = [
    { name: 'dark', prefs: { theme: 'dark' } },
    { name: 'dark colour-blind-safe', prefs: { theme: 'dark', colorBlindSafe: true } },
    { name: 'dark higher-contrast', prefs: { theme: 'dark', higherContrast: true } },
    { name: 'light', prefs: { theme: 'light' } },
    { name: 'light colour-blind-safe', prefs: { theme: 'light', colorBlindSafe: true } },
    { name: 'light higher-contrast', prefs: { theme: 'light', higherContrast: true } },
  ];

  test.each(palettes)('$name: the recovery fill clears 3:1 on the card surface and the ground, and is its own hue', ({ prefs }) => {
    applyAccessibility(prefs);
    expect(ratio(colors.recovery, colors.surface)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.recovery, colors.background)).toBeGreaterThanOrEqual(3);
    expect(colors.recovery).not.toBe(colors.primary);
    expect(colors.recovery).not.toBe(colors.primaryFill);
    expect(colors.recovery).not.toBe(colors.error);
    expect(colors.recovery).not.toBe(colors.success);
  });

  test.each(palettes)('flag off, $name: the figure hairline (border) clears 3:1 on the card surface', ({ prefs }) => {
    applyAccessibility({ ...FLAG_OFF, ...prefs });
    expect(ratio(colors.border, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  // Flag on every palette name resolves the one light palette: the outline token
  // clears 3:1 on the white ground and on the grey card panel, which is what the
  // figure hairline sits on.
  test.each(palettes)('flag on, $name: the same light palette; the figure hairline clears 3:1 on the white ground and on the card', ({ prefs }) => {
    applyAccessibility({ appearance: 'light', theme: 'light' });
    const one = { ...colors };
    applyAccessibility(prefs);
    expect({ ...colors }).toEqual(one);
    expect(ratio(colors.border, colors.background)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.border, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  test.each(palettes)('$name: "Just enough" clears 3:1 on the card surface and is never the success hex', ({ prefs }) => {
    applyAccessibility(prefs);
    expect(ratio(colors.volumeMinimum, colors.surface)).toBeGreaterThanOrEqual(3);
    expect(colors.volumeMinimum).not.toBe(colors.success);
  });

  // Item 14: the four volume tones (Low, Steady, Growing, Very high) must stay
  // apart in EVERY palette, including as a colour-blind reader sees them. The
  // simulation is Machado et al. 2009 (severity 1.0) in linear RGB, compared as
  // CIELAB distance; 10 is a clearly visible gap. Each tone also clears 3:1 on
  // the card surface (the swatches are graphical marks), and none is red.
  const MACHADO = {
    none: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  };
  function labOf(hex, kind) {
    const lin = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const m = MACHADO[kind];
    const [r, g, b] = m.map((row) => Math.min(1, Math.max(0, row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
    const X = 0.4124 * r + 0.3576 * g + 0.1805 * b;
    const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const Z = 0.0193 * r + 0.1192 * g + 0.9505 * b;
    const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    const fx = f(X / 0.95047); const fy = f(Y); const fz = f(Z / 1.08883);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  test.each(palettes)('$name: the four volume tones are four separate colours, 3:1 on the card, none red', ({ prefs }) => {
    applyAccessibility(prefs);
    const tones = [colors.textMuted, colors.volumeMinimum, colors.success, colors.volumeBeyond];
    expect(new Set(tones).size).toBe(4);
    tones.forEach((hex) => expect(ratio(hex, colors.surface)).toBeGreaterThanOrEqual(3));
    expect(tones).not.toContain(colors.error);
    expect(tones).not.toContain(colors.warning);
    expect(colors.volumeBeyond).not.toBe(colors.macroCarb);
    for (const kind of Object.keys(MACHADO)) {
      for (let i = 0; i < tones.length; i += 1) {
        for (let j = i + 1; j < tones.length; j += 1) {
          expect(dE(labOf(tones[i], kind), labOf(tones[j], kind))).toBeGreaterThanOrEqual(10);
        }
      }
    }
  });

  test('flag off: the default and light palettes keep the hex "Just enough" always had (no visual change outside colour-blind-safe)', () => {
    applyAccessibility({ ...FLAG_OFF, theme: 'dark' });
    expect(colors.volumeMinimum).toBe(colors.macroCarb);
    applyAccessibility({ ...FLAG_OFF, theme: 'light' });
    expect(colors.volumeMinimum).toBe(colors.macroCarb);
  });

  // Flag on the macro bars are one ink (macroCarb is the charcoal), so "Just
  // enough" can no longer be the macro-carb hex; it keeps the blue it has always
  // had and stays apart from the ink and from success.
  // LOC-1024 (F-314): success is now the Okabe-Ito blue, which would have sat next to that blue,
  // so "Just enough" takes the Okabe-Ito bluish green the colour-vision-safe table gave it.
  test('flag on: "Just enough" is the bluish green in every theme choice, apart from the one-ink macro bars and from success', () => {
    for (const theme of ['dark', 'light']) {
      applyAccessibility({ theme });
      expect(colors.volumeMinimum).toBe('#007152');
      expect(colors.volumeMinimum).not.toBe(colors.macroCarb);
      expect(colors.volumeMinimum).not.toBe(colors.success);
    }
  });
});
