/**
 * tabIcons.guard.test.js: the tab bar draws the approved kit glyphs (LOC-975, D1).
 *
 * The bar used to draw Ionicons, filled when focused (`today`, `barbell`, `nutrition`, `stats-chart`,
 * `pulse`) under a `sweep-allow literal-icon-size` comment that said the kit glyph "would change the
 * tab bar look". The approved look IS the kit glyph: one line glyph per tab (a plain calendar, a
 * dumbbell, an apple, three bars, the pulse), the same glyph focused or not, the amber marker and the
 * weight of the label saying which tab is on. This guard fails if the bar goes back to Ionicons, to a
 * focused/outline pair, to the exemption, or if a tab names a glyph the kit does not draw.
 *
 * It replaces the older mixed-icon-weight guard (every tab a `focused ? 'name' : 'name-outline'`
 * pair): with one outline glyph per tab there is no filled twin to mix.
 */
import fs from 'fs';
import path from 'path';
import { ICON_NAMES } from '../components/Icon';
import { getShellTabs, getTabIcon } from '../navigation/shellTabs';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf8');
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('tab bar icon guard: the kit glyphs, one per tab', () => {
  const nav = read('src/navigation/RootNavigator.js');
  const navCode = code('src/navigation/RootNavigator.js');

  test('tabBarIcon draws the kit Icon from the tab definition, never an Ionicons name', () => {
    const at = navCode.indexOf('tabBarIcon:');
    expect(at).toBeGreaterThan(-1);
    const body = navCode.slice(at, navCode.indexOf('\n', at) + 1);
    expect(body).toMatch(/<Icon name=\{getTabIcon\(route\.name\)/);
    expect(body).not.toMatch(/Ionicons|focused/);
    expect(navCode).not.toMatch(/const icons = \{/);
  });

  test('the literal-icon-size exemption on the tab glyphs is gone', () => {
    expect(nav).not.toMatch(/sweep-allow literal-icon-size: tab glyphs/);
    expect(nav).not.toMatch(/would change the tab bar look/);
  });

  test('every tab names a glyph the kit draws, and no two tabs share one', () => {
    const tabs = getShellTabs(true);
    const icons = tabs.map((t) => t.icon);
    for (const icon of icons) expect(ICON_NAMES).toContain(icon);
    expect(new Set(icons).size).toBe(icons.length);
    expect(tabs.map((t) => [t.name, t.icon])).toEqual([
      ['HomeTab', 'today'], ['PlansTab', 'train'], ['DiaryTab', 'nutrition'],
      ['ProgressTab', 'progress'], ['ProfileTab', 'coach'], ['CommunityTab', 'community'],
    ]);
    expect(getTabIcon('ProfileTab')).toBe('coach');
    expect(getTabIcon('NotATab')).toBeNull();
  });
});
