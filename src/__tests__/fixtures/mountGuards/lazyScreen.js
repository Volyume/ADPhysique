// Fixture for src/__tests__/mountGuards.test.js: a "screen" that requires one
// module lazily, the way ActiveWorkoutScreen requires its lazy modules while
// it runs. Each module records that it was loaded.
global.__mountGuardsFixtureLoads = (global.__mountGuardsFixtureLoads || []).concat('lazyScreen');

function LazyScreen() {
  require('./lazyDependency');
  return null;
}

module.exports = { __esModule: true, default: LazyScreen };
