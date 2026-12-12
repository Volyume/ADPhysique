/**
 * storeBuildRecord.guard.test.js (LOC-873, F-389, F-390)
 *
 * What it pins: the repo says which commit each store build carries
 * (docs/release/store-builds.md), the version being built has a row, and both
 * build workflows print the row to add. Before this, "the published code had to
 * be inferred from screenshot text".
 *
 * Not covered: that a recorded commit is the one a store build was really cut
 * from (the table says where each came from), and that the workflow's summary
 * step runs (it cannot be run here; it is `continue-on-error`, so it can never
 * fail a build).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const pkg = JSON.parse(read('package.json'));

function rows(md) {
  return md.split('\n').filter((l) => /^\|\s*\d+\.\d+\.\d+\s*\|/.test(l)).map((l) => {
    const c = l.split('|').slice(1, -1).map((x) => x.trim());
    return { version: c[0], platform: c[1], build: c[2].replace(/`/g, ''), bump: c[3].replace(/`/g, ''), source: c[4] };
  });
}
const BUILD_OK = /^([0-9a-f]{40}|pending|not recorded)$/;
const BUMP_OK = /^[0-9a-f]{40}$/;

describe('docs/release/store-builds.md', () => {
  const table = rows(read('docs/release/store-builds.md'));

  test('the version in package.json and app.json has a row, so a bump cannot reach a build with no record', () => {
    expect(JSON.parse(read('app.json')).expo.version).toBe(pkg.version);
    expect(table.filter((r) => r.version === pkg.version).length).toBeGreaterThan(0);
  });

  test('every row names a full 40-character commit, or says pending or not recorded; never a guess', () => {
    expect(table.length).toBeGreaterThan(5);
    for (const r of table) {
      expect([r.version, r.platform, BUILD_OK.test(r.build)]).toEqual([r.version, r.platform, true]);
      expect([r.version, r.platform, BUMP_OK.test(r.bump)]).toEqual([r.version, r.platform, true]);
      expect(r.source.length).toBeGreaterThan(3);
    }
  });

  test('a recorded build commit carries the source it came from', () => {
    for (const r of table.filter((x) => /^[0-9a-f]{40}$/.test(x.build))) expect(r.source).not.toBe('');
  });

  test('it says how a row is added and keeps the group 1 answer (F-390)', () => {
    const md = read('docs/release/store-builds.md');
    expect(md).toMatch(/How a row is added/);
    expect(md).toMatch(/F-390/);
    expect(md).toMatch(/Do not fill a row from the version-bump commit/);
  });

  test('the checker rejects a bad row (a deliberately broken fixture)', () => {
    const bad = rows('| 9.9.9 | iOS | abc123 | `4cc478bdc31e54e50eb928a8d7f791c45fe52530` | guessed |');
    expect(BUILD_OK.test(bad[0].build)).toBe(false);
  });
});

describe.each(['build-android.yml', 'build-ios.yml'])('%s', (file) => {
  const wf = read(`.github/workflows/${file}`);
  test('prints the build record row, advisory only, naming the file the row goes in', () => {
    const step = wf.slice(wf.indexOf('- name: Print the build record row'));
    expect(wf).toContain('- name: Print the build record row');
    expect(step.slice(0, 900)).toContain('continue-on-error: true');
    expect(step.slice(0, 900)).toContain('docs/release/store-builds.md');
    expect(step.slice(0, 900)).toContain('${GITHUB_SHA}');
    expect(step.slice(0, 900)).toContain('$GITHUB_STEP_SUMMARY');
  });
});
