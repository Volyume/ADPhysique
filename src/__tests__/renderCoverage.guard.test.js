/**
 * src/__tests__/renderCoverage.guard.test.js
 *
 * Founder order: every registered screen has a frame in dark, light and largest text, for every state that changes what
 * is drawn (empty, loading, error, offline, calm mode, open flag, paused coaching, first week, a full account), and a
 * check fails when a screen or state has none. The harness that draws them (scripts/paper-render, "State coverage") is
 * kept out of npm test, so this reads the index it committed (docs/design/render-coverage/state-coverage.json) against
 * the navigator, and runs nothing.
 *
 * Fails when: a registered screen is missing from the index or the index names one no longer registered; any screen
 * lacks any state in any appearance; any entry is neither a frame nor the same as full, or records a failed mount.
 */
const fs = require('node:fs');
const path = require('node:path');
const { registeredScreens } = require('../../scripts/paper-render/registry');
const {
  STATE_NAMES, APPEARANCES, INDEX_PATH, buildIndex, checkCoverage, diffIndex, formatIndex,
} = require('../../scripts/paper-render/coverageCheck');

const SCREENS = ['AScreen', 'BScreen'];
/** One appearance's results.json as the harness writes it: B's calm frame is B's full frame. */
const run = (appearance) => ({
  appearance,
  screens: SCREENS,
  results: Object.fromEntries(SCREENS.map((s) => [s, Object.fromEntries(STATE_NAMES.map((n) => [n, {
    mounted: true, hash: `${s}-${n}-${appearance}`, ...(s === 'BScreen' && n === 'calm' ? { sameAs: 'full' } : {}),
  }]))])),
});
const complete = () => buildIndex(APPEARANCES.map(run));

describe('the state-coverage check', () => {
  test('a complete index passes, and records frames and sameness', () => {
    const index = complete();
    expect(checkCoverage(index, SCREENS)).toEqual([]);
    expect(index.coverage.AScreen.full.dark).toEqual({ frame: 'AScreen-full-dark' });
    expect(index.coverage.BScreen.calm.fs2).toEqual({ sameAs: 'full' });
    expect(index.summary.perAppearance.light).toEqual({ frames: 17, sameAsFull: 1, failed: 0 });
    expect(JSON.parse(formatIndex(index))).toEqual(index);
  });

  test('a registered screen missing from the index fails', () => {
    expect(checkCoverage(complete(), [...SCREENS, 'CScreen'])).toEqual(['CScreen: registered in the navigator but missing from the index']);
  });

  test('a screen the index still names but the navigator does not fails', () => {
    expect(checkCoverage(complete(), ['AScreen'])).toEqual(['BScreen: in the index but no longer registered in the navigator']);
  });

  test('a missing state fails', () => {
    const index = complete();
    delete index.coverage.AScreen.offline;
    expect(checkCoverage(index, SCREENS)).toEqual(['AScreen / offline: no entry for this state']);
  });

  test('a missing appearance fails, and so does an appearance that was never run', () => {
    const index = complete();
    delete index.coverage.AScreen.error.fs2;
    expect(checkCoverage(index, SCREENS)).toEqual(['AScreen / error / fs2: no frame for this appearance']);
    expect(checkCoverage(buildIndex([run('dark'), run('light')]), SCREENS)).toHaveLength(SCREENS.length * STATE_NAMES.length);
  });

  test('a failed mount fails with its message', () => {
    const dark = run('dark');
    dark.results.AScreen.flag = { mounted: false, error: 'boom\n  at x' };
    const index = buildIndex([dark, run('light'), run('fs2')]);
    expect(checkCoverage(index, SCREENS)).toEqual(['AScreen / flag / dark: did not mount (boom)']);
  });

  test('an entry that is neither a frame nor the same as full fails, and full cannot be the same as itself', () => {
    const index = complete();
    index.coverage.AScreen.calm.dark = {};
    index.coverage.AScreen.full.dark = { sameAs: 'full' };
    expect(checkCoverage(index, SCREENS)).toHaveLength(2);
  });

  test('a changed frame is named by screen, state and appearance', () => {
    const fresh = complete();
    fresh.coverage.BScreen.paused.light = { frame: 'other' };
    expect(diffIndex(complete(), complete())).toEqual([]);
    expect(diffIndex(complete(), fresh)).toEqual(['BScreen / paused / light: committed frame BScreen-paused-light, now frame other']);
  });
});

describe('the committed index covers the navigator', () => {
  test('every registered screen has every state in dark, light and largest text', () => {
    const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
    const registered = registeredScreens().screens.map((s) => s.component);
    expect(registered.length).toBeGreaterThan(100);
    // A failure here: run the state-coverage pass and commit the new index (scripts/paper-render/README.md).
    expect({ index: path.basename(INDEX_PATH), problems: checkCoverage(index, registered) }).toEqual({ index: 'state-coverage.json', problems: [] });
  });
});
