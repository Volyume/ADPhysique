/**
 * The preview shell. This repo's Jest has no React Native preset and its
 * react-native mock cannot load React Navigation's navigators (the app's own
 * tests mock them too), so the shell is checked in three parts that together
 * cover it: the registry (what is registered where, and the 2a/2b clash
 * guard), the placeholder screens against a fake navigation (the Community
 * entry points and the kit link), the kit gallery (every block draws), and a
 * source check of PreviewApp's structure (five tabs, Community above the
 * tabs). The navigators themselves are not mounted in any test; that limit is
 * recorded in docs/design/stage2-design-system.md.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { registry, TAB_NAMES } from '../registry';
import PlaceholderScreen from '../PlaceholderScreen';
import KitGallery from '../KitGallery';
import { screensA } from '../screensA';
import { screensB } from '../screensB';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const byLabel = (r, label) => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label);
const textOf = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => plain([].concat(n.props.children).join(''))).join(' | ');

describe('registry', () => {
  test('five tab names in the owner-chosen order; only those names are registered as tab roots, and the kit gallery is on the stack', () => {
    expect(TAB_NAMES).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);
    expect(Object.keys(registry.tabs).filter((k) => !TAB_NAMES.includes(k))).toEqual([]);
    for (const k of Object.keys(registry.tabs)) expect(TAB_NAMES).toContain(k);
    expect(Object.keys(registry.stack)).toContain('KitGallery');
  });
  test('pieces 2a and 2b register into their own files with the same three slots', () => {
    for (const s of [screensA, screensB]) expect(Object.keys(s).sort()).toEqual(['full', 'stack', 'tabs']);
  });
  test('a screen registered by both pieces is an error, not a silent override', () => {
    jest.isolateModules(() => {
      jest.doMock('../screensA', () => ({ screensA: { tabs: { Today: () => null }, stack: {}, full: {} } }));
      jest.doMock('../screensB', () => ({ screensB: { tabs: { Today: () => null }, stack: {}, full: {} } }));
      expect(() => require('../registry')).toThrow(/registered by both 2a and 2b: Today/);
    });
  });
});

describe('placeholder screens', () => {
  const nav = () => ({ navigate: jest.fn() });
  test('Today draws the Community people icon, which opens Community', () => {
    const navigation = nav();
    const r = render(<PlaceholderScreen title="Today" navigation={navigation} />);
    act(() => byLabel(r, 'Community')[0].props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Community');
  });
  test('Coach has a Community row; Train does not', () => {
    const navigation = nav();
    const coach = render(<PlaceholderScreen title="Coach" navigation={navigation} />);
    act(() => byLabel(coach, 'Community, Groups, messages and challenges')[0].props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Community');
    expect(byLabel(render(<PlaceholderScreen title="Train" navigation={nav()} />), 'Community')).toHaveLength(0);
  });
  test('every placeholder links to the kit gallery', () => {
    const navigation = nav();
    const r = render(<PlaceholderScreen title="Nutrition" navigation={navigation} />);
    act(() => byLabel(r, 'Kit gallery, Every shared building block')[0].props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('KitGallery');
  });
});

describe('kit gallery', () => {
  test('draws every shared block, including the empty ring state, the compact numbers and the look-alike names', () => {
    const t = textOf(render(<KitGallery />));
    for (const s of ['Log food', 'Scan', 'Nothing logged yet', '3,802', '2,618', '166 g left', '376 g left', '50 g left', 'Week 3 of 8', 'Variant: A', 'Variant: B', 'Feed', 'Workout options', 'Offline. Changes are saved on this phone.', 'Could not save. We will try again.', 'Choose your programme', 'Weekly check-in due in 5 days.']) {
      expect(t).toContain(s);
    }
  });
});

describe('kit gallery sample numbers', () => {
  test('the sample day is plain arithmetic: macros at 4, 4 and 9 kcal per gram add up to the targets and to the remaining figure drawn', () => {
    expect(228 * 4 + 547 * 4 + 78 * 9).toBe(3802);
    expect(62 * 4 + 171 * 4 + 28 * 9).toBe(1184);
    expect(3802 - 1184).toBe(2618);
    const t = textOf(render(<KitGallery />));
    expect(t).toContain('2,618');
  });
});

describe('PreviewApp structure', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../PreviewApp.js'), 'utf8');
  test('five tabs from the registry names, Community registered on the root stack above the tabs', () => {
    expect(src).toMatch(/TAB_NAMES\.map\(\(n\) => <Tabs\.Screen/);
    expect(src).toMatch(/<Root\.Screen name="Tabs"/);
    expect(src).toMatch(/<Root\.Screen name="Community"/);
    expect(src).not.toMatch(/Tabs\.Screen name="Community"/);
  });
  test('the entry file is separate from the app entry', () => {
    expect(fs.readFileSync(path.resolve(__dirname, '../../../index.preview.js'), 'utf8')).toMatch(/registerRootComponent\(PreviewApp\)/);
  });
});
