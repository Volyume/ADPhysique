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
 * 3. The lead's rulings on LOC-397 (16 Nov 2026) and LOC-426 (17 Nov 2026):
 *    seven tests whose real work needs more than 15 s carry a measured
 *    processor-time budget, their Jest timer is only a hang backstop, and
 *    each counts its screen's commits so a budget cannot hide a loop. The
 *    commit counter is pinned below against a component that loops for ever,
 *    the processor budget against a test that burns more than its budget,
 *    and a guard parses every screen-mount suite so no other test can carry
 *    a budget of its own.
 *
 * 4. The lead's ruling on LOC-426 (card 26b8f79d): every other screen-mount
 *    test has a 15 s processor budget, checked when it ends, and an 81 s
 *    Jest timer that only catches a hang. A child Jest run below shows a
 *    deliberately slow test still fails that budget.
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
  createCommitCounter,
  hangBackstopMs,
  WORST_WALL_TO_CPU_RATIO,
  SCREEN_MOUNT_CPU_BUDGET_MS,
  createProcessorBudget,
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
    // 27: LOC-860 added screen-mount.loggerWarmupsLoc860 (the warm-up ramp and the swap carry, mounted).
    // 30: main already carried 29 (the pin read 27, so this test was failing on main); LOC-970 added
    // screen-mount.exerciseDetailEntryPoints (the card's entry points to the full-screen exercise detail).
    expect(mountSuites.length).toBe(30);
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
    expect(src).toMatch(/async function mountScreen\(Screen, props = \{\}, \{ commitCounter \} = \{\}\) \{\n {2}assertPreloaded\(Screen,/);
    // LOC-426 (card 26b8f79d): the 15 s budget is processor time now; the Jest
    // timer is its hang backstop (pinned in the budget describe below).
    expect(src).toMatch(/^jest\.setTimeout\(hangBackstopMs\(SCREEN_MOUNT_CPU_BUDGET_MS\)\);$/m);
  });

  test('PlansScreen.d231Train loads PlansScreen at module scope and guards the act() scope', () => {
    const src = read(path.join(testsDir, '../screens/__tests__/PlansScreen.d231Train.test.js'));
    expect(src).toMatch(/^installActScopeGuard\(React, TestRenderer\);$/m);
    expect(src).toMatch(/^preloadModuleGraph\(require\.resolve\('\.\.\/PlansScreen'\)\);$/m);
    expect(src).toMatch(/assertPreloaded\(PlansScreen, 'PlansScreen'\);/);
    expect(src).toMatch(/^jest\.setTimeout\(20_000\);$/m); // the budget is unchanged
  });
});

