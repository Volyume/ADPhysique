/**
 * Two guards for suites that mount real screens with react-test-renderer
 * (LOC-397, roadmap P0-2: a logger test net that can be trusted).
 *
 * 1. Load a screen's modules at module scope, never inside a test.
 *    Jest's per-test budget (15 s in the screen-mount suites, 20 s in
 *    PlansScreen.d231Train) is wall-clock, and a synchronous require() inside
 *    a test body is counted in it. The first require of a screen loads and
 *    Babel-transforms its whole import graph: measured on this repo with an
 *    empty transform cache (every CI run, every fresh worktree), Node 22,
 *    ActiveWorkoutScreen took 58.9 s to require and 17.7 s more to mount the
 *    first time (it requires 17 app modules lazily while it runs), PlansScreen
 *    81.2 s; with a warm cache 2.9 s. That cost is per file and per machine
 *    state, not the screen's behaviour, and it was what timed out. Loaded at
 *    module scope it is paid while Jest collects the file, outside every test
 *    budget, and the budget goes back to timing what it is for: the mount and
 *    the taps. preloadModuleGraph loads the module and every module its own
 *    source requires lazily by a relative path (one level), and records it;
 *    assertPreloaded refuses to mount a component that was not loaded that
 *    way, so a test cannot quietly bring the load back inside its timer.
 *
 * 2. Fail loudly when a React act() scope has been left open.
 *    A test that times out is not stopped: its body carries on into act()
 *    while the next test runs its own act(). React 19 restores, on each
 *    act() exit, the depth that act() started at, and only an act() that
 *    started at depth 0 flushes the render queue
 *    (node_modules/react/cjs/react.development.js, popActScope and act).
 *    When the older scope exits first, the newer one exits last and leaves
 *    the depth at 1 for good: from then on no act() in the file flushes,
 *    every mount commits nothing, tests that read the tree fail with
 *    "Can't access .root on unmounted test renderer", and tests that only
 *    bash what rendered pass on an empty tree. That was the 8 to 33 varying
 *    failures in screen-mount.test.js. installActScopeGuard checks before
 *    every test and fails it with the cause named, so one timeout reads as
 *    one timeout and nothing after it passes on an empty tree.
 */

const fs = require('fs');
const path = require('path');

