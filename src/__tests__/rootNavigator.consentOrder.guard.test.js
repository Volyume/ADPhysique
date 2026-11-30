/**
 * src/__tests__/rootNavigator.consentOrder.guard.test.js (LOC-805, Step 3 prerequisite 2 of the LOC-742 build plan)
 *
 * Pins the WHOLE gate sequence of RootNavigator.js's renderNavigator(), captured from main before the redesign edits
 * that file for the five-tab shell (D232). The three existing guards each pin one piece: healthConsentRouting (a failed
 * consent read resolves to unresolved), onboardingConsentRouting (the splash holds until the check resolves) and
 * appLockGateRouting (the lock gate). None pins the order, so a tab-list edit could reorder it unnoticed.
 *
 * The order, with each branch's exact condition:
 *   1. no user                                          -> WelcomeStack
 *   2. real account, first run not done, consent not checked  -> SplashScreen (hold; never a stack)
 *   3. real account, consent checked and (refused, or unresolved for a new user) -> Article9ConsentStack
 *   4. first run not done, challenge not booted         -> SplashScreen
 *   5. first run not done                               -> ProOnboardingStack
 *   6. otherwise                                        -> LockedMainTabs (the tabs, behind the app lock)
 * Consent is therefore resolved before onboarding, and onboarding before the tabs. The tab list itself is NOT pinned:
 * Step 3 changes it and this guard must pass unchanged after that edit. RootNavigator is not importable under this
 * jest config (no native-module mocks), so this is a source guard in the style of onboardingConsentRouting.guard.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.resolve(__dirname, '../navigation/RootNavigator.js'), 'utf8');

// Comments out, so wording in a comment can neither satisfy nor break a pin.
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const squash = (s) => s.replace(/\s+/g, ' ').trim();

const start = SRC.indexOf('function renderNavigator()');
// The function ends at the `return (` that renders the NavigationContainer, the first thing after the last gate.
const end = SRC.indexOf('\n  return (', start);
const BODY = squash(stripComments(SRC.slice(start, end)));

// The statements of the body, in source order.
const STATEMENTS = [
  ['no user', 'if (!user) return <WelcomeStack />;'],
  ['hold until consent is checked', 'if (user && !user.isLocal && !firstRunComplete && !healthConsentChecked) { return <SplashScreen />; }'],
  ['new-user unresolved consent', 'const consentUnresolvedForNewUser = healthConsent == null && !firstRunComplete;'],
  ['the Article 9 gate', 'if (user && !user.isLocal && healthConsentChecked && (healthConsent === false || consentUnresolvedForNewUser)) { return <Article9ConsentStack />; }'],
  ['hold for the challenge boot', 'if (!firstRunComplete && !challengeBooted) return <SplashScreen />;'],
  ['onboarding', 'if (!firstRunComplete) { return <ProOnboardingStack />; }'],
  ['the tabs', 'return <LockedMainTabs />;'],
];

describe('RootNavigator gate order (consent, then onboarding, then the tabs)', () => {
  test('renderNavigator is located', () => {
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
  });

  test.each(STATEMENTS)('%s is present with its exact condition', (_name, text) => {
    expect(BODY).toContain(text);
  });

  test('the branches are in that order', () => {
    const at = STATEMENTS.map(([, text]) => BODY.indexOf(text));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  test('nothing else is rendered or returned between the gates', () => {
    const expected = squash(`function renderNavigator() { ${STATEMENTS.map(([, t]) => t).join(' ')} }`);
    expect(BODY).toBe(expected);
  });

  test('the tabs are reached from this one place only, and always through the lock', () => {
    const code = stripComments(SRC);
    expect(code.match(/<LockedMainTabs\s*\/>/g)).toHaveLength(1);
    expect(code.match(/<MainTabs\s*\/>/g)).toHaveLength(1);
    expect(code).toMatch(/function LockedMainTabs\(\)[\s\S]*?<MainTabs \/>[\s\S]*?\n\}/);
    expect(code.match(/<Article9ConsentStack\s*\/>/g)).toHaveLength(1);
    expect(code.match(/<ProOnboardingStack\s*\/>/g)).toHaveLength(1);
  });

  test('no gate consults the tier or a feature flag', () => {
    expect(BODY).not.toMatch(/tier|isPro|FULL_ACCESS|redesign|FLAG/i);
  });
});
