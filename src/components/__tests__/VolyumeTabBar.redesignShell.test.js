/**
 * VolyumeTabBar in the redesign shell (LOC-742 Step 3, decision D232, with the
 * one redesign flag ON). The flag-off bar is pinned by miniBarTabBar.test.js and
 * tabBarGeometry.guard.test.js, which stay unedited.
 *
 * Pins, against the real component:
 *   - the bar draws five cells, Today, Train, Nutrition, Progress, Coach, in
 *     that order, and no cell for Community even though it is a registered
 *     route (Community opens from Today's people icon and a Coach row);
 *   - the focused tab is the one selected, with an amber marker over it and no
 *     marker anywhere else; while Community is the focused route nothing is
 *     selected and nothing is marked;
 *   - the active label is ink at weight 600 (the design's `tabActive` role) and
 *     the others weight 500 (`tab`), so colour is never the only cue; both cap at
 *     the tab-and-numeral text size (fontScaleCaps.numeral, 1.15) so five labels
 *     fit at the largest system text;
 *   - the only dot on the bar is Coach's new-update dot, and it shows only when
 *     there is something new, never at zero (S14); Community's dot moved to
 *     Today's icon, so the bar never draws one for it;
 *   - the active-session mini-bar still docks above the bar, and the whole band
 *     still hides while ActiveWorkout is focused.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../lib/redesign', () => ({ REDESIGN_ENABLED: true }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  getFocusedRouteNameFromRoute: (route) => route?.state?.routes?.[route.state.index]?.name,
}));

jest.mock('../../lib/coachingPauseState', () => ({ readCoachingPauseSafety: jest.fn() }));

import useAppStore from '../../store/useAppStore';
import { readCoachingPauseSafety } from '../../lib/coachingPauseState';
import VolyumeTabBar from '../VolyumeTabBar';
import { fontScaleCaps, redesignTokens } from '../../styles/theme';
import { getShellTabs } from '../../navigation/shellTabs';

const shell = getShellTabs(true);
const routes = shell.map((t) => ({ key: `${t.name}-1`, name: t.name }));
const descriptors = Object.fromEntries(shell.map((t) => [`${t.name}-1`, {
  options: { title: t.title, tabBarIcon: () => null },
}]));

function setStore(overrides = {}) {
  const state = {
    activeWorkout: null, workoutExercises: [], currentExerciseIndex: 0,
    accessibility: { reduceMotion: true }, hasUnseenCoachChange: false, community: { unseen: false },
    ...overrides,
  };
  useAppStore.mockImplementation((sel) => sel(state));
}
const makeNav = () => ({ emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() });
const render = (index, nav = makeNav(), rs = routes) => create(
  <VolyumeTabBar state={{ index, routes: rs }} descriptors={descriptors} navigation={nav} />,
);
const tabNodes = (tree) => tree.root.findAll((n) => n.type === 'Pressable' && n.props?.accessibilityRole === 'tab');
const labelOf = (node) => node.props.accessibilityLabel;
const markers = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props?.pointerEvents === 'none'
  && JSON.stringify(n.props.style || {}).includes('"height":3'));

describe('VolyumeTabBar, redesign shell', () => {
  test('draws exactly five cells in order, and none for Community', () => {
    setStore();
    const tabs = tabNodes(render(0));
    expect(tabs.map(labelOf)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);
    expect(tabs.map(labelOf)).not.toContain('Community');
  });

  test('the focused tab is selected and carries the one marker', () => {
    setStore();
    const tree = render(3); // Progress
    const tabs = tabNodes(tree);
    expect(tabs.map((t) => !!t.props.accessibilityState?.selected)).toEqual([false, false, false, true, false]);
    expect(markers(tree)).toHaveLength(1);
  });

  test('while Community (off the bar) is focused nothing is selected and nothing is marked', () => {
    setStore();
    const tree = render(5); // CommunityTab, the last registered route
    expect(tabNodes(tree).some((t) => t.props.accessibilityState?.selected)).toBe(false);
    expect(markers(tree)).toHaveLength(0);
  });

  test('a press navigates by route name and emits tabPress like the stock bar', () => {
    setStore();
    const nav = makeNav();
    tabNodes(render(0, nav))[4].props.onPress(); // Coach
    expect(nav.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'ProfileTab-1', canPreventDefault: true });
    expect(nav.navigate).toHaveBeenCalledWith('ProfileTab', undefined);
  });

  // LOC-882 (R244, ruling 17 Dec): the five labels stay on ONE row, capped at the tab-and-numeral
  // size (1.15x) as the approved kit draws them; the LOC-1024 two-row wrap is reverted.
  // Lead ruling (large-text audit L-018): the labels now follow the phone's text size to the chrome cap (1.3x), not 1.15x,
  // so they are not stuck at 11 sp at 200% text; still one row, and the bar's minHeight grows with them.
  test('labels are capped at 1.3x and the bar never wraps to a second row', () => {
    setStore();
    const texts = render(0).root.findAll((n) => n.props?.maxFontSizeMultiplier !== undefined && typeof n.props.children === 'string');
    expect(texts.length).toBeGreaterThanOrEqual(5);
    for (const t of texts) expect(t.props.maxFontSizeMultiplier).toBe(fontScaleCaps.chrome);
    expect(fontScaleCaps.chrome).toBe(1.3);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'VolyumeTabBar.js'), 'utf8');
    expect(src).not.toMatch(/cellsPerRow|flexWrap|TAB_REFLOW/);
  });

  test('the active label is ink at weight 600 and the others are muted at 500, from the design roles', () => {
    setStore();
    const tree = render(1); // Train
    const labels = ['Today', 'Train', 'Nutrition', 'Progress', 'Coach'].map((name) => tree.root.find(
      (n) => n.props?.maxFontSizeMultiplier !== undefined && n.props.children === name,
    ));
    const flat = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
    labels.forEach((node, i) => {
      const style = flat(node);
      const role = i === 1 ? redesignTokens.text.tabActive : redesignTokens.text.tab;
      expect(style.fontFamily).toBe(role.fontFamily);
      expect(style.fontSize).toBe(11);
      expect(node.props.maxFontSizeMultiplier).toBe(fontScaleCaps.chrome);
      expect(style.color).toBe(i === 1 ? redesignTokens.color.ink : redesignTokens.color.muted);
    });
    expect(redesignTokens.text.tabActive.fontFamily).not.toBe(redesignTokens.text.tab.fontFamily);
  });

  test('the Coach dot shows only when there is something new; Community never draws one on the bar', () => {
    setStore({ hasUnseenCoachChange: false, community: { unseen: true } });
    let tabs = tabNodes(render(0));
    expect(tabs.map(labelOf)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']); // nothing new on the bar
    setStore({ hasUnseenCoachChange: true, community: { unseen: true } });
    tabs = tabNodes(render(0));
    expect(tabs.map(labelOf)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach, new coaching update']);
  });

  // Q-5 (usability round one, 2026-12-20): the Coach dot's only source is the weekly coaching review, so it is quiet
  // while a pause is in effect and relights when the pause stands down (the same answer every other surface reads).
  describe('Coach dot while coaching is paused', () => {
    const PAUSED = { coachingPausedAt: '2026-12-10T09:00:00.000Z', goalPhase: 'maintenance' };
    const coachLabel = (tree) => labelOf(tabNodes(tree)[4]);
    const renderSettled = async () => {
      let tree;
      await act(async () => { tree = render(0); });
      return tree;
    };

    test('paused and safe: the dot is quiet even with an unseen review', async () => {
      readCoachingPauseSafety.mockResolvedValue({ edFlag: null, weeklyTrendPct: 0 });
      setStore({ hasUnseenCoachChange: true, userProfile: PAUSED, user: { id: 'u1' } });
      expect(coachLabel(await renderSettled())).toBe('Coach');
    });

    test('a pause that stands down (open flag) relights the dot', async () => {
      readCoachingPauseSafety.mockResolvedValue({ edFlag: { id: 'f1' }, weeklyTrendPct: 0 });
      setStore({ hasUnseenCoachChange: true, userProfile: PAUSED, user: { id: 'u1' } });
      expect(coachLabel(await renderSettled())).toBe('Coach, new coaching update');
    });

    test('not paused: the dot is lit by an unseen review, and quiet with none', async () => {
      setStore({ hasUnseenCoachChange: true, userProfile: { coachingPausedAt: null } });
      expect(coachLabel(await renderSettled())).toBe('Coach, new coaching update');
      setStore({ hasUnseenCoachChange: false, userProfile: { coachingPausedAt: null } });
      expect(coachLabel(await renderSettled())).toBe('Coach');
    });
  });

  test('mid-session the mini-bar still docks above the bar, and the band hides on ActiveWorkout', () => {
    setStore({
      activeWorkout: { id: 'w1', name: 'Push Day' },
      workoutExercises: [{ exercise: { name: 'Bench Press' }, routineExercise: { recommendedSets: 4 }, sets: [{ id: 's1' }] }],
    });
    const tree = render(2);
    const json = JSON.stringify(tree.toJSON());
    expect(json).toContain('Bench Press');
    expect(json.indexOf('Bench Press')).toBeLessThan(json.indexOf('Nutrition'));
    expect(tabNodes(tree)).toHaveLength(5);
    const onSession = [
      { key: 'HomeTab-1', name: 'HomeTab', state: { index: 1, routes: [{ name: 'Home' }, { name: 'ActiveWorkout' }] } },
      ...routes.slice(1),
    ];
    expect(render(0, makeNav(), onSession).toJSON()).toBeNull();
  });
  // F-244 (LOC-868): the Year of lifts / recap story is a full-screen deck with its
  // own close control; the tab bar used to show underneath it.
  test.each(['YearOfLifts', 'RecapStory'])('the bar hides while the %s story is focused, and shows on the screen under it', (story) => {
    setStore();
    const on = (top) => [
      { key: 'HomeTab-1', name: 'HomeTab', state: { index: 1, routes: [{ name: 'Home' }, { name: top }] } },
      ...routes.slice(1),
    ];
    expect(render(0, makeNav(), on(story)).toJSON()).toBeNull();
    expect(render(0, makeNav(), on('Home')).toJSON()).not.toBeNull();
  });
});
