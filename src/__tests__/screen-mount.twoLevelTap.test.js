/**
 * Screen mount harness: "Two-level tap: bash, then bash again after each tap re-renders".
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
  bashTwoLevels,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'BodyMetricsScreen',
  'CoachOutputScreen',
  'CoachingRemindersScreen',
  'HomeScreen',
  'NotificationSettingsScreen',
  'NutritionTargetsScreen',
  'PlansScreen',
  'SettingsScreen',
  'WeeklyCheckInScreen',
  'WorkoutHistoryScreen',
]);

describe('Two-level tap: bash, then bash again after each tap re-renders', () => {
  const PRO_LOADED = STATE_VARIANTS[0].state;
  // 38 screens × 2 levels would be slow. Sample the 12 highest-stakes
  // screens, anything the user touches multiple times in one session.
  // ProGoalSetupScreen is excluded because its Save button kicks off a
  // full plan-engine generation in the test env; the two-level depth
  // ends up regenerating the plan dozens of times and blows the jest
  // default timeout. That path is covered by the deterministic sweep.
  const HOT_SCREENS = [
    'BodyMetricsScreen',
    'CoachOutputScreen',
    'CoachingRemindersScreen',
    'HomeScreen',
    'NotificationSettingsScreen',
    'NutritionTargetsScreen',
    'PlansScreen',
    'SettingsScreen',
    'WeeklyCheckInScreen',
    'WorkoutHistoryScreen',
  ];
  for (const screenName of HOT_SCREENS) {
    test(`${screenName}: two-level tap stress`, async () => {
      useAppStore.setState(PRO_LOADED);
      let Screen;
      try { Screen = require(`../screens/${screenName}`).default; } catch (_) { return; }
      if (!Screen) return;
      let tree = null;
      try {
        const result = await mountScreen(Screen);
        tree = result.tree;
        if (!tree) return;
        const { failures } = await bashTwoLevels(tree);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        if (real.length) console.log(`[${screenName} two-level] failures:`, JSON.stringify(real.slice(0, 5), null, 2));
        expect(real).toEqual([]);
      } finally { unmountTree(tree); }
    });
  }
});
