/**
 * Screen mount harness: "Community discovery screens mount with their route params".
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
  'CommunityFindPeopleScreen',
  'CommunityPeopleListScreen',
  'CommunityTrainingProfileScreen',
]);

// ─── APPENDED 2026-09-07 (discovery blueprint, screens lane) ─────────────
// `docs/social-discovery-2026-09-06/70-DISCOVERY-BLUEPRINT.md` sections 4,
// 6, 10: the three discovery screens this lane owns take route params
// (`CommunityPeopleListScreen` in particular is unusable without a
// `mode`), so they are mounted here rather than added to SCREENS_TO_SWEEP.
// Every Community read goes through the mocked Supabase client and
// therefore answers empty/null, which is the point: each screen must
// render its calm empty or not-joined state rather than throw.
describe('Community discovery screens mount with their route params', () => {
  const DISCOVERY_CASES = [
    ['CommunityFindPeopleScreen', {}],
    ['CommunityPeopleListScreen', { mode: 'like_me', label: 'Lifters like you' }],
    ['CommunityPeopleListScreen', { mode: 'programme', programmeId: 'prog-1', label: 'People on this programme' }],
    ['CommunityTrainingProfileScreen', {}],
  ];

  for (const [screenName, params] of DISCOVERY_CASES) {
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

  test('every discovery screen survives a tap on everything it renders', async () => {
    for (const [screenName, params] of DISCOVERY_CASES) {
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
        expect({ screenName, params, real }).toEqual({ screenName, params, real: [] });
      } finally {
        unmountTree(tree);
      }
    }
  });
});
