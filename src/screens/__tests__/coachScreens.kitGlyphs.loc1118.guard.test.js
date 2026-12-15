/**
 * coachScreens.kitGlyphs.loc1118.guard.test.js (LOC-1118, owner rows R233 and R287, audit defect 9).
 *
 * `Icon` draws a name the kit has no glyph for from the old Ionicons set, so a Coach screen that names one shows
 * two icon styles side by side. This pins that every literal icon name on the six Coach screens and on the
 * decision's cards is a kit glyph (`ICON_NAMES`). A new meaning gets a glyph in `Icon.js` SHAPES, not an Ionicons name.
 * Not covered: names built at run time (e.g. a `row.icon` variable), and EngineLog / RecoveryScreen, which are
 * outside these files.
 */
import fs from 'fs';
import path from 'path';
import { ICON_NAMES } from '../../components/Icon';

const SRC = path.resolve(__dirname, '..', '..');
const FILES = [
  'screens/YouScreen.js',
  'screens/CoachReviewScreen.js',
  'screens/CoachOutputScreen.js',
  'screens/CoachHeldHistoryScreen.js',
  'screens/WeeklyCheckInScreen.js',
  'screens/WeeklyStoryScreen.js',
  'components/coachOutput/CoachOutputCards.js',
];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('Coach screens name only kit glyphs', () => {
  for (const f of FILES) {
    test(f, () => {
      const code = strip(fs.readFileSync(path.join(SRC, f), 'utf8'));
      const names = [];
      // icon="x" / name="x" on a JSX element, icon: 'x', and 'x' / "x" arms of an icon ternary.
      for (const m of code.matchAll(/\b(?:icon|name)\s*=\s*"([A-Za-z-]+)"/g)) names.push(m[1]);
      for (const m of code.matchAll(/\bicon\s*:\s*'([A-Za-z-]+)'/g)) names.push(m[1]);
      for (const m of code.matchAll(/\b(?:icon|name)=\{([^}]*)\}/g)) {
        for (const q of m[1].matchAll(/'([A-Za-z-]+)'/g)) names.push(q[1]);
      }
      for (const m of code.matchAll(/\b(?:trendIcon|icon)\s*=\s*[^;\n]*?'([A-Za-z-]+)'/g)) names.push(m[1]);
      const bad = [...new Set(names)].filter((n) => !ICON_NAMES.includes(n) && /-|outline|sharp/.test(n));
      expect(bad).toEqual([]);
    });
  }

  test('the five names the review found are gone', () => {
    const all = FILES.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
    for (const n of ['alert-circle-outline', 'time-outline', 'cloud-offline-outline', 'ellipse-outline', 'arrow-up-outline', 'arrow-down-outline', 'remove-outline']) {
      expect(all).not.toContain(`'${n}'`);
      expect(all).not.toContain(`"${n}"`);
    }
  });
});