// A relative require written as a call in the module's own source: the lazy
// requires (static imports are compiled from `import`, which this skips).
const LAZY_RELATIVE_REQUIRE = /\brequire\(\s*(['"])(\.{1,2}\/[^'"]+)\1\s*\)/g;

const preloaded = new Set();

function record(exportsObject) {
  if (exportsObject == null) return;
  preloaded.add(exportsObject);
  if (typeof exportsObject === 'object' && exportsObject.default != null) {
    preloaded.add(exportsObject.default);
  }
}

/**
 * Load a module and the modules its source requires lazily, at module scope.
 * A module that throws while loading is not cached by Jest, so the test's own
 * require of it throws again where the app would have met it: the error is
 * left for that test to report, not swallowed.
 *
 * @param {string} file absolute path of the module (extension optional)
 * @returns {any} the module's exports, or undefined when it failed to load
 */
function preloadModuleGraph(file) {
  let resolved;
  try {
    resolved = require.resolve(file);
  } catch (_) {
    return undefined; // the test's own require reports the missing module
  }
  let exportsObject;
  try {
    exportsObject = require(resolved);
  } catch (_) {
    return undefined; // reported by the test that requires it
  }
  record(exportsObject);
  const source = fs.readFileSync(resolved, 'utf8');
  const dir = path.dirname(resolved);
  for (const match of source.matchAll(LAZY_RELATIVE_REQUIRE)) {
    try {
      require(path.resolve(dir, match[2]));
    } catch (_) {
      // Left for the screen's own lazy require to meet, as on a device.
    }
  }
  return exportsObject;
}

/**
 * The variant for a suite that resets modules or registers jest.doMock before
 * its own require (LOC-948). preloadModuleGraph loads into the suite's own
 * registry, and a module cached there would be returned to the test instead of
 * the one its doMock asked for, or thrown away by jest.resetModules. This one
 * loads in an isolated registry in beforeAll (a limit of its own): it warms the
 * transform cache, which is most of the cold cost, and leaves the suite's
 * registry untouched. A load that throws (the suite's mocks are registered
 * inside the test, so they are not there yet) is dropped, the files visited
 * before it stay warm, and the test reports any real fault itself. Mock
 * factories are not isolated: a jest.doMock made inside the load stays
 * registered for the rest of the file, so register only mocks the tests
 * register too. Use preloadModuleGraph for every other suite.
 *
 * @param {() => void} load requires the modules the tests will require
 * @param {number} [timeoutMs] limit of the hook
 */
function preloadForResettingSuite(load, timeoutMs = 300_000) {
  beforeAll(() => {
    try {
      jest.isolateModules(load);
    } catch (_) {
      // Best effort: see above.
    }
  }, timeoutMs);
}

function assertPreloaded(component, label = 'component') {
  if (preloaded.has(component)) return;
  throw new Error(
    `${label} was not loaded at module scope. Load it with preloadModuleGraph ` +
    '(or the suite\'s preload helper) before the tests, so its import graph is ' +
    'not loaded inside a test\'s time budget (src/__tests__/mountGuards.js).',
  );
}

/**
 * True when an act() scope is still open: a no-op act() at depth 0 clears
 * React's act queue on exit, so a queue that survives it means the depth is
 * above 0, either an act() still running from an earlier test or one left
 * pinned there by overlapping scopes.
 */
function actScopeOpen(React, TestRenderer) {
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  TestRenderer.act(() => {});
  return internals.actQueue !== null;
}

const OPEN_ACT_SCOPE_MESSAGE =
  'A React act() scope is still open from an earlier test in this file (a test ' +
  'body that outlived its test, usually after a timeout, is still inside act(), ' +
  'or overlapping act() calls left it open). No render in this file would be ' +
  'flushed from here on, so every mount would be empty and this test cannot be ' +
  'trusted. Fix the first failure in this file (src/__tests__/mountGuards.js).';

function installActScopeGuard(React, TestRenderer) {
  beforeEach(() => {
    if (actScopeOpen(React, TestRenderer)) throw new Error(OPEN_ACT_SCOPE_MESSAGE);
  });
}

/**
 * 3. Count a screen's commits and its processor time, so a measured budget
 *    cannot hide a loop or a slower screen.
 *    Lead's rulings: on LOC-397 (16 Nov 2026) the few tests whose real work
 *    needs more than the suite's budget carry a budget of their own and must
 *    assert their cost by cause, not by the clock; on LOC-426 (17 Nov 2026,
 *    card e5cc241b) that budget is processor time, and the Jest timer on
 *    those tests only catches a hang.
 *
 *    Commits. Pass counter.onRender as a React.Profiler's onRender around the
 *    screen and call counter.afterTap() after each tap. The bound is
 *    mountAllowance + perTap x taps. It is checked after every tap, and also
 *    inside every commit (against the bound for the tap in progress), because
 *    a loop inside one tap never returns from act(): the throw in the commit
 *    callback reaches React as a commit error, the root unmounts and the loop
 *    ends, at the commit that crosses the bound, not when a time budget runs
 *    out.
 *
 *    Processor time. process.cpuUsage() counts the time this test process
 *    spent on a processor since the counter was made (before the mount): its
 *    JavaScript thread and its own background threads (garbage collection
 *    among them), and nothing another process spent. Measured on this repository's shared
 *    server (LOC-426, 17 Nov 2026): the logger chunks used the same 23 to
 *    36 s of processor time at load 11 and at load 27, while their wall time
 *    went from 1.5 to 3.4 times that. A wall-clock budget there measures the
 *    other agents' load; processor time measures the test. cpuBudgetMs is set
 *    from a measured figure with at most 1.5 times headroom (the ruling), and
 *    is checked at every commit and every tap, so a screen that got slower to
 *    render fails with its cost named while the test is still running.
 */
function createCommitCounter({ label, perTap, mountAllowance, cpuBudgetMs }) {
  const message = (commits, taps, bound) =>
    `${label}: ${commits} commits after ${taps} taps, above the bound of ${mountAllowance} + ` +
    `${perTap} per tap (${bound}). The screen re-renders far more than measured: a render or ` +
    'effect loop, not a slow machine (src/__tests__/mountGuards.js).';
  const cpuMessage = (ms) =>
    `${label}: ${ms} ms of processor time after ${counter.taps} taps and ${counter.commits} commits, ` +
    `above its budget of ${cpuBudgetMs} ms (at most 1.5 times the measured figure written beside it). ` +
    'The test does more work than measured: the screen got slower to render or the test grew. ' +
    'Processor time does not count other processes, so this is not a busy server ' +
    '(src/__tests__/mountGuards.js).';
  // A test whose counter carries its own processor budget is exempt from
  // the suite-wide one (section 4); the guard in mountGuards.test.js pins
  // which tests may do this.
  if (cpuBudgetMs != null) ownBudgetInThisTest = true;
  const cpuStart = process.cpuUsage();
  const wallStart = Date.now();
  const cpuMs = () => {
    const used = process.cpuUsage(cpuStart);
    return Math.round((used.user + used.system) / 1000);
  };
  const checkCpu = () => {
    if (cpuBudgetMs == null) return;
    const ms = cpuMs();
    if (ms > cpuBudgetMs) throw new Error(cpuMessage(ms));
  };
  const counter = {
    label,
    perTap,
    mountAllowance,
    cpuBudgetMs,
    commits: 0,
    taps: 0,
    cpuMs,
    bound() { return mountAllowance + perTap * counter.taps; },
    onRender() {
      counter.commits += 1;
      const inProgressBound = mountAllowance + perTap * (counter.taps + 1);
      if (counter.commits > inProgressBound) {
        throw new Error(message(counter.commits, counter.taps, inProgressBound));
      }
      checkCpu();
    },
    afterTap() {
      counter.taps += 1;
      if (counter.commits > counter.bound()) {
        throw new Error(message(counter.commits, counter.taps, counter.bound()));
      }
      checkCpu();
    },
    // One line with the measured cost, printed only when
    // SCREEN_MOUNT_COST_LOG is set: how the figures beside each budget are
    // measured again.
    logCost() {
      if (!process.env.SCREEN_MOUNT_COST_LOG) return;
      const cpu = cpuMs();
      // wall-clock-ok: printed in a diagnostic log (SCREEN_MOUNT_COST_LOG), never asserted on
      const wall = Date.now() - wallStart;
      console.log(
        `[mount cost] ${label}: processor ${cpu} ms, wall ${wall} ms ` +
        `(x${(wall / Math.max(cpu, 1)).toFixed(2)}), commits ${counter.commits} over ${counter.taps} taps, ` +
        `processor budget ${cpuBudgetMs} ms`,
      );
    },
  };
  return counter;
}

/**
 * The Jest timer on a test with a processor-time budget is a hang backstop
 * only (LOC-426 ruling, condition 2): a test that waits for ever uses no
 * processor time, so only the clock can stop it. It is the processor budget
 * times the worst ratio of wall time to processor time measured on the
 * shared server, so that a test inside its processor budget is not stopped
 * by the clock at that load. Worst ratio measured: 5.31, the sweep of every
 * screen-mount test on 17 Nov 2026 at load 28 to 33 on 6 cores
 * (NutritionTargetsScreen [pro+empty-profile] in the sweep group, 1.8 s of
 * processor time and 9.6 s of wall time; LOC-426 candidate report), rounded
 * up to the tenth.
 */
const WORST_WALL_TO_CPU_RATIO = 5.4;

function hangBackstopMs(cpuBudgetMs) {
  return Math.ceil((cpuBudgetMs * WORST_WALL_TO_CPU_RATIO) / 1000) * 1000;
}

/**
 * 4. Every screen-mount test is bounded by processor time, not by the clock.
 *    Lead's ruling on LOC-426 (card 26b8f79d, 18 Nov 2026): at load 27 to 34
 *    on the shared server, tests outside the seven above failed the 15 s
 *    wall-clock limit, a different set in each run (fuzz NutritionTargets,
 *    CoachingReminders and WellbeingCheck; lifecycle "2. Mid-workout";
 *    restore/replay "(iii)"), while they used 2 to 6 s of processor time.
 *    The limit measured the host. So every screen-mount test now has a 15 s
 *    processor budget (the same 15 s the suite had, which on an idle machine
 *    is the same limit), checked when the test ends; the Jest timer is only
 *    a hang backstop, hangBackstopMs(15 s) = 81 s. A test that does more
 *    work than 15 s of processor time still fails, with its cost named. The
 *    seven tests with a measured budget of their own (section 3) are exempt
 *    from this one and checked against theirs.
 */
const SCREEN_MOUNT_CPU_BUDGET_MS = 15_000;

// Set by createCommitCounter when a test brings its own processor budget;
// read and cleared by installProcessorBudget's afterEach.
let ownBudgetInThisTest = false;

function createProcessorBudget(budgetMs) {
  const cpuStart = process.cpuUsage();
  const cpuMs = () => {
    const used = process.cpuUsage(cpuStart);
    return Math.round((used.user + used.system) / 1000);
  };
  return {
    budgetMs,
    cpuMs,
    check(testName = 'This test') {
      const ms = cpuMs();
      if (ms <= budgetMs) return;
      throw new Error(
        `${testName}: ${ms} ms of processor time, above the ${budgetMs} ms processor budget of every ` +
        'screen-mount test. Processor time does not count other processes, so this is not a busy server: ' +
        'the test does more work than the budget allows. Make it cheaper, or bring it to the lead for a ' +
        'measured budget of its own (src/__tests__/mountGuards.js, section 4).',
      );
    },
  };
}

function installProcessorBudget(budgetMs) {
  let budget = null;
  beforeEach(() => {
    ownBudgetInThisTest = false;
    budget = createProcessorBudget(budgetMs);
  });
  afterEach(() => {
    const own = ownBudgetInThisTest;
    ownBudgetInThisTest = false;
    if (own || !budget) return;
    const name = expect.getState().currentTestName;
    // With SCREEN_MOUNT_COST_LOG set, name every test above 2 s of
    // processor time: how its distance from the budget is measured again.
    if (process.env.SCREEN_MOUNT_COST_LOG && budget.cpuMs() > 2000) {
      console.log(`[mount cost] ${name}: processor ${budget.cpuMs()} ms, processor budget ${budgetMs} ms`);
    }
    budget.check(name);
  });
}

module.exports = {
  createCommitCounter,
  hangBackstopMs,
  WORST_WALL_TO_CPU_RATIO,
  SCREEN_MOUNT_CPU_BUDGET_MS,
  createProcessorBudget,
  installProcessorBudget,
  preloadModuleGraph,
  preloadForResettingSuite,
  assertPreloaded,
  actScopeOpen,
  installActScopeGuard,
  OPEN_ACT_SCOPE_MESSAGE,
  LAZY_RELATIVE_REQUIRE,
};
