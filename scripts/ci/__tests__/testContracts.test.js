/**
 * testContracts.test.js (LOC-873, F-380): the list a screen restructure starts
 * from finds the tests that read a source file as text and the tests that import
 * it, and leaves alone the ones that do neither.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { contractsFor, walkTests } = require('../test-contracts.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-contracts-'));
const put = (rel, text) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return p; };
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('contractsFor', () => {
  put('src/screens/__tests__/Reads.guard.test.js', "const SRC = require('fs').readFileSync(path.join(__dirname, '..', 'FooScreen.js'), 'utf8');\n");
  put('src/screens/__tests__/Imports.test.js', "import FooScreen from '../FooScreen';\n");
  put('src/screens/__tests__/Both.test.js', "const fs = require('fs'); const S = require('../FooScreen'); const t = fs.readFileSync('src/screens/FooScreen.js', 'utf8');\n");
  put('src/screens/__tests__/Unrelated.test.js', "const fs = require('fs'); const t = fs.readFileSync('src/screens/BarScreen.js', 'utf8');\n");
  put('src/screens/__tests__/Mentions.test.js', "// FooScreen is mentioned but nothing reads it\nexpect(1).toBe(1);\n");
  const tests = walkTests(path.join(dir, 'src'));
  const r = contractsFor('src/screens/FooScreen.js', tests, dir);

  test('finds the tests that read the file as text', () => {
    expect(r.reads).toEqual(['src/screens/__tests__/Both.test.js', 'src/screens/__tests__/Reads.guard.test.js']);
  });
  test('finds the tests that import it', () => {
    expect(r.imports).toEqual(['src/screens/__tests__/Both.test.js', 'src/screens/__tests__/Imports.test.js']);
  });
  test('does not list a test that reads another file or only mentions the name', () => {
    expect([...r.reads, ...r.imports].some((x) => /Unrelated|Mentions/.test(x))).toBe(false);
  });
});

describe('the command', () => {
  test('lists the guards that read HomeScreen on this tree and exits 0; no argument is exit 2', () => {
    const root = path.resolve(__dirname, '..', '..', '..');
    const out = execFileSync('node', ['scripts/ci/test-contracts.js', 'src/screens/HomeScreen.js'], { cwd: root, encoding: 'utf8' });
    expect(out).toMatch(/src\/screens\/HomeScreen\.js: \d+ tests? read it as text/);
    expect(out).toContain('[guard]');
    let code = 0;
    try { execFileSync('node', ['scripts/ci/test-contracts.js'], { cwd: root, stdio: 'pipe' }); } catch (e) { code = e.status; }
    expect(code).toBe(2);
  });
});
