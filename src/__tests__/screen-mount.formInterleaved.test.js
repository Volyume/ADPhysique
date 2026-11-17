/**
 * Screen mount harness: "Form-driven screens: interleaved input + tap × 3 cycles".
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
  interleavedFormBash,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'BodyMetricsScreen',
  'CoachingRemindersScreen',
  'ImportScreen',
  'ManualBuilderScreen',
  'NotificationSettingsScreen',
  'NutritionTargetsScreen',
  'WeeklyCheckInScreen',
]);

describe('Form-driven screens: interleaved input + tap × 3 cycles', () => {
  const FORM_SCREENS = [
    'NutritionTargetsScreen',
    'WeeklyCheckInScreen',
    'BodyMetricsScreen',
    'ImportScreen',
    'NotificationSettingsScreen',
    'CoachingRemindersScreen',
    'ManualBuilderScreen',
  ];
  for (const screenName of FORM_SCREENS) {
    test(`${screenName}: 3 cycles of fill-and-tap`, async () => {
      useAppStore.setState(STATE_VARIANTS[0].state);
      let Screen;
      try { Screen = require(`../screens/${screenName}`).default; } catch (_) { return; }
      if (!Screen) return;
      let tree = null;
      try {
        const result = await mountScreen(Screen);
        tree = result.tree;
        if (!tree) return;
        const failures = await interleavedFormBash(tree, 3);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        if (real.length) console.log(`[${screenName} form] failures:`, JSON.stringify(real.slice(0, 5), null, 2));
        expect(real).toEqual([]);
      } finally { unmountTree(tree); }
    });
  }
});
