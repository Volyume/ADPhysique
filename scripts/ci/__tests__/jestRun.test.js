/**
 * scripts/jest-run.cjs: a run with work that outlived its test file fails,
 * wherever it is run.
 *
 * GitHub's test job was red from 2026-10-01 with every test passing. Run in
 * one process, Jest exits 1 when a test file logs or imports after it has
 * finished; run across workers, as `npm test` does locally, it prints the
 * same message and exits 0. Nobody saw the fault locally for weeks. The
 * wrapper reads Jest's output and fails on either message, so the two agree.
 *
 * Pinned: both messages are counted and the files named; Jest's own failure
 * code is kept; a clean exit with a late message is a failure; and `npm test`
 * and the GitHub job both go through the wrapper.
 */
const fs = require('fs');
const path = require('path');
const { scanOutput, exitCodeFor } = require('../../jest-run.cjs');

const ROOT = path.join(__dirname, '../../..');

describe('scanOutput', () => {
  test('clean output has nothing late', () => {
    expect(scanOutput('PASS src/a.test.js\nTests: 3 passed, 3 total\n')).toEqual({ late: 0, files: [] });
    expect(scanOutput('')).toEqual({ late: 0, files: [] });
    expect(scanOutput(null)).toEqual({ late: 0, files: [] });
  });

  test('a late import is counted and its file named once', () => {
    const out = [
      'PASS src/a.test.js',
      'ReferenceError: You are trying to `import` a file after the Jest environment has been torn down. From src/lib/__tests__/a.test.js.',
      'ReferenceError: You are trying to `import` a file after the Jest environment has been torn down. From src/lib/__tests__/a.test.js.',
      'ReferenceError: You are trying to `import` a file after the Jest environment has been torn down. From src/screens/__tests__/b.test.js.',
    ].join('\n');
    expect(scanOutput(out)).toEqual({ late: 3, files: ['src/lib/__tests__/a.test.js', 'src/screens/__tests__/b.test.js'] });
  });

  test('a late log is counted', () => {
    expect(scanOutput('  ●  Cannot log after tests are done. Did you forget to wait for something async in your test?\n').late).toBe(1);
  });
});

describe('exitCodeFor', () => {
  test('a clean run is 0', () => {
    expect(exitCodeFor({ jestCode: 0, late: 0 })).toBe(0);
  });
  test('a clean Jest exit with late work is a failure', () => {
    expect(exitCodeFor({ jestCode: 0, late: 1 })).toBe(1);
  });
  test("Jest's own failure code is kept", () => {
    expect(exitCodeFor({ jestCode: 2, late: 0 })).toBe(2);
    expect(exitCodeFor({ jestCode: 1, late: 4 })).toBe(1);
  });
  test('a run that was killed, or ended with no code, is a failure', () => {
    expect(exitCodeFor({ jestCode: null, signal: 'SIGTERM', late: 0 })).toBe(1);
    expect(exitCodeFor({ jestCode: null, late: 0 })).toBe(1);
  });
});

describe('every way the suite is started goes through the wrapper', () => {
  test('npm test', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.scripts.test).toBe('cross-env TZ=Europe/London NODE_ENV=test node scripts/jest-run.cjs');
  });
  test("GitHub's test job", () => {
    const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/main-ci.yml'), 'utf8');
    expect(yml).toContain('node scripts/jest-run.cjs --runInBand --ci 2>&1 | tee jest.log');
    expect(yml).not.toMatch(/^\s*npx jest /m);
  });
});
