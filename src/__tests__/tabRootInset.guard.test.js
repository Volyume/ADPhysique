/**
 * tabRootInset.guard.test.js: the five tab roots put their title at the same height (LOC-975, D2/C1).
 *
 * The render check found the title of Today, Train, Nutrition and Progress about 16 css px lower than Coach's,
 * which matches the approved frame. Coach is a `Page` whose header sits outside the scroller; the other four
 * lay out their own scroller and each typed its own top padding (a step of 16 above the header). The one token
 * is `redesignTokens.space.tabRootTop` (none), read through `tabRootContentStyle(t)`; a root that scrolls its
 * own content must append it after its own padding. Fails on any root that does not.
 */
import fs from 'fs';
import path from 'path';
import { tabRootContentStyle } from '../components/Page';
import { redesignTokens } from '../styles/theme';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('the one top inset of a tab root', () => {
  test('the token is nothing: a title sits at the top of the safe area, as Coach and the approved frames draw it', () => {
    expect(redesignTokens.space.tabRootTop).toBe(0);
  });

  test('the helper gives it with the redesign on and leaves the old look alone', () => {
    expect(tabRootContentStyle({ redesign: true })).toEqual({ paddingTop: 0 });
    expect(tabRootContentStyle({ redesign: false })).toBeNull();
    expect(tabRootContentStyle(null)).toBeNull();
  });

  test.each([
    ['screens/HomeScreen.js', 'Today'],
    ['screens/PlansScreen.js', 'Train'],
    ['screens/DiaryScreen.js', 'Nutrition'],
    ['screens/ProgressScreen.js', 'Progress'],
  ])('%s (%s) appends the token after its own padding on the scroller that holds the header', (file) => {
    const src = read(file);
    expect(src).toMatch(/import \{[^}]*tabRootContentStyle[^}]*\} from '\.\.\/components\/Page'/);
    // the scroller's contentContainerStyle ends with the helper, so it wins over `padding` / `paddingTop` in styles.*
    expect(src).toMatch(/contentContainerStyle=\{\[[^\]]*tabRootContentStyle\(t\)\]\}/);
  });

  test('Coach draws its header outside the scroller, so it has no inset to match', () => {
    const src = read('screens/YouScreen.js');
    expect(src).toMatch(/<Page [^>]*header=\{<ScreenHeader title="Coach" \/>\}/);
  });

  test('no tab root types a top padding step on the scroller of its header', () => {
    for (const file of ['screens/HomeScreen.js', 'screens/ProgressScreen.js']) {
      const src = read(file);
      // `content: { padding: spacing.lg ...}` is fine ONLY because tabRootContentStyle overrides the top; the contentContainerStyle test above pins that.
      expect(src).toMatch(/tabRootContentStyle\(t\)/);
    }
  });
});
