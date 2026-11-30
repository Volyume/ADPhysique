/**
 * Source guard (LOC-837): a screen is loaded at collection time, never by the
 * test that mounts it.
 *
 * Every agent run starts with a cold Jest cache. The first require of a screen
 * then transforms and evaluates its whole import graph (8 to 34 s measured on
 * the shared server). When that require sits inside a test or a helper a test
 * calls, the load is charged to that test's limit: the test times out, the
 * half-finished mount bleeds into the ones after it, and one cold load becomes
 * dozens of failures that all pass warm. The default 5 s limit hits harder than
 * a raised one, so this is not only about files that call jest.setTimeout.
 *
 * This suite scans EVERY *.test.js under src with a real parse (comments and
 * strings that merely mention a require are not code), so a new or copied test
 * cannot bring the defect back. The rule, per file:
 *
 *   A require of a screen (a path ending in "Screen", or one under screens/)
 *   that runs inside a test or helper is allowed only if the same file also
 *   requires that screen at COLLECTION time: at file scope, inside a describe
 *   callback, or inside jest.isolateModules at either of those. Collection time
 *   runs before any test, outside every test limit, and warms the transform
 *   cache for a later in-test require (needed when the test must reset the
 *   module registry and take a fresh instance).
 *
 * A template path (`../screens/${name}`) at collection time covers the screens
 * under that directory (a preload loop). A template that names a screen variable
 * (`../${screenFile}`) is read as a screen require. There is no allowlist: a file that
 * needs an exception should be fixed the same way instead.
 *
 * It times nothing. It reads sources, so it fails the same way on a warm cache.
 */
const fs = require('fs');
const path = require('path');
const { parseSync } = require('@babel/core');

const SRC = path.join(__dirname, '..');

// ─── The scanner ──────────────────────────────────────────────────────────────

const SCREEN_LITERAL = /(?:^|\/)[A-Za-z0-9]*Screen$|\/screens\/[A-Za-z]/;
const SCREEN_TEMPLATE_HEAD = /\/screens\/$/;

/** Name a call's callee as a dotted path: jest.isolateModules, describe.each.x */
function calleeName(callee) {
  if (!callee) return '';
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && !callee.computed) {
    const base = calleeName(callee.object);
    return base ? `${base}.${callee.property.name}` : '';
  }
  // describe.each([...])('name', fn): the callee is itself a call.
  if (callee.type === 'CallExpression') return calleeName(callee.callee);
  return '';
}

const isFunction = (n) => n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionDeclaration';

/** A function whose body runs while the file is being collected, before any test. */
function isCollectionCallback(fnNode, parent) {
  if (!parent || parent.type !== 'CallExpression' || !parent.arguments.includes(fnNode)) return false;
  const name = calleeName(parent.callee);
  return /^describe(\.|$)/.test(name) || name === 'jest.isolateModules';
}

/** The path a require() names: { kind: 'literal' | 'template', value } or null. */
function requireTarget(node) {
  // jest.requireActual loads (and transforms) the real module just the same.
  if (node.type !== 'CallExpression' || !['require', 'jest.requireActual'].includes(calleeName(node.callee))) return null;
  const arg = node.arguments[0];
  if (!arg) return null;
  if (arg.type === 'StringLiteral') return { kind: 'literal', value: arg.value };
  if (arg.type === 'TemplateLiteral') {
    // Named for the screen it picks: `../${screenFile}` counts, `../${anything}` does not.
    const first = arg.expressions[0];
    return { kind: 'template', value: arg.quasis[0].value.cooked, named: first?.type === 'Identifier' && /screen/i.test(first.name) };
  }
  return null;
}

const isScreenTarget = (t) => (t.kind === 'literal' ? SCREEN_LITERAL.test(t.value) : (SCREEN_TEMPLATE_HEAD.test(t.value) || t.named));

