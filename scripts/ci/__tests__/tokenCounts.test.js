/**
 * tokenCounts.test.js (LOC-873, F-013, F-387)
 *
 * The design-token ratchet (scripts/ci/token-counts.js) fails when a count
 * rises over the committed baseline and passes when it does not, shown on a
 * deliberately broken fixture tree, end to end through the command line (the
 * same command the GitHub Actions ESLint job runs).
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { countAll, compare, iconOnlyNoSize } = require('../token-counts.js');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SCRIPT = path.join(ROOT, 'scripts/ci/token-counts.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-counts-'));
const write = (rel, text) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const CLEAN = "export default function A() { return <View style={{ padding: 16 }} />; }\n";
const BROKEN = [
  "import { TouchableOpacity } from 'react-native';",
  'export default function B(t) {',
  "  return <TouchableOpacity accessibilityLabel='x' onPress={go} style={{ padding: 14, color: '#ff0000' }}><Ionicons name='close' size={16} color={t.colors.warning} /></TouchableOpacity>;",
  '}',
  '',
].join('\n');

const run = (...args) => {
  try { return { status: 0, out: execFileSync('node', [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { status: e.status, out: `${e.stdout}${e.stderr}` }; }
};

describe('counting', () => {
  test('a broken fixture is counted by each metric it breaks, and a clean one adds nothing', () => {
    write('clean/src/screens/A.js', CLEAN);
    write('broken/src/screens/B.js', BROKEN);
    const clean = countAll(path.join(dir, 'clean'));
    const broken = countAll(path.join(dir, 'broken'));
    expect(clean['sweep.touchable-opacity']).toBe(0);
    expect(broken['sweep.touchable-opacity']).toBe(1);
    expect(broken['sweep.off-token-spacing']).toBe(1);
    expect(broken['sweep.off-token-colour']).toBe(1);
    expect(broken['sweep.literal-icon-size']).toBe(1);
    expect(broken['usage.colorsWarning']).toBe(1);
  });

  test('a test file, a preview file and the theme are not counted as shipped source', () => {
    write('skips/src/screens/__tests__/A.test.js', BROKEN);
    write('skips/src/preview/kit/K.js', BROKEN);
    const c = countAll(path.join(dir, 'skips'));
    expect(c['sweep.touchable-opacity']).toBe(0);
    expect(c['usage.colorsWarning']).toBe(0);
  });

  test('an icon-only touchable with no size, style or slop is reported; one with a hit slop is not', () => {
    const bare = "const A = () => <Pressable onPress={go} accessibilityLabel='x'><Icon name='close' /></Pressable>;";
    const slop = "const A = () => <Pressable onPress={go} accessibilityLabel='x' hitSlop={16}><Icon name='close' /></Pressable>;";
    const withText = "const A = () => <Pressable onPress={go} accessibilityLabel='x'><Icon name='close' /><Text>Close</Text></Pressable>;";
    expect(iconOnlyNoSize(bare)).toHaveLength(1);
    expect(iconOnlyNoSize(slop)).toEqual([]);
    expect(iconOnlyNoSize(withText)).toEqual([]);
  });
});

describe('comparing', () => {
  test('a rise and a count with no baseline entry fail; a fall and no change do not', () => {
    const r = compare({ a: 3, b: 1, c: 2, d: 5 }, { a: 2, b: 1, c: 4 });
    expect(r.rises).toEqual(['a: 2 -> 3 (+1)']);
    expect(r.falls).toEqual(['c: 4 -> 2']);
    expect(r.unknown).toHaveLength(1);
  });
});

describe('the command line, end to end', () => {
  test('--update writes a baseline from the clean tree; the clean tree then passes (exit 0)', () => {
    const baseline = path.join(dir, 'clean.baseline.json');
    expect(run(`--root=${path.join(dir, 'clean')}`, `--baseline=${baseline}`, '--update').status).toBe(0);
    const r = run(`--root=${path.join(dir, 'clean')}`, `--baseline=${baseline}`);
    expect(r.status).toBe(0);
    expect(r.out).toContain('none above the baseline');
  });

  test('the broken tree against the clean baseline fails (exit 1) and names what rose', () => {
    const baseline = path.join(dir, 'clean.baseline.json');
    const r = run(`--root=${path.join(dir, 'broken')}`, `--baseline=${baseline}`);
    expect(r.status).toBe(1);
    expect(r.out).toContain('sweep.touchable-opacity: 0 -> 1 (+1)');
    expect(r.out).toContain('usage.colorsWarning: 0 -> 1 (+1)');
  });

  test('--update refuses to write a baseline higher than the committed one', () => {
    const baseline = path.join(dir, 'clean.baseline.json');
    const r = run(`--root=${path.join(dir, 'broken')}`, `--baseline=${baseline}`, '--update');
    expect(r.status).toBe(1);
    expect(r.out).toContain('Refusing to write a baseline that is higher');
  });

  test('a missing baseline is exit 2, not a pass', () => {
    expect(run(`--root=${path.join(dir, 'clean')}`, `--baseline=${path.join(dir, 'nope.json')}`).status).toBe(2);
  });
});

describe('the committed baseline', () => {
  test('has exactly the metrics the script counts (no stale name, none missing)', () => {
    const baseline = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/ci/token-counts.baseline.json'), 'utf8'));
    const { RULES } = require('../../redesign-sweep/design-system-sweep.js');
    const names = [...RULES.map((r) => `sweep.${r}`), 'usage.colorsWarning', 'usage.warningBg', 'usage.textMuted', 'usage.durationLiterals', 'usage.retiredColourKeys', 'a11y.iconOnlyNoSize', 'tests.reactTestRendererFiles'];
    expect(Object.keys(baseline).sort()).toEqual(names.sort());
    for (const v of Object.values(baseline)) expect(Number.isInteger(v) && v >= 0).toBe(true);
  });

  test('the main CI workflow runs it, and the release gate does too', () => {
    const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/main-ci.yml'), 'utf8');
    expect(wf).toMatch(/run: npm run check:tokens/);
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.scripts['check:tokens']).toBe('node scripts/ci/token-counts.js');
    expect(pkg.scripts['release:quality']).toContain('npm run check:tokens');
  });
});
