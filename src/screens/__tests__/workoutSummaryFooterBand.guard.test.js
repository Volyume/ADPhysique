/**
 * R2-5 / R2-6 (remediation 2026-07-11, founder device walk build 2684): the
 * STRUCTURAL fix of the workout-summary footer / scroll / tab-bar / mini-bar
 * system as ONE layout model, after three point-patches in two weeks failed.
 *
 * The layout contract this pins:
 *   1. No phantom band. On WorkoutSummary the VolyumeTabBar band is visible
 *      (the screen lives inside HomeStack/ProgressStack), but the
 *      ActiveSessionMiniBar above the tab row renders NOTHING once the session
 *      is finished, because the finish flow clears `activeWorkout` (endWorkout)
 *      BEFORE it shows the summary. A hidden mini-bar reserves no height, so
 *      there is no dead band between the sticky footer and the tab bar.
 *      (The founder's ~70dp band was NOT the mini-bar - it was the screen
 *      double-claiming the system bottom inset; refuted here + fixed by the
 *      edges=['top'] change pinned in bottomBarInset.guard.test.js.)
 *   2. Scroll content padding is independent of the footer's height. The sticky
 *      footer is a normal-flow SIBLING below the scroll, never an overlay, so
 *      the scroll's bottom padding is its own rhythm (styles.content ->
 *      spacing.xxxl) and the old footerHeight measurement plumbing is gone.
 *
 * The render section mounts the real VolyumeTabBar + ActiveSessionMiniBar in
 * the post-finish state; the source section pins the finish-flow ordering and
 * the food-design-standard compliance pass on the summary chrome. The whole
 * WorkoutSummaryScreen is impractical to mount (SQLite/wellbeing/mesocycle -
 * see its own guard tests' headers), so the layout model is pinned at the tab
 * band (render) plus source, exactly as bottomBarInset.guard.test.js does.
 */
import fs from 'fs';
import path from 'path';
import { create } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  getFocusedRouteNameFromRoute: (route) => route?.state?.routes?.[route.state.index]?.name,
}));

import useAppStore from '../../store/useAppStore';
import ActiveSessionMiniBar from '../../components/ActiveSessionMiniBar';
import VolyumeTabBar from '../../components/VolyumeTabBar';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

const LIVE_SESSION = {
  activeWorkout: { id: 'w1', name: 'Push Day' },
  workoutExercises: [{
    exercise: { name: 'Bench Press' },
    routineExercise: { recommendedSets: 4 },
    sets: [{ id: 's1' }, { id: 's2' }],
  }],
  currentExerciseIndex: 0,
  restTimerActive: false,
  restTimerRemaining: 0,
  accessibility: { reduceMotion: true }, // deterministic: no entering/exiting
};

function setStore(overrides = {}) {
  const state = { ...LIVE_SESSION, ...overrides };
  useAppStore.mockImplementation((sel) => sel(state));
}

const texts = (tree) => JSON.stringify(tree.toJSON() ?? '');
const makeNav = () => ({ emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() });

// The tab bar, on the summary, with the summary nested under the focused tab.
const routes = [
  { key: 'home-1', name: 'HomeTab', state: { index: 1, routes: [{ name: 'Home' }, { name: 'WorkoutSummary' }] } },
  { key: 'plans-1', name: 'PlansTab' },
  { key: 'diary-1', name: 'DiaryTab' },
];
const descriptors = Object.fromEntries(routes.map((r) => [r.key, {
  options: { title: r.name.replace('Tab', ''), tabBarIcon: () => null },
}]));
const tabNodes = (tree) => tree.root.findAll((n) => n.type === 'Pressable' && n.props?.accessibilityRole === 'tab');

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('WorkoutSummary footer/tab-band layout model (R2-5/R2-6, render)', () => {
  test('post-finish (activeWorkout cleared) the tab band renders but shows NO mini-bar - no phantom band', () => {
    setStore({ activeWorkout: null });
    const tree = create(
      <VolyumeTabBar state={{ index: 0, routes }} descriptors={descriptors} navigation={makeNav()} />
    );
    // The band itself is present on the summary (nested route is WorkoutSummary,
    // not ActiveWorkout), so the tab row renders...
    expect(tree.toJSON()).not.toBeNull();
    expect(tabNodes(tree)).toHaveLength(3);
    // ...but the mini-bar above it renders nothing: no exercise line, no
    // "Workout in progress" shell reserving height between footer and tab bar.
    expect(texts(tree)).not.toContain('Bench Press');
    expect(texts(tree)).not.toContain('Workout in progress');
  });

  test('the mini-bar reserves NO height when hidden (returns null, not an empty shell)', () => {
    setStore({ activeWorkout: null });
    expect(create(<ActiveSessionMiniBar navigation={makeNav()} />).toJSON()).toBeNull();
  });

  test('sanity: mid-session on another tab the mini-bar DOES dock (so the null above is meaningful)', () => {
    setStore(); // live session
    const tree = create(
      <VolyumeTabBar state={{ index: 2, routes }} descriptors={descriptors} navigation={makeNav()} />
    );
    expect(texts(tree)).toContain('Bench Press');
  });
});

