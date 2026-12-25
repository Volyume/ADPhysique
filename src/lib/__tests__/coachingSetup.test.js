/**
 * Coaching-first onboarding (founder brief 2026-10-19).
 * Pins:
 *  1. Only a quick start defers coaching: a profile without the marker (every
 *     existing user, whatever their older profile holds) is set up.
 *  2. The marker clears only with every required field present, never
 *     defaulted: sex, age, height, weight and a training goal.
 *  3. The streamlined wizard (ProOnboardingScreen coaching mode) asks the
 *     baseline, never completes first run or builds a plan unasked, clears
 *     the marker only in the save that validated the baseline, and rebuilds
 *     only through the preview.
 *  4. The card copy is calm, with no price, trial or tier words.
 */
import fs from 'fs';
import path from 'path';
import {
  isCoachingSetUp, canFinishCoachingSetup, missingCoachingFields, COACHING_SETUP_COPY,
  coachingSetupSurfaceRole, COACHING_OFFER_SURFACE,
} from '../coachingSetup';

jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const full = { sex: 'female', age: 31, heightCm: 165, weightKg: 62, trainingGoal: 'general' };

describe('who is set up', () => {
  test('only a quick start defers coaching', () => {
    expect(isCoachingSetUp(null)).toBe(true);
    expect(isCoachingSetUp({})).toBe(true);
    expect(isCoachingSetUp({ trainingGoal: 'general' })).toBe(true);
    expect(isCoachingSetUp({ coachingDeferred: false })).toBe(true);
    expect(isCoachingSetUp({ coachingDeferred: true })).toBe(false);
    expect(isCoachingSetUp({ ...full, coachingDeferred: true })).toBe(false);
  });

  test('setup may finish only with every required field, none defaulted', () => {
    expect(canFinishCoachingSetup(full)).toBe(true);
    expect(missingCoachingFields({})).toEqual(['sex', 'age', 'heightCm', 'weightKg', 'trainingGoal']);
    expect(missingCoachingFields({ ...full, sex: 'unspecified' })).toEqual(['sex']);
    expect(missingCoachingFields({ ...full, age: 9 })).toEqual(['age']);
    expect(missingCoachingFields({ ...full, heightCm: '' })).toEqual(['heightCm']);
    expect(missingCoachingFields({ ...full, weightKg: null })).toEqual(['weightKg']);
  });

  test('calm copy, no paywall language', () => {
    for (const text of Object.values(COACHING_SETUP_COPY)) {
      expect(text).not.toMatch(/—|trial|upgrade|premium|price|£|\bPro\b|unlock now/i);
    }
  });
});

describe('the streamlined wizard', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'ProOnboardingScreen.js'), 'utf8');

  test('coaching mode comes from the route, and skips only the gym and injuries steps', () => {
    expect(src).toMatch(/const coachingMode = route\?\.params\?\.mode === 'coaching';/);
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): the same two jumps. Forward, step 4
    // goes to 7 in coaching mode; Back takes the step before in the run's own list, so 7 goes to 4.
    expect(src).toMatch(/emitStepDone\(4\);\s*(?:\/\/[^\n]*\n\s*)*setStep\(coachingMode \? 7 : 6\);/);
    expect(src).toMatch(/const steps = coachingMode \? COACHING_STEPS : FULL_STEPS;\s*setStep\(s => steps\[Math\.max\(0, steps\.indexOf\(s\) - 1\)\]\);/);
    expect(src).toMatch(/const COACHING_STEPS = Object\.freeze\(\[2, 4, 7, 8\]\);/);
  });

  test('keep or rebuild is an explicit answer', () => {
    expect(src).toMatch(/const \[planChoice, setPlanChoice\] = useState\(null\);/);
    expect(src).toMatch(/if \(coachingMode && !planChoice\) \{ (?:trackNow\([^)]*\); )?setPlanChoiceAttempted\(true\);/);
  });

  test('it never builds a plan in the save, and never completes first run', () => {
    expect(src).toMatch(/if \(user\?\.id && !coachingMode\) \{/);
    const finish = src.slice(src.indexOf('async function finishCoachingSetup()'), src.indexOf('// ── Step 1, Create account'));
    expect(finish).not.toMatch(/completeFirstRun|generateAndSavePlan/);
    // The rebuild builds only after the preview is confirmed.
    expect(finish.indexOf('setPlanPreview({')).toBeLessThan(finish.indexOf('commitStartWithPlan('));
    expect(finish).toMatch(/if \(confirmed\) \{/);
  });

  test('the marker clears only after the targets are written, and only with every required field', () => {
    const guard = src.indexOf("'Please check your details'");
    const targets = src.indexOf('await saveNutritionTargets(user.id, nutritionData);');
    const clear = src.indexOf('const setUp = { ...merged, coachingDeferred: false };');
    expect(guard).toBeGreaterThan(0);
    expect(targets).toBeGreaterThan(guard);
    expect(clear).toBeGreaterThan(targets);
    expect(src).toMatch(/if \(!canFinishCoachingSetup\(setUp\)\) throw new Error/);
    // The first profile save in coaching mode keeps the marker.
    expect(src).toMatch(/coachingDeferred: coachingMode,/);
  });
});

