/**
 * WeeklyCheckInScreen.weightReminderPrompt.guard.test.js
 *
 * LOC-787 (founder decision 2026-11-29, LOC-784 question be108931): the weekly
 * check-in's "Daily weight reminders" ask must sit behind the shared safety
 * composition (src/lib/safetyState.js), never behind the permission status
 * alone and never behind a copy of the calm/flag/SCOFF formula. Source-level
 * guard, matching the repo convention for screen gate wiring. Written to FAIL
 * if the ask is reachable on `permStatus === 'undetermined'` by itself, or the
 * screen re-derives the verdict inline.
 */
import fs from 'fs';
import path from 'path';

const SRC = fs.readFileSync(path.resolve(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
const LIB = fs.readFileSync(path.resolve(__dirname, '..', '..', 'lib', 'safetyState.js'), 'utf8');

describe('weekly check-in daily weight reminder ask is behind the shared safety helper', () => {
  test('the screen imports and awaits mayPromptWeightReminders with the user and the SCOFF score', () => {
    expect(SRC).toMatch(/import \{ mayPromptWeightReminders \} from '\.\.\/lib\/safetyState';/);
    expect(SRC).toMatch(/await mayPromptWeightReminders\(user\?\.id, \{ scoffScore \}\)/);
  });

  // RE-POINTED (LOC-866, F-068): the ask moved from an alert raised after the save to a
  // panel on the form (WeightReminderAsk). The gate is the same line, now read when the
  // open form is up; the submit no longer asks anything and goes straight on.
  test('the ask is chosen by the helper verdict, not by the permission status alone', () => {
    expect(SRC).toMatch(/permStatus === 'undetermined'\s*&& await mayPromptWeightReminders\(/);
    expect(SRC).toMatch(/const showReminderAsk = weightReminderAsk && !quiet && isSubmitStep;/);
    expect(SRC).not.toMatch(/permStatus === 'undetermined'\s*;/);
  });

  test('the submit raises no alert about reminders and goes straight to the coaching decision', () => {
    const submit = SRC.slice(SRC.indexOf('const handleSubmit = useCallback'), SRC.indexOf('// Growth telemetry: leaving the open form'));
    expect(submit).not.toMatch(/Daily weight reminders|getNotificationPermissionStatus|requestNotificationPermissions|mayPromptWeightReminders/);
    expect(submit).toMatch(/submitContinuationRef\.current = \(\) => navigation\.navigate\('CoachOutput'/);
  });

  test('the screen does not copy the calm / flag / SCOFF formula for this decision', () => {
    const decision = SRC.slice(SRC.indexOf('const permStatus ='), SRC.indexOf('}, [gateState, user?.id, scoffScore'));
    expect(decision.length).toBeGreaterThan(50);
    expect(decision).not.toMatch(/scoffScore\s*>=\s*2|isCalm\(|getOpenEdPatternFlag|WELLBEING_KEY/);
  });

  test('the helper reads the one composition and fails closed', () => {
    expect(LIB).toMatch(/export function weightReminderPromptAllowed\(state\)/);
    expect(LIB).toMatch(/!state \|\| !state\.known/);
    expect(LIB).toMatch(/!state\.suppressed && !state\.scoffPositive/);
    expect(LIB).toMatch(/export async function mayPromptWeightReminders[\s\S]*?catch \(_\) \{\s*return false;/);
  });
});
