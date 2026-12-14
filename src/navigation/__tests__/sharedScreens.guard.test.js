/**
 * F-334 (LOC-1026): one definition per route.
 *
 * Before this change 32 routes were written out in two to five stacks
 * (65 extra `<Stack.Screen>` copies), so a new option or outbound link on a
 * shared screen had to be copied into every hosting stack and a missed copy
 * silently diverged. Every route hosted by more than one stack now lives once
 * in SHARED_SCREENS (component and options) and each stack mounts it with
 * sharedScreen('Name'). This suite pins that:
 *   1. no route name is written as a literal <Stack.Screen> in more than one place;
 *   2. every sharedScreen('X') call names a SHARED_SCREENS entry;
 *   3. every SHARED_SCREENS entry is hosted by at least two stacks (else it
 *      belongs inline);
 *   4. the expanded source (what the older source guards read) still has the
 *      route in each hosting stack.
 */
const fs = require('fs');
const path = require('path');
const { expandSharedScreens } = require('../expandSharedScreens');

const raw = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');

const literal = [...raw.matchAll(/<Stack\.Screen\s+name="(\w+)"/g)].map((m) => m[1]);
const calls = [...raw.matchAll(/\{sharedScreen\('(\w+)'\)\}/g)].map((m) => m[1]);
const block = /const SHARED_SCREENS = \{([\s\S]*?)\n\};/.exec(raw);
const defined = [...block[1].matchAll(/^\s{2}(\w+): \{ component:/gm)].map((m) => m[1]);

const count = (arr) => arr.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {});

describe('F-334 one registration per route', () => {
  test('no route is written as a literal <Stack.Screen> more than once', () => {
    const dupes = Object.entries(count(literal)).filter(([, n]) => n > 1).map(([k]) => k);
    expect(dupes).toEqual([]);
  });

  test('a literal <Stack.Screen> never repeats a shared route', () => {
    expect(literal.filter((n) => defined.includes(n))).toEqual([]);
  });

  test('every sharedScreen call names a defined entry', () => {
    expect(calls.filter((n) => !defined.includes(n))).toEqual([]);
  });

  test('every defined entry is hosted by at least two stacks', () => {
    const hosted = count(calls);
    expect(defined.filter((n) => (hosted[n] || 0) < 2)).toEqual([]);
  });

  test('the expanded source registers every shared route in each hosting stack', () => {
    const expanded = expandSharedScreens(raw);
    const hosted = count(calls);
    const reg = count([...expanded.matchAll(/<Stack\.Screen\s+name="(\w+)"/g)].map((m) => m[1]));
    for (const n of defined) expect({ n, registrations: reg[n] }).toEqual({ n, registrations: hosted[n] });
  });
});
