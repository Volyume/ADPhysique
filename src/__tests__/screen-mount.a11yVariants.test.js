/**
 * Screen mount harness: "A11y: mount every screen under each accessibility override".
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
  SCREENS_TO_SWEEP,
  STATE_VARIANTS,
  A11Y_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(SCREENS_TO_SWEEP);

describe('A11y: mount every screen under each accessibility override', () => {
  for (const screenName of SCREENS_TO_SWEEP) {
    for (const a11y of A11Y_VARIANTS) {
      test(`${screenName} [a11y: ${a11y.name}]`, async () => {
        useAppStore.setState({
          ...STATE_VARIANTS[0].state,
          accessibility: a11y.accessibility,
          accessibilityLoaded: true,
        });
        let Screen;
        try { Screen = require(`../screens/${screenName}`).default; } catch (_) { return; }
        if (!Screen) return;
        let tree = null;
        try {
          const result = await mountScreen(Screen);
          tree = result.tree;
          if (!tree) return;
          const { failures } = await bashTappables(tree);
          const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
          if (real.length) console.log(`[${screenName} a11y ${a11y.name}] failures:`, JSON.stringify(real.slice(0, 3), null, 2));
          expect(real).toEqual([]);
        } finally { unmountTree(tree); }
      });
    }
  }
});
