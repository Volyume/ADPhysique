/**
 * src/__tests__/paperRenderInvisible.guard.test.js (LOC-805)
 *
 * Pins the rule scripts/paper-render/run.sh enforces before every run: the picture harness must stay invisible to
 * `npm test` and CI, so `npx jest --listTests | grep -c paper-render` prints 0. LOC-800 put clipCheck.test.js in
 * scripts/paper-render/__tests__/, which package.json's jest.testMatch (`**\/__tests__/**`) matches, so the test ran in
 * npm test and run.sh refused to start. The harness's tests live directly in scripts/paper-render/ and run only with the
 * harness's own config (scripts/paper-render/jest.config.js, testMatch `scripts/paper-render/*.test.js`).
 *
 * This guard fails in `npm test` itself, before anyone runs run.sh: no test file anywhere under scripts/paper-render may
 * match the root config's testMatch (and not be excluded by testPathIgnorePatterns), and every harness test must be one
 * the harness's own config does run.
 */
const fs = require('node:fs');
const path = require('node:path');
const { globsToMatcher } = require('jest-util');

const ROOT = path.resolve(__dirname, '..', '..');
const HARNESS = path.join(ROOT, 'scripts', 'paper-render');
const rootJest = require('../../package.json').jest;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(full);
    return [full];
  });
}

const files = walk(HARNESS).filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
const seenByRoot = globsToMatcher(rootJest.testMatch);
const ignoredByRoot = (f) => rootJest.testPathIgnorePatterns.some((p) => new RegExp(p.replace('<rootDir>', ROOT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).test(f));
const seenByHarness = globsToMatcher(['**/scripts/paper-render/*.test.js']);

describe('the picture harness stays invisible to npm test', () => {
  test('the harness has tests to check (the walk is not empty)', () => {
    const names = files.map((f) => path.relative(HARNESS, f));
    expect(names).toEqual(expect.arrayContaining(['paper-render.test.js', 'a11yParams.test.js', 'clipCheck.test.js']));
  });
  test('no harness test file matches the root jest testMatch', () => {
    const visible = files.filter((f) => seenByRoot(f) && !ignoredByRoot(f)).map((f) => path.relative(ROOT, f));
    expect(visible).toEqual([]);
  });
  test('every harness test is one the harness config runs (directly in the folder)', () => {
    const unrun = files.filter((f) => !seenByHarness(f)).map((f) => path.relative(ROOT, f));
    expect(unrun).toEqual([]);
  });
  test('the root testMatch still holds the shape this guard reasons about', () => {
    expect(rootJest.testMatch).toEqual(['**/__tests__/**/*.test.js', '**/tests/**/*.test.js']);
  });
});
