/**
 * wallClockBudget.guard.test.js (LOC-873, F-377, F-360, F-376; the owner's
 * ruling on LOC-894, 3 Dec 2026).
 *
 * What it pins: no test measures how long something took by subtracting two
 * readings of a clock (`Date.now() - start`, `performance.now() - start`,
 * `process.hrtime`) and compares that with a ceiling. Such a bound measures the
 * shared server's load, not the code: the fuzzy-search keystroke bound read 574
 * and 704 ms on a busy machine and a few ms on an idle one, and failed under CPU
 * load on an unchanged tree (reproduced 3 Dec on origin/main 541118a9e). The
 * load-independent form is processor time: src/__tests__/helpers/cpuBudget.js.
 *
 * How it finds them: from the syntax tree, never a text match, so a clock read
 * quoted in a source assertion or a comment is not counted. A variable that
 * holds a clock reading, subtracted from another clock reading, is an elapsed
 * time. `Date.now() - 86400000` (a date built from now) is not. A test that
 * really must read a clock difference marks the line `// wall-clock-ok: <why>`.
 *
 * It does not cover: a clock read through another name (`const { now } =
 * performance`), a difference taken in a helper module the test only calls, or
 * `jest.useFakeTimers` time (a fake clock is deterministic).
 */
const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = path.resolve(__dirname, '..', '..');

function isClockCall(node) {
  if (!node || node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') return false;
  const { object, property } = node.callee;
  if (object.type !== 'Identifier' || property.type !== 'Identifier') return false;
  return (object.name === 'Date' && property.name === 'now')
    || (object.name === 'performance' && property.name === 'now')
    || (object.name === 'process' && property.name === 'hrtime');
}

/** Lines of `src` that compute an elapsed time from two clock readings. */
function elapsedClockLines(src) {
  if (!/Date\.now|performance\.now|hrtime/.test(src)) return [];
  const ast = parser.parse(src, { sourceType: 'unambiguous', plugins: ['jsx'], errorRecovery: true });
  const lines = src.split('\n');
  const clockVars = new Set();
  traverse(ast, {
    VariableDeclarator(p) {
      if (p.node.id.type === 'Identifier' && isClockCall(p.node.init)) clockVars.add(p.node.id.name);
    },
    AssignmentExpression(p) {
      if (p.node.left.type === 'Identifier' && isClockCall(p.node.right)) clockVars.add(p.node.left.name);
    },
  });
  const found = [];
  const isReading = (n) => isClockCall(n) || (n.type === 'Identifier' && clockVars.has(n.name));
  traverse(ast, {
    BinaryExpression(p) {
      const { operator, left, right } = p.node;
      if (operator !== '-') return;
      if (!(isReading(left) && isReading(right))) return;
      if (!isClockCall(left) && !isClockCall(right)) return; // two stored readings: still elapsed, but only flag when one is live
      const line = p.node.loc.start.line;
      const marked = [line, line - 1, line - 2].some((l) => /wall-clock-ok:\s*\S/.test(lines[l - 1] || ''));
      if (!marked) found.push(line);
    },
  });
  return found;
}

function testSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.claude' || entry.name === '.paperclip') continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) testSourceFiles(p, out);
    else if (/\.js$/.test(entry.name) && (/\.test\.js$/.test(entry.name) || p.split(path.sep).includes('__tests__'))) out.push(p);
  }
  return out;
}

describe('the scanner', () => {
  test('flags an elapsed-time bound written with either clock and with hrtime', () => {
    expect(elapsedClockLines("const t0 = Date.now();\nwork();\nexpect(Date.now() - t0).toBeLessThan(30);")).toEqual([3]);
    expect(elapsedClockLines("const s = performance.now();\nwork();\nconst ms = performance.now() - s;")).toEqual([3]);
    expect(elapsedClockLines("const a = process.hrtime();\nwork();\nconst d = process.hrtime() - a;")).toEqual([3]);
    expect(elapsedClockLines("let t;\nt = Date.now();\nconst r = { ms: Date.now() - t };")).toEqual([3]);
  });

  test('leaves a date built from now, a clock inside a string or comment, and the processor-time form alone', () => {
    expect(elapsedClockLines('const at = Date.now() - 3 * 86400000;\nconst d = Date.now() - DAY;')).toEqual([]);
    expect(elapsedClockLines("// Date.now() - start\nexpect(SRC).toContain('Date.now() - lastLoadRef.current < 800');")).toEqual([]);
    expect(elapsedClockLines("const { cpuMs } = measureCpu(() => work());\nexpect(cpuMs).toBeLessThan(30);")).toEqual([]);
  });

  test('a marked line is allowed, with its reason', () => {
    expect(elapsedClockLines("const t0 = Date.now();\n// wall-clock-ok: asserts the real debounce waits at least 350 ms\nconst waited = Date.now() - t0;")).toEqual([]);
    expect(elapsedClockLines("const t0 = Date.now();\n// wall-clock-ok:\nconst waited = Date.now() - t0;")).toEqual([3]);
  });
});

describe('no test or test helper in the tree subtracts two clock readings', () => {
  const files = [...testSourceFiles(path.join(ROOT, 'src')), ...testSourceFiles(path.join(ROOT, 'scripts'))]
    .filter((f) => f !== __filename);

  test('the scan covers the suites', () => {
    expect(files.length).toBeGreaterThan(500);
  });

  test('none does (use measureCpu, measureCpuBest or measureCpuAsync from src/__tests__/helpers/cpuBudget.js)', () => {
    const offenders = [];
    for (const f of files) {
      for (const line of elapsedClockLines(fs.readFileSync(f, 'utf8'))) offenders.push(`${path.relative(ROOT, f)}:${line}`);
    }
    expect(offenders).toEqual([]);
  }, 120000);
});
