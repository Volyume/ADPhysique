/**
 * Unmount every tree a suite mounts when the test that mounted it ends (LOC-1115).
 *
 * A react-test-renderer tree left mounted keeps its effects, listeners and timers alive for every later test in the
 * file. Measured on WorkoutSummaryScreen.pastSession: one Delete test took 142 ms alone and 0.4 to 1.4 s late in the
 * file, and the screen-mount suites go past Jest's 5 s per-test budget on a loaded machine (the review and QA runs are
 * niced) for that reason, not because the screen is slow. Calling installAutoUnmount() once at the top of a suite wraps
 * `create` so each tree is recorded, and an afterEach unmounts them inside act(). A test that unmounts its own tree is
 * unaffected (the second unmount is swallowed). Nothing else about the suite changes; no timeout is raised.
 */
function installAutoUnmount() {
  const renderer = require('react-test-renderer');
  if (renderer.__autoUnmountInstalled) return;
  const realCreate = renderer.create;
  const mounted = [];
  renderer.create = (...args) => {
    const tree = realCreate(...args);
    mounted.push(tree);
    return tree;
  };
  renderer.__autoUnmountInstalled = true;
  afterEach(async () => {
    while (mounted.length) {
      const tree = mounted.pop();
      // eslint-disable-next-line no-await-in-loop
      await renderer.act(async () => { try { tree.unmount(); } catch (_) { /* already unmounted by the test */ } });
    }
  });
}

module.exports = { installAutoUnmount };
