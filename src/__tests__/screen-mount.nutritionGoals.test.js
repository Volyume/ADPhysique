/**
 * Screen mount harness: "NutritionTargets: every userProfile.goal value".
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
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['NutritionTargetsScreen']);

// ─── NutritionTargets: realistic userProfile.goal values ────────────────
//
// Every goal the app can produce, including legacy / weird values. The
// screen has a `VALID_GOALS` list, anything outside should not crash.

describe('NutritionTargets: every userProfile.goal value', () => {
  const goalValues = [
    'lean_gain', 'build', 'maintain', 'recomp', 'mild_cut', 'aggressive_cut',
    null, undefined, '', 'unknown_value', 'cut', 'bulk',
    123, true, { wrong: 'shape' }, ['array'],
  ];
  for (const goal of goalValues) {
    test(`renders with goal=${JSON.stringify(goal)}`, async () => {
      useAppStore.setState({
        ...STATE_VARIANTS[0].state,
        userProfile: { firstName: 'T', goal, units: 'metric' },
      });
      const Screen = require('../screens/NutritionTargetsScreen').default;
      let tree = null;
      try {
        const { tree: t, errors } = await mountScreen(Screen);
        tree = t;
        expect(tree).not.toBeNull();
        expect(errors).toEqual([]);
      } finally { unmountTree(tree); }
    });
  }
});