/** Every screen require in `source`: { target, line, atCollection }. */
function scanScreenRequires(source, file = 'inline.test.js') {
  const ast = parseSync(source, {
    filename: file, babelrc: false, configFile: false, sourceType: 'unambiguous',
    parserOpts: { plugins: ['jsx'] },
  });
  const found = [];
  (function visit(node, ancestors) {
    if (node == null || typeof node.type !== 'string') return;
    const target = requireTarget(node);
    if (target && isScreenTarget(target)) {
      let atCollection = true;
      for (let i = 0; i < ancestors.length; i++) {
        const a = ancestors[i];
        if (isFunction(a) && !isCollectionCallback(a, ancestors[i - 1])) { atCollection = false; break; }
      }
      found.push({ target, line: node.loc.start.line, atCollection });
    }
    const next = ancestors.concat(node);
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments') continue;
      const child = node[key];
      if (Array.isArray(child)) child.forEach((c) => visit(c, next));
      else if (child && typeof child.type === 'string') visit(child, next);
    }
  }(ast.program, []));
  return found;
}

/** The in-test screen requires that no collection-time require of the same screen covers. */
function findColdLoads(source, file) {
  const found = scanScreenRequires(source, file);
  const collection = found.filter((f) => f.atCollection).map((f) => f.target);
  const covered = (t) => collection.some((c) => {
    if (c.kind === 'literal') return t.kind === 'literal' && c.value === t.value;
    // A collection-time template (a preload loop) covers its whole directory.
    return t.value.startsWith(c.value);
  });
  return found.filter((f) => !f.atCollection && !covered(f.target));
}

// ─── The scanner, pinned on snippets ──────────────────────────────────────────

describe('the scanner tells a cold load from a collection-time one', () => {
  const flagged = (src) => findColdLoads(src).map((f) => f.line);

  test('a require inside a test, with nothing at collection time, is a cold load', () => {
    expect(flagged("test('a', () => { const S = require('../HomeScreen').default; });")).toEqual([1]);
  });

  test('a require inside a helper a test calls is a cold load', () => {
    expect(flagged("async function mount() { const S = require('../PlansScreen').default; }")).toEqual([1]);
  });

  test('a lazy arrow assigned inside describe is still a cold load', () => {
    expect(flagged("describe('x', () => { const S = () => require('../ProOnboardingScreen').default; });")).toEqual([1]);
  });

  test('a file-scope require is not, and neither is one in a describe body', () => {
    expect(flagged("const S = require('../HomeScreen').default;")).toEqual([]);
    expect(flagged("describe('x', () => { const S = require('../HomeScreen').default; });")).toEqual([]);
  });

  test('a file-scope require covers the same screen required again in a test', () => {
    const src = "const S = require('../HomeScreen').default;\ntest('a', () => { require('../HomeScreen'); });";
    expect(flagged(src)).toEqual([]);
  });

  test('it covers only that screen', () => {
    const src = "const S = require('../HomeScreen').default;\ntest('a', () => { require('../PlansScreen'); });";
    expect(flagged(src)).toEqual([2]);
  });

  test('a preload loop over a screens template covers every screen under it', () => {
    const src = "for (const n of NAMES) { try { require(`../screens/${n}`); } catch (_) {} }\n"
      + "test('a', () => { require('../screens/ActiveWorkoutScreen'); require(`../screens/${x}`); });";
    expect(flagged(src)).toEqual([]);
  });

  test('a collection-time isolateModules preload covers a fresh in-test require', () => {
    const src = "describe('x', () => {\n  jest.isolateModules(() => { require('../CoachOutputScreen'); });\n"
      + "  test('a', () => { jest.resetModules(); require('../CoachOutputScreen'); });\n});";
    expect(flagged(src)).toEqual([]);
  });

  test('an isolateModules inside a test is not collection time', () => {
    expect(flagged("test('a', () => { jest.isolateModules(() => { require('../CoachOutputScreen'); }); });")).toEqual([1]);
  });

  test('a template that names a screen variable is a screen require', () => {
    expect(flagged("function mount(screenFile) { return require(`../${screenFile}`).default; }")).toEqual([1]);
    expect(flagged("function f(x) { return require(`../${x}`); }")).toEqual([]);
  });

  test('jest.requireActual of a screen is a cold load too', () => {
    expect(flagged("test('a', () => { jest.requireActual('../HomeScreen'); });")).toEqual([1]);
    expect(flagged("jest.requireActual('../HomeScreen');")).toEqual([]);
  });

  test('a string that merely mentions a require is not a require', () => {
    expect(flagged("expect(src).toMatch(\"require('../HomeScreen')\"); // require('../HomeScreen')")).toEqual([]);
  });

  test('requires of things that are not screens are left alone', () => {
    expect(flagged("test('a', () => { require('../../lib/database'); require('../ScreenReaderHint'); });")).toEqual([]);
  });
});

