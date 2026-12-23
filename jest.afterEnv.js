/* global jest, afterAll */
/**
 * jest.afterEnv.js: every test file closes cleanly.
 *
 * WHY. Jest tears a file's environment down the moment its last test ends.
 * Anything the file left going then runs against nothing: a screen still
 * mounted re-renders and React logs ("Cannot log after tests are done"), and
 * background work the app starts on purpose without waiting for it (a pref
 * pushed on the next tick, a plan's loops prefetched after a save) reaches a
 * lazy `require` ("You are trying to import a file after the Jest environment
 * has been torn down"). Run in one process, as CI does, Jest sets the exit
 * code to 1 for either message, so a run in which every test passed still
 * failed. That kept GitHub's test job red from 2026-10-01.
 *
 * WHAT. After the last test of every file, in this order:
 *   1. real timers back, so the steps below are not waiting on a fake clock;
 *   2. every tree made with react-test-renderer's `create` and not yet
 *      unmounted is unmounted inside act(), so effects clean up and nothing
 *      re-renders later;
 *   3. queued work is allowed to finish: a few turns of the timer queue.
 *      One turn runs every promise continuation that is ready (the microtask
 *      queue empties completely between timers) and every zero-delay timer
 *      queued before it, in order. Each further turn covers one more hop from
 *      a timer back into promises. This is ordering, not a wait on the clock:
 *      it finishes work made only of promises and zero-delay timers, however
 *      long that work takes.
 *
 * WHAT IT DOES NOT COVER, on purpose: work that waits on a real delay or on
 * real input and output. A test must not start that; `scripts/jest-run.cjs`
 * fails the run and names the file when one does.
 */
const OPEN = '__volyumeOpenTestTrees';
if (!global[OPEN]) global[OPEN] = new Set();

jest.mock('react-test-renderer', () => {
  const actual = jest.requireActual('react-test-renderer');
  const create = (...args) => {
    const tree = actual.create(...args);
    const entry = { tree, act: actual.act };
    global.__volyumeOpenTestTrees.add(entry);
    // A test that unmounts its own tree takes it off the list, so a file that draws hundreds of trees holds none of them.
    const unmount = tree.unmount;
    tree.unmount = (...rest) => {
      global.__volyumeOpenTestTrees.delete(entry);
      return unmount.apply(tree, rest);
    };
    return tree;
  };
  return { ...actual, create };
});

const TURNS = 5;

afterAll(async () => {
  try { jest.useRealTimers(); } catch (_) { /* timers were never faked */ }
  const open = [...global[OPEN]];
  global[OPEN].clear();
  for (const { tree, act } of open) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { tree.unmount(); });
    } catch (_) { /* a tree whose test already tore it down, or whose unmount throws: nothing left to close */ }
  }
  for (let i = 0; i < TURNS; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { setTimeout(resolve, 0); });
  }
});
