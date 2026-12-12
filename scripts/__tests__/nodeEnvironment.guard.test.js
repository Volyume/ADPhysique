/**
 * nodeEnvironment.guard.test.js (LOC-873, F-374)
 *
 * What it pins: "nobody can reliably reproduce the build and test setup".
 * Four faults, each with its cause removed at the source:
 *
 *  1. `npm ci` failed on a current Node (24 / npm 11) with "Missing:
 *     fsevents@2.3.3 from lock file": package-lock.json listed jest-haste-map's
 *     optional dependency on fsevents but had no entry for the package itself
 *     (macOS-only, so a Linux `npm install` left it out). Every optional
 *     dependency a locked package declares now has its own lock entry.
 *  2. The supported Node versions disagreed between files. One rule now: the
 *     floor is `engines.node`; `.nvmrc`, and the Node every workflow tests and
 *     builds on, are ONE version at or above it; EAS builds on exactly the floor.
 *  3. A shell with NODE_ENV=production silently skipped every dev tool on
 *     `npm ci` (eslint, jest, babel presets). `.npmrc` says `include=dev`.
 *  4. The same shell broke Jest (React's production build has no act()). `npm
 *     test` sets NODE_ENV=test, and jest.setup.js stops a bare run with the reason.
 *
 * Not covered: that `npm ci` itself succeeds on every Node (it was run by hand on
 * Node 24.22.3 / npm 11.19.1 with --dry-run, which validates the lock the same way
 * the real command does; the evidence is on LOC-873), and the Node of a developer's
 * own machine.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

/** Optional dependencies a locked package declares that npm cannot find a lock entry for. */
function missingOptionalEntries(lockJson) {
  const packages = lockJson.packages;
  const missing = [];
  for (const [pkgPath, info] of Object.entries(packages)) {
    for (const dep of Object.keys(info.optionalDependencies || {})) {
      // npm's resolution: the nearest node_modules/<dep> walking up from the package.
      let base = pkgPath;
      let found = false;
      for (;;) {
        if (packages[`${base ? `${base}/` : ''}node_modules/${dep}`]) { found = true; break; }
        const idx = base.lastIndexOf('/node_modules/');
        if (idx !== -1) base = base.slice(0, idx);
        else if (base.startsWith('node_modules/')) base = '';
        else if (base === '') break;
        else base = '';
      }
      if (!found) missing.push(`${pkgPath || '(root)'} -> ${dep}`);
    }
  }
  return missing;
}

const floorOf = (range) => range.replace(/^[^\d]*/, '').split(' ')[0];
const cmp = (a, b) => {
  const x = a.split('.').map(Number); const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

describe('1. the lock file is complete enough for `npm ci` on a current Node', () => {
  test('every optional dependency of a locked package has its own lock entry', () => {
    expect(missingOptionalEntries(lock)).toEqual([]);
  });

  test('fsevents, the one that was missing, is locked as an optional macOS-only package', () => {
    const e = lock.packages['node_modules/fsevents'];
    expect(e).toBeDefined();
    expect(e.optional).toBe(true);
    expect(e.os).toEqual(['darwin']);
  });

  test('the check finds a hole in a lock that has one (a deliberately broken fixture)', () => {
    const broken = JSON.parse(JSON.stringify(lock));
    delete broken.packages['node_modules/fsevents'];
    const found = missingOptionalEntries(broken);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((f) => /fsevents$/.test(f))).toBe(true);
  });
});

describe('2. one rule for the Node versions', () => {
  const floor = floorOf(pkg.engines.node);
  const nvmrc = read('.nvmrc').trim();
  const workflowNodes = fs.readdirSync(path.join(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f)).flatMap((f) => {
    const text = read(`.github/workflows/${f}`);
    return [...text.matchAll(/node-version:\s*['"]?([0-9][0-9.]*)['"]?/g)].map((m) => ({ file: f, version: m[1] }));
  });

  test('the floor is a plain version and .nvmrc is at or above it', () => {
    expect(floor).toMatch(/^\d+\.\d+\.\d+$/);
    expect(nvmrc).toMatch(/^\d+\.\d+\.\d+$/);
    expect(cmp(nvmrc, floor)).toBeGreaterThanOrEqual(0);
  });

  test('every workflow that sets up Node uses the .nvmrc version, and there are workflows that do', () => {
    expect(workflowNodes.length).toBeGreaterThan(4);
    expect(workflowNodes.filter((w) => w.version !== nvmrc)).toEqual([]);
  });

  test('the EAS production build runs on exactly the engines floor', () => {
    const eas = JSON.parse(read('eas.json'));
    expect(eas.build.production.node).toBe(floor);
  });

  test('a workflow on another version would be reported (a deliberately broken fixture)', () => {
    const fixture = [{ file: 'x.yml', version: '20.19.4' }, { file: 'y.yml', version: nvmrc }];
    expect(fixture.filter((w) => w.version !== nvmrc).map((w) => w.file)).toEqual(['x.yml']);
  });
});

describe('3 and 4. a production NODE_ENV neither skips the dev tools nor breaks the tests', () => {
  test('.npmrc includes dev dependencies whatever NODE_ENV is, and keeps the legacy peer resolution', () => {
    const rc = read('.npmrc');
    expect(rc).toMatch(/^include=dev$/m);
    expect(rc).toMatch(/^legacy-peer-deps=true$/m);
  });

  test('`npm test` sets NODE_ENV=test and the time zone', () => {
    expect(pkg.scripts.test).toMatch(/NODE_ENV=test/);
    expect(pkg.scripts.test).toMatch(/TZ=Europe\/London/);
  });

  test('a bare Jest run under NODE_ENV=production stops in jest.setup.js with the reason', () => {
    const setup = read('jest.setup.js');
    expect(setup).toMatch(/process\.env\.NODE_ENV === 'production'/);
    expect(setup).toMatch(/Run `npm test`/);
  });
});
