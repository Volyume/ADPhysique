// React 19 changed react-test-renderer so create() no longer flushes the initial
// render synchronously: the tree is empty until an act() pass runs, and reading
// tree.root throws "Can't access .root on unmounted test renderer". Our suites
// were written against React 18, where create() rendered in place, so dozens of
// `const tree = create(<X/>)` call sites broke after the SDK 54 / RN 0.81 /
// React 19 upgrade.
//
// This auto-mock (picked up automatically for the node module, the same way
// __mocks__/react-native.js is) wraps create() in act() so the initial mount
// flushes the way it used to. act and the renderer instance API pass straight
// through to the real module. Suites that already wrap create() in act() keep
// working: a nested act() just flushes and returns.
//
// 2026-12-23: every tree made here is also put on a list, and taken off it when
// the test unmounts it. jest.afterEnv.js unmounts whatever is still on the list
// when the test file ends, so a screen a test left up cannot re-render, log or
// import after Jest has torn the file down (the fault that kept GitHub's test
// job red from 2026-10-01 with every test passing).
const actual = jest.requireActual('react-test-renderer');

if (!global.__volyumeOpenTestTrees) global.__volyumeOpenTestTrees = new Set();

module.exports = {
  ...actual,
  create(element, options) {
    let tree;
    actual.act(() => {
      tree = actual.create(element, options);
    });
    const entry = { tree, act: actual.act };
    global.__volyumeOpenTestTrees.add(entry);
    // A file that draws hundreds of trees and unmounts each holds none of them.
    const unmount = tree.unmount;
    tree.unmount = (...rest) => {
      global.__volyumeOpenTestTrees.delete(entry);
      return unmount.apply(tree, rest);
    };
    return tree;
  },
};
