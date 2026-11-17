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

module.exports = {
  preloadModuleGraph,
  assertPreloaded,
  actScopeOpen,
  installActScopeGuard,
  OPEN_ACT_SCOPE_MESSAGE,
  LAZY_RELATIVE_REQUIRE,
};
