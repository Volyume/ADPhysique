/**
 * D148 (founder, 2026-09-04): colour is hierarchy. The shared Button carries
 * five semantic treatments and the solid amber fill is reserved for the
 * `emphatic` variant, used for the one committing action in a region. The
 * default is the standard primary: a raised, bordered charcoal surface with
 * a white label and amber icons, so routine actions read as primary through
 * position, size, contrast and the glyph rather than fill. This pins the
 * variant table, the icon tint, the haptic gate and the curated emphatic
 * set, so a future "make it orange" cannot arrive silently.
 */
const fs = require('fs');
const path = require('path');
const { relPosix } = require('../../__tests__/helpers/posixPath');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
const BUTTON = read('components/Button.js');

describe('the button variant table', () => {
  test('emphatic is the only amber fill; primary is a raised bordered surface with amber icons', () => {
    expect(BUTTON).toMatch(/emphatic: \{ bg: c\.primaryFill, fg: c\.onPrimary, border: 'transparent', iconFg: c\.onPrimary \}/);
    expect(BUTTON).toMatch(/primary: \{ bg: c\.surface2, fg: c\.textPrimary, border: c\.border, iconFg: c\.primary \}/);
    expect(BUTTON).toMatch(/secondary: \{ bg: c\.surface, fg: c\.textSecondary, border: c\.border, iconFg: c\.textSecondary \}/);
    expect(BUTTON).toMatch(/outline: \{ bg: c\.surface, fg: c\.textSecondary, border: c\.border, iconFg: c\.textSecondary \}/);
    expect((BUTTON.match(/bg: c\.primaryFill/g) || []).length).toBe(1);
  });
  test('the default variant is the standard primary, and icons take the variant ink', () => {
    expect(BUTTON).toMatch(/variant = 'primary',/);
    expect(BUTTON).toMatch(/const iconFg = v\.iconFg \?\? v\.fg;/);
    expect(BUTTON).toMatch(/<Ionicons name=\{icon\} size=\{s\.icon\} color=\{iconFg\} \/>/);
  });
  test('the haptic tick fires for primary and emphatic by default, and the `tick` prop overrides it', () => {
    // RE-POINTED (LOC-862, F-370): the tick used to be pinned on the variant,
    // so demoting a button silently removed its haptic. The default is the
    // same (primary and emphatic tick); a caller passes `tick` to keep or
    // withhold it. Button.tick.test.js pins the behaviour and the call site.
    expect(BUTTON).toMatch(/const ticks = tick === undefined \? \(v === VARIANTS\.primary \|\| v === VARIANTS\.emphatic\) : !!tick;/);
    expect(BUTTON).toMatch(/const handlePress = onPress && ticks/);
  });
});

