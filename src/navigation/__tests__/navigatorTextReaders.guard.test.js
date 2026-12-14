/**
 * F-334 follow-up (LOC-1026): the tools that read RootNavigator.js as text
 * must see every shared route in every hosting stack.
 *
 * Moving 32 routes into SHARED_SCREENS first dropped 31 screens from the
 * paper-render harness list (107 to 76) and made 35 live routes DEAD TARGETS
 * in the route-graph tool, with no error, because both parsers matched only a
 * literal `<Stack.Screen name= component=` element. Both now read the
 * navigator through src/navigation/expandSharedScreens.js. This suite pins:
 *   1. the harness parser returns at least one row per registration the navigator
 *      really makes (literal elements plus sharedScreen calls), and a row for
 *      every sharedScreen call in the stack that contains it;
 *   2. scripts/certification/route-graph.js and the harness registry both go
 *      through the expander (so a change to the registration shape that skips
 *      it fails here, not silently in a render list).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const raw = fs.readFileSync(path.join(ROOT, 'src/navigation/RootNavigator.js'), 'utf8');
const registry = require(path.join(ROOT, 'scripts/paper-render/registry.js'));

function stackAt(index) {
  const re = /^function (\w+Stack|MainTabs)\b/gm;
  let m;
  let name = null;
  while ((m = re.exec(raw)) && m.index < index) name = m[1];
  return name;
}

const literal = [...raw.matchAll(/<Stack\.Screen\s+name="(\w+)"/g)].length;
const sharedCalls = [...raw.matchAll(/\{sharedScreen\('(\w+)'\)\}/g)].map((m) => ({
  route: m[1],
  stack: stackAt(m.index),
}));

describe('tools that parse RootNavigator.js see shared routes', () => {
  const rows = registry.parseStackScreens();

  test('the harness parser finds every registration (literal and shared)', () => {
    // The parser also matches a few commented examples, so it can only find MORE than the
    // real registrations, never fewer (main: 183 rows for 174 elements).
    expect(rows.length).toBeGreaterThanOrEqual(literal + sharedCalls.length);
  });

  test('every sharedScreen call is a registration in the stack that contains it', () => {
    const have = new Set(rows.map((r) => `${r.stack}:${r.route}`));
    const missing = sharedCalls.filter((c) => !have.has(`${c.stack}:${c.route}`)).map((c) => `${c.stack}:${c.route}`);
    expect(missing).toEqual([]);
  });

  test('every SHARED_SCREENS route is in the render list', () => {
    const listed = new Set(registry.registeredScreens().screens.flatMap((s) => s.routes.map((r) => r.route)));
    const block = /const SHARED_SCREENS = \{([\s\S]*?)\n\};/.exec(raw)[1];
    const shared = [...block.matchAll(/^\s{2}(\w+): \{ component:/gm)].map((m) => m[1]);
    expect(shared.filter((r) => !listed.has(r))).toEqual([]);
  });

  test('route-graph and the harness registry both read the expanded source', () => {
    const graph = fs.readFileSync(path.join(ROOT, 'scripts/certification/route-graph.js'), 'utf8');
    const reg = fs.readFileSync(path.join(ROOT, 'scripts/paper-render/registry.js'), 'utf8');
    expect(graph).toMatch(/expandSharedScreens\(fs\.readFileSync\(navPath/);
    expect(reg).toMatch(/expandSharedScreens\(fs\.readFileSync\(NAVIGATOR/);
  });
});
