/**
 * F4 (audit NAV-1/2/3): React Navigation silently DROPS a navigate() whose
 * target route is not registered in the caller's own stack — no error, no
 * navigation, a dead control in production. All three audited dead ends were
 * this one bug class: a bare navigate('X') from Train/Diary stacks to a route
 * that lives only in ProfileStack. The correct form is
 * navigation.getParent()?.navigate('ProfileTab', { screen: 'X', params }).
 *
 * These source guards pin the three fixed sites and canary the bug class for
 * the ProfileStack-only routes most likely to be linked from other tabs.
 */
const { expandSharedScreens } = require('../navigation/expandSharedScreens');
import fs from 'fs';
import path from 'path';

function read(rel) {
  return fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf8');
}

// RE-ANCHORED (route; founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit): the screens of that
// stack open it in place; every other tab still has to go through ProfileTab.
const DIARY_STACK_ROUTES = ['NutritionTargets'];
const DIARY_STACK_SCREENS = ['src/screens/DiaryScreen.js', 'src/screens/MealPlanScreen.js'];

// Routes registered ONLY in ProfileStack (see RootNavigator ProfileStack) that
// other tabs are known to want to link to. A bare navigate to any of these
// from a non-Profile screen is the silent-no-op bug.
// Campaign 3 (review B finding 11): PerDayTargets and SettingsWorkout
// joined the canary list after the campaign's own shortcuts recreated the
// bug class three times before review caught them.
const PROFILE_ONLY_ROUTES = ['CoachOutput', 'NutritionTargets', 'SettingsPrivacy', 'WeeklyCheckIn', 'PerDayTargets', 'SettingsWorkout'];

// Screens that live OUTSIDE ProfileStack but carry cross-tab links to it.
const NON_PROFILE_SCREENS = [
  'src/screens/HomeScreen.js',
  'src/screens/DiaryScreen.js',
  'src/screens/MealPlanScreen.js',
  // D231 (batch 4): AnalyticsScreen.js is retired; its rows are the Coach
  // screen's (ProfileStack), where these routes are plain in-stack navigates.
  'src/screens/PlansScreen.js',
  'src/screens/BodyMetricsScreen.js',
];

