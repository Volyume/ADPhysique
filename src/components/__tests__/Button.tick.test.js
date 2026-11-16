/**
 * P1-03 (LOC-398, review round 1): the selection tick follows the ACTION, not
 * the visual tier (AC-0.8: no existing haptic is removed; L12: no new haptic).
 *
 * Before the fix the tick was pinned on `variant === primary`. Demoting a
 * baseline primary (or a no-variant default) to `secondary` silently removed its
 * tick (22 buttons, e.g. PlansScreen "Got it"), and promoting a silent tertiary
 * to the solid primary would have added one. (Baseline `emphatic` ticked like
 * `primary`: round 2 corrected a first fix that had silenced those.) The Button
 * now takes a `tick` prop: undefined follows the variant (primary ticks); true ticks on any variant;
 * false is silent on any variant. Every call site whose tier changed passes the
 * value its baseline behaviour had, and the source guards below pin each one.
 */
import { create, act } from 'react-test-renderer';
import * as Haptics from 'expo-haptics';
import fs from 'fs';
import path from 'path';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import Button from '../Button';

function press(props) {
  Haptics.selectionAsync.mockClear();
  const onPress = jest.fn();
  let tree;
  act(() => { tree = create(<Button title="Go" onPress={onPress} {...props} />); });
  act(() => tree.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  return Haptics.selectionAsync.mock.calls.length;
}

describe('the Button tick prop', () => {
  test('with no tick prop the primary ticks and every other variant is silent', () => {
    expect(press({})).toBe(1);
    expect(press({ variant: 'primary' })).toBe(1);
    for (const variant of ['secondary', 'tertiary', 'destructive']) expect(press({ variant })).toBe(0);
  });

  test('tick keeps the baseline tick on a button that is now a secondary or tertiary choice', () => {
    expect(press({ variant: 'secondary', tick: true })).toBe(1);
    expect(press({ variant: 'tertiary', tick: true })).toBe(1);
  });

  test('tick={false} keeps a promoted button silent, so no new haptic appears', () => {
    expect(press({ variant: 'primary', tick: false })).toBe(0);
    expect(press({ tick: false })).toBe(0);
  });
});

// Every site whose variant changed tier in P1-03 and so carries an explicit tick.
// [file, a substring of its title expression, the exact tick attribute]
const SITES = [
  ['src/components/CoachingSetupCard.js', 'COACHING_SETUP_COPY.action', 'tick'],
  ['src/components/ExerciseConflictSheet.js', "'Choose an exercise'", 'tick'],
  ['src/components/HomeCommunityIntroCard.js', 'title="Have a look"', 'tick'],
  ['src/components/HomeHowYouTrainOfferCard.js', 'title="Set it up"', 'tick'],
  ['src/components/ProgressPhotoPrompt.js', 'title="Add a photo"', 'tick'],
  ['src/components/TodayStrip.js', 'title="Log"', 'tick'],
  ['src/components/community/ConnectRequestRow.js', 'title="Accept"', 'tick'],
  ['src/components/community/MessageBubble.js', 'title="Accept"', 'tick'],
  ['src/screens/BlockReflectionScreen.js', 'title="Choose your next block"', 'tick={false}'],
  ['src/screens/ChallengeJoinScreen.js', 'title="My name"', "tick={mode === 'name'}"],
  ['src/screens/ChallengeJoinScreen.js', 'title="My handle"', "tick={mode === 'handle'}"],
  ['src/screens/CoachOutputScreen.js', 'title="Done"', 'tick'],
  ['src/screens/CommunityActivityScreen.js', 'title="Accept"', 'tick'],
  ['src/screens/CommunityGroupMembersScreen.js', 'title="Approve"', 'tick'],
  ['src/screens/CommunityGymAddScreen.js', 'title="Use this gym"', 'tick'],
  ['src/screens/CommunityHubScreen.js', 'title="Change who sees this"', 'tick'],
  ['src/screens/CommunityModerationScreen.js', 'title="Approve"', 'tick'],
  ['src/screens/CommunityModerationScreen.js', 'title="Resolve"', 'tick'],
  ['src/screens/HowYouTrainScreen.js', 'title="Still going"', 'tick'],
  ['src/screens/MealPlanScreen.js', '`Use ${mealCountAsk', 'tick'],
  ['src/screens/MealPlanScreen.js', "'Kept' : 'Keep'", 'tick={pinnedMealIds.includes(slot.mealId)}'],
  ['src/screens/PlanLibraryScreen.js', 'title="Add to my plans"', 'tick'],
  ['src/screens/PlansScreen.js', "'Do another session' : 'Start next workout'", 'tick'],
  ['src/screens/PlansScreen.js', 'title="Got it"', 'tick'],
  ['src/screens/RecipeBuilderScreen.js', 'title="Import"', 'tick'],
  ['src/screens/WeeklyCheckInScreen.js', "'I ate as planned'", 'tick'],
  ['src/screens/WorkoutSummaryScreen.js', 'title="Show them"', 'tick'],
  ['src/screens/WorkoutSummaryScreen.js', 'title="Add it"', 'tick'],
];

const ROOT = path.join(__dirname, '..', '..', '..');

describe('every call site whose tier changed carries its baseline tick', () => {
  test.each(SITES)('%s: %s', (file, needle, attr) => {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const at = src.indexOf(needle);
    expect(at).toBeGreaterThan(-1);
    const start = src.lastIndexOf('<Button', at);
    expect(start).toBeGreaterThan(-1);
    // the opening tag runs to the first "/>" after the title (no nested Button)
    const end = src.indexOf('/>', at);
    const block = src.slice(start, end);
    const attrs = block.split(/\s+/).join(' ');
    const present = attrs.includes(` ${attr} `) || attrs.includes(` ${attr}\n`) || new RegExp(`\\s${attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(block);
    expect(present).toBe(true);
  });

  test('PlansScreen "Got it" no longer claims the primary variant owns its tick', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/screens/PlansScreen.js'), 'utf8');
    expect(src).not.toMatch(/Button primary fires its own\s+selection\(\) tick/);
  });
});

// Baseline `emphatic` ticked exactly as `primary` did (Button.js baseline:
// `onPress && (v === primary || v === emphatic)`). Each is now the solid
// `primary`, whose default tick gives it the same haptic, so none may carry
// tick={false}: that would remove a haptic they have today (AC-0.8). Review
// round 2 found 22 of them wrongly silenced. [file, a substring of its title]
const WAS_EMPHATIC = [
  ['src/components/PlanPreviewSheet.js', 'choosing && keepOption'],
  ['src/components/auth/AuthSheet.js', "emailMode === 'signup' ? 'Create account"],
  ['src/components/auth/AuthSheet.js', 'title="Continue with email"'],
  ['src/screens/BuildWorkoutScreen.js', "exercises.length > 0 ? 'Replace with"],
  ['src/screens/ChallengeJoinScreen.js', 'title="Join the challenge"'],
  ['src/screens/CoachOutputScreen.js', "emphasis ? 'primary' : 'secondary'"],
  ['src/screens/CoachOutputScreen.js', 'title="Set maintenance calories"'],
  ['src/screens/CommunityComposeScreen.js', "noteMode ? 'Save' : 'Post'"],
  ['src/screens/CommunityJoinScreen.js', 'title="Create profile"'],
  ['src/screens/CommunityRulesScreen.js', 'title={ACCEPT_UPDATED_RULES_LABEL}'],
  ['src/screens/GoalLockConsentScreen.js', "editMode ? 'Save' : 'Continue'"],
  ['src/screens/HowYouTrainAddScreen.js', 'title="Agree and save"'],
  ['src/screens/ImportScreen.js', 'title={`Import ${analysis.workoutCount'],
  ['src/screens/ManualBuilderScreen.js', 'title="Create plan and add workouts"'],
  ['src/screens/PlanDetailScreen.js', 'title="Set active"'],
  ['src/screens/PlansScreen.js', 'title="Start next block"'],
  ['src/screens/ProOnboardingScreen.js', 'title={`Build my plan: ${keep.label'],
  ['src/screens/ProOnboardingScreen.js', 'title="See my plan"'],
  ['src/screens/ProSetupCompleteScreen.js', 'title="Start training"'],
  ['src/screens/SetNewPasswordScreen.js', 'title="Save password"'],
  ['src/screens/ShareCardScreen.js', "liveClip ? 'Share video' : 'Share image'"],
  ['src/screens/WelcomeScreen.js', 'title="Get started"'],
];

describe('every baseline emphatic button, now the solid primary, keeps the tick it had', () => {
  test.each(WAS_EMPHATIC)('%s: %s', (file, needle) => {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const at = src.indexOf(needle);
    expect(at).toBeGreaterThan(-1);
    const start = src.lastIndexOf('<Button', at);
    expect(start).toBeGreaterThan(-1);
    // the opening tag runs to the first "/>" after the title (no nested Button)
    const block = src.slice(start, src.indexOf('/>', at));
    expect(block).not.toMatch(/\btick=\{false\}/);
  });
});

// tick={false} is only right where the baseline button was silent. The two
// that were: BlockReflection "Choose your next block" (tertiary, now the solid
// one-action button) and MealSection "Add food" (secondary, now the solid next
// meal action, which fires its own selection tick). Any other file gaining one
// removes a haptic or is a new decision, so it fails here until reviewed.
describe('tick={false} stays on the two buttons that were silent on the baseline', () => {
  const SILENT_ON_BASELINE = ['src/components/food/MealSection.js', 'src/screens/BlockReflectionScreen.js'];

  function sourceFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '__tests__' || e.name === 'node_modules') continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) sourceFiles(full, out);
      else if (e.name.endsWith('.js')) out.push(full);
    }
    return out;
  }

  test('no other source file passes tick={false}', () => {
    const hits = sourceFiles(path.join(ROOT, 'src'))
      .filter((f) => /\btick=\{false\}/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f).split(path.sep).join('/'))
      .sort();
    expect(hits).toEqual([...SILENT_ON_BASELINE].sort());
  });
});
