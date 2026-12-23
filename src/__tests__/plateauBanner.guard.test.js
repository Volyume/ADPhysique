/**
 * B3 (audit/05-enhancements.md): proactive plateau-break surfacing on Home.
 *
 * Priority-slot mechanics updated for D14 (DECISIONS-2026-07-09.md, Home
 * banner cap ruling delegated to the lead): at most ONE attention banner
 * shows above the Start-Workout hero at a time, chosen by the fixed
 * BANNER_PRIORITY order; every other eligible banner waits its turn and
 * takes the slot on a later render once the current winner is dismissed or
 * resolves (this supersedes the earlier D7 "top two + overflow" model). The
 * plateau banner's own trigger (plateauBannerEligible) is untouched; only
 * whether it can share the stack with another banner at the same time
 * changed. These are scoped source guards in
 * the checkinCoachAudit/navigationTargets style (screen wiring is exercised
 * on device, not jest-mounted). They pin:
 *  - the banner's eligibility trigger, unchanged by D7;
 *  - its priority rank in BANNER_PRIORITY: below coach, trial, deload and
 *    phase (recovery and targets still outrank a lift plateau), above the
 *    free/differential attention slot;
 *  - the cross-stack navigation form (ExerciseDetail lives in the Coach
 *    stack since D231 retired the Progress tab; a bare navigate from Home is the F4/NAV-1 silent no-op);
 *  - per-plateau dismissal keyed by exercise + local week;
 *  - the loader's input being training data only (workout sets), so the
 *    banner stays outside COMP-004's weight/food suppression scope;
 *  - errors swallowed to null like every other banner loader.
 */
import fs from 'fs';
import path from 'path';

const HOME = fs.readFileSync(
  path.resolve(__dirname, '../screens/HomeScreen.js'),
  'utf8',
);

// Slice one inner function body: from its declaration to the next top-level
// function declaration, so a regex can't match an unrelated loader.
function fnBody(src, decl) {
  const start = src.indexOf(decl);
  if (start === -1) throw new Error(`not found: ${decl}`);
  const next = src.slice(start + decl.length).search(/\n  (async )?function /);
  return next === -1 ? src.slice(start) : src.slice(start, start + decl.length + next);
}

describe('B3 plateau banner priority slot (D7 ranked-list mechanics)', () => {
  test('the eligibility trigger is unchanged: plateauBanner set and not dismissed', () => {
    expect(HOME).toMatch(
      /const plateauBannerEligible = !!plateauBanner && !plateauBannerDismissed;/,
    );
  });

  // RE-PINNED (Campaign 22 Phase 2 Stage 1): coach/trial/deload/phase moved
  // off this array onto the Today line arbiter (see
  // HomeScreen.bannerPriorityCap.test.js) -- they no longer compete for
  // this P3 stack's slot at all, so plateau's remaining peer here was
  // activation and attention. RE-PINNED AGAIN (D137, fully free product):
  // the 'attention' slot (AttentionCard.js, a free-tier-only surface) is
  // deleted outright, so plateau's one remaining peer is activation.
  // RE-POINTED (D231, app layout rework batch 1): the activation banner left
  // the shared banner slot for the one offer slot under the main card, so the
  // plateau note no longer ranks against anything: it stays at the bottom of
  // Today on its own, shown whenever it is eligible.
  test('stands on its own: no shared banner slot, and the activation banner is not its peer any more', () => {
    expect(HOME).not.toMatch(/BANNER_PRIORITY|shownBannerKey/);
    expect(HOME).not.toMatch(/const showActivationBanner/);
  });

  test('renders whenever it is eligible', () => {
    expect(HOME).toMatch(
      /const showPlateauBanner = plateauBannerEligible;/,
    );
  });
});

describe('B3 plateau banner navigation (F4/NAV-1 bug class)', () => {
  test('no bare navigate to ExerciseDetail from the Home stack', () => {
    expect(HOME).not.toMatch(/navigation\.navigate\(\s*['"]ExerciseDetail['"]/);
  });

  // RE-POINTED (D231, batch 4): the Progress tab is gone; ExerciseDetail is
  // registered in the Coach stack (ProfileTab).
  test('routes via the parent tab navigator into the Coach stack', () => {
    // T3: the parent-tab idiom (including the F6b initial: false rule) lives
    // in navigateCrossTab; the banner must route through it.
    expect(HOME).toMatch(
      /navigateCrossTab\(navigation,\s*'ProfileTab',\s*'ExerciseDetail',\s*\{\s*exerciseId:\s*plateauBanner\.exerciseId,\s*returnToTab:\s*'HomeTab'\s*\}\)/,
    );
  });
});

describe('B3 plateau banner loader', () => {
  const loader = fnBody(HOME, 'async function loadPlateauBanner');

  test('detection input is training data only (workout sets), never weight or food', () => {
    expect(loader).toMatch(/getWorkoutSetsSince\(user\.id/);
    // CC30: the sets pass the capability-eligibility filter first - a
    // stall under an episode restriction is not a stall. Still training
    // data only.
    expect(loader).toMatch(/filterCapabilityEligibleSetRows\(user\.id, recentSets\)/);
    expect(loader).toMatch(/selectPlateauForBanner\(eligibleSets(, \{ loadSemanticsById \})?\)/);
    // Nothing weight-, food- or calorie-derived may ever feed this banner
    // without adding the ED-flag/calm suppression the COMP-004 rules require.
    expect(loader).not.toMatch(/MorningWeight|weightKg|nutrition|calorie|kcal|food/i);
  });

  test('errors swallow to null (banner-loader pattern)', () => {
    expect(loader).toMatch(/catch \(_\) \{\s*\n\s*setPlateauBanner\(null\);/);
  });

  test('dismissal is per detected plateau: keyed by user + exercise + local week, read before reveal', () => {
    const key = /@volyume_plateau_banner_dismissed_\$\{user\.id\}_\$\{picked\.exerciseId\}_\$\{localWeekStartMs\(\)\}/;
    expect(loader).toMatch(key);
    // The read lands before the banner state is revealed.
    expect(loader.indexOf('@volyume_plateau_banner_dismissed_')).toBeLessThan(loader.indexOf('setPlateauBanner({'));
    // The dismiss handler writes the matching key.
    const dismiss = fnBody(HOME, 'function dismissPlateauBanner');
    expect(dismiss).toMatch(/@volyume_plateau_banner_dismissed_\$\{user\.id\}_\$\{plateauBanner\.exerciseId\}_\$\{localWeekStartMs\(\)\}/);
  });
});