describe('cross-stack navigation guard (F4 / NAV-1/2/3)', () => {
  test.each(NON_PROFILE_SCREENS)('%s has no bare navigate() to a ProfileStack-only route', (file) => {
    const src = read(file);
    for (const route of PROFILE_ONLY_ROUTES) {
      if (DIARY_STACK_SCREENS.includes(file) && DIARY_STACK_ROUTES.includes(route)) continue;
      // Bare form: navigation.navigate('Route'  — silently dropped in prod.
      // Allowed form: getParent()?.navigate('ProfileTab', { screen: 'Route' }).
      const bare = new RegExp(`navigation\\.navigate\\(\\s*['"]${route}['"]`);
      expect(src).not.toMatch(bare);
    }
  });

  test('the three audited dead ends now use the parent-tab form', () => {
    // T3: the parent-tab idiom lives in navigateCrossTab (which hardcodes
    // initial: false); these sites must route through it.
    expect(read('src/screens/HomeScreen.js'))
      .toMatch(/navigateCrossTab\(navigation,\s*'ProfileTab',\s*'CoachOutput'/);
    // RE-ANCHORED (route, 26 Dec 2026): the meal builder's own stack registers it now (pinned below).
    expect(read('src/screens/MealPlanScreen.js'))
      .toMatch(/navigation\.navigate\('NutritionTargets', \{ source: 'meal_plan_no_target' \}\)/);
    expect(read('src/screens/DiaryScreen.js'))
      .toMatch(/navigateCrossTab\(navigation,\s*'ProfileTab',\s*'SettingsPrivacy'/);
  });

  // founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit.
  test('Nutrition targets opens in place from every Nutrition screen, and nothing it opens is a dead tap there', () => {
    const nav = expandSharedScreens(read('src/navigation/RootNavigator.js'));
    const stackOf = (name) => {
      const start = nav.indexOf(`function ${name}(`);
      return nav.slice(start, nav.indexOf('</Stack.Navigator>', start));
    };
    for (const stack of ['DiaryStack', 'ProfileStack']) {
      expect(stackOf(stack)).toMatch(/<Stack\.Screen name="NutritionTargets" component=\{NutritionTargetsScreen\}/);
      expect(stackOf(stack)).toMatch(/<Stack\.Screen name="NutritionEducation"/);
    }
    for (const file of ['DiaryScreen', 'MealPlanScreen', 'FoodInsightsScreen', 'FoodSearchScreen']) {
      const src = read(`src/screens/${file}.js`);
      expect(src).toMatch(/navigation\.navigate\('NutritionTargets'/);
      expect(src).not.toMatch(/'ProfileTab', 'NutritionTargets'/);
    }
    // Coaching setup stays Coach's own screen: in place from Coach's copy, across tabs from Nutrition's.
    const targets = read('src/screens/NutritionTargetsScreen.js');
    expect(targets).toMatch(/navigateInStackOrCrossTab\(navigation, 'ProfileTab', 'CoachingSetup'\)/);
    const bare = [...targets.matchAll(/navigation\.navigate\('(\w+)'/g)].map((m) => m[1]);
    expect(bare).toEqual(['NutritionEducation']);
  });

  // D95 (AUDIT-ROUTES §6 rows 1-4, 6): five live, visible controls were inert
  // for exactly this reason. BlockReflection was SOURCELESS because of row 1 --
  // its only navigator was a dropped tap -- while DECISIONS-2026-07-09.md:2344
  // requires the surface to stay one tap away, so the fix is the navigation,
  // never the registration.
  test('the block-reflection cluster and the paywall policy link use the cross-tab form', () => {
    // Row 1: MesocycleBuilder (PlansStack) -> BlockReflection (ProfileStack).
    const meso = read('src/screens/MesocycleBuilderScreen.js');
    expect(meso).toMatch(/navigateCrossTab\(navigation,\s*'ProfileTab',\s*'BlockReflection'/);
    expect(meso).not.toMatch(/navigation\.navigate\(\s*['"]BlockReflection['"]/);

    // Rows 2-4: BlockReflection (ProfileStack) -> RecapStory (ProgressStack,
    // since D231 batch 4 retired that tab: ProfileStack too) and the Train tab
    // (PlansStack), twice.
    //
    // Re-anchored under FB-18 (D96): both of BlockReflection's outbound
    // block CTAs used to target MesocycleBuilder, which is READ-ONLY -- its
    // only button is "View block summary" and there is no create action
    // anywhere in that file -- so a button named "Start a new block" landed
    // on a screen from which no block can be started. They now target the
    // Train tab's block decision card, the same destination the Home block
    // sheet's "Choose your next block" already uses. The pinned RULE -- both
    // hops use the cross-tab form, never a bare in-stack navigate that
    // resolves against ProfileStack and dies -- is unchanged.
    const reflection = read('src/screens/BlockReflectionScreen.js');
    // RE-POINTED (D231, batch 4): RecapStory is registered in the SAME stack now
    // (ProfileStack), so the hop is a plain in-stack push (Back returns to the
    // block summary) and the Progress tab no longer exists to cross into. The
    // Train hops stay cross-tab.
    expect(reflection).toMatch(/navigation\.navigate\(\s*'RecapStory'/);
    expect(reflection).not.toMatch(/navigateCrossTab\(navigation,\s*'ProgressTab'/);
    expect(reflection.match(/navigateCrossTab\(navigation,\s*'PlansTab',\s*'Plans'\)/g) ?? [])
      .toHaveLength(2);
    expect(reflection).not.toMatch(/navigation\.navigate\(\s*['"]MesocycleBuilder['"]/);
    expect(reflection).not.toMatch(/navigateCrossTab\(navigation,\s*'PlansTab',\s*'MesocycleBuilder'\)/);
  });

  // Review A F1/F2 (AUDIT-ROUTES §6 rows 7-9): WorkoutSummary is registered
  // in Home AND Progress, but ProgressPhotos/RecapStory live in ProgressStack
  // only - so the post-workout photo prompt and both "Watch your block story"
  // controls were inert on the Today-tab path, the app's main workout flow.
  // RE-POINTED (D231, batch 4): the Progress tab is gone; those routes live in
  // the Coach stack (ProfileTab), so the cross-tab form targets it.
  test('the post-workout photo prompt and block-story links use the cross-tab form', () => {
    const summary = read('src/screens/WorkoutSummaryScreen.js');
    // D255 lane A: opened in this stack when it registers the screen, else cross-tab with the way back.
    expect(summary).toContain("openFromSummary('ProgressPhotos')");
    expect(summary).toMatch(/navigateCrossTab\(navigation,\s*'ProfileTab',\s*screen,\s*\{\s*\.\.\.params,\s*returnToTab/);
    expect(summary.match(/navigateCrossTab\(navigation,\s*'ProfileTab',\s*'RecapStory'/g) ?? [])
      .toHaveLength(2);
    expect(summary).not.toMatch(/navigation\.navigate\(\s*['"](ProgressPhotos|RecapStory)['"]/);
  });

  // Review A F3 (row 11): the Pro-onboarding hand-off screen's "Reminders
  // off" tile targets NotificationSettings, which must stay registered in
  // ProOnboardingStack (the NutritionEducation precedent) or the tap is
  // silently dropped - onboarding stacks cannot cross-tab.
  test('ProOnboardingStack registers NotificationSettings for the hand-off tile', () => {
    const nav = expandSharedScreens(read('src/navigation/RootNavigator.js'));
    const start = nav.indexOf('function ProOnboardingStack');
    const end = nav.indexOf('</Stack.Navigator>', start);
    expect(start).toBeGreaterThan(-1);
    const proOnboardingStack = nav.slice(start, end);
    expect(proOnboardingStack).toMatch(/name="NotificationSettings"/);
  });

  test("OB-8: the check-in's 'Log my weight first' CTA deep-links to the Today tab weight logger", () => {
    // RE-POINTED (LOC-1205): the check-in has no gate page now, so no "Log my weight first" button stands on it. The
    // deep-link is the weigh-in reminder's route, which is the same parent-tab form and the same openWeightLog param.
    const src = read('src/lib/notifications/notificationRoute.js');
    expect(read('src/screens/WeeklyCheckInScreen.js')).not.toMatch(/Log my weight first/);
    // And no bare cross-stack navigate to Home sneaks back in.
    expect(read('src/screens/WeeklyCheckInScreen.js')).not.toMatch(/navigation\.navigate\(\s*['"]Home['"]/);
    // WeeklyCheckIn lives in ProfileStack; Home lives in HomeStack, so the
    // deep-link must use the parent-tab form (a bare navigate('Home') is the
    // silent-no-op bug class this file guards). The openWeightLog param is
    // what pops the TodayStrip weight input open on arrival.
    expect(src).toMatch(/tab: 'HomeTab', screen: 'Home', params: \{ openWeightLog/);
    // The receiving end: Home forwards the param into TodayStrip, which opens
    // its weight input on the signal. Without both, the deep-link lands on
    // Home but the promised "log weight" action is still a hunt.
    expect(read('src/screens/HomeScreen.js'))
      .toMatch(/openWeightSignal=\{route\?\.params\?\.openWeightLog/);
    expect(read('src/components/TodayStrip.js'))
      .toMatch(/if\s*\(openWeightSignal\)\s*setEditing\(true\)/);
  });

  test('ProUpgrade is a removed billing screen: no tab stack registers it (fully-free product)', () => {
    // Founder decision: Volyume is fully free, no Free/Pro split, no trial,
    // no paywall. The upgrade screen and its guard module were
    // deleted on the founder's instruction, 26 Dec 2026.
    const nav = expandSharedScreens(read('src/navigation/RootNavigator.js'));
    // D231 (batch 4): ProgressStack no longer exists.
    for (const stack of ['DiaryStack', 'HomeStack', 'PlansStack', 'ProfileStack']) {
      const start = nav.indexOf(`function ${stack}(`);
      expect(start).toBeGreaterThan(-1);
      const end = nav.indexOf('\nfunction ', start + 1);
      const body = nav.slice(start, end === -1 ? nav.length : end);
      expect(body).not.toMatch(/name="ProUpgrade"/);
    }
    expect(nav).not.toMatch(/withProGuard\(|withReadOnlyProGuard\(/);
  });

  test('MesocycleBuilder ("Training Blocks") stays FREE (founder 2026-07-02)', () => {
    // Founder tier decision (2026-07-02): the mesocycle / Training Blocks
    // builder is a training surface, and CLAUDE.md's binary puts training on
    // the free side (Plan Library + builder), nutrition/coaching on the Pro
    // side. It must not silently drift behind a Pro gate. Its loader is a plain
    // require with no withProGuard wrapper, and the screen carries no internal
    // tier gate.
    const nav = expandSharedScreens(read('src/navigation/RootNavigator.js'));
    expect(nav).toMatch(
      /const MesocycleBuilderScreen = lazyScreen\(\(\) => require\('\.\.\/screens\/MesocycleBuilderScreen'\)\.default\);/,
    );
    // Not wrapped in withProGuard anywhere.
    expect(nav).not.toMatch(/withProGuard\(require\('\.\.\/screens\/MesocycleBuilderScreen'\)/);
    // And no internal Pro gate inside the screen (would lock a free surface).
    const screen = read('src/screens/MesocycleBuilderScreen.js');
    expect(screen).not.toMatch(/withProGuard|ProLocked|proGate/);
  });

  test('the Diary OFF-sharing prompt navigates BEFORE it dismisses itself', () => {
    const src = read('src/screens/DiaryScreen.js');
    const site = src.indexOf("'SettingsPrivacy'");
    expect(site).toBeGreaterThan(-1);
    // Within the same handler, dismissal must come after the navigation call.
    const window = src.slice(Math.max(0, site - 300), site + 300);
    const navIdx = window.indexOf('navigateCrossTab');
    const dismissIdx = window.indexOf('onDismissOffCard()');
    expect(navIdx).toBeGreaterThan(-1);
    expect(dismissIdx).toBeGreaterThan(navIdx);
  });
});