describe('the emphatic set is curated: committing actions only', () => {
  const emphatic = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) { if (f !== '__tests__') walk(p); continue; }
      if (!f.endsWith('.js')) continue;
      const src = fs.readFileSync(p, 'utf8');
      const n = (src.match(/variant="emphatic"/g) || []).length;
      if (n) emphatic.push([relPosix(path.join(__dirname, '..', '..'), p), n]);
    }
  };
  walk(path.join(__dirname, '..', '..', 'screens'));
  walk(path.join(__dirname, '..', '..', 'components'));

  test('every emphatic usage is on the reviewed list', () => {
    const allowed = new Set([
      'screens/WelcomeScreen.js', 'components/auth/AuthSheet.js', 'screens/ProOnboardingScreen.js',
      'screens/ProSetupCompleteScreen.js',
      'screens/HowYouTrainAddScreen.js', 'screens/ManualBuilderScreen.js', 'screens/PlansScreen.js',
      'screens/ImportScreen.js', 'screens/GoalLockConsentScreen.js', 'screens/PlanDetailScreen.js',
      'components/PlanPreviewSheet.js', 'screens/BuildWorkoutScreen.js',
      // Community (social-discovery blueprint sections 6 and 13, 2026-09-06;
      // visual rulings 2026-09-07, V1). Each of these is a committing step
      // and the only emphatic action on its screen: create the profile
      // (on Join, where the commitment happens), post the story. The Hub's
      // own "Create my profile" moved to `primary` (V1) since Join carries
      // the emphatic moment instead.
      'screens/CommunityJoinScreen.js',
      'screens/CommunityComposeScreen.js',
      // Accept the rules: the one committing action on the rules screen.
      'screens/CommunityRulesScreen.js',
      // Video shares (D229, landing ruling 2026-10-15): "Share image" /
      // "Share video" is the one committing action on the share screen;
      // Save to gallery, Set as wallpaper and Post to Community are
      // `secondary` beside it.
      'screens/ShareCardScreen.js',
      // Gym challenge (SPEC section 2, 2026-10-19): "Join" is the one
      // committing action on the join screen, as Create profile is on
      // CommunityJoinScreen.
      'screens/ChallengeJoinScreen.js',
      // Set a new password (item 2, 2026-10-20): "Save password" is the one
      // committing action on the screen the reset link opens.
      'screens/SetNewPasswordScreen.js',
      // Article 9 consent (F-021, LOC-870): "Continue" is the one committing action
      // (agree), in the fixed footer; the policy and decline rows are quiet rows.
      'screens/Article9ConsentScreen.js',
    ]);
    for (const [file] of emphatic) expect(allowed.has(file)).toBe(true);
    expect(emphatic.length).toBeGreaterThan(10);
  });

  test('the routine daily actions are NOT emphatic', () => {
    expect(read('screens/HomeScreen.js')).not.toMatch(/variant="emphatic"[\s\S]{0,200}Start workout/);
    expect(read('screens/PlansScreen.js')).not.toMatch(/variant="emphatic"[\s\S]{0,120}title="Start next workout"/);
    // RE-POINTED (D230 R1): EmptyDiary is retired. Its routine actions live
    // on the meal card ("Add food", the house Button) and in the Diary's
    // door list ("Copy yesterday", "Meal builder"); none of them is emphatic.
    expect(read('components/food/MealSection.js')).not.toMatch(/variant="emphatic"/);
    expect(read('screens/DiaryScreen.js')).not.toMatch(/variant="emphatic"/);
  });
});

describe('the hand-rolled fills on the reviewed screens follow the same rule', () => {
  // RE-WRITTEN (LOC-865 piece 8): the floating raised disc is gone; the Nutrition scan is the outlined shared
  // button beside "Log food" (the approved Diary, S9). No hand-rolled fill remains on this screen.
  test('the Nutrition scan is the shared outlined button, not a hand-rolled disc', () => {
    const diary = read('screens/DiaryScreen.js');
    expect(diary).not.toMatch(/styles\.scanFab|scanFabStyle/);
    expect(diary).toMatch(/<Button\s+title="Scan"\s+icon="barcode-outline"\s+variant="secondary"\s+size="sm"/);
  });
  test('the workout logger primaries are raised surfaces with white labels', () => {
    // D228 item 9 (monolith first cut): supPrimaryBtn and staleResume moved
    // with the raw Modals to SessionSheets.js.
    // RE-PINNED (LOC-863, piece 6): completeBtn left the screen with the old
    // layout. The logger's one main action, Next exercise, is the shared
    // PrimaryButton (the 52 high solid ink button), so the screen carries no
    // local button style of its own; the sheets keep theirs.
    const awScreen = read('screens/ActiveWorkoutScreen.js');
    const awSheets = read('components/workout/session/SessionSheets.js');
    // RE-PINNED (LOC-1120, D2): the sheets' prompts draw their one primary through the shared
    // Button (InfoSheet); the local supPrimaryBtn and staleResume styles are gone.
    expect(awSheets).toMatch(/<Button\s+variant="primary"\s+title=\{primaryLabel\}/);
    expect(awSheets).not.toMatch(/supPrimaryBtn|staleResume/);
    expect(awScreen).not.toMatch(/completeBtn/);
    expect(awScreen).toMatch(/<PrimaryButton[\s\S]{0,200}testID="volyume-btn-next-exercise"/);
  });
  test('the in-app splash is still no brand moment: a bare background that, after two seconds, adds a line and a spinner (F-020)', () => {
    // F-020 (LOC-870) replaced the exact one-line body this pinned. The hold is
    // still a plain View on the background colour with no Image and no Animated
    // (rootNavigatorSplashWidth.guard and rootNavigatorSplashWait.test pin the rest).
    const nav = read('navigation/RootNavigator.js');
    expect(nav).toMatch(/function SplashScreen\(\) \{[\s\S]*?<View style=\{splashStyles\.container\}>/);
    const body = nav.slice(nav.indexOf('function SplashScreen()'), nav.indexOf('// SigningInSplash removed'));
    expect(body).not.toMatch(/\bImage\b|Animated/);
  });
});
