/**
 * scripts/paper-render/a11yParams.js
 *
 * The palette and the phone's font scale a render is made in (LOC-649). With
 * none of the variables below set, the harness renders exactly as before: the
 * dark theme, neither higher contrast nor colour-blind safe, font scale 1.
 *
 *   PAPER_RENDER_THEME=dark|light          the app's Appearance setting
 *   PAPER_RENDER_APPEARANCE=dark|light     the same choice under the redesign's own name (the saved
 *                                          `appearance` key); wins over PAPER_RENDER_THEME; default dark
 *   PAPER_RENDER_HIGHER_CONTRAST=1         Settings > Accessibility > Higher contrast
 *   PAPER_RENDER_COLOR_BLIND_SAFE=1        Settings > Accessibility > Colour-blind safe (Okabe-Ito)
 *   PAPER_RENDER_FONT_SCALE=2              the phone's own text size (Android font scale)
 *   PAPER_RENDER_WIDTH=360                 the phone's width in CSS px, 320 to 480 (default 412)
 *
 * The palette is never a recolour of the output: the three preferences go into
 * the app store's `accessibility` (what useTheme() resolves for migrated
 * components) and through theme.js's own applyAccessibility() (the legacy
 * singleton every StyleSheet.create reads at module load), the same two paths
 * App.js's bootstrapAccessibility uses on a device. The font scale goes where
 * React Native puts it: the window's fontScale and PixelRatio.getFontScale()
 * (mockPreamble.js), which the app reads for its own layout choices, and the
 * text renderer's size multiplier, which treeToHtml.js applies per Text the
 * way React Native does (allowFontScaling, maxFontSizeMultiplier).
 *
 * Pure: reads process.env only, so mockPreamble.js's jest.mock factory can
 * require it.
 */
'use strict';

const THEMES = ['dark', 'light'];

function flag(name, env) {
  const v = env[name];
  if (v === undefined || v === '' || v === '0') return false;
  if (v === '1') return true;
  throw new Error(`paper-render: ${name} must be 0 or 1, got ${JSON.stringify(v)}`);
}

function readA11yParams(env = process.env) {
  const theme = env.PAPER_RENDER_APPEARANCE || env.PAPER_RENDER_THEME || 'dark';
  if (!THEMES.includes(theme)) {
    throw new Error(`paper-render: PAPER_RENDER_THEME must be one of ${THEMES.join(', ')}, got ${JSON.stringify(theme)}`);
  }
  const higherContrast = flag('PAPER_RENDER_HIGHER_CONTRAST', env);
  const colorBlindSafe = flag('PAPER_RENDER_COLOR_BLIND_SAFE', env);
  const rawScale = env.PAPER_RENDER_FONT_SCALE;
  const fontScale = rawScale === undefined || rawScale === '' ? 1 : Number(rawScale);
  // Android's own range for the system font size (Settings > Display > Font
  // size reaches 2.0 on Android 14).
  if (!Number.isFinite(fontScale) || fontScale < 0.5 || fontScale > 3) {
    throw new Error(`paper-render: PAPER_RENDER_FONT_SCALE must be a number from 0.5 to 3, got ${JSON.stringify(rawScale)}`);
  }
  const rawWidth = env.PAPER_RENDER_WIDTH;
  const width = rawWidth === undefined || rawWidth === '' ? 412 : Number(rawWidth);
  if (!Number.isInteger(width) || width < 320 || width > 480) {
    throw new Error(`paper-render: PAPER_RENDER_WIDTH must be a whole number from 320 to 480, got ${JSON.stringify(rawWidth)}`);
  }
  // `appearance` is the redesign's own saved key (Graphite dark by default); `theme` is the old one.
  const prefs = { theme, appearance: theme, higherContrast, colorBlindSafe, largerText: false };
  const isDefault = theme === 'dark' && !higherContrast && !colorBlindSafe && fontScale === 1 && width === 412;
  // The file-name suffix of a non-default render: -light, -hc, -cvd, -fs2.
  const parts = [];
  if (theme !== 'dark') parts.push(theme);
  if (higherContrast) parts.push('hc');
  if (colorBlindSafe) parts.push('cvd');
  if (fontScale !== 1) parts.push(`fs${String(fontScale).replace('.', '_')}`);
  if (width !== 412) parts.push(`w${width}`);
  return { prefs, fontScale, width, isDefault, suffix: parts.length ? `-${parts.join('-')}` : '' };
}

module.exports = { readA11yParams };
