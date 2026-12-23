/**
 * D221 / build spec 2.1 and 2.5: Community is a bottom tab (the sixth, until D231
 * removed the Progress tab: it is the fifth and last now).
 *
 * REWRITTEN under D232 (LOC-742 Step 3, docs/ux-world-class-audit-2026-07-09/
 * DECISIONS-2026-07-09.md): with the one redesign flag on, Community leaves the
 * bar (it stays a registered tab route, last, so every `CommunityTab` link,
 * notification and jump keeps working) and opens from Today's people icon and a
 * Coach row. The flag-off tests are D231's, unchanged in meaning; the tab set is
 * read from navigation/shellTabs.js, which the navigator renders from.
 *
 * Pins, from source: every Community* screen except the two deliberate
 * HomeStack duplicates (CommunityCompose, CommunityPost) is registered in
 * CommunityStack; HomeTab stays the initial tab; no Community deep link or
 * notification route names HomeTab; the tab bar and navigator carry the
 * tabs; the tab-bar dot reads only the `community.unseen` slice, and the
 * unseen module never reads the ED flag or the tier.
 */
const { expandSharedScreens } = require('../navigation/expandSharedScreens');
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf8');
const NAV = expandSharedScreens(read('src/navigation/RootNavigator.js'));

function fnBody(name) {
  const start = NAV.indexOf(`function ${name}(`);
  const next = NAV.indexOf('\nfunction ', start + 1);
  return NAV.slice(start, next === -1 ? NAV.length : next);
}
const screensIn = (body) =>
  [...body.matchAll(/<Stack\.Screen\s+name="([A-Za-z0-9]+)"/g)].map((m) => m[1]);

const DUPLICATES = ['CommunityCompose', 'CommunityPost'];

