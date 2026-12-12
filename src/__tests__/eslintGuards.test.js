/**
 * eslintGuards.test.js (LOC-873, F-384 and F-425)
 *
 * Runs the repo's real ESLint config over small fixtures, so a rule that is
 * silently dropped from a file group (flat config REPLACES a repeated rule key
 * per file rather than merging it, which is how the HomeScreen block once lost
 * the clipped-drama tails) fails here instead of being found by a user.
 *
 *  - F-384: a touchable with no accessibilityLabel is an ERROR in every screen
 *    and component (it was HomeScreen.js only, a warning elsewhere).
 *  - F-425: the spaced-hyphen join (" - ") is an error in every folder that can
 *    produce a string a person reads: hooks, navigation, widgets, the store, the
 *    style tokens, App.js, and lib, besides screens and components.
 *
 * Each case lints a deliberately broken fixture (must report) and its fixed
 * twin (must be clean), so the rule is shown to fail and to pass.
 */

const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

// ESLint's flat-config loader uses a dynamic import, which Jest's module sandbox
// refuses, so the real ESLint runs in a child node process. Every fixture of this
// file is declared up front and linted in ONE child (about three seconds); the
// tests read the results by id.
const CHILD = `
const { ESLint } = require('eslint');
const path = require('path');
(async () => {
  const cases = JSON.parse(require('fs').readFileSync(0, 'utf8'));
  const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: path.join(process.cwd(), 'eslint.config.js') });
  const out = {};
  for (const c of cases) {
    const [res] = await eslint.lintText(c.code, { filePath: path.join(process.cwd(), c.file) });
    out[c.id] = res.messages.map((m) => ({ ruleId: m.ruleId, severity: m.severity, message: m.message }));
  }
  process.stdout.write(JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const LABEL = /missing accessibilityLabel/;
const HYPHEN = /No " - " separator/;
const cases = [];
const add = (id, file, code) => { cases.push({ id, file, code }); return id; };
const control = (attrs) => `export default function X(rest) { return <Pressable ${attrs}onPress={() => {}} />; }\n`;

const LABEL_FILES = [
  'src/screens/SomeScreen.js', 'src/screens/HomeScreen.js', 'src/screens/ShareCardScreen.js',
  'src/components/SomeThing.js', 'src/components/workout/session/Deep.js',
];
const HYPHEN_FILES = [
  'src/screens/SomeScreen.js', 'src/components/SomeThing.js', 'src/lib/someModule.js', 'src/hooks/useThing.js',
  'src/navigation/titles.js', 'src/widgets/widgets.js', 'src/store/useThing.js', 'src/styles/thing.js', 'App.js',
];
const TOUCHABLES = ['TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback', 'PressableCard'];
const HIDDEN = ['accessible={false} ', 'accessibilityElementsHidden ', 'importantForAccessibility="no" ', '{...rest} '];

for (const f of LABEL_FILES) { add(`bare:${f}`, f, control('')); add(`named:${f}`, f, control('accessibilityLabel="Close" ')); }
for (const t of TOUCHABLES) add(`kind:${t}`, 'src/screens/SomeScreen.js', `export default function X() { return <${t} onPress={() => {}} />; }\n`);
for (const a of HIDDEN) add(`hidden:${a}`, 'src/components/X.js', control(a));
add('accessible-true', 'src/components/X.js', control('accessible '));
add('in-test', 'src/components/__tests__/X.test.js', control(''));
for (const f of ['src/screens/HomeScreen.js', 'src/screens/SomeScreen.js', 'src/screens/ShareCardScreen.js', 'src/components/X.js']) {
  add(`tail:${f}`, f, "export const a = 'Free, always.';\n");
}
for (const f of HYPHEN_FILES) { add(`hy-bad:${f}`, f, "export const label = 'Chest - Triceps';\n"); add(`hy-ok:${f}`, f, "export const label = 'Chest · Triceps';\n"); }
add('hy-template', 'src/hooks/useThing.js', 'export const a = (x) => `${x} - done`;\n');
add('hy-jsx', 'src/components/X.js', 'export default function X() { return <Text>One - two</Text>; }\n');
add('hy-comment', 'src/hooks/useThing.js', '// one - two\nexport const a = 1;\n');
add('hy-exempt', 'src/lib/database.js', "export const sql = 'a - b';\n");

let R = {};
beforeAll(() => {
  const env = { ...process.env };
  delete env.NODE_ENV;
  const raw = execFileSync(process.execPath, ['-e', CHILD], { cwd: ROOT, input: JSON.stringify(cases), encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024 });
  R = JSON.parse(raw);
}, 120000);

const hit = (id, re) => R[id].find((m) => re.test(m.message));

describe('F-384: the touchable-label rule is an error in every screen and component', () => {
  test.each(LABEL_FILES)('%s: an unlabelled Pressable is an error; the labelled one is clean', (file) => {
    const broken = hit(`bare:${file}`, LABEL);
    expect(broken).toBeDefined();
    expect(broken.severity).toBe(2);
    expect(hit(`named:${file}`, LABEL)).toBeUndefined();
  });

  test.each(TOUCHABLES)('%s is covered too', (name) => {
    expect(hit(`kind:${name}`, LABEL)).toBeDefined();
  });

  test.each(HIDDEN)('a touchable out of the accessibility tree (%s) needs no label; a spread is not read', (attrs) => {
    expect(hit(`hidden:${attrs}`, LABEL)).toBeUndefined();
  });

  test('...but a bare accessible touchable still needs one, and test files are not subject to it', () => {
    expect(hit('accessible-true', LABEL)).toBeDefined();
    expect(hit('in-test', LABEL)).toBeUndefined();
  });

  test.each(['src/screens/HomeScreen.js', 'src/screens/SomeScreen.js', 'src/screens/ShareCardScreen.js', 'src/components/X.js'])(
    '%s carries the clipped-drama copy rule too (no per-file copy of the rule list has drifted)',
    (file) => {
      expect(hit(`tail:${file}`, /Clipped-drama tail/)).toBeDefined();
    },
  );
});

describe('F-425: the spaced-hyphen join is an error in every folder that can write copy', () => {
  test.each(HYPHEN_FILES)('%s: " - " in a string is an error; the middle dot is clean', (file) => {
    const broken = hit(`hy-bad:${file}`, HYPHEN);
    expect(broken).toBeDefined();
    expect(broken.severity).toBe(2);
    expect(hit(`hy-ok:${file}`, HYPHEN)).toBeUndefined();
  });

  test('a template and JSX text are caught as well, and a comment is not', () => {
    expect(hit('hy-template', HYPHEN)).toBeDefined();
    expect(hit('hy-jsx', HYPHEN)).toBeDefined();
    expect(hit('hy-comment', HYPHEN)).toBeUndefined();
  });

  test('the exempt lib paths (SQL text and corpus names) stay exempt', () => {
    expect(hit('hy-exempt', HYPHEN)).toBeUndefined();
  });
});
