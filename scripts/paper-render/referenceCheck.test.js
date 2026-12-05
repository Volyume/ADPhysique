/**
 * LOC-873 (F-385): the stored render reference notices a screen that stopped
 * drawing, changed state or moved far, and ignores a small shift. Run with the
 * harness's own config (it is invisible to `npm test`):
 *   npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/referenceCheck.test.js
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { summarise, compareRuns, rowsOf } = require('./referenceCheck');

const row = (screen, extra = {}) => ({ screen, variant: 'default', state: 'content', file: `${screen}.jpg`, error: null, heightPx: 1000, ...extra });
const BASE = [row('HomeScreen'), row('TrainScreen', { heightPx: 2000 }), row('PlanScreen', { variant: 'light' })];

describe('compareRuns', () => {
  const ref = summarise(BASE, '412');

  test('an identical run, and a height shift inside the tolerance, are clean', () => {
    expect(compareRuns(summarise(BASE, '412'), ref).failures).toEqual([]);
    const shifted = [row('HomeScreen', { heightPx: 1050 }), ...BASE.slice(1)];
    expect(compareRuns(summarise(shifted, '412'), ref).failures).toEqual([]);
  });

  test('a screen that stopped drawing is named', () => {
    const broke = [row('HomeScreen', { file: null, error: 'did not mount', state: 'error', heightPx: null }), ...BASE.slice(1)];
    expect(compareRuns(summarise(broke, '412'), ref).failures).toEqual(['HomeScreen|default: drew before, does not draw now']);
  });

  test('a screen that went blank-ish (state change) and one that moved far are named', () => {
    const moved = [row('HomeScreen', { state: 'empty' }), row('TrainScreen', { heightPx: 3000 }), BASE[2]];
    const f = compareRuns(summarise(moved, '412'), ref).failures;
    expect(f).toContain('HomeScreen|default: state content -> empty');
    expect(f.some((x) => /^TrainScreen\|default: height 2000 -> 3000 px \(50\.0%/.test(x))).toBe(true);
  });

  test('a screen missing from the run fails; a new one is listed and does not', () => {
    const run = [BASE[0], BASE[1], row('NewScreen')];
    const r = compareRuns(summarise(run, '412'), ref);
    expect(r.failures).toEqual(['PlanScreen|light: in the reference, missing from this run']);
    expect(r.added).toEqual(['NewScreen|default']);
  });
});

describe('rowsOf reads the Jest stage\'s report-data.json as well as a manifest', () => {
  const report = { screens: [
    { name: 'HomeScreen', variant: '', mounted: true, pageHeightPx: 1500, signals: { spinners: 0, textLength: 600 } },
    { name: 'SlowScreen', variant: 'day0', mounted: true, pageHeightPx: 300, signals: { spinners: 2, textLength: 10 } },
    { name: 'BrokenScreen', variant: '', mounted: false, error: 'boom', pageHeightPx: null },
  ] };
  test('mounted, loading and error are told apart, and a manifest array passes through', () => {
    const rows = rowsOf(report);
    expect(rows.map((r) => [r.screen, r.variant, r.state, !!r.file])).toEqual([
      ['HomeScreen', 'default', 'content', true], ['SlowScreen', 'day0', 'loading', true], ['BrokenScreen', 'default', 'error', false],
    ]);
    expect(rowsOf(BASE)).toBe(BASE);
    expect(() => rowsOf({ nope: 1 })).toThrow(/Not a manifest/);
  });
  test('a screen that stops mounting is named when compared with the reference made from the same kind of file', () => {
    const ref = summarise(rowsOf(report), '412-redesign');
    const broke = JSON.parse(JSON.stringify(report));
    broke.screens[0].mounted = false; broke.screens[0].error = 'x';
    expect(compareRuns(summarise(rowsOf(broke), '412-redesign'), ref).failures).toContain('HomeScreen|default: drew before, does not draw now');
  });
});

describe('the command line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-check-'));
  const manifest = path.join(dir, 'manifest.json');
  const reference = path.join(dir, 'ref.json');
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (...args) => {
    try { return { status: 0, out: execFileSync('node', [path.join(__dirname, 'referenceCheck.js'), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
    catch (e) { return { status: e.status, out: `${e.stdout}${e.stderr}` }; }
  };

  test('record then compare: same run exit 0; a broken run exit 1; a different set exit 2', () => {
    fs.writeFileSync(manifest, JSON.stringify(BASE));
    expect(run('record', manifest, reference, '--set=412').status).toBe(0);
    expect(run('compare', manifest, reference).status).toBe(0);
    fs.writeFileSync(manifest, JSON.stringify([row('HomeScreen', { file: null, error: 'x', state: 'error' }), ...BASE.slice(1)]));
    const bad = run('compare', manifest, reference);
    expect(bad.status).toBe(1);
    expect(bad.out).toContain('HomeScreen|default: drew before, does not draw now');
    expect(run('compare', manifest, reference, '--set=360-fs2').status).toBe(2);
  });

  test('record without --set, and a bad call, are exit 2', () => {
    expect(run('record', manifest, reference).status).toBe(2);
    expect(run('compare').status).toBe(2);
  });
});
