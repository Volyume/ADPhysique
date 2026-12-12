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
  requireScreen,
  unmountTree,
  STATE_VARIANTS,
  bashTwoLevels,
  createCommitCounter,
  hangBackstopMs,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens([
  'BodyMetricsScreen',
  'CoachOutputScreen',
  'HomeScreen',
  'NotificationSettingsScreen',
  'NutritionTargetsScreen',
  'PlansScreen',
  'SettingsScreen',
  'WeeklyCheckInScreen',
  'WorkoutHistoryScreen',
]);

// LOC-397 and LOC-426, the lead's rulings of 16 and 17 Nov 2026: these two
// screens' two-level tests carry a processor-time budget of their own, set
// from its measurement; every other screen keeps the 15 s budget. Cause:
// React development-build render work across every first-level tap followed
// by every second-level tap, on one mounted screen; no loop. On the baseline
// both passed in 10 ms only because an earlier timeout had left every mount
// empty.
// Measured processor time (process.cpuUsage, Node 22) in each run that
// measured it on the shared server, 16 and 17 Nov 2026, at loads from 11 to
// 34 on 6 cores; the highest, in brackets, sets the budget (wall time of that
// run beside it):
//   CoachingRemindersScreen  12.7, 13.3, 14.0, 14.0 s  [14.0 s, wall 56.9 s]
//     (LOC-1027, F-039: that screen is now the Reminders screen, NotificationSettingsScreen, which holds its
//     content; the budget moved with it and is re-measured below)
//   NutritionTargetsScreen   12.2, 14.8, 12.4, 13.6 s  [14.8 s, wall 31.8 s]
// Processor budget: the highest measured figure times 1.5 at most, rounded
// down to the half second. The Jest timer is only a hang backstop: the processor
// budget times the worst wall-to-processor ratio measured on that server
// (hangBackstopMs, src/__tests__/mountGuards.js).
// Measured commits (React.Profiler around the screen): CoachingRemindersScreen
// 600 over 650 taps (0.92 per tap), NutritionTargetsScreen 309 over 353 taps
// (0.88 per tap); 2 on mount, at most 2 in one tap.
// Commit bound: twice the measured average, rounded up to a whole number per
// tap, plus 20 for the mount and the first taps' bursts. A loop multiplies
// commits per tap; seed-to-seed variation in the measurements stays well
// inside a factor of two.
const TWO_LEVEL_HEAVY = {
  NotificationSettingsScreen: { cpuBudgetMs: 21_000, commitsPerTap: 2, mountCommits: 20 },
  NutritionTargetsScreen: { cpuBudgetMs: 22_000, commitsPerTap: 2, mountCommits: 20 },
};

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
      const Screen = requireScreen(screenName);
      let tree = null;
      try {
        const heavy = TWO_LEVEL_HEAVY[screenName];
        const commitCounter = heavy
          ? createCommitCounter({ label: `${screenName}, two-level tap stress`, perTap: heavy.commitsPerTap, mountAllowance: heavy.mountCommits, cpuBudgetMs: heavy.cpuBudgetMs })
          : null;
        const result = await mountScreen(Screen, {}, { commitCounter });
        tree = result.tree;
        const { failures } = await bashTwoLevels(tree, commitCounter);
        const real = failures.filter(f => !/getState|dispatch|navigation\.navigate|getParent/i.test(f.error));
        if (real.length) console.log(`[${screenName} two-level] failures:`, JSON.stringify(real.slice(0, 5), null, 2));
        if (commitCounter) commitCounter.logCost();
        expect(real).toEqual([]);
        if (commitCounter) {
          expect(commitCounter.commits).toBeLessThanOrEqual(commitCounter.bound());
          expect(commitCounter.cpuMs()).toBeLessThanOrEqual(commitCounter.cpuBudgetMs);
        }
      } finally { unmountTree(tree); }
    }, TWO_LEVEL_HEAVY[screenName] ? hangBackstopMs(TWO_LEVEL_HEAVY[screenName].cpuBudgetMs) : undefined);
  }
});