describe('a measured budget cannot hide a loop: the commit counter stops it at the bound', () => {
  let React;
  let TestRenderer;
  jest.isolateModules(() => {
    React = require('react');
    TestRenderer = require('react-test-renderer');
  });
  let errorSpy;
  beforeEach(() => { errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { errorSpy.mockRestore(); });

  test('a screen whose effect sets state on every commit is stopped at the commit that crosses the bound, with the cause named', async () => {
    // Without the counter this never returns from act(): each commit's
    // effect schedules the next render.
    function Loops() {
      const [n, setN] = React.useState(0);
      // The loop is the point of this fixture: an effect with no dependency
      // list that sets state on every commit.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      React.useEffect(() => { setN(n + 1); });
      return React.createElement('View', null, String(n));
    }
    const counter = createCommitCounter({ label: 'Loops', perTap: 2, mountAllowance: 20 });
    const started = Date.now();
    let caught = null;
    try {
      await TestRenderer.act(async () => {
        TestRenderer.create(React.createElement(React.Profiler, { id: counter.label, onRender: counter.onRender },
          React.createElement(Loops)));
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).not.toBeNull();
    expect(String(caught && caught.message)).toMatch(/Loops: 23 commits after 0 taps, above the bound of 20 \+ 2 per tap \(22\)\. .*render or effect loop/);
    expect(counter.commits).toBe(23);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test('the bound is the mount allowance plus the per-tap allowance times the taps so far', () => {
    const counter = createCommitCounter({ label: 'Counted', perTap: 2, mountAllowance: 3 });
    for (let i = 0; i < 3; i++) counter.onRender(); // the mount: 3 commits
    counter.onRender(); counter.onRender(); // tap 1: 2 commits
    expect(() => counter.afterTap()).not.toThrow();
    expect(counter.bound()).toBe(5);
    counter.onRender(); counter.onRender(); // tap 2: 2 commits, total 7 against 3 + 2 x 2
    expect(() => counter.afterTap()).not.toThrow();
    expect(() => counter.onRender()).not.toThrow(); // 8, inside the bound for tap 3 (9)
    expect(() => counter.onRender()).not.toThrow(); // 9
    expect(() => counter.onRender()).toThrow(/Counted: 10 commits after 2 taps, above the bound of 3 \+ 2 per tap \(9\)/);
  });

  test('a test that uses more processor time than its budget fails at the next tap, with the cost named', () => {
    const counter = createCommitCounter({ label: 'Burns', perTap: 2, mountAllowance: 20, cpuBudgetMs: 150 });
    expect(() => counter.afterTap()).not.toThrow();
    // Spin until this process has used more processor time than the budget
    // (not for a span of wall time, which a busy server would stretch).
    let spin = 0;
    while (counter.cpuMs() <= 150) spin += 1;
    expect(spin).toBeGreaterThan(0);
    expect(() => counter.afterTap()).toThrow(/^Burns: \d+ ms of processor time after 2 taps and 0 commits, above its budget of 150 ms .*not a busy server/);
    expect(() => counter.onRender()).toThrow(/^Burns: \d+ ms of processor time/);
  });

  test('the hang backstop is the processor budget times the worst measured wall-to-processor ratio, to the second above', () => {
    expect(WORST_WALL_TO_CPU_RATIO).toBe(5.4);
    expect(hangBackstopMs(60_000)).toBe(324_000);
    expect(hangBackstopMs(22_000)).toBe(119_000);
    expect(hangBackstopMs(15_000)).toBe(81_000);
  });
});

describe('every other screen-mount test is bounded by 15 s of processor time, and the clock only catches a hang', () => {
  test('the suite-wide budget is 15 s of processor time, with an 81 s hang backstop', () => {
    expect(SCREEN_MOUNT_CPU_BUDGET_MS).toBe(15_000);
    expect(hangBackstopMs(SCREEN_MOUNT_CPU_BUDGET_MS)).toBe(81_000);
  });

  test('a test over its processor budget is named with its cost; one under it passes', () => {
    const over = createProcessorBudget(100);
    while (over.cpuMs() <= 100) { /* spin on processor time */ }
    expect(() => over.check('Slow test')).toThrow(/^Slow test: \d+ ms of processor time, above the 100 ms processor budget of every screen-mount test\. .*not a busy server/);
    const under = createProcessorBudget(60_000);
    expect(() => under.check('Quick test')).not.toThrow();
  });

  // The only clock on this test: it waits for a child Jest process, whose
  // start-up is wall time on a shared server. Its result is read, not timed.
  test('in a real Jest run, a deliberately slow test fails the installed budget, a quick one passes, and one with its own budget is exempt', () => {
    const { spawnSync } = require('child_process');
    const repoRoot = path.resolve(__dirname, '..', '..');
    const fixture = path.join(__dirname, 'fixtures', 'mountGuards', 'processorBudget.fixture.js');
    const child = spawnSync(process.execPath, [
      require.resolve('jest/bin/jest'), '--ci', '--json', '--watchman=false',
      '--testMatch', fixture, '--rootDir', repoRoot,
    ], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const report = JSON.parse(child.stdout);
    const results = Object.fromEntries(report.testResults[0].assertionResults.map((r) => [r.title, r]));
    expect(results['burns more processor time than the budget'].status).toBe('failed');
    expect(results['burns more processor time than the budget'].failureMessages.join('\n'))
      .toMatch(/burns more processor time than the budget: \d+ ms of processor time, above the 200 ms processor budget of every screen-mount test/);
    expect(results['stays under the budget'].status).toBe('passed');
    expect(results['brings its own budget'].status).toBe('passed');
    expect(child.status).not.toBe(0);
  }, 120_000);
});

describe('no test in the screen-mount suites carries a budget of its own except the seven the lead named', () => {
  const babel = require('@babel/core');
  const files = fs.readdirSync(__dirname)
    .filter((f) => /^screen-mount\..*\.test\.js$/.test(f) || f === 'screenMountHarness.js')
    .map((f) => path.join(__dirname, f));
  const parse = (file) => {
    const src = fs.readFileSync(file, 'utf8');
    return { src, ast: babel.parseSync(src, { filename: file, babelrc: false, configFile: false, parserOpts: { plugins: ['jsx'] } }) };
  };
  const TEST_FNS = new Set(['test', 'it']);
  const HOOKS = new Set(['beforeAll', 'beforeEach', 'afterAll', 'afterEach']);
  // Every place a budget can be given: a third argument to test()/it() (also
  // test.only/test.skip/test.each(...)(...)), a second argument to a hook, and
  // jest.setTimeout.
  function budgetSites({ src, ast }) {
    const sites = [];
    const text = (node) => src.slice(node.start, node.end);
    const rootName = (callee) => {
      let c = callee;
      while (c) {
        if (c.type === 'Identifier') return c.name;
        if (c.type === 'MemberExpression') c = c.object;
        else if (c.type === 'CallExpression') c = c.callee;
        else return null;
      }
      return null;
    };
    babel.traverse(ast, {
      CallExpression(p) {
        const { callee, arguments: args } = p.node;
        const name = rootName(callee);
        if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'jest'
          && callee.property.name === 'setTimeout') {
          sites.push({ kind: 'jest.setTimeout', arg: text(args[0]) });
        } else if (TEST_FNS.has(name) && args.length >= 3) {
          sites.push({ kind: 'test', arg: text(args[2]), name: text(args[0]) });
        } else if (HOOKS.has(name) && callee.type === 'Identifier' && args.length >= 2) {
          sites.push({ kind: 'hook', arg: text(args[1]) });
        }
      },
    });
    return sites;
  }
  // The processor budgets in a named table: an object of screen name to
  // { cpuBudgetMs } or an array of { seedStart, seedEnd, cpuBudgetMs }.
  const cpuBudgets = ({ ast }, id) => {
    let value;
    const budgetOf = (obj) => obj.properties.find((q) => q.key.name === 'cpuBudgetMs').value.value;
    babel.traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id.name !== id) return;
        const init = p.node.init;
        value = {};
        if (init.type === 'ObjectExpression') {
          for (const prop of init.properties) value[prop.key.name] = budgetOf(prop.value);
        } else if (init.type === 'ArrayExpression') {
          for (const el of init.elements) {
            const field = (k) => el.properties.find((q) => q.key.name === k).value.value;
            value[`${field('seedStart')}-${field('seedEnd')}`] = budgetOf(el);
          }
        }
      },
    });
    return value;
  };

  test('the only budget sites are the harness hang backstop and the three named exceptions, each a hang backstop from a processor budget', () => {
    const found = [];
    for (const file of files) {
      for (const site of budgetSites(parse(file))) found.push({ file: path.basename(file), kind: site.kind, arg: site.arg });
    }
    expect(found).toEqual(expect.arrayContaining([
      { file: 'screenMountHarness.js', kind: 'jest.setTimeout', arg: 'hangBackstopMs(SCREEN_MOUNT_CPU_BUDGET_MS)' },
      { file: 'screen-mount.loggerActiveWorkout.test.js', kind: 'test', arg: 'hangBackstopMs(cpuBudgetMs)' },
      { file: 'screen-mount.twoLevelTap.test.js', kind: 'test', arg: 'TWO_LEVEL_HEAVY[screenName] ? hangBackstopMs(TWO_LEVEL_HEAVY[screenName].cpuBudgetMs) : undefined' },
      { file: 'screen-mount.fuzz.test.js', kind: 'test', arg: 'FUZZ_HEAVY[screenName] ? hangBackstopMs(FUZZ_HEAVY[screenName].cpuBudgetMs) : undefined' },
    ]));
    expect(found).toHaveLength(4);
  });

  test('the exceptions are exactly the seven named tests, at their measured processor budgets', () => {
    const logger = parse(path.join(__dirname, 'screen-mount.loggerActiveWorkout.test.js'));
    expect(cpuBudgets(logger, 'LOGGER_CHAINS'))
      .toEqual({ '1-5': 60_000, '6-10': 55_500, '11-15': 44_000, '16-20': 53_000 });
    // The one test() that takes it is the four 100-tap chunks, and only those.
    expect(logger.src).toMatch(/for \(const \{ seedStart, seedEnd, cpuBudgetMs \} of LOGGER_CHAINS\) \{\n {4}test\(`handles 100-tap chains, seeds \$\{seedStart\}-\$\{seedEnd\}, in a 5-exercise workout`/);
    expect(cpuBudgets(parse(path.join(__dirname, 'screen-mount.twoLevelTap.test.js')), 'TWO_LEVEL_HEAVY'))
      .toEqual({ CoachingRemindersScreen: 21_000, NutritionTargetsScreen: 22_000 });
    expect(cpuBudgets(parse(path.join(__dirname, 'screen-mount.fuzz.test.js')), 'FUZZ_HEAVY'))
      .toEqual({ MealPlanScreen: 15_000 });
  });

  test('each of the seven counts its screen\'s commits and its processor time, and asserts both', () => {
    const src = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
    const asserts = /expect\(commitCounter\.commits\)\.toBeLessThanOrEqual\(commitCounter\.bound\(\)\);\n\s*expect\(commitCounter\.cpuMs\(\)\)\.toBeLessThanOrEqual\(commitCounter\.cpuBudgetMs\)/;
    const logger = src('screen-mount.loggerActiveWorkout.test.js');
    expect(logger).toMatch(/createCommitCounter\(\{\n(?:\s+\w+: [^\n]+,\n)+\s+cpuBudgetMs,\n\s*\}\)/);
    expect(logger).toMatch(/mountScreen\(Screen, \{\}, \{ commitCounter \}\)[\s\S]*fuzzTapChain\(tree, 100, rand, commitCounter\)/);
    expect(logger).toMatch(asserts);
    for (const file of ['screen-mount.twoLevelTap.test.js', 'screen-mount.fuzz.test.js']) {
      expect(src(file)).toMatch(/createCommitCounter\(\{ label: [^\n]*, perTap: heavy\.commitsPerTap, mountAllowance: heavy\.mountCommits, cpuBudgetMs: heavy\.cpuBudgetMs \}\)/);
      expect(src(file)).toMatch(asserts);
    }
    expect(src('screen-mount.twoLevelTap.test.js')).toMatch(/bashTwoLevels\(tree, commitCounter\)/);
    expect(src('screen-mount.fuzz.test.js')).toMatch(/fuzzTapChain\(tree, 20, rand, commitCounter\)/);
  });

  test('the harness installs the 15 s processor budget for every test, and only the seven bring a budget of their own', () => {
    const harness = fs.readFileSync(path.join(__dirname, 'screenMountHarness.js'), 'utf8');
    expect(harness).toMatch(/^installProcessorBudget\(SCREEN_MOUNT_CPU_BUDGET_MS\);$/m);
    expect(harness).toMatch(/^jest\.setTimeout\(hangBackstopMs\(SCREEN_MOUNT_CPU_BUDGET_MS\)\);$/m);
    // A counter with cpuBudgetMs exempts its test from the suite-wide
    // budget, so only the three files of the seven may pass one.
    const withOwnBudget = files
      .filter((file) => /cpuBudgetMs/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.basename(file))
      .sort();
    expect(withOwnBudget).toEqual([
      'screen-mount.fuzz.test.js',
      'screen-mount.loggerActiveWorkout.test.js',
      'screen-mount.twoLevelTap.test.js',
    ]);
  });
});
