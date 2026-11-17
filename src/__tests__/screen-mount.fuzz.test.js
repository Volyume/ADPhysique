/**
 * Screen mount harness: "Fuzz: 20-tap chains across 10 seeds on every Pro screen".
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
  SCREENS_TO_SWEEP,
  STATE_VARIANTS,
  seedRand,
  fuzzTapChain,
  createCommitCounter,
  hangBackstopMs,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(SCREENS_TO_SWEEP);

// ─── Fuzz pass: 10 random tap chains per screen, each 20 taps deep ──────
//
// This is the "thousands of clicks" requested. 38 screens × 10 seeds × 20
// taps = ~7,600 simulated taps. Filters the same mock-boundary errors as
// the deterministic sweep above.


// LOC-397 and LOC-426, the lead's rulings of 16 and 17 Nov 2026:
// MealPlanScreen's fuzz test carries a processor-time budget of its own, set
// from its measurement; every other screen keeps the 15 s budget. Cause:
// React development-build render work across 10 chains of 20 taps on one
// mounted screen; no loop. On the baseline it passed in 3 ms only because an
// earlier timeout had left every mount empty.
// Measured processor time (process.cpuUsage, Node 22) in each of five runs on
// the shared server, 16 and 17 Nov 2026, at loads from 11 to 34 on 6 cores:
// 9.2, 9.0, 10.2, 9.6, 9.8 s. The highest, 10.2 s (wall 19.8 s in that run),
// sets the budget.
// Processor budget: the highest measured figure times 1.5 at most, rounded
// down to the half second. The Jest timer is only a hang backstop: the processor
// budget times the worst wall-to-processor ratio measured on that server
// (hangBackstopMs, src/__tests__/mountGuards.js).
// Measured commits (React.Profiler around the screen): 277 over 200 taps
// (1.39 per tap), 2 on mount, at most 2 in one tap.
// Commit bound: twice the measured average, rounded up to a whole number per
// tap, plus 20 for the mount and the first taps' bursts. A loop multiplies
// commits per tap; seed-to-seed variation in the measurements stays well
// inside a factor of two.
const FUZZ_HEAVY = {
  MealPlanScreen: { cpuBudgetMs: 15_000, commitsPerTap: 3, mountCommits: 20 },
};

describe('Fuzz: 20-tap chains across 10 seeds on every Pro screen', () => {
  const PRO_LOADED = STATE_VARIANTS[0].state;
  for (const screenName of SCREENS_TO_SWEEP) {
    test(`${screenName}: random 20-tap chains × 10 seeds`, async () => {
      useAppStore.setState(PRO_LOADED);
      let Screen;
      try { Screen = require(`../screens/${screenName}`).default; } catch (_) { return; }
      if (!Screen) return;
      let tree = null;
      try {
        const heavy = FUZZ_HEAVY[screenName];
        const commitCounter = heavy
          ? createCommitCounter({ label: `${screenName}, random 20-tap chains x 10 seeds`, perTap: heavy.commitsPerTap, mountAllowance: heavy.mountCommits, cpuBudgetMs: heavy.cpuBudgetMs })
          : null;
        const result = await mountScreen(Screen, {}, { commitCounter });
        tree = result.tree;
        if (!tree) return;
        const allFailures = [];
        for (let seed = 1; seed <= 10; seed++) {
          const rand = seedRand(seed * 1000 + screenName.length);
          const failures = await fuzzTapChain(tree, 20, rand, commitCounter);
          for (const f of failures) {
            if (!/getState\b|dispatch\b|navigation\.navigate\b|getParent\b/i.test(f.error)) {
              allFailures.push({ seed, ...f });
            }
          }
        }
        if (allFailures.length) {
          console.log(`[${screenName}] fuzz failures:`, JSON.stringify(allFailures.slice(0, 5), null, 2));
        }
        if (commitCounter) commitCounter.logCost();
        expect(allFailures).toEqual([]);
        if (commitCounter) {
          expect(commitCounter.commits).toBeLessThanOrEqual(commitCounter.bound());
          expect(commitCounter.cpuMs()).toBeLessThanOrEqual(commitCounter.cpuBudgetMs);
        }
      } finally {
        unmountTree(tree);
      }
    }, FUZZ_HEAVY[screenName] ? hangBackstopMs(FUZZ_HEAVY[screenName].cpuBudgetMs) : undefined);
  }
});
