/**
 * rewardProps.guard.test.js (LOC-873, F-015)
 *
 * docs/rules/styling.md says three groups of colour role were deleted in D173
 * and "must not come back", and names this file as the test that fails if they
 * do. The file did not exist and the roles had come back (the deletions did not
 * survive a revert). What this pins now, stated as exactly what is true:
 *
 *   1. `silver` and `bronze` (a medal TIER is a game mechanic) are gone from the
 *      theme, in every palette it can resolve, and nothing in src reads them.
 *   2. `gold`, `celebrationEmber`, `celebrationViolet` and `shadow.glow` are
 *      NOT deleted: each still has a consumer in shipped code (the personal-
 *      record mark in Sparkline and VolyumeChart, Card's gold tone,
 *      PRCelebration's confetti, ProUpgrade's dormant glow). Deleting them would
 *      change what those screens draw, which is a design decision, reported on
 *      LOC-873. Until that is made they are FROZEN: the files below are the only
 *      ones that may read them, so no new surface can lean on a reward colour.
 *
 * Found from source with comments blanked; a name inside a comment or a string
 * is not a read. Not covered: a colour reached by a computed key
 * (`colors[tier]`), and the preview kit under src/preview (not shipped).
 */
const fs = require('fs');
const path = require('path');
const { stripComments } = require('../../../scripts/redesign-sweep/design-system-sweep.js');
const { resolveTheme } = require('../../styles/theme');

const SRC = path.resolve(__dirname, '..', '..');

// The files that may read each frozen role. Adding a file here is a design decision.
const FROZEN = {
  gold: ['components/Card.js', 'components/PRCelebration.js', 'components/Sparkline.js', 'components/VolyumeChart.js'],
  celebrationEmber: ['components/PRCelebration.js'],
  celebrationViolet: ['components/PRCelebration.js'],
  glow: [], // its one reader, the upgrade screen, was deleted on the founder's instruction, 26 Dec 2026
};
const READ = {
  gold: /\.gold\b/,
  celebrationEmber: /\.celebrationEmber\b/,
  celebrationViolet: /\.celebrationViolet\b/,
  glow: /\bshadow\.glow\b/,
};

function sourceFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'node_modules' || e.name === 'preview') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (/\.js$/.test(e.name) && !/\.test\.js$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = sourceFiles(SRC).map((f) => ({ rel: path.relative(SRC, f).split(path.sep).join('/'), code: stripComments(fs.readFileSync(f, 'utf8')) }));
const readers = (role) => files.filter((f) => f.rel !== 'styles/theme.js' && READ[role].test(f.code)).map((f) => f.rel).sort();

describe('F-015: the medal tiers (silver, bronze) are gone and stay gone', () => {
  const palettes = [
    ['redesign on', { redesign: true, theme: 'light' }],
    ['redesign off, light', { redesign: false, theme: 'light' }],
    ['redesign off, dark', { redesign: false, theme: 'dark' }],
    ['redesign off, dark, higher contrast', { redesign: false, theme: 'dark', higherContrast: true }],
    ['redesign off, light, colour-blind safe', { redesign: false, theme: 'light', colorBlindSafe: true }],
  ];
  test.each(palettes)('%s: no silver and no bronze role', (_name, prefs) => {
    const c = resolveTheme(prefs).colors;
    expect(Object.keys(c)).not.toEqual(expect.arrayContaining(['silver']));
    expect('silver' in c).toBe(false);
    expect('bronze' in c).toBe(false);
  });

  test('theme.js defines neither, and no source file reads them', () => {
    const theme = files.find((f) => f.rel === 'styles/theme.js').code;
    expect(theme).not.toMatch(/\b(silver|bronze)\s*:/);
    expect(files.filter((f) => /\.(silver|bronze)\b/.test(f.code)).map((f) => f.rel)).toEqual([]);
  });
});

describe('F-015: the reward colours that still have a consumer are frozen to those consumers', () => {
  test.each(Object.keys(FROZEN))('%s is read only by the files listed for it', (role) => {
    expect(readers(role)).toEqual([...FROZEN[role]].sort());
  });

  test('every listed consumer still reads its role (so the list cannot keep a file that no longer needs the colour)', () => {
    for (const [role, list] of Object.entries(FROZEN)) {
      for (const rel of list) {
        const f = files.find((x) => x.rel === rel);
        expect([role, rel, !!f && READ[role].test(f.code)]).toEqual([role, rel, true]);
      }
    }
  });

  test('the scanner flags a new reader (a deliberately broken fixture)', () => {
    const fixture = { rel: 'screens/NewScreen.js', code: stripComments('const c = t.colors.gold; // trophy') };
    expect(READ.gold.test(fixture.code)).toBe(true);
    expect(READ.gold.test(stripComments('// t.colors.gold is the trophy ink\nconst a = 1;'))).toBe(false);
    expect(READ.glow.test('...shadow.glow,')).toBe(true);
  });
});
