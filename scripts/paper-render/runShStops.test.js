/**
 * scripts/paper-render/runShStops.test.js (LOC-980, H1)
 *
 * What run.sh may stop on. run.sh runs every `*.test.js` in this folder with `set -e` before it screenshots
 * anything, so a harness self-test that fails stops the whole pipeline. That is right for a test about the
 * harness (its parameters, its clip check, its converter) and wrong for a test that pins a fact about the app
 * the harness happens to read: when the app's fact changes, the render stops although the harness is fine.
 * That is what happened at 4.0.0 (LOC-852): redesignOn.test.js pinned `REDESIGN_ENABLED = false` in
 * src/lib/redesign.js, the flag was switched on, and run.sh stopped before any screenshot on main.
 *
 * Pins, each written to fail if broken:
 *   1. run.sh runs Jest only with this folder's own config and only on this folder, so the only tests it can
 *      stop on are the harness's own;
 *   2. the config's testMatch is this folder's `*.test.js` and nothing else;
 *   3. no harness test pins the literal value of an app constant (`export const NAME = true|false;` read from
 *      src): it reads the value through the harness's own reader or captures it, and the harness stays correct
 *      for either value of the flag.
 * Run with the harness config (scripts/paper-render/jest.config.js).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const harnessTests = fs.readdirSync(__dirname).filter((n) => n.endsWith('.test.js'));

describe('run.sh stops only on the harness\'s own tests', () => {
  test('every Jest call in run.sh uses the folder\'s own config and targets only this folder', () => {
    const calls = read('run.sh').split('\n').filter((l) => /\bjest\b/.test(l) && !/^\s*#/.test(l) && !/echo /.test(l));
    const runs = calls.filter((l) => !/--listTests/.test(l));
    expect(runs.length).toBeGreaterThan(0);
    for (const l of runs) {
      expect(l).toMatch(/--config "\$\{SCRIPT_DIR\}\/jest\.config\.js"/);
      expect(l).toMatch(/ scripts\/paper-render\s*$/);
    }
  });

  test('the config\'s testMatch is this folder\'s own tests and nothing else', () => {
    const { testMatch } = require('./jest.config.js');
    expect(testMatch).toEqual(['**/scripts/paper-render/*.test.js']);
  });

  test('no harness test pins the literal value of an app constant read from src', () => {
    expect(harnessTests).toEqual(expect.arrayContaining(['redesignOn.test.js', 'a11yParams.test.js', 'clipCheck.test.js']));
    // `export const NAME = true;` or `= false;` written out in a test is a pinned value (a capture group
    // `(true|false)` is not). Built from pieces so this file does not match itself.
    const pinned = new RegExp(`export const [A-Z_]+ = (?:${'tr' + 'ue'}|${'fa' + 'lse'});`);
    const offenders = harnessTests.filter((f) => f !== path.basename(__filename) && pinned.test(read(f)));
    expect(offenders).toEqual([]);
  });
});