describe('nothing coaching reaches a quick-start person (adversarial review, round 1)', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');

  test('weigh-in, check-in and coach-ready reminders stay off until setup', () => {
    const sched = read('lib', 'notifications', 'scheduler.js');
    expect(sched).toMatch(/function coachingRemindersAllowed\(state\) \{\s*if \(state\?\.tier !== 'pro'\) return false;[\s\S]{0,160}return isCoachingSetUp\(state\?\.userProfile\);/);
    expect(sched.match(/isPro = coachingRemindersAllowed\(/g)).toHaveLength(2);
    expect(sched).not.toMatch(/isPro = require\('..\/..\/store\/useAppStore'\)\.default\.getState\(\)\?\.tier === 'pro'/);
  });

  test('Home asks for no weigh-in and counts down to no check-in', () => {
    const home = read('screens', 'HomeScreen.js');
    expect(home).toMatch(/user\?\.id && coachingSetUp && todayWeight == null/);
    expect(home).toMatch(/user\?\.id && coachingSetUp && evidencePanelItem/);
  });

  test('goal setup is gated, and the Coach tab hides its coaching rows', () => {
    expect(read('screens', 'ProGoalSetupScreen.js')).toMatch(/if \(!coachingSetUp\) \{\s*return \(/);
    expect(read('screens', 'YouScreen.js')).toMatch(/\{coachingSetUp \? \(\s*<View style=\{styles\.section\}>/);
  });
});


describe('the setup offer is made in one quiet place (F-262, ruled 11 Dec 2026)', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
  test('the copy is calm: a title, one quiet line, and the closed-page line', () => {
    expect(COACHING_SETUP_COPY.title).toBe('Set up coaching');
    expect(COACHING_SETUP_COPY.compact).toBe("Coaching isn't set up yet.");
    expect(COACHING_SETUP_COPY.closedNote).toBe("Coaching isn't set up yet. You can set it up from the Coach tab.");
    // The full card's body, its action and "Not now" are gone with the full card.
    for (const gone of ['body', 'nutritionBody', 'action', 'compactAction', 'notNow']) {
      expect(COACHING_SETUP_COPY[gone]).toBeUndefined();
    }
  });

  test('only the Coach screen row offers it; closed pages say so; everything else says nothing', () => {
    expect(COACHING_OFFER_SURFACE).toBe('coach_home');
    expect(coachingSetupSurfaceRole('coach_home')).toBe('offer');
    for (const gate of ['checkin', 'targets', 'goal_setup', 'coach_output', 'meal_plan']) {
      expect(coachingSetupSurfaceRole(gate)).toBe('gate');
    }
    for (const quiet of ['home', 'nutrition', 'challenge', 'anything_new', undefined]) {
      expect(coachingSetupSurfaceRole(quiet)).toBe('none');
    }
  });

  test('the Coach screen offer is one quiet row, always: no full card, no Not now, no snooze record', () => {
    const lib = read('lib', 'coachingSetup.js');
    expect(lib).not.toMatch(/snoozeCoachingCard|resolveCoachingCardMode|coachingCardModeFor|SNOOZE_MS/);
    const you = read('screens', 'YouScreen.js');
    expect(you).not.toMatch(/coachingCardMode|snoozeCoachingCard|onNotNow/);
    // RE-PINNED (design audit r8 V-091, lead ruling "Coach not set up: kit primary Set up coaching as the hero"): the
    // layout guard moves from the quiet NavRow to the Coach screen's own hero panel; same one surface, one door, same
    // copy and the same coaching_setup_started telemetry. No snooze, no Not now.
    expect(you).toMatch(/testID="coach-setup-hero"/);
    expect(you).toMatch(/trackNow\('coaching_setup_started', \{ entry: 'coach_home' \}\)/);
    expect(you.match(/title=\{COACHING_SETUP_COPY\.title\}/g)).toHaveLength(1);
    const card = read('components', 'CoachingSetupCard.js');
    expect(card).toMatch(/<NavRow\s+first\s+inPanel/);
    expect(card).not.toMatch(/<Button|Pressable|fontSize|fontWeight|borderWidth/);
  });

  // The class: every screen that draws the card hands it a surface, and the
  // card asks the producer. Sweep the source so a new repeat cannot slip in.
  test('Today, Nutrition and the challenge no longer draw the card at all', () => {
    for (const f of ['screens/HomeScreen.js', 'components/home/TodayRedesign.js', 'screens/DiaryScreen.js', 'screens/ChallengeScreen.js']) {
      expect(read(...f.split('/'))).not.toMatch(/CoachingSetupCard/);
    }
    expect(read('lib', 'home', 'offerSlot.js')).not.toMatch(/^\s*'coachingSetup',/m);
  });

  test('the card draws by the producer role and tracks only the one offer', () => {
    const card = read('components', 'CoachingSetupCard.js');
    expect(card).toMatch(/const role = coachingSetupSurfaceRole\(surface\);/);
    expect(card).toMatch(/if \(role !== 'offer'\) return;/);
    expect(card).toMatch(/if \(role === 'none'\) return null;/);
    expect(card).toMatch(/COACHING_SETUP_COPY\.closedNote/);
  });

  test('every other place that draws the card uses a surface the producer knows', () => {
    // YouScreen draws its own hero (r8 V-091), so it is not swept for the card.
    const screens = ['MealPlanScreen', 'NutritionTargetsScreen', 'WeeklyCheckInScreen', 'CoachOutputScreen', 'ProGoalSetupScreen'];
    for (const name of screens) {
      const m = read('screens', `${name}.js`).match(/<CoachingSetupCard[^>]*surface="([a-z_]+)"/);
      expect(m).not.toBeNull();
      expect(['offer', 'gate']).toContain(coachingSetupSurfaceRole(m[1]));
    }
  });
});
