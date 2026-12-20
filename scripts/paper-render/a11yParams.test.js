/**
 * scripts/paper-render/a11yParams.test.js
 *
 * The harness's palette and font-scale parameters (LOC-649). Like
 * paper-render.test.js this lives outside `__tests__`, so `npm test` never
 * sees it; run it with the harness's own config:
 *   npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/a11yParams.test.js
 *
 * Pins, each written to fail if broken:
 *   1. with no variable set the harness renders exactly as before (dark,
 *      neither modifier, scale 1, no file-name suffix), and a bad value is
 *      refused rather than quietly read as the default;
 *   2. a palette reaches the pictures through theme.js's real
 *      applyAccessibility() (the legacy singleton every StyleSheet.create
 *      reads) with the same values resolveTheme() gives useTheme(), never a
 *      recolour: the same preferences, the same colours, from the app's code;
 *   3. the converter applies the font scale the way React Native's text
 *      renderer does (allowFontScaling, maxFontSizeMultiplier, inheritance by
 *      nested Text), and at scale 1 the converter's output is unchanged;
 *   4. every Chromium launch shares the one flag set, with
 *      --disable-dev-shm-usage (concurrent shots stalled without it).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { readA11yParams } = require('./a11yParams');
const { treeToHtml } = require('./treeToHtml');

describe('readA11yParams', () => {
  test('no variable set: the default render, unchanged', () => {
    expect(readA11yParams({})).toEqual({
      prefs: { theme: 'dark', appearance: 'dark', higherContrast: false, colorBlindSafe: false, largerText: false },
      fontScale: 1,
      width: 412,
      isDefault: true,
      suffix: '',
    });
  });

  test('each variant names its own suffix', () => {
    expect(readA11yParams({ PAPER_RENDER_THEME: 'light' }).suffix).toBe('-light');
    expect(readA11yParams({ PAPER_RENDER_HIGHER_CONTRAST: '1' }).suffix).toBe('-hc');
    expect(readA11yParams({ PAPER_RENDER_COLOR_BLIND_SAFE: '1' }).suffix).toBe('-cvd');
    expect(readA11yParams({ PAPER_RENDER_FONT_SCALE: '2' })).toMatchObject({ fontScale: 2, suffix: '-fs2', isDefault: false });
    expect(readA11yParams({ PAPER_RENDER_FONT_SCALE: '1.3' }).suffix).toBe('-fs1_3');
    expect(readA11yParams({ PAPER_RENDER_WIDTH: '360' })).toMatchObject({ width: 360, suffix: '-w360', isDefault: false });
    expect(readA11yParams({ PAPER_RENDER_WIDTH: '360', PAPER_RENDER_FONT_SCALE: '2' }).suffix).toBe('-fs2-w360');
    expect(readA11yParams({ PAPER_RENDER_WIDTH: '412' }).isDefault).toBe(true);
  });

  test('a bad value is refused, not read as the default', () => {
    expect(() => readA11yParams({ PAPER_RENDER_THEME: 'dim' })).toThrow(/PAPER_RENDER_THEME/);
    expect(() => readA11yParams({ PAPER_RENDER_HIGHER_CONTRAST: 'yes' })).toThrow(/PAPER_RENDER_HIGHER_CONTRAST/);
    expect(() => readA11yParams({ PAPER_RENDER_FONT_SCALE: 'big' })).toThrow(/PAPER_RENDER_FONT_SCALE/);
    expect(() => readA11yParams({ PAPER_RENDER_FONT_SCALE: '9' })).toThrow(/PAPER_RENDER_FONT_SCALE/);
    expect(() => readA11yParams({ PAPER_RENDER_WIDTH: '100' })).toThrow(/PAPER_RENDER_WIDTH/);
    expect(() => readA11yParams({ PAPER_RENDER_WIDTH: '360.5' })).toThrow(/PAPER_RENDER_WIDTH/);
  });
});

describe('the palette goes through the app\'s own applyAccessibility()', () => {
  const VARIANTS = {
    light: { PAPER_RENDER_THEME: 'light' },
    hc: { PAPER_RENDER_HIGHER_CONTRAST: '1' },
    cvd: { PAPER_RENDER_COLOR_BLIND_SAFE: '1' },
  };
  // With the redesign flag on (4.0.0) the app resolves ONE light palette whatever the saved choices are
  // (theme.js resolveTheme, owner ruling D1), so the dark, higher-contrast and colour-blind palettes the
  // variables name are the app's retired tables, which stay on disk. The harness still hands the
  // preferences over unchanged; these tests read the retired tables through resolveTheme's own explicit
  // `redesign: false` override, and pin the flag-on behaviour separately, so neither depends on which
  // value src/lib/redesign.js holds.
  const legacy = (prefs) => ({ ...prefs, redesign: false });
  test.each(Object.keys(VARIANTS))('%s: the singleton the screens read becomes the resolved palette', (name) => {
    jest.isolateModules(() => {
      const theme = require('../../src/styles/theme');
      const { prefs } = readA11yParams(VARIANTS[name]);
      const dark = theme.resolveTheme(legacy({ theme: 'dark' })).colors;
      theme.applyAccessibility(prefs);
      const resolved = theme.resolveTheme(prefs).colors;
      expect({ ...theme.colors }).toEqual(resolved);
      // The same preferences through the retired tables give a palette that differs from dark in at least one value.
      const retired = theme.resolveTheme(legacy(prefs)).colors;
      expect(Object.keys(retired).some((k) => retired[k] !== dark[k])).toBe(true);
    });
  });
  // LOC-873: this test predates the redesign flag (on since 4.0.0, LOC-852), under which
  // the higher-contrast and colour-blind palettes are retired and every choice resolves
  // the one light palette. It failed on main for that reason alone and no one ran this
  // harness suite (it is invisible to npm test). The flag-off tables still exist on disk,
  // so the harness's wiring is pinned against those, and the flag-on world says what it
  // does now: the same colours whatever the choice.
  test('flag off: higher contrast and colour-blind safe change the values theme.js documents', () => {
    jest.isolateModules(() => {
      const theme = require('../../src/styles/theme');
      const dark = theme.resolveTheme(legacy({ theme: 'dark' })).colors;
      const hc = theme.resolveTheme(legacy(readA11yParams({ PAPER_RENDER_HIGHER_CONTRAST: '1' }).prefs)).colors;
      const cvd = theme.resolveTheme(legacy(readA11yParams({ PAPER_RENDER_COLOR_BLIND_SAFE: '1' }).prefs)).colors;
      expect(hc.textSecondary).not.toBe(dark.textSecondary);
      expect(cvd.success.toUpperCase()).toBe('#56B4E9');
      expect(cvd.error.toUpperCase()).toBe('#CC79A7');
    });
  });
  test('flag on: the contrast and colour-blind variables resolve the one palette, so those variant renders differ only in text size and width', () => {
    jest.isolateModules(() => {
      const theme = require('../../src/styles/theme');
      const on = (prefs) => theme.resolveTheme({ ...prefs, redesign: true }).colors;
      const base = on(readA11yParams({}).prefs);
      // The redesign's saved `appearance` (dark or light) does choose its palette now; the contrast and
      // colour-blind switches still do not.
      for (const name of Object.keys(VARIANTS).filter((n) => n !== 'light')) expect(on(readA11yParams(VARIANTS[name]).prefs)).toEqual(base);
      expect(on(readA11yParams(VARIANTS.light).prefs)).not.toEqual(base);
    });
  });
});

describe('the converter scales text as React Native does', () => {
  const tree = {
    type: 'View',
    props: { style: {} },
    children: [
      { type: 'Text', props: { style: { fontSize: 16, lineHeight: 24, color: '#fff' } }, children: ['body'] },
      {
        type: 'Text',
        props: { style: { fontSize: 10, lineHeight: 12, color: '#fff' }, maxFontSizeMultiplier: 1.3 },
        children: ['chip', { type: 'Text', props: { style: { fontSize: 20 } }, children: ['nested'] }],
      },
      { type: 'Text', props: { style: { fontSize: 22 }, allowFontScaling: false }, children: ['icon'] },
      { type: 'TextInput', props: { style: { fontSize: 18 }, value: '70' }, children: null },
    ],
  };
  const page = (fontScale) => treeToHtml(tree, { theme: 'dark', title: 't', ...(fontScale ? { fontScale } : {}) }).html;
  const sizeOf = (html, text) => {
    const m = new RegExp(`font-size:([0-9.]+)px[^>]*>${text}`).exec(html);
    return m ? Number(m[1]) : null;
  };

  test('scale 1 and no scale give the same page', () => {
    expect(page(1)).toBe(page(undefined));
  });
  test('scale 2: uncapped text doubles, a cap holds, nested text inherits the cap, opt-out stays', () => {
    const html = page(2);
    expect(sizeOf(html, 'body')).toBe(32);
    expect(html).toMatch(/line-height:48px[^>]*>body/);
    expect(sizeOf(html, 'chip')).toBe(13); // 10 x min(2, 1.3)
    expect(sizeOf(html, 'nested')).toBe(26); // 20 x the parent's 1.3 cap
    expect(sizeOf(html, 'icon')).toBe(22);
    expect(sizeOf(html, '70')).toBe(36);
  });
});

describe('a Text keeps its own box; a nested Text inherits', () => {
  test('padding on a Text reaches the page; a nested Text with no colour inherits it', () => {
    const { html } = treeToHtml({
      type: 'Text',
      props: { style: { fontSize: 14, color: '#abcdef', paddingLeft: 24 } },
      children: ['a', { type: 'Text', props: { style: {} }, children: ['b'] }],
    }, { theme: 'dark', title: 't' });
    expect(html).toMatch(/padding-left:24px[^>]*color:#abcdef/);
    const span = /<span style="([^"]*)">b<\/span>/.exec(html);
    expect(span).not.toBeNull();
    expect(span[1]).not.toMatch(/color:/);
    expect(span[1]).not.toMatch(/font-family:/);
  });
});

describe('every Chromium launch uses the shared flags', () => {
  test('--disable-dev-shm-usage is in the one flag set, and no script builds its own', () => {
    const { CHROME_FLAGS } = require('./paths');
    expect(CHROME_FLAGS).toContain('--disable-dev-shm-usage');
    for (const file of ['shoot.js', 'welcome.js', 'store.js']) {
      const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
      expect(src).not.toMatch(/'--headless/);
      expect(src).toMatch(/CHROME_FLAGS/);
    }
  });
});
