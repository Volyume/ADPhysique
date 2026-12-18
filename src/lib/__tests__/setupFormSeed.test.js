/**
 * Pins proposal 10 F1: the two setup forms ("Update goal and phase",
 * "Adjust training plan") re-seed from the saved profile only when it changed,
 * say so in one line, and stay quiet after their own save. Without the reload a
 * form left open on one tab writes its old values back over the other tab's save.
 * Source-level guards plus the pure signature.
 */
import fs from 'fs';
import path from 'path';
import { setupFormSignature, SETUP_CHANGED_NOTICE, TRAIN_FORM_FIELDS, COACH_FORM_FIELDS } from '../setupFormSeed';

const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', 'screens', f), 'utf8');

describe('setupFormSignature', () => {
  test('same setup gives the same signature, a changed field changes it', () => {
    const a = { daysPerWeek: 4, equipment: 'full_gym', name: 'x' };
    expect(setupFormSignature(a)).toBe(setupFormSignature({ ...a, name: 'y' }));
    expect(setupFormSignature(a)).not.toBe(setupFormSignature({ ...a, daysPerWeek: 5 }));
    expect(setupFormSignature(null)).toBe(setupFormSignature({}));
  });
  test('each form watches only the fields it owns (Option B)', () => {
    const base = { daysPerWeek: 4, trainingPhase: 'cut' };
    expect(setupFormSignature(base, COACH_FORM_FIELDS)).toBe(setupFormSignature({ ...base, daysPerWeek: 6 }, COACH_FORM_FIELDS));
    // LOC-1206 (F-141): the phase is edited on both forms, so both watch it; recovery is on neither (F-151).
    expect(setupFormSignature(base, TRAIN_FORM_FIELDS)).not.toBe(setupFormSignature({ ...base, trainingPhase: 'bulk' }, TRAIN_FORM_FIELDS));
    expect(setupFormSignature(base, TRAIN_FORM_FIELDS)).toBe(setupFormSignature({ ...base, recoveryRating: 'poor' }, TRAIN_FORM_FIELDS));
    expect(setupFormSignature(base, COACH_FORM_FIELDS)).not.toBe(setupFormSignature({ ...base, trainingPhase: 'bulk' }, COACH_FORM_FIELDS));
  });
  test('weight never triggers a reseed', () => {
    expect(setupFormSignature({ weightKg: 60 })).toBe(setupFormSignature({ weightKg: 82 }));
  });
});

describe('setup screens source guards', () => {
  const goal = read('ProGoalSetupScreen.js');
  const train = read('PlanUpdateScreen.js');
  test('the notice says exactly what the owner approved', () => {
    expect(SETUP_CHANGED_NOTICE).toBe('Your setup was changed on another screen. This shows the latest.');
  });
  test.each([['ProGoalSetupScreen', goal], ['PlanUpdateScreen', train]])('%s reloads on focus and shows the notice', (_n, src) => {
    expect(src).toMatch(/useFocusEffect\(useCallback/);
    expect(src).toMatch(/setupFormSignature\(userProfile, (COACH|TRAIN)_FORM_FIELDS\)/);
    expect(src).toMatch(/setSetupReloaded\(true\)/);
    expect(src).toMatch(/\{SETUP_CHANGED_NOTICE\}/);
  });
  test.each([['ProGoalSetupScreen', goal], ['PlanUpdateScreen', train]])('%s does not announce its own save as a change from elsewhere', (_n, src) => {
    expect(src).toMatch(/seededSigRef\.current = setupFormSignature\(updatedProfile, (COACH|TRAIN)_FORM_FIELDS\)/);
  });
});

describe('F2: the Coach form does not write the enrolment weight back', () => {
  // LOC-1206 (F-141): the save lives in goalPhaseSave.js, the one producer both setup screens call.
  const goal = require('fs').readFileSync(require('path').join(__dirname, '..', 'goalPhaseSave.js'), 'utf8');
  test('the profile saved by the form carries the latest weigh-in', () => {
    const at = goal.indexOf('updatedProfile.weightKg = latestWeightKg');
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(goal.indexOf('await saveLocalProfile(user.id, updatedProfile)'));
  });
});
