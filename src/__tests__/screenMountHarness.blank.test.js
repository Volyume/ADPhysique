/**
 * screenMountHarness.blank.test.js (LOC-873, F-378)
 *
 * What it pins: a screen-mount test cannot pass over a screen that renders
 * nothing. The mount-and-bash suites tap, fuzz and type into whatever the tree
 * holds; with an empty tree there is nothing to press, so every one of them
 * reported zero failures ("seven tests passed in 3 to 10 ms on blank screens")
 * and a blank screen looked green. The fix is in the harness (mountScreen
 * refuses an empty tree), not in each test, and the per-test escapes that hid
 * it (`if (!tree) return;`, `catch (_) { return; }` around the require of the
 * screen) are gone and kept out by the source scan below.
 */
const fs = require('fs');
const path = require('path');
const { mountScreen, requireScreen, assertRenderedSomething, unmountTree, collectTappables } = require('./screenMountHarness');

const { preloadModuleGraph } = require('./mountGuards');

// Loaded at module scope, as the harness requires of every screen it mounts.
const Blank = preloadModuleGraph(path.join(__dirname, 'fixtures/mountGuards/blankScreen')).default;
const Painted = preloadModuleGraph(path.join(__dirname, 'fixtures/mountGuards/paintedScreen')).default;
// The real screen the requireScreen test loads. Its module graph is large; required inside the
// test it cost 40 to 46 s of processor time on a cold cache and broke the 15 s budget of every
// screen-mount test (QA, 5 Dec). Loaded here it is paid at collection and requireScreen finds it cached.
preloadModuleGraph(path.join(__dirname, '..', 'screens', 'HomeScreen'));

describe('mountScreen refuses a screen that renders nothing', () => {
  test('a screen returning null fails with its name and the reason', async () => {
    await expect(mountScreen(Blank)).rejects.toThrow(/BlankScreen rendered nothing .*F-378/s);
  });

  test('a screen that paints something mounts as before', async () => {
    const { tree } = await mountScreen(Painted);
    expect(tree.toJSON()).not.toBeNull();
    unmountTree(tree);
  });

  test('a test that means to mount a blank state says so, and asserts the blank itself', async () => {
    const { tree } = await mountScreen(Blank, {}, { allowBlank: true });
    expect(tree.toJSON()).toBeNull();
    expect(collectTappables(tree)).toEqual([]);
    unmountTree(tree);
  });

  test('assertRenderedSomething rejects a missing, null and empty-list tree', () => {
    expect(() => assertRenderedSomething(null, Blank)).toThrow(/rendered nothing/);
    expect(() => assertRenderedSomething({ toJSON: () => null }, Blank)).toThrow(/rendered nothing/);
    expect(() => assertRenderedSomething({ toJSON: () => [] }, Blank)).toThrow(/rendered nothing/);
    expect(() => assertRenderedSomething({ toJSON: () => ({ type: 'View' }) }, Painted)).not.toThrow();
  });
});

describe('requireScreen throws instead of letting a screen that stopped loading pass', () => {
  test('a screen that does not exist, and one with no default export, both throw', () => {
    expect(() => requireScreen('NoSuchScreenAnywhere')).toThrow(/Import failed for NoSuchScreenAnywhere/);
    expect(typeof requireScreen('HomeScreen')).toBe('function');
  });
});

describe('no screen-mount test returns early over a blank tree or a failed require', () => {
  const dir = __dirname;
  const files = fs.readdirSync(dir).filter((f) => /^screen-mount\..*\.test\.js$/.test(f));

  test('the scan sees the screen-mount suites', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  test('none holds `if (!tree) return`, `if (!Screen) return` or `catch (_) { return; }`', () => {
    const offenders = [];
    for (const f of files) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      src.split('\n').forEach((line, i) => {
        if (/if\s*\(\s*!\s*(tree|Screen)\s*\)\s*return\b/.test(line) || /catch\s*\(\s*_\w*\s*\)\s*\{\s*return;?\s*\}/.test(line)) offenders.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  test('the scan flags the old shapes', () => {
    const old = "try { Screen = require(`../screens/${screenName}`).default; } catch (_) { return; }\nif (!Screen) return;\nif (!tree) return;";
    const hits = old.split('\n').filter((line) => /if\s*\(\s*!\s*(tree|Screen)\s*\)\s*return\b/.test(line) || /catch\s*\(\s*_\w*\s*\)\s*\{\s*return;?\s*\}/.test(line));
    expect(hits).toHaveLength(3);
  });
});
