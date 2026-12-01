/**
 * B-J2-3: both screens that offer "Start with a plan" (Home's and Train's
 * no-plan empty states) send a person whose profile has no training goal (a
 * quick-start account) to coaching setup, the existing streamlined flow that
 * asks for the missing pieces behind its own onboarding gates. They no longer
 * toast "Could not start your plan. Please try again.", which a retry could
 * never fix. The reason is produced by startWithPlan.prepareStartWithPlan
 * (src/lib/__tests__/startWithPlan.quickStart.test.js runs it for real).
 */
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe.each([['HomeScreen.js', 'HomeScreen'], ['PlansScreen.js', 'PlansScreen']])('%s', (file, name) => {
  const SRC = read(file);
  const start = SRC.indexOf('async function handleStartWithPlanPress()');
  const handler = SRC.slice(start, SRC.indexOf('async function handleChoosePlanOption', start));

  test('the screen imports the helper it calls', () => {
    expect(SRC).toMatch(/import (useCoachingSetUp, )?\{ openCoachingSetup \} from '..\/hooks\/useCoachingSetUp';/);
  });

  test('a profile_incomplete result opens coaching setup, naming why (F-452), and stops', () => {
    // RE-POINTED (LOC-862, F-452): the call now carries the reason so the
    // setup screen can say why it opened; the stop-and-return is unchanged.
    expect(handler).toMatch(/if \(prep\.reason === 'profile_incomplete'\) \{\s*openCoachingSetup\(navigation, \{ reason: 'start_with_plan' \}\);\s*return;\s*\}/);
  });

  test('it is handled before the failure toast, which stays for a real failure', () => {
    expect(handler.indexOf("'profile_incomplete'")).toBeGreaterThan(-1);
    expect(handler.indexOf("'profile_incomplete'")).toBeLessThan(handler.indexOf("'dry_run_failed'"));
    expect(handler).toContain(`logError('${name}.startWithPlanPreview'`);
    expect(handler).toContain('Could not start your plan. Please try again.');
  });
});
