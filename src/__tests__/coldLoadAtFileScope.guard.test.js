/**
 * Source guard (LOC-837): a screen under test is loaded at file scope, never by
 * the first test.
 *
 * Every agent run starts with a cold Jest cache. The first require of a screen
 * then transforms and evaluates its whole import graph (13 to 27 s measured on
 * the shared server), and when that require sits inside a mount helper the load
 * is charged to the first test's limit. The test times out, the half-finished
 * mount bleeds into the next ones, and one cold load becomes dozens of
 * failures that pass warm. This suite pins the fix in the files that had it:
 * the screen is required at file scope (after the hoisted jest.mock calls, so it
 * is still mocked), and the two files that cannot (a per-test registry reset, a
 * sweep that mounts a screen per test) load their graph at collection time.
 *
 * It does not time anything. It reads the sources, so it fails the same way on
 * a warm cache.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

// An indented (so inside a function or a block) require of the screen module.
const indentedScreenRequire = (screen) =>
  new RegExp(`^[ \\t]+(?:const|let|var)\\s+${screen}\\s*=\\s*require\\('\\.\\./${screen}'\\)`, 'm');
const fileScopeScreenRequire = (screen) =>
  new RegExp(`^(?:const|let|var)\\s+${screen}\\s*=\\s*require\\('\\.\\./${screen}'\\)\\.default;`, 'm');

describe('the screen under test is loaded at file scope, not inside a test helper', () => {
  const FILES = [
    ['screens/__tests__/HomeScreen.d231Today.test.js', 'HomeScreen'],
    ['screens/__tests__/HomeScreen.stateMatrix.test.js', 'HomeScreen'],
    ['screens/__tests__/HomeScreen.recoveryRecommendation.test.js', 'HomeScreen'],
    ['screens/__tests__/HomeScreen.d218Reporting.test.js', 'HomeScreen'],
    ['screens/__tests__/PlansScreen.d231Train.test.js', 'PlansScreen'],
    ['screens/__tests__/YouScreen.d231Coach.test.js', 'YouScreen'],
  ];

  test.each(FILES)('%s requires %s once, at file scope', (rel, screen) => {
    const text = read(rel);
    expect(text).toMatch(fileScopeScreenRequire(screen));
    expect(text).not.toMatch(indentedScreenRequire(screen));
  });

  test('nextSession.surfacesAgree loads both screens and the widget writer at file scope', () => {
    const text = read('screens/__tests__/nextSession.surfacesAgree.test.js');
    expect(text).toMatch(/^const SCREENS = \{\s*HomeScreen: require\('\.\.\/HomeScreen'\)\.default,\s*PlansScreen: require\('\.\.\/PlansScreen'\)\.default,\s*\};/m);
    expect(text).toMatch(/^const \{ gatherWidgetInputs \} = require\('\.\.\/\.\.\/lib\/widgets\/writer'\);/m);
    expect(text).not.toMatch(/^[ \t]+.*require\(`\.\.\/\$\{screenFile\}`\)/m);
    expect(text).not.toMatch(/^[ \t]+.*require\('\.\.\/\.\.\/lib\/widgets\/writer'\)/m);
  });

  test('screen-mount preloads every screen it mounts, at file scope, before any test runs', () => {
    const text = read('__tests__/screen-mount.test.js');
    // Column 0: file scope runs at collection time, ahead of every test, whichever
    // describe the test sits in.
    expect(text).toMatch(/^for \(const screenName of PRELOADED_SCREENS\) \{/m);
    // The sweep list is part of what is preloaded, and the two screens whose
    // cold load went over the 15 s limit are named outright.
    expect(text).toMatch(/\.\.\.SCREENS_TO_SWEEP,/);
    expect(text).toMatch(/'ActiveWorkoutScreen'/);
    expect(text).toMatch(/'NutritionTargetsScreen'/);
  });

  test('coachValidation/persistence loads CoachOutputScreen at collection time, then re-loads it fresh inside the test', () => {
    const text = read('__tests__/coachValidation/persistence.test.js');
    const collection = text.indexOf("jest.isolateModules(() => {");
    const firstTest = text.indexOf("test('the atomic apply");
    expect(collection).toBeGreaterThan(-1);
    expect(collection).toBeLessThan(firstTest);
    // The per-test registry reset stays: the test needs a fresh screen bound to
    // its own mocks. Only the transform is paid for at collection time.
    expect(text.slice(firstTest)).toMatch(/jest\.resetModules\(\);/);
  });
});
