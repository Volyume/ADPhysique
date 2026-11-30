/**
 * Screen mount harness: "Community screens mount with their route params".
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

preloadScreens(['CommunityComposeScreen', 'CommunityPostScreen']);

// ─── Community (social-discovery lane, screens 5-8) ──
// `docs/social-discovery-2026-09-06/30-BLUEPRINT.md` section 10: screen-mount
// covers every new Community screen. These take route params and are pushed
// into HomeStack, so they are mounted here rather than added to
// SCREENS_TO_SWEEP (which mounts param-less tab roots). Every Community read
// goes through the mocked Supabase client and therefore FAILS, which is the
// point: each screen must render its calm not-available state rather than
// throw. Programme surfaces were removed entirely
// (`docs/community-product-audit-2026-09-07/40-GAP-CLOSURE.md` §2).
describe('Community screens mount with their route params', () => {
  const CASES = [
    ['CommunityComposeScreen', { kind: 'session', workoutId: 'w1' }],
    ['CommunityPostScreen', { id: 'post-1' }],
  ];

  for (const [screenName, params] of CASES) {
    test(`${screenName} mounts and renders without throwing`, async () => {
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

  test('every Community screen survives a tap on everything it renders', async () => {
    for (const [screenName, params] of CASES) {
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
