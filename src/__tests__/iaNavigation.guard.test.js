import fs from 'fs';
import path from 'path';

// REWRITTEN under D232 (LOC-742 Step 3, docs/ux-world-class-audit-2026-07-09/
// DECISIONS-2026-07-09.md): the redesign's five tabs supersede D231's layout
// behind the one redesign flag. The tab set is read from navigation/shellTabs.js,
// which the navigator renders from; the flag-off shell is D231's and is pinned
// exactly as before, the flag-on shell is D232's.
import { getShellTabs, getBarTabNames } from '../navigation/shellTabs';

const ROOT = path.resolve(__dirname, '..');
const NAV = fs.readFileSync(path.join(ROOT, 'navigation', 'RootNavigator.js'), 'utf8');
const COACH = require('./redesignSource').liveShellSource(fs.readFileSync(path.join(ROOT, 'screens', 'YouScreen.js'), 'utf8'));
// D231: the Athlete profile is retired; these are the homes its parts moved to.
const SETTINGS_PROFILE = fs.readFileSync(path.join(ROOT, 'screens', 'SettingsProfileScreen.js'), 'utf8');
const AVATAR_PICKER = fs.readFileSync(path.join(ROOT, 'components', 'ProfileAvatarPicker.js'), 'utf8');
const LIFT_PROGRESS = fs.readFileSync(path.join(ROOT, 'screens', 'LiftProgressScreen.js'), 'utf8');
const PROGRESS_PHOTOS = fs.readFileSync(path.join(ROOT, 'screens', 'ProgressPhotosScreen.js'), 'utf8');

describe('premium tab IA', () => {
  // D231 (app layout rework, batch 4): five tabs, in this order, and no Progress
  // tab (its rows live on Coach). Was: Today, Train, Nutrition, Progress, Coach.
  // D232: that is the flag-off shell; with the flag on the bar is Today, Train,
  // Nutrition, Progress, Coach and Community is off the bar.
  test('flag off: visible bottom tabs are Today, Train, Nutrition, Coach, Community, in that order, and there is no Progress tab', () => {
    expect(getShellTabs(false).map((t) => [t.name, t.title])).toEqual([
      ['HomeTab', 'Today'],
      ['PlansTab', 'Train'],
      ['DiaryTab', 'Nutrition'],
      ['ProfileTab', 'Coach'],
      ['CommunityTab', 'Community'],
    ]);
    expect(getShellTabs(false).every((t) => t.inBar)).toBe(true);
    expect(getShellTabs(false).map((t) => t.name)).not.toContain('ProgressTab');
    expect(NAV).not.toContain('component={AnalyticsScreen}');
    expect(NAV).toMatch(/getShellTabs\(REDESIGN_ENABLED\)\.map\(/);
  });

  test('flag on (D232): the bar is Today, Train, Nutrition, Progress, Coach, in that order', () => {
    expect(getBarTabNames(true)).toEqual(['HomeTab', 'PlansTab', 'DiaryTab', 'ProgressTab', 'ProfileTab']);
    expect(getShellTabs(true).filter((t) => t.inBar).map((t) => t.title)).toEqual([
      'Today', 'Train', 'Nutrition', 'Progress', 'Coach',
    ]);
  });

  test('internal tab route ids stay stable for push, deep links and cross-tab jumps', () => {
    expect(NAV).toContain('Internal tab route ids are kept stable');
    const names = new Set([...getShellTabs(false), ...getShellTabs(true)].map((t) => t.name));
    for (const route of ['HomeTab', 'PlansTab', 'DiaryTab', 'CommunityTab', 'ProfileTab', 'ProgressTab']) {
      expect(names.has(route)).toBe(true);
    }
  });

  test('Coach root is deterministic and links profile as a separate surface', () => {
    // RE-POINTED (D231, batch 4): the header subtitle "Weekly coaching based on
    // what you log." goes ("Header 'Coach' with the settings button; the subtitle
    // goes"), so the header carries the title and the gear and nothing else.
    expect(COACH).not.toContain('Weekly coaching based on what you log.');
    expect(COACH).not.toMatch(/<ScreenHeader[^>]*subtitle=/);
    // RE-POINTED (LOC-866, F-337): no gear any more, Settings is the "Your profile" row.
    expect(COACH).toMatch(/<ScreenHeader title="Coach" \/>/);
    expect(COACH).not.toMatch(/<ScreenHeader[^>]*right=/);
    // Same-meaning re-anchor (C5-P7-08, D96): the Free pitch used to describe
    // the coach in the present tense ("Your coach reads your logs..."), on the
    // tab that then tells a Free user coaching is Pro. It now says what the
    // tab BECOMES on Pro, and what is here either way. The Pro half of the
    // card (the property this test pins for a Pro user) is unchanged.
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    // RE-POINTED (D231, batch 4): the "Weekly coaching decision" card and its body
    // sentence are replaced by the one This week card, which reads "This week's
    // decision · See why" once the decision exists.
    expect(COACH).not.toContain('What your coach changed this week, what stayed the same, and why.');
    // RE-POINTED (LOC-866, F-069): the row's label is "This week's decision" and its line says whether the plan changed.
    expect(COACH).toContain("const THIS_WEEK_DECISION_TITLE = \"This week's decision\";");
    // 'On Pro this tab carries your weekly check-in' pinned the Free-vs-Pro
    // pitch copy on this card. D137 (fully free product) retired that whole
    // branch -- YouScreen.js:474-476 says so directly ("the Free pitch
    // branch (opening ProUpgrade) is retired -- there is nothing left to
    // pitch"). The behaviour it described no longer exists, so the
    // assertion is removed rather than inverted.
    expect(COACH).not.toMatch(/chatbot|No chat|AI chat/i);
    // D231: the profile card and the Athlete profile screen are gone from Coach.
    expect(COACH).not.toContain("navigation.navigate('AthleteProfile')");
  });

  // Carried over from the retired AthleteProfileScreen.physiqueTile guard (D231):
  // the "Coach is available on Pro" pitch card / "Upgrade to Pro" row stay gone
  // (D137, fully free product), and Coach opens no upgrade screen.
  test('Coach carries no Pro pitch and opens no upgrade screen (D137)', () => {
    expect(COACH).not.toMatch(/Coach is available on Pro/);
    expect(COACH).not.toContain("navigate('ProUpgrade'");
  });

  test('the retired Athlete profile has no door, and its parts live where D231 put them', () => {
    // Owner answer (verbatim): "Retire it, move its parts (Recommended)".
    expect(NAV).not.toContain('AthleteProfile');
    // Photo and avatar: Settings, Profile.
    expect(SETTINGS_PROFILE).toContain('ProfileAvatarPicker');
    expect(AVATAR_PICKER).toContain('saveAvatarPhoto');
    expect(AVATAR_PICKER).toContain('avatarPresetFor');
    // Strength level: Training (Lift Progress).
    expect(LIFT_PROGRESS).toContain('getStrengthLevel');
    expect(LIFT_PROGRESS).toContain('strengthRowSub');
    // The photo reading: Progress photos, with its explanation. Since LOC-1217 (owner answer 11 Dec 2026, s4) it shows
    // the change word and confidence, never the 0-100 number (progressScanResultsContract.test.js pins that).
    expect(PROGRESS_PHOTOS).toContain('scanChangeWord');
    expect(PROGRESS_PHOTOS).toContain('GLOSSARY.volyumeScore');
  });
});
