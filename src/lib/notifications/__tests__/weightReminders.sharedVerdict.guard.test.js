/**
 * Source guard, LOC-794 (founder 2026-11-29, LOC-784 card 2b4c96cd): the daily
 * weight reminders are held back in calm mode, under an open flag and on a
 * positive screening score. The point of the fix is ONE shared verdict, so
 * this suite pins every surface that schedules, delivers or offers a weight
 * reminder to the helper in src/lib/safetyState.js and fails if any of them
 * grows its own copy of the calm / flag / SCOFF formula:
 *
 *   scheduler (both prompts + the relay)   -> weightRemindersAllowedNow
 *   delivery handler (morning + evening)    -> weightRemindersAllowedNow
 *   first-time set-up offer, write and lay  -> mayPromptWeightReminders /
 *                                              weightReminderPromptAllowed
 *   calm switch                             -> relayCalmGatedReminders (LOC-876 F-001,
 *                                              which runs the weigh-in re-lay first)
 *   wellbeing check                         -> relayWeighInFromPrefs
 *
 * The behaviour is pinned by weightReminders.calmAndScreening.test.js; this
 * file pins the wiring so a future edit cannot quietly fork the rule.
 */
const fs = require('fs');
const path = require('path');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', ...p), 'utf8');
const LIB = read('lib', 'safetyState.js');
const SCHEDULER = read('lib', 'notifications', 'scheduler.js');
const HANDLER = read('lib', 'notifications', 'handler.js');
const ONBOARDING = read('screens', 'ProOnboardingScreen.js');
const COACHING_SETTINGS = read('screens', 'SettingsCoachingScreen.js');
const WELLBEING_CHECK = read('screens', 'WellbeingCheckScreen.js');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// The formula's ingredients: none of them may be re-read by a consumer.
const FORMULA = /scoffScore\s*>=\s*2|scoffPositive|isCalm\(|getWellbeingMode|WELLBEING_KEY|getOpenEdPatternFlag/;

function fnBody(src, header) {
  const start = src.indexOf(header);
  if (start === -1) throw new Error(`${header} not found`);
  const end = src.indexOf('\n}\n', start);
  return src.slice(start, end + 3);
}

describe('the producer: safetyState.js owns the one verdict', () => {
  test('the no-screen form asks the same helper the weekly check-in and set-up use, and fails closed', () => {
    const body = fnBody(LIB, 'export async function weightRemindersAllowedNow()');
    expect(body).toMatch(/await mayPromptWeightReminders\(uid, \{ scoffScore: st\?\.userProfile\?\.scoffScore \}\)/);
    expect(body).toMatch(/catch \(_\) \{\s*return false;/);
    // The one deliberate non-throw "yes": nobody signed in, nothing to hold back from.
    expect(body).toMatch(/if \(!uid\) return true;/);
  });

  test('the shared helper is the unknown / suppressed / SCOFF composition, unchanged', () => {
    expect(LIB).toMatch(/if \(!state \|\| !state\.known\) return false;/);
    expect(LIB).toMatch(/return !state\.suppressed && !state\.scoffPositive;/);
    expect(LIB).toMatch(/weightReminderPromptAllowed\(await readSafetyState\(userId, opts\)\)/);
  });
});

describe('scheduler.js: both weigh-in prompts and the relay', () => {
  const gate = fnBody(SCHEDULER, 'async function weighInRemindersWithheld()');
  const morning = SCHEDULER.slice(
    SCHEDULER.indexOf('export async function scheduleMorningWeightNotification'),
    SCHEDULER.indexOf('function eveningCopies'),
  );
  const evening = SCHEDULER.slice(
    SCHEDULER.indexOf('export async function scheduleEveningWeightReminder'),
    SCHEDULER.indexOf('export async function relayWeighInAfterTrainingReturn'),
  );
  const relay = fnBody(SCHEDULER, 'export async function relayWeighInAfterTrainingReturn()');

  test('the gate is the shared helper and fails closed, with no formula of its own', () => {
    expect(gate).toMatch(/require\('\.\.\/safetyState'\)/);
    expect(gate).toMatch(/return !\(await weightRemindersAllowedNow\(\)\);/);
    expect(gate).toMatch(/catch \(_\) \{[\s\S]*return true;/);
    expect(stripComments(gate)).not.toMatch(FORMULA);
  });

  test('the old flag-only gate is gone', () => {
    expect(SCHEDULER).not.toMatch(/weighInEdFlagOpen/);
  });

  test('both schedulers stand down on the gate BEFORE the volume stand-down, and userInitiated cannot bypass it', () => {
    for (const body of [morning, evening]) {
      expect(body).toMatch(/if \(await weighInRemindersWithheld\(\)\) return;/);
      expect(body.indexOf('weighInRemindersWithheld()')).toBeLessThan(body.indexOf('weighInStandDown()'));
      expect(body).not.toMatch(/userInitiated && await weighInRemindersWithheld/);
    }
  });

  test('the relay asks the gate first and takes the laid reminders down without writing the setting', () => {
    expect(relay.indexOf('weighInRemindersWithheld()')).toBeLessThan(relay.indexOf('isCategoryEnabled'));
    expect(relay).toMatch(/await cancelMorningNotification\(\);/);
    expect(relay).not.toMatch(/setItem|setCategoryEnabled|setPrefRow/);
  });

  test('the weigh-in code in the scheduler never re-reads the formula', () => {
    expect(stripComments(morning)).not.toMatch(FORMULA);
    expect(stripComments(evening)).not.toMatch(FORMULA);
    expect(stripComments(relay)).not.toMatch(FORMULA);
  });
});

describe('handler.js: delivery of the morning and evening prompts', () => {
  test('the weigh-in branch asks the shared verdict, not the flag alone', () => {
    expect(HANDLER).toMatch(
      /dataType === 'morning_weight' \|\| dataType === 'evening_weight'\)\s*&& \(await _alreadyLoggedWeightToday\(\) \|\| await _weightRemindersWithheld\(\)\)/,
    );
    const helper = fnBody(HANDLER, 'async function _weightRemindersWithheld()');
    expect(helper).toMatch(/require\('\.\.\/safetyState'\)/);
    expect(helper).toMatch(/return !\(await weightRemindersAllowedNow\(\)\);/);
    expect(helper).toMatch(/catch \(_\) \{\s*return true;/);
    expect(stripComments(helper)).not.toMatch(FORMULA);
  });

  test('the other flag-only branches keep their own gate (never weakened)', () => {
    expect(HANDLER).toMatch(/dataType === 'meal_log_reminder' && await _edFlagOpen\(\)/);
    expect(HANDLER).toMatch(/dataType === 'checkin_missed'/);
    expect(HANDLER).toMatch(/async function _edFlagOpen\(\)/);
  });
});

describe('ProOnboardingScreen.js: the set-up offer', () => {
  test('reads the shared verdict, as the screen value and as a fresh read at the write', () => {
    expect(ONBOARDING).toMatch(/import useSafetyState from '\.\.\/hooks\/useSafetyState';/);
    expect(ONBOARDING).toMatch(/import \{ weightReminderPromptAllowed, mayPromptWeightReminders \} from '\.\.\/lib\/safetyState';/);
    expect(ONBOARDING).toMatch(/const weightOfferAllowed = weightReminderPromptAllowed\(useSafetyState\(\)\);/);
    expect(ONBOARDING).toMatch(/await mayPromptWeightReminders\(user\?\.id, \{ scoffScore: userProfile\?\.scoffScore \}\)/);
  });

  test('the morning reminder row, its saved setting and its lay all follow the verdict', () => {
    // "No reminders" also hides the row (UX pass two, F2); the verdict still gates it.
    expect(ONBOARDING).toMatch(/\{weightOfferAllowed && remindersWanted !== false \? \(\s*<View style=\{\[styles\.notifSection, live\.notifSection\]\}>/);
    // LOC-876 F-144: the reminder is asked, not defaulted on, so the saved setting is the
    // lifter's answer; it is still written only when the shared verdict allows the offer,
    // and the lay needs both the verdict and a yes.
    expect(ONBOARDING).toMatch(/\.\.\.\(offerWeight \? \{ morningEnabled: wanted, morningHour, morningMinute: 0 \} : \{\}\),/);
    expect(ONBOARDING).toMatch(/weightOfferedRef\.current = offerWeight && wanted;/);
    expect(ONBOARDING).toMatch(/if \(offerWeight\) await setPrefRow\(user\.id, 'morning_weight'/);
    expect(ONBOARDING).toMatch(/if \(weightOfferedRef\.current\) \{\s*await scheduleMorningWeightNotification\(morningHour, 0\);\s*await scheduleEveningWeightReminder\(\);/);
    expect(ONBOARDING).toMatch(/const weightOfferedRef = useRef\(false\);/);
  });

  test('the screen does not copy the calm / flag / SCOFF formula', () => {
    const start = ONBOARDING.indexOf('const weightOfferAllowed');
    const apply = ONBOARDING.slice(
      ONBOARDING.indexOf('async function applyReminderPreferences()'),
      ONBOARDING.indexOf('async function askAndLayReminders()'),
    );
    expect(stripComments(ONBOARDING.slice(start, start + 200))).not.toMatch(FORMULA);
    expect(stripComments(apply)).not.toMatch(FORMULA);
  });
});

describe('the two moments the verdict changes without a launch', () => {
  test('calm switched on or off re-lays or takes down the reminders', () => {
    const body = fnBody(COACHING_SETTINGS, 'async function toggleCalmMode(value)');
    // LOC-876 F-001: calm now also holds back meal and check-in reminders, so
    // the switch calls the wider re-lay, which still runs the weigh-in one.
    expect(body).toMatch(/require\('\.\.\/lib\/notifications\/scheduler'\)\.relayCalmGatedReminders\(\)\.catch\(\(\) => \{\}\)/);
    expect(body.indexOf('await setWellbeingMode(mode)')).toBeLessThan(body.indexOf('relayCalmGatedReminders'));
    const calmRelay = SCHEDULER.slice(SCHEDULER.indexOf('export async function relayCalmGatedReminders'));
    expect(calmRelay.slice(0, 400)).toMatch(/await relayWeighInAfterTrainingReturn\(\)/);
  });

  test('a new screening score re-lays or takes down the reminders, after the profile it reads is saved', () => {
    expect(WELLBEING_CHECK).toMatch(/require\('\.\.\/lib\/notifications\/scheduler'\)\.relayWeighInFromPrefs\(\)\.catch\(\(\) => \{\}\)/);
    expect(WELLBEING_CHECK.indexOf('await saveLocalProfile(user.id')).toBeLessThan(WELLBEING_CHECK.indexOf('relayWeighInFromPrefs'));
  });
});
