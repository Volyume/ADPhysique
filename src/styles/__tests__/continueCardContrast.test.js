/**
 * B-A1: the Home "Workout in progress" (Continue) card, the resume path after
 * a phone call. The card is the flat `success` fill. Its ink was onPrimary
 * (near-black), the sub-line at half strength: 2.74:1 in dark, and in light
 * 3.79:1 (title) and 2.13:1 (sub-line) on the darker green. Both lines, the
 * play icon and the chevron now use `onSuccess` at full strength.
 *
 * This pins, for every palette the app can resolve (dark and light, each with
 * and without colour-blind-safe and higher contrast), that onSuccess clears
 * 4.5:1 on the success fill, that the fill stays `success` (the card stays
 * green and recognisably "in progress"), and that the screen's live styles
 * read the token at full strength, not a half-alpha ink.
 */
const fs = require('fs');
const path = require('path');
const { resolveTheme } = require('../theme');

const HOME = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'HomeScreen.js'), 'utf8');

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function rgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function lum(hex) {
  const [r, g, b] = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
function ratio(a, b) {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// Straight alpha blend of `top` at `a` over `bottom`, hex out.
function blend(top, a, bottom) {
  const t = rgb(top);
  const b = rgb(bottom);
  return `#${t.map((v, i) => Math.round(v * a + b[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
}

const PALETTES = [];
for (const theme of ['dark', 'light']) {
  for (const colorBlindSafe of [false, true]) {
    for (const higherContrast of [false, true]) {
      PALETTES.push([`${theme}${colorBlindSafe ? ' + colour-blind-safe' : ''}${higherContrast ? ' + higher contrast' : ''}`, { theme, colorBlindSafe, higherContrast }]);
    }
  }
}

describe('Continue card ink on the success fill', () => {
  test.each(PALETTES)('%s: title and sub-line ink clear 4.5:1', (_name, prefs) => {
    const { colors } = resolveTheme(prefs);
    expect(colors.onSuccess).toBeDefined();
    expect(ratio(colors.onSuccess, colors.success)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(PALETTES)('%s: the play icon clears 3:1 on its disc', (_name, prefs) => {
    const { colors } = resolveTheme(prefs);
    // The disc is the ink at alpha.soft (0.19) over the success fill.
    const disc = blend(colors.onSuccess, 0.19, colors.success);
    expect(ratio(colors.onSuccess, disc)).toBeGreaterThanOrEqual(3);
  });

  test('the dark default is unchanged where it was already fine: near-black ink, same as before', () => {
    const { colors } = resolveTheme({ theme: 'dark' });
    expect(colors.onSuccess).toBe(colors.onPrimary);
    expect(colors.onSuccess).toBe(colors.background);
  });

  test('the baseline numbers the fix replaces (so the fix is measured, not assumed)', () => {
    const dark = resolveTheme({ theme: 'dark' }).colors;
    const light = resolveTheme({ theme: 'light' }).colors;
    const darkSubBefore = blend(dark.onPrimary, 0.5, dark.success);
    const lightSubBefore = blend(light.onPrimary, 0.5, light.success);
    expect(ratio(darkSubBefore, dark.success)).toBeLessThan(3);
    expect(ratio(lightSubBefore, light.success)).toBeLessThan(2.5);
    expect(ratio(light.onPrimary, light.success)).toBeLessThan(4.5);
  });
});

describe('Home wires the card to it', () => {
  test('the card stays the success fill', () => {
    expect(HOME).toMatch(/continueCard: \{ backgroundColor: t\.colors\.success \}/);
  });

  test('title and sub-line use onSuccess at full strength, with no half-alpha ink', () => {
    expect(HOME).toMatch(/continueTitle: \{ \.\.\.t\.type\.bodyStrong, color: t\.colors\.onSuccess \}/);
    expect(HOME).toMatch(/continueSub: \{ \.\.\.t\.type\.caption, color: t\.colors\.onSuccess \}/);
    expect(HOME).not.toMatch(/continueSub: \{[^}]*alpha\.half/);
  });

  test('the play icon and the chevron use it too', () => {
    expect(HOME).toMatch(/<Ionicons name="play" size=\{20\} color=\{t\.colors\.onSuccess\} \/>/);
    expect(HOME).toMatch(/<Ionicons name="chevron-forward" size=\{iconSize\.md\} color=\{t\.colors\.onSuccess\} \/>/);
  });
});
