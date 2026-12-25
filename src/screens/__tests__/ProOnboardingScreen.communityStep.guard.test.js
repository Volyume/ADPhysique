/**
 * ProOnboardingScreen.communityStep.guard.test.js: Community and first run.
 *
 * RE-POINTED (founder ruling 25 Dec 2026, a shorter first run). From 2026-09-11
 * (CR-15, D158) this file guarded the wizard's step 5, "Your gym", and the join it
 * ran. The founder has moved that question to the first time Community is opened,
 * so the step is gone and what is protected now is the same promise from the other
 * side. Written to FAIL if:
 *  - first run asks about Community, joins it, or could join it by any path (it
 *    used to be "only an explicit Join tap may join");
 *  - anything is left behind for a person under 18, failing closed on an age that
 *    cannot be read;
 *  - setup reads the email for Community;
 *  - opening Community before answering stops asking, or asks without the shared
 *    privacy receipt, the rules and an equal way to decline;
 *  - the Join screen loses the live username check, the optional gym, the name kept
 *    from setup, or the consent-recording create path.
 */
import fs from 'fs';
import path from 'path';

const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
const read = (...segs) => fs.readFileSync(path.join(__dirname, ...segs), 'utf8');
const strip = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const SRC = read('..', 'ProOnboardingScreen.js');
const CODE = strip(SRC);
const HUB = strip(read('..', 'CommunityHubScreen.js'));
const JOIN = strip(read('..', 'CommunityJoinScreen.js'));
const NAV = expandSharedScreens(read('..', '..', 'navigation', 'RootNavigator.js'));

describe('first run does not ask about Community and cannot join it', () => {
  test('no Community step: Training week goes on to Injuries (7 in coaching mode)', () => {
    expect(SRC).toMatch(/const FULL_STEPS = Object\.freeze\(\[2, 4, 6, 7, 8\]\);/);
    expect(CODE).not.toMatch(/step === 5\b|setStep\(5\)|advanceFrom5|validateStep5/);
    expect(CODE).toMatch(/emitStepDone\(4\);\s*setStep\(coachingMode \? 7 : 6\);/);
  });

  test('nothing in setup creates a profile, checks a username, sets a gym or queues a join', () => {
    expect(CODE).not.toMatch(/performCommunityJoin|performEarlyCommunityJoin|applyOnboardingGym|suggestHandle|checkHandle|upsertProfile/);
    expect(CODE).not.toMatch(/callCommunity|community_upsert_profile|community_set_gyms|community_handle_suggestion/);
    expect(CODE).not.toMatch(/communityJoin|communityHandle|gymVenue|GymPicker/);
  });

  test('an old draft that held a join answer does not bring it back', () => {
    expect(CODE).not.toMatch(/a\.communityJoin|a\.communityHandle|a\.gymVenue/);
  });

  test('the only thing kept is the name, on this phone, for an adult, after the plan and before the draft is cleared', () => {
    expect(SRC).toMatch(/import \{ rememberOnboardingChoice, readOnboardingChoice, DISPLAY_NAME_MAX \} from '\.\.\/lib\/community';/);
    const calls = CODE.match(/rememberOnboardingChoice\([^;]*;/g) || [];
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('gym: null, displayName: firstName.trim()');
    expect(CODE).toMatch(/if \(user\?\.id && !isMinorAnswer\(age\) && firstName\.trim\(\)[^{]*\{\s*await rememberOnboardingChoice/);
    const done = CODE.slice(CODE.indexOf('async function advanceFrom8'));
    const at = done.indexOf('rememberOnboardingChoice(');
    expect(at).toBeGreaterThan(done.indexOf('const libraryKit = libraryKitForEquipment(equipment);'));
    expect(done.indexOf('clearDraft(user.id)')).toBeGreaterThan(at);
  });

  test('the age test still fails closed', () => {
    expect(SRC).toMatch(/export function isMinorAnswer\(age\) \{\s*const n = parseInt\(age, 10\);\s*return !Number\.isFinite\(n\) \|\| n < 18;\s*\}/);
  });

  test('setup never reads the email or the sign-in identity', () => {
    expect(CODE).not.toMatch(/user\?\.email|user\.email|\.email\b/);
  });

  test('every header takes the same count, whatever the age', () => {
    const headers = SRC.match(/<ProOnboardingHeader\b/g) || [];
    const plain = SRC.match(/<ProOnboardingHeader\s*\n\s*step=\{step\} coaching=\{coachingMode\}/g) || [];
    expect(headers.length).toBeGreaterThan(5);
    expect(plain.length).toBe(headers.length);
    expect(CODE).not.toMatch(/skipGym/);
  });

  test('N9: the funnel event carries the wizard numbering as an integer beside the step', () => {
    expect(SRC).toMatch(/const ONBOARDING_WIZARD_VERSION = 2;/);
    expect(SRC).toContain("track(user.id, 'onboarding_step_completed', { step: n, wizard: ONBOARDING_WIZARD_VERSION, mode: coachingMode ? 'coaching_setup' : 'full' })");
  });

  test('the Community screens only the step could reach are not registered in the setup stack', () => {
    const at = NAV.indexOf('function ProOnboardingStack()');
    const stack = NAV.slice(at, NAV.indexOf('</Stack.Navigator>', at));
    expect(stack).toContain('name="ProOnboarding"');
    expect(stack).not.toMatch(/name="Community/);
  });
});

describe('Community asks, the first time it is opened', () => {
  test('two explicit answers, neither pre-chosen, with the privacy receipt', () => {
    expect(HUB).toContain('label="Join Community"');
    expect(HUB).toContain('label="Browse first"');
    expect(HUB).toContain('<PrivacyReceipt />');
  });

  test('the Join screen keeps every rule the step had', () => {
    expect(JOIN).toContain('<PrivacyReceipt');
    expect(JOIN).toContain("navigation.navigate('CommunityRules')");
    expect(JOIN).toMatch(/isValidHandle\(/);
    expect(JOIN).toMatch(/await checkHandle\(/);
    expect(JOIN).toMatch(/if \(choice\?\.displayName\) setDisplayName\(choice\.displayName\);/);
    expect(JOIN).toMatch(/upsertProfile\(/);
    expect(JOIN).not.toMatch(/user\?\.email|user\.email/);
  });
});
