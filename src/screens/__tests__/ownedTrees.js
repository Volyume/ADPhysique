/**
 * ownedTrees: every test owns the renderers it mounts (LOC-742 Step 6, CEO
 * direction on LOC-811).
 *
 * The mounting suites used to keep the current tree in ONE file-wide variable
 * (`let mounted`) and unmount it in `afterEach`. When a test ran past Jest's
 * 5000 ms limit on a loaded host, Jest moved on but that test's body kept
 * running. Its later `mounted = tree` overwrote the next test's variable, so the
 * next test's `afterEach` unmounted the WRONG tree, and a stray `mount()` or
 * `setup()` rewrote the shared mocks under the next test. One load-driven
 * timeout then failed every test after it ("Can't access .root on unmounted
 * test renderer").
 *
 * Here each test begins a fresh epoch and owns the trees it tracks:
 *   - `track(tree, epoch)` adds a tree to the current test. A tree tracked by a
 *     body whose test has ended is unmounted at once and the body is stopped
 *     (it can never leave a tree behind or touch a later test's);
 *   - `end()` (afterEach) unmounts exactly the trees this test tracked and
 *     closes the epoch, so a stray body is stale from that moment;
 *   - `guard(epoch)` throws StaleTestBody when the caller's test has ended. The
 *     helpers call it as each awaited step returns, so a body that timed out stops
 *     at its next helper return instead of running on into the next test.
 * It changes nothing a test asserts and adds no retry and no longer limit.
 */
class StaleTestBody extends Error {
  constructor() {
    super('This test has already ended (it timed out); its body stops here so it cannot disturb a later test.');
    this.name = 'StaleTestBody';
  }
}

function createOwnedTrees({ act }) {
  let epoch = 0;
  let trees = [];
  const unmount = (tree) => act(async () => { tree.unmount(); });
  return {
    StaleTestBody,
    /** beforeEach: a new test, a new epoch, no trees. */
    begin() { epoch += 1; trees = []; },
    /** The epoch of the test now running; capture it before the first await of a helper. */
    epoch() { return epoch; },
    /** Stops the caller if its test has ended. */
    guard(startEpoch) { if (startEpoch !== epoch) throw new StaleTestBody(); },
    /** True while `tree` belongs to the test now running. */
    owns(tree) { return trees.includes(tree); },
    /** Adds `tree` to the running test; a stale caller's tree is unmounted and the caller stopped. */
    async track(tree, startEpoch = epoch) {
      if (startEpoch !== epoch) { await unmount(tree); throw new StaleTestBody(); }
      trees.push(tree);
      return tree;
    },
    /** afterEach: unmount exactly this test's trees, then close the epoch so a stray body is stale. */
    async end() {
      const mine = trees;
      trees = [];
      epoch += 1;
      for (const tree of mine) {
        // eslint-disable-next-line no-await-in-loop
        await unmount(tree);
      }
    },
  };
}

module.exports = { createOwnedTrees, StaleTestBody };
