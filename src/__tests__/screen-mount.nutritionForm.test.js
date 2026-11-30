/**
 * Screen mount harness: "NutritionTargets: fill form then tap Calculate".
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
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  bashTappables,
  collectTextInputs,
  STATE_VARIANTS,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['NutritionTargetsScreen']);

// ─── Form workflow: fill inputs, tap calculate ──────────────────────────

describe('NutritionTargets: fill form then tap Calculate', () => {
  test('happy path fill + calculate does not crash', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/NutritionTargetsScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const inputs = collectTextInputs(tree);
      // Fill any input that asks for a number with realistic values.
      // The screen has age, height ft, height in, weight, body fat.
      const fillValues = ['28', '5', '10', '82', '15'];
      for (let i = 0; i < inputs.length && i < fillValues.length; i++) {
        await TestRenderer.act(async () => {
          inputs[i].props.onChangeText?.(fillValues[i]);
          await Promise.resolve();
        });
      }
      // Now tap every button, the Calculate button is among them.
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });

  test('bogus form input + tap Calculate does not crash', async () => {
    useAppStore.setState(STATE_VARIANTS[0].state);
    const Screen = require('../screens/NutritionTargetsScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const inputs = collectTextInputs(tree);
      // Pump nonsense into every input.
      for (const inp of inputs) {
        for (const v of ['', '0', '-1', '99999', 'NaN', 'undefined', '.5']) {
          await TestRenderer.act(async () => {
            inp.props.onChangeText?.(v);
            await Promise.resolve();
          });
        }
      }
      const { failures } = await bashTappables(tree);
      const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
      expect(real).toEqual([]);
    } finally { unmountTree(tree); }
  });
});