describe('CommunityStack registration', () => {
  const community = screensIn(fnBody('CommunityStack'));
  const home = screensIn(fnBody('HomeStack'));
  const lazyCommunity = [...NAV.matchAll(/^const (Community[A-Za-z]+)Screen = lazyScreen/gm)].map((m) => m[1]);

  test('every Community* screen is registered in CommunityStack, the hub first', () => {
    expect(lazyCommunity.length).toBeGreaterThan(20);
    for (const name of lazyCommunity) {
      expect(community).toContain(name === 'CommunityHub' ? 'Community' : name);
    }
    expect(fnBody('CommunityStack')).toMatch(/initialRouteName="Community"/);
  });

  test('HomeStack keeps only the two compose-in-stack duplicates', () => {
    expect(home.filter((n) => n.startsWith('Community')).sort()).toEqual([...DUPLICATES].sort());
    expect(home).not.toContain('Community');
  });

  // RE-POINTED (D231, batch 4): the Progress tab is gone and Coach comes before
  // Community: Today, Train, Nutrition, Coach, Community. D232: that is the flag-off shell.
  test('flag off: the tab is registered right after Coach, last of five, on the bar, Today stays initial', () => {
    const { getShellTabs } = require('../navigation/shellTabs');
    const tabs = getShellTabs(false);
    expect(tabs.map((t) => t.name)).toEqual(['HomeTab', 'PlansTab', 'DiaryTab', 'ProfileTab', 'CommunityTab']);
    expect(tabs[4]).toMatchObject({ name: 'CommunityTab', title: 'Community', stack: 'CommunityStack', inBar: true });
    expect(tabs[3]).toMatchObject({ name: 'ProfileTab', title: 'Coach', stack: 'ProfileStack' });
    expect(NAV).toMatch(/getShellTabs\(REDESIGN_ENABLED\)\.map\(/);
    expect(NAV).toMatch(/postSetupLanding \|\| 'HomeTab'/);
    // LOC-975 (D1): the tab's glyph is the kit's `community`, named in shellTabs.js (no focused/outline pair).
    expect(tabs[4].icon).toBe('community');
  });

  test('flag on (D232): Community is still a registered tab, last, but not on the bar; Today and Coach open it', () => {
    const { getShellTabs, getBarTabNames, getHiddenTabNames } = require('../navigation/shellTabs');
    const tabs = getShellTabs(true);
    expect(tabs[tabs.length - 1]).toMatchObject({ name: 'CommunityTab', stack: 'CommunityStack', inBar: false });
    expect(getBarTabNames(true)).not.toContain('CommunityTab');
    expect(getHiddenTabNames(true)).toEqual(['CommunityTab']);
    // Back from a tab the bar does not draw returns to where the person came from.
    expect(NAV).toMatch(/backBehavior=\{REDESIGN_ENABLED \? 'history' : 'firstRoute'\}/);
    // The tab bar draws only the shell's bar tabs.
    const bar = read('src/components/VolyumeTabBar.js');
    expect(bar).toMatch(/getShellTabs\(true\)\.filter\(\(tab\) => !tab\.inBar\)/);
    expect(bar).toMatch(/REDESIGN_ENABLED\s*\?\s*state\.routes\.filter\(\(r\) => !HIDDEN_ROUTES\.has\(r\.name\)\)/);
  });

  // lead ruling 2026-12-23: Back on a bar tab's root goes to Today, Back on Today leaves the app, and Back from
  // Community still returns to the tab it was opened from. Run through the real tab router, not a copy of it.
  test('flag on: tab history is trimmed so Back goes to Today, and Community returns to its opener', () => {
    const { TabRouter } = require('@react-navigation/routers');
    const { getShellTabs, trimTabHistory } = require('../navigation/shellTabs');
    const router = TabRouter({ initialRouteName: 'HomeTab', backBehavior: 'history' });
    const options = { routeNames: getShellTabs(true).map((t) => t.name), routeParamList: {}, routeGetIdList: {} };
    const settle = (state) => {
      const history = trimTabHistory(state);
      return history ? { ...state, history } : state;
    };
    const go = (state, name) => settle(router.getStateForAction(state, { type: 'NAVIGATE', payload: { name } }, options));
    const back = (state) => {
      const next = router.getStateForAction(state, { type: 'GO_BACK' }, options);
      return next && settle(next);
    };
    const on = (state) => state.routes[state.index].name;

    let s = router.getInitialState(options);
    for (const name of ['PlansTab', 'DiaryTab', 'ProgressTab']) s = go(s, name);
    s = back(s);
    expect(on(s)).toBe('HomeTab');
    expect(back(s)).toBeNull();

    s = go(go(s, 'ProfileTab'), 'CommunityTab');
    s = back(s);
    expect(on(s)).toBe('ProfileTab');
    s = back(s);
    expect(on(s)).toBe('HomeTab');
    expect(back(s)).toBeNull();

    s = back(go(s, 'CommunityTab'));
    expect(on(s)).toBe('HomeTab');
    expect(NAV).toMatch(/const history = tabState && trimTabHistory\(tabState\);/);
    // Read after the focused stack has taken its new screen: writing the listener event state back dropped
    // that screen, so Back from a cross-tab open (returnToTab) went to Today.
    expect(NAV).toMatch(/setTimeout\(\(\) => \{\s*const tabState = navigation\.getState\?\.\(\);/);
  });

  test('the Community tab re-tap pops to the hub (NAV-5 listener)', () => {
    const body = fnBody('CommunityStack');
    expect(body).toMatch(/addListener\('tabPress'/);
    expect(body.indexOf('isFocused()')).toBeLessThan(body.indexOf('popToTop'));
  });
});

describe('no Community link or notification route names HomeTab', () => {
  test('deep links', () => {
    const linking = NAV.slice(NAV.indexOf('const linking = {'));
    const homeBlock = linking.slice(linking.indexOf('HomeTab: {'), linking.indexOf('CommunityTab: {'));
    expect(homeBlock).not.toMatch(/^\s*Community\w*: '/m);
    const communityBlock = linking.slice(linking.indexOf('CommunityTab: {'), linking.indexOf('DiaryTab: {'));
    for (const [screen, p] of [['Community', 'community'], ['CommunityProfile', 'u'], ['CommunityPost', 's'],
      ['CommunityConversation', 'm'], ['CommunityGroup', 'g']]) {
      expect(communityBlock).toMatch(new RegExp(`${screen}: '${p}'`));
    }
  });

  test('notification routes', () => {
    const src = read('src/lib/notifications/notificationRoute.js');
    expect(src).not.toMatch(/tab: 'HomeTab', screen: 'Community/);
    expect(src).not.toMatch(/tab: 'HomeTab',\s*\n\s*screen: 'Community/);
    const { routeForNotificationType } = require('../lib/notifications/notificationRoute');
    for (const type of ['community_follow', 'community_activity', 'community_message',
      'partner_cheer', 'partner_streak', 'partner_joined']) {
      expect(routeForNotificationType(type, {}).tab).toBe('CommunityTab');
    }
  });
});

describe('tab bar and unseen dot', () => {
  const BAR = read('src/components/VolyumeTabBar.js');
  const UNSEEN = read('src/lib/community/unseen.js');

  test('the bar reads community.unseen and labels the dot', () => {
    expect(BAR).toMatch(/s\.community\?\.unseen/);
    expect(BAR).toMatch(/route\.name === 'CommunityTab'/);
    expect(BAR).toMatch(/, something new`/);
  });

  test('the unseen module never reads the ED flag or the tier', () => {
    const code = UNSEEN.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/edFlag|ed_flag|edPattern|wellbeing|tier|proGate|calm/i);
  });
});