describe('the whole-tree scan applies every scanner rule (it cannot drift from the pins above)', () => {
  const scan = (source) => offendersIn(['/x/src/screens/__tests__/probe.test.js'], () => source);

  test('a template naming a screen variable, in a helper, is reported', () => {
    expect(scan('function mount(screenFile) { return require(`../${screenFile}`).default; }')).toHaveLength(1);
  });

  test('a jest.requireActual of a screen, in a test, is reported', () => {
    expect(scan("test('a', () => { jest.requireActual('../HomeScreen'); });")).toHaveLength(1);
  });

  test('the filter lets through every shape the scanner recognises as a screen', () => {
    const shapes = [
      "function f() { require('../HomeScreen'); }",
      "function f() { require('../../screens/anything'); }",
      'function f(screenFile) { require(`../${screenFile}`); }',
      'function f(name) { require(`../screens/${name}`); }',
      "function f() { jest.requireActual('../PlansScreen'); }",
    ];
    for (const shape of shapes) expect(scan(shape)).toHaveLength(1);
  });

  test('a literal screen require in a helper is reported, and one covered at file scope is not', () => {
    expect(scan("function mount() { return require('../HomeScreen'); }")).toHaveLength(1);
    expect(scan("require('../HomeScreen');\nfunction mount() { return require('../HomeScreen'); }")).toHaveLength(0);
  });
});

// ─── The class, across every test file ───────────────────────────────────────

// Parsing every test file costs about 13 s on the shared server, so a file is parsed
// only if it could hold a screen require. This must stay a SUPERSET of what
// isScreenTarget accepts, and so it is case-insensitive: a literal ending in
// "Screen", a path under screens/, and a template naming a screen variable all
// contain "screen" inside the require's argument. The pins on offendersIn below
// run the snippets through this filter, so the two cannot drift apart unseen.
const COULD_REQUIRE_A_SCREEN = /require(?:Actual)?\(\s*[`'"][^`'"]*screen/i;

/** The whole-tree scan. */
function offendersIn(files, readFile) {
  const offenders = [];
  for (const file of files) {
    if (file === __filename) continue;
    const source = readFile(file);
    if (!COULD_REQUIRE_A_SCREEN.test(source)) continue;
    for (const hit of findColdLoads(source, file)) {
      offenders.push(`${path.relative(SRC, file)}:${hit.line} requires ${hit.target.kind === 'template' ? `${hit.target.value}\${...}` : hit.target.value} inside a test or helper`);
    }
  }
  return offenders;
}

function testFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...testFiles(full));
    else if (entry.name.endsWith('.test.js')) out.push(full);
  }
  return out;
}

describe('no test under src loads a screen inside a test or helper', () => {
  const files = testFiles(SRC);

  test('the scan sees the suites it exists to protect', () => {
    // A scan that found nothing would pass for the wrong reason.
    expect(files.length).toBeGreaterThan(100);
    const names = files.map((f) => path.basename(f));
    expect(names).toEqual(expect.arrayContaining(['HomeScreen.d231Today.test.js', 'persistence.test.js']));
  });

  test('every screen require in a test or helper is covered by a collection-time one', () => {
    expect(offendersIn(files, (f) => fs.readFileSync(f, 'utf8'))).toEqual([]);
  });
});
