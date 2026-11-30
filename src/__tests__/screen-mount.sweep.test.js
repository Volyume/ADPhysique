/**
 * Screen mount harness: "All reachable screens, mount + bash every touchable + every text input".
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
  bashTextInputs,
  SCREENS_TO_SWEEP,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(SCREENS_TO_SWEEP);

describe('All reachable screens, mount + bash every touchable + every text input', () => {
  for (const screenName of SCREENS_TO_SWEEP) {
    for (const variant of STATE_VARIANTS) {
      test(`${screenName} [${variant.name}]`, async () => {
        useAppStore.setState(variant.state);
        let Screen;
        try {
          Screen = require(`../screens/${screenName}`).default;
        } catch (e) {
          throw new Error(`Import failed for ${screenName}: ${e.message}`);
        }
        if (!Screen) throw new Error(`No default export from ${screenName}`);
        let tree = null;
        try {
          const result = await mountScreen(Screen);
          tree = result.tree;
          if (!tree) return;
          const tapResult = await bashTappables(tree);
          const inputResult = await bashTextInputs(tree);
          // Filter out failures that are clearly the test harness's
          // mock boundary (navigator prop, missing context value).
          const realTapFailures = tapResult.failures.filter(f =>
            !/getState\b|dispatch\b|navigation\.navigate\b|getParent\b/i.test(f.error),
          );
          const realInputFailures = inputResult.failures.filter(f =>
            !/getState\b|dispatch\b|navigation\.navigate\b|getParent\b/i.test(f.error),
          );
          if (realTapFailures.length || realInputFailures.length) {
            console.log(
              `[${screenName} / ${variant.name}] taps=${tapResult.count} inputs=${inputResult.count}\n` +
              `  tap failures: ${JSON.stringify(realTapFailures, null, 2)}\n` +
              `  input failures: ${JSON.stringify(realInputFailures, null, 2)}`,
            );
          }
          expect(realTapFailures).toEqual([]);
          expect(realInputFailures).toEqual([]);
        } finally {
          unmountTree(tree);
        }
      });
    }
  }
});
