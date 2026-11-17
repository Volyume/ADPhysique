/**
 * LOC-397 (roadmap P0-2): the two faults that made the logger's mount suites
 * fail at random, pinned so they cannot come back unseen.
 *
 * 1. Screens loaded inside a test's time budget. screen-mount.test.js and
 *    PlansScreen.d231Train.test.js required each screen inside the test body;
 *    with an empty transform cache that require took 58.9 s (the logger) and
 *    81.2 s (PlansScreen) against 15 s and 20 s budgets. The mount suites now
 *    load their screens at module scope through src/__tests__/mountGuards.js,
 *    and their mount helpers refuse a screen that was not loaded that way.
 *
 * 2. An open React act() scope emptying every later mount. A timed-out test's
 *    body keeps running inside act() while the next test runs its own; React
 *    19 can then leave the act() depth at 1 for the rest of the file and no
 *    render is flushed again. The first describe below reproduces that with
 *    React's own act() and shows the guard names it.
 *
 * The structural pins at the bottom fail against 942a44e0d (the single
 * screen-mount.test.js loads its screens inside its tests and has no guard).
 */

const fs = require('fs');
const path = require('path');
const {
  preloadModuleGraph,
  assertPreloaded,
  actScopeOpen,
  OPEN_ACT_SCOPE_MESSAGE,
} = require('./mountGuards');

describe('preloadModuleGraph loads a screen and what it requires lazily, outside any test', () => {
  const fixture = path.join(__dirname, 'fixtures/mountGuards/lazyScreen');
  global.__mountGuardsFixtureLoads = [];
  const loaded = preloadModuleGraph(fixture);
  const loadsAtModuleScope = [...global.__mountGuardsFixtureLoads];

  test('the module and its lazily required module were both loaded while the file was collected', () => {
    expect(loadsAtModuleScope).toEqual(['lazyScreen', 'lazyDependency']);
    expect(typeof loaded.default).toBe('function');
  });

  test('a later require of the screen inside a test is the cached module, so the test loads nothing', () => {
    global.__mountGuardsFixtureLoads = [];
    const again = require('./fixtures/mountGuards/lazyScreen');
    again.default(); // runs the lazy require, as a mount would
    expect(again).toBe(loaded);
    expect(global.__mountGuardsFixtureLoads).toEqual([]);
  });

  test('assertPreloaded accepts the preloaded screen and refuses one loaded any other way', () => {
    expect(() => assertPreloaded(loaded.default, 'LazyScreen')).not.toThrow();
    function NotPreloaded() { return null; }
    expect(() => assertPreloaded(NotPreloaded, 'NotPreloaded')).toThrow(/NotPreloaded was not loaded at module scope/);
  });

  test('a module that does not resolve is left for the test that requires it to report', () => {
    expect(preloadModuleGraph(path.join(__dirname, 'fixtures/mountGuards/doesNotExist'))).toBeUndefined();
  });
});

describe('an act() scope left open empties every later mount, and the guard names it', () => {
  // Its own React and renderer, so the act() depth this pins cannot reach the
  // rest of the file.
  let React;
  let TestRenderer;
  jest.isolateModules(() => {
    React = require('react');
    TestRenderer = require('react-test-renderer');
  });

  let errorSpy;
  beforeEach(() => { errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { errorSpy.mockRestore(); });

  async function mount() {
    let tree;
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(React.createElement('View', null, 'rendered'));
    });
    return tree;
  }

  test('React 19 act(): overlapping scopes that exit oldest first leave the depth pinned, and later mounts commit nothing', async () => {
    // Healthy: no scope open, a mount renders.
    expect(actScopeOpen(React, TestRenderer)).toBe(false);
    const before = await mount();
    expect(before.toJSON()).not.toBeNull();
    TestRenderer.act(() => { before.unmount(); });

    // The timed-out test (A) is still inside act() when the next test (B)
    // enters its own; A's scope exits first, B's last.
    let releaseA;
    let releaseB;
    const a = (async () => { await TestRenderer.act(async () => { await new Promise((r) => { releaseA = r; }); }); })();
    const b = (async () => { await TestRenderer.act(async () => { await new Promise((r) => { releaseB = r; }); }); })();
    releaseA();
    await a;
    releaseB();
    await b;

    expect(errorSpy.mock.calls.some(([m]) => /overlapping act\(\) calls/.test(String(m)))).toBe(true);
    // Every later mount in the file is empty: what read as
    // "Can't access .root on unmounted test renderer" and empty text.
    const after = await mount();
    expect(after.toJSON()).toBeNull();
    expect(() => after.root).toThrow(/unmounted test renderer/);
    // The guard sees it, and its message names the cause.
    expect(actScopeOpen(React, TestRenderer)).toBe(true);
    expect(OPEN_ACT_SCOPE_MESSAGE).toMatch(/act\(\) scope is still open/);
  });
});

describe('the logger\'s mount suites load their screens before their tests and guard the act() scope', () => {
  const testsDir = __dirname;
  const mountSuites = fs.readdirSync(testsDir).filter((f) => /^screen-mount.*\.test\.js$/.test(f));
  const read = (p) => fs.readFileSync(p, 'utf8');

  test('the single 604-test file is split into one file per group', () => {
    expect(mountSuites).not.toContain('screen-mount.test.js');
    expect(mountSuites.length).toBe(26);
  });

  test.each(mountSuites)('%s requires the shared harness first and preloads its screens', (file) => {
    const src = read(path.join(testsDir, file));
    const firstRequire = src.match(/require\('([^']+)'\)/);
    expect(firstRequire && firstRequire[1]).toBe('./screenMountHarness');
    expect(src).toMatch(/^preloadScreens\(/m);
  });

  test('the harness guards the act() scope and refuses a screen that was not preloaded', () => {
    const src = read(path.join(testsDir, 'screenMountHarness.js'));
    expect(src).toMatch(/^installActScopeGuard\(React, TestRenderer\);$/m);
    expect(src).toMatch(/async function mountScreen\(Screen, props = \{\}\) \{\n {2}assertPreloaded\(Screen,/);
    expect(src).toMatch(/^jest\.setTimeout\(15_000\);$/m); // the budget is unchanged
  });

  test('PlansScreen.d231Train loads PlansScreen at module scope and guards the act() scope', () => {
    const src = read(path.join(testsDir, '../screens/__tests__/PlansScreen.d231Train.test.js'));
    expect(src).toMatch(/^installActScopeGuard\(React, TestRenderer\);$/m);
    expect(src).toMatch(/^preloadModuleGraph\(require\.resolve\('\.\.\/PlansScreen'\)\);$/m);
    expect(src).toMatch(/assertPreloaded\(PlansScreen, 'PlansScreen'\);/);
    expect(src).toMatch(/^jest\.setTimeout\(20_000\);$/m); // the budget is unchanged
  });
});
