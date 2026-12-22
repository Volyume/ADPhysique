/**
 * The D3 measure for taking Community off the tab bar (LOC-742 Step 3, owner
 * ruling D3 of 2026-11-30: "measure Community opens with the existing growth
 * telemetry"; decisions register D232).
 *
 * The owner chose Community off the bar knowing it will probably lower opens
 * (stage 1 assessment, "the case against"), so the release must be able to
 * say by how much. No new event and no schema change is needed: every
 * navigation already reports `screen_viewed` with the screen opened and the
 * screen before it (route names only, src/lib/observability.js ->
 * telemetry/session.js noteScreen). An open of Community from its two new
 * doors is therefore
 *
 *     screen_viewed  where screen = 'Community'  and from_screen = 'Home'  (Today's people icon)
 *                                                  or  from_screen = 'You'   (Coach's row)
 *
 * and the same query on the live build (tab bar) gives the baseline. This
 * suite pins that the doors produce exactly those pairs, that the pair
 * survives the telemetry schema, and that nothing about it is private.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('the two doors open the Community ROOT through the cross-tab helper', () => {
  test("Today's people icon: navigateCrossTab(..., 'CommunityTab', 'Community'), and HomeScreen renders it only with the flag on", () => {
    const button = read('components/home/CommunityHeaderButton.js');
    // The door goes through openCommunityDoor, whose unlit path is the root.
    expect(button).toContain('openCommunityDoor(navigation, unseen)');
    expect(read('lib/community/communityDoor.js')).toContain("navigateCrossTab(navigation, 'CommunityTab', 'Community')");
    const home = read('screens/HomeScreen.js');
    expect(home).toContain('right={REDESIGN_ENABLED ? <CommunityHeaderButton navigation={navigation} /> : undefined}');
  });

  test("Coach's row: the same destination, through Step 8's COMMUNITY_TARGET", () => {
    expect(read('screens/YouScreen.js'))
      .toContain('navigateCrossTab(navigation, COMMUNITY_TARGET.tab, COMMUNITY_TARGET.screen)');
    const { COMMUNITY_TARGET } = require('../../lib/coachHomeCopy');
    expect(COMMUNITY_TARGET).toEqual({ tab: 'CommunityTab', screen: 'Community' });
  });

  test('both land on a screen that is the Community stack\'s root, named Community', () => {
    const nav = read('navigation/RootNavigator.js');
    const body = nav.slice(nav.indexOf('function CommunityStack('), nav.indexOf('\nfunction ', nav.indexOf('function CommunityStack(') + 1));
    expect(body).toMatch(/initialRouteName="Community"/);
    expect(body).toContain('<Stack.Screen name="Community" component={CommunityHubScreen}');
  });
});

describe('the measure reads from the existing screen_viewed event', () => {
  const { noteScreen, endSession } = require('../../lib/telemetry/session');
  const { EVENT_SCHEMAS } = require('../../lib/telemetry/schema');

  afterEach(() => { endSession(); });

  test('Today -> Community reports screen "Community" from "Home"', () => {
    noteScreen('Home', 1000);
    expect(noteScreen('Community', 5000)).toMatchObject({ screen: 'Community', from_screen: 'Home' });
  });

  test('Coach -> Community reports screen "Community" from "You"', () => {
    noteScreen('You', 1000);
    expect(noteScreen('Community', 5000)).toMatchObject({ screen: 'Community', from_screen: 'You' });
  });

  test('the route names are the real roots of Today and Coach', () => {
    const nav = read('navigation/RootNavigator.js');
    const stackBody = (name) => nav.slice(nav.indexOf(`function ${name}(`), nav.indexOf('\nfunction ', nav.indexOf(`function ${name}(`) + 1));
    expect(stackBody('HomeStack')).toMatch(/<Stack\.Screen name="Home" component=\{HomeScreen\}/);
    expect(stackBody('ProfileStack')).toMatch(/<Stack\.Screen name="You" component=\{YouScreen\}/);
  });

  test('neither route is private, so the pair is sent as named', () => {
    const { PRIVATE_ROUTES } = require('../../lib/telemetry/session');
    for (const route of ['Home', 'You', 'Community']) expect(PRIVATE_ROUTES).not.toContain(route);
  });

  test('screen_viewed carries screen and from_screen as route names already (no schema change)', () => {
    const ev = EVENT_SCHEMAS.find((e) => e.name === 'screen_viewed');
    expect(ev).toBeDefined();
    expect(Object.keys(ev.fields)).toEqual(expect.arrayContaining(['screen', 'from_screen']));
  });
});
