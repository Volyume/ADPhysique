/**
 * Screen mount harness: "Community navigation and profile screens mount".
 *
 * One group of the former single src/__tests__/screen-mount.test.js, split
 * out (LOC-397, roadmap P0-2) so each group runs in its own Jest module
 * registry and in parallel, and a failure in one group cannot empty the
 * screens of the next. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js; its header says what this harness
 * catches and what it does not. The screens this group mounts are loaded
 * below at module scope, outside the per-test budget
 * (src/__tests__/mountGuards.js says why). The tests are moved verbatim.
 */
const {
  useAppStore,
  mountScreen,
  unmountTree,
  bashTappables,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'CommunityActivityScreen',
  'CommunityDimensionScreen',
  'CommunityEditProfileScreen',
  'CommunityHubScreen',
  'CommunityJoinScreen',
  'CommunityModerationScreen',
  'CommunityPrivacyScreen',
  'CommunityProfileScreen',
  'CommunityRulesScreen',
  'CommunitySearchScreen',
]);

// ─── Community (social-discovery lane, navigation + profile surfaces) ─────
// `docs/social-discovery-2026-09-06/30-BLUEPRINT.md` section 10: screen-mount
// covers every new Community screen. This block is the ten screens of the
// navigation/profile lane; the block above is the programme/compose lane.
// Each is pushed into HomeStack with its own params, so they are mounted
// here rather than added to SCREENS_TO_SWEEP (which mounts param-less tab
// roots). Every Community read goes through the mocked Supabase client and
// therefore FAILS, which is the point: each screen must render its calm
// not-available state rather than throw.
describe('Community navigation and profile screens mount', () => {
  const NAV_CASES = [
    ['CommunityHubScreen', {}],
    ['CommunityHubScreen', { legacyPartnerCode: 'ABCD12' }],
    ['CommunityJoinScreen', {}],
    ['CommunityEditProfileScreen', {}],
    ['CommunityProfileScreen', { handle: 'rowan_lifts' }],
    ['CommunityProfileScreen', { h: 'rowan_lifts' }],
    ['CommunitySearchScreen', {}],
    ['CommunitySearchScreen', { q: 'rowan', tab: 'programmes' }],
    ['CommunityActivityScreen', {}],
    ['CommunityDimensionScreen', { kind: 'style', key: 'kettlebell', label: 'Kettlebell lifters' }],
    ['CommunityRulesScreen', {}],
    ['CommunityPrivacyScreen', {}],
    ['CommunityModerationScreen', {}],
  ];

  for (const [screenName, params] of NAV_CASES) {
    test(`${screenName} mounts with ${JSON.stringify(params)} without throwing`, async () => {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require(`../screens/${screenName}`).default;
      let tree = null;
      try {
        const { tree: t, errors } = await mountScreen(Screen, {
          route: { params, name: screenName.replace('Screen', '') },
        });
        tree = t;
        expect(tree).not.toBeNull();
        expect(errors).toEqual([]);
      } finally {
        unmountTree(tree);
      }
    });
  }

  test('every Community navigation screen survives a tap on everything it renders', async () => {
    for (const [screenName, params] of NAV_CASES) {
      useAppStore.setState(STATE_VARIANTS[0].state);
      const Screen = require(`../screens/${screenName}`).default;
      let tree = null;
      try {
        const { tree: t } = await mountScreen(Screen, {
          route: { params, name: screenName.replace('Screen', '') },
        });
        tree = t;
        // eslint-disable-next-line no-await-in-loop
        const { failures } = await bashTappables(tree);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        expect({ screenName, real }).toEqual({ screenName, real: [] });
      } finally {
        unmountTree(tree);
      }
    }
  });
});
