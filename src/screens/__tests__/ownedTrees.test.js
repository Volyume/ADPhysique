/**
 * ownedTrees.js (LOC-742 Step 6, CEO direction on LOC-811).
 *
 * The mounting suites kept their tree in one file-wide variable. When a test
 * ran past Jest's 5000 ms limit on a loaded host, Jest moved on but that test's
 * body kept running into the next tests: it overwrote the shared variable, so a
 * later afterEach unmounted the wrong tree, and its act() calls overlapped the
 * next tests' ("You seem to have overlapping act() calls"), which unmounted their
 * renderers ("Can't access .root on unmounted test renderer").
 *
 * Deliberate reproduction on the real suite (BodyMetricsScreen.d214, 41 tests),
 * one 6 s stall inside the first mount() to force one timeout:
 *   old harness: 25 failed, 16 passed (1 timeout + 24 unmounted-renderer failures)
 *   ownedTrees : 1 failed, 40 passed (only the stalled test's own timeout)
 * (Temporary copies, deleted; no limit was raised and nothing was retried.)
 *
 * This file pins the mechanism at the small scale, with no screen and no timers:
 *   1. the OLD single-variable pattern, written out: the stray body's late write
 *      makes the next test's afterEach unmount the WRONG tree and leave the
 *      next test's own tree mounted;
 *   2. ownedTrees: the stray body is stopped, and the next test's tree is untouched.
 * A test is ended (`end()`, what afterEach does) while its body is still
 * awaiting: exactly what Jest does at the limit.
 */
import { create, act } from 'react-test-renderer';
import { View } from 'react-native';
import { createOwnedTrees, StaleTestBody } from './ownedTrees';

const mountTree = async () => {
  let tree;
  await act(async () => { tree = create(<View testID="t" />); });
  return tree;
};
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
const isUnmounted = (tree) => {
  try { void tree.root; return false; } catch (e) { return /unmounted test renderer/.test(e.message); }
};

describe('the OLD pattern (one file-wide variable): the defect', () => {
  test('a timed-out test\'s stray body overwrites the variable, so the next test\'s afterEach unmounts the WRONG tree', async () => {
    let mounted = null; // exactly what the suites had
    const afterEach = async () => { if (mounted) { await act(async () => { mounted.unmount(); }); mounted = null; } };
    const hold = gate();

    // Test A: mounts, then waits past its limit.
    const treeA = await mountTree();
    mounted = treeA;
    const strayA = (async () => {
      await hold.p; // still running after Jest has moved on
      const lateTree = await mountTree();
      mounted = lateTree; // the stray body writes the shared variable...
    })();
    await afterEach(); // Jest ran afterEach at the timeout: A's tree unmounted

    // Test B starts and mounts its own tree.
    const treeB = await mountTree();
    mounted = treeB;
    hold.open();
    await strayA; // ...and now `mounted` is A's late tree, not B's.

    const lateTree = mounted; // A's late tree, not B's
    await afterEach(); // B's afterEach unmounts what `mounted` holds: A's late tree
    expect(isUnmounted(lateTree)).toBe(true); // the wrong tree was unmounted...
    expect(isUnmounted(treeB)).toBe(false); // ...and B's own tree is left mounted
    expect(isUnmounted(treeA)).toBe(true);
    await act(async () => { treeB.unmount(); });
  });
});

describe('ownedTrees: each test owns its trees', () => {
  const owned = createOwnedTrees({ act });

  test('end() unmounts exactly the trees the test tracked', async () => {
    owned.begin();
    const a = await owned.track(await mountTree());
    const b = await owned.track(await mountTree());
    await owned.end();
    expect(isUnmounted(a)).toBe(true);
    expect(isUnmounted(b)).toBe(true);
  });

  test('a tree the test already unmounted itself is not a problem at end()', async () => {
    owned.begin();
    const a = await owned.track(await mountTree());
    await act(async () => { a.unmount(); });
    await expect(owned.end()).resolves.toBeUndefined();
  });

  test('a timed-out test\'s stray body is stopped, and the NEXT test\'s tree is untouched', async () => {
    const hold = gate();

    // Test A: tracks a tree, then waits past its limit (the helpers read the epoch when they are called).
    owned.begin();
    const epochA = owned.epoch();
    const treeA = await owned.track(await mountTree());
    const strayA = (async () => {
      await hold.p; // a helper's await, still running after Jest has moved on
      owned.guard(epochA); // what mount/settle/press do as each awaited step returns
      throw new Error('the stray body must never get past the guard');
    })();
    const strayAOutcome = strayA.catch((e) => e);
    await owned.end(); // afterEach at the timeout

    // Test B: begins and mounts its own tree.
    owned.begin();
    const treeB = await owned.track(await mountTree());
    hold.open();
    const outcome = await strayAOutcome;

    expect(outcome).toBeInstanceOf(StaleTestBody);
    expect(isUnmounted(treeA)).toBe(true); // A's own tree went with A
    expect(isUnmounted(treeB)).toBe(false); // B's tree is untouched
    expect(() => treeB.root).not.toThrow();
    expect(owned.owns(treeA)).toBe(false);
    expect(owned.owns(treeB)).toBe(true);
    await owned.end(); // B's afterEach unmounts B's own tree
    expect(isUnmounted(treeB)).toBe(true);
  });

  test('a stray body that mounts a tree AFTER its test ended has that tree unmounted at once and is stopped; the next test\'s tree is untouched', async () => {
    const hold = gate();
    owned.begin();
    const epochA = owned.epoch();
    const strayA = (async () => {
      await hold.p;
      const late = await mountTree();
      await owned.track(late, epochA); // stale: unmounts `late` and throws
    })();
    const strayAOutcome = strayA.catch((e) => e);
    await owned.end();

    owned.begin();
    const treeB = await owned.track(await mountTree());
    hold.open();
    expect(await strayAOutcome).toBeInstanceOf(StaleTestBody);
    expect(isUnmounted(treeB)).toBe(false);
    expect(owned.owns(treeB)).toBe(true);
    await owned.end();
  });

  test('a tree from a finished test is not owned by the running one, so a stray press or typeInto is refused', async () => {
    owned.begin();
    const treeA = await owned.track(await mountTree());
    await owned.end();
    owned.begin();
    expect(owned.owns(treeA)).toBe(false);
    await owned.end();
  });
});