describe('WorkoutSummary footer/tab-band layout model (R2-5/R2-6, source)', () => {
  const active = read('ActiveWorkoutScreen.js');
  const summary = read('WorkoutSummaryScreen.js');

  test('the finish flow clears activeWorkout (endWorkout) BEFORE it shows the summary', () => {
    // The mini-bar reads activeWorkout; if endWorkout ran AFTER the replace,
    // the summary would flash a stale "Workout in progress" mini-bar (the very
    // band the founder suspected). endWorkout() must precede the replace.
    const endIdx = active.indexOf('endWorkout();');
    const replaceIdx = active.indexOf("navigation.replace('WorkoutSummary'");
    expect(endIdx).toBeGreaterThan(-1);
    expect(replaceIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeLessThan(replaceIdx);
  });

  test('the mini-bar returns null (no reserved height) when there is no live workout', () => {
    const miniBar = read('../components/ActiveSessionMiniBar.js');
    expect(miniBar).toMatch(/if \(!hasActiveWorkout\) return null;/);
  });

  test('the summary owns only the top edge; scroll padding is footer-independent', () => {
    // Re-pinned 25 Dec 2026: the top edge is the provider's figure (a native SafeAreaView drew a frame with no inset).
    expect(summary).toMatch(/\{ paddingTop: insets\.top \}/);
    expect(summary).not.toMatch(/(padding|margin)Bottom: insets\./);
    expect(summary).not.toMatch(/edges=\{\['top', 'bottom'\]\}/);
    // D104-2 phase 2c padding sweep (2026-10-09): the page gutter follows t.screenPadding
    expect(summary).toMatch(/contentContainerStyle=\{\[styles\.content, live\.content\]\}/);
    expect(summary).not.toMatch(/\[footerHeight, setFooterHeight\]/);
    expect(summary).not.toMatch(/setFooterHeight\(/);
  });
});

describe('WorkoutSummary food-design-standard compliance (remediation 2026-07-11)', () => {
  const summary = read('WorkoutSummaryScreen.js');

  // RE-POINTED (LOC-868): the prompt is SaveWorkoutSheet, the shared BottomSheet with keyboard avoidance.
  test('no raw RN <Modal>: the template prompt is the shared BottomSheet (checklist 9)', () => {
    const sheet = read('../components/workout/summary/SaveWorkoutSheet.js');
    expect(summary).not.toMatch(/<Modal[\s>]/);
    expect(summary).not.toMatch(/ Modal,/); // not imported from react-native
    expect(sheet).not.toMatch(/<Modal[\s>]/);
    expect(sheet).toMatch(/import BottomSheet from '\.\.\/\.\.\/BottomSheet'/);
    expect(sheet).toMatch(/<BottomSheet[\s\S]*?visible=\{visible\}[\s\S]*?keyboardAvoiding/);
    expect(summary).toMatch(/<SaveWorkoutSheet[\s\S]*?visible=\{templateModalVisible\}/);
  });

  test('no blocking Alert on a non-destructive guard: it is a calm toast (checklist 11)', () => {
    expect(summary).not.toMatch(/appAlert/);
    // RE-ANCHORED (D139: one word, "workout", not "template"; Saved
    // workouts, not templates).
    // lead ruling 2026-12-23: the screens say "workout".
    expect(summary).toMatch(/toast\.show\('Nothing to save from this workout\.'/);
  });

  // RE-POINTED (LOC-868): the four stats are drawn in the `stat` role (tabular by construction, in
  // designRole), the unit smaller beside the figure; the sets' figures are the SetLockup and the
  // kit's valueSmall (tabular), in SummaryExerciseRows. The rule held (tabular figures) is unchanged.
  test('data numerals carry tabular figures (checklist 5)', () => {
    expect(summary).toMatch(/designRole\('stat', t\.colors\.textPrimary\)/);
    const { redesignTokens } = require('../../styles/theme');
    expect(redesignTokens.text.stat.tabular).toBe(true);
    expect(redesignTokens.text.valueSmall.tabular).toBe(true);
    expect(read('../components/workout/summary/SummaryExerciseRows.js')).toMatch(/<SetLockup[\s\S]*?style=\{setStyle\}/);
  });

  // RE-POINTED (LOC-868): the stats and records have no card box; the one grey panel is Card, which
  // carries the kit's panel radius itself, and the save-error line is plain text with a glyph.
  test('named card-class surfaces use the one panel radius (checklist 1)', () => {
    expect(summary).not.toMatch(/borderRadius: radius\./);
    expect(summary).not.toMatch(/borderWidth: 1[,\s]/);
    expect(summary).toMatch(/<Card style=\{styles\.panel\}>/);
  });

  // RE-POINTED (LOC-868): every label is a kit role through Type (no raw fontSize or fontWeight pair
  // is left in the screen, which the design-system sweep also checks).
  test('raw fontSize+fontWeight pairs that HAVE an exact role now use it (checklist 4)', () => {
    expect(summary).not.toMatch(/fontSize\s*:|fontWeight\s*:|fontFamily\s*:/);
    expect(summary).toMatch(/<Type role="labelStrong">/);
  });
});
