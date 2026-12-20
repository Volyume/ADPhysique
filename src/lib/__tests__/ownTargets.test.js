/**
 * Lane F4 (usability round one, 2026-12-20, N-025): the person's own calorie and protein target.
 *
 * Pins, against the REAL floor functions the Diary uses (safeDayFloorKcal, kcalFloorForSex), so a change to a floor
 * moves these tests with it and no figure is restated here:
 *  - a target under the person's floor is never ok: male, female, unknown sex, and an FFM floor above the sex floor;
 *  - a kJ user types and reads kJ and the floor message is in kJ, and what is stored is whole kcal;
 *  - protein is optional, 20 to 500 whole grams, and cannot exceed the calories;
 *  - the stored row carries no engine field, the marker cannot be mistaken for an engine target, a row is never built
 *    without the Article 9 consent, and setup's own save overwrites the marker (the database UPDATE writes bmr_method
 *    on every save and the engine's target never says 'own').
 */
import fs from 'fs';
import path from 'path';
import {
  validateOwnTargets, isOwnTargetsRow, ownTargetsToRow, clearedOwnTargetsRow, targetsForSurface,
  ownTargetsDoorAvailable, ownTargetsFormValues, OWN_TARGETS_METHOD, OWN_KCAL_MAX,
} from '../ownTargets';
import { safeDayFloorKcal } from '../food/calorieBank';
import { kcalFloorForSex, calculateNutritionTargets } from '../nutritionEngine';
import { formatEnergy, toEnergy, KJ_PER_KCAL } from '../format';

const floorFor = (sex, ffm = null) => safeDayFloorKcal({ sex, ffmFloorKcal: ffm });

describe('the floor can never be undercut', () => {
  it.each([['male'], ['female'], [null], ['unknown']])('sex %s: one below the floor fails, the floor itself passes', (sex) => {
    const floor = floorFor(sex);
    expect(floor).toBe(kcalFloorForSex(sex));
    const low = validateOwnTargets({ kcal: String(floor - 1), floorKcal: floor });
    expect(low.ok).toBe(false);
    expect(low.kcal).toBeNull();
    expect(low.kcalError).toBe(`The lowest target Volyume will set for you is ${formatEnergy(floor, 'kcal')} kcal.`);
    const at = validateOwnTargets({ kcal: String(floor), floorKcal: floor });
    expect(at.ok).toBe(true);
    expect(at.kcal).toBe(floor);
  });

  it('an FFM floor above the sex floor is the floor that holds', () => {
    const sexFloor = floorFor('female');
    const ffm = sexFloor + 400;
    const floor = floorFor('female', ffm);
    expect(floor).toBe(ffm);
    expect(validateOwnTargets({ kcal: String(sexFloor), floorKcal: floor }).ok).toBe(false);
    expect(validateOwnTargets({ kcal: String(ffm), floorKcal: floor }).ok).toBe(true);
  });

  it('with no usable floor nothing is ok (fails closed)', () => {
    [undefined, null, 0, NaN, -5].forEach((floorKcal) => {
      expect(validateOwnTargets({ kcal: '2500', floorKcal }).ok).toBe(false);
    });
  });

  it('the ceiling and the shape of the number', () => {
    const floor = floorFor('male');
    expect(validateOwnTargets({ kcal: String(OWN_KCAL_MAX), floorKcal: floor }).ok).toBe(true);
    expect(validateOwnTargets({ kcal: String(OWN_KCAL_MAX + 1), floorKcal: floor }).ok).toBe(false);
    ['', '  ', 'abc', '2,5', '2500.5', '-2500', '0'].forEach((kcal) => {
      const r = validateOwnTargets({ kcal, floorKcal: floor });
      expect(r.ok).toBe(false);
    });
    expect(validateOwnTargets({ kcal: '', floorKcal: floor }).kcalError).toBe('Enter a calorie target.');
  });
});

describe('kilojoules', () => {
  it('a kJ user types kJ; the floor message is in kJ; the stored value is whole kcal', () => {
    const floor = floorFor('male');
    const floorKj = toEnergy(floor, 'kj');
    const low = validateOwnTargets({ kcal: String(floorKj - 10), floorKcal: floor, energyUnit: 'kj' });
    expect(low.ok).toBe(false);
    expect(low.kcalError).toBe(`The lowest target Volyume will set for you is ${formatEnergy(floor, 'kj')} kJ.`);
    const typedKj = 10000;
    const ok = validateOwnTargets({ kcal: String(typedKj), floorKcal: floor, energyUnit: 'kj' });
    expect(ok.ok).toBe(true);
    expect(ok.kcal).toBe(Math.round(typedKj / KJ_PER_KCAL));
    expect(Number.isInteger(ok.kcal)).toBe(true);
  });

  it('typing the kJ figure of the floor is accepted, one kJ-step under is not', () => {
    const floor = floorFor('female');
    expect(validateOwnTargets({ kcal: String(toEnergy(floor, 'kj')), floorKcal: floor, energyUnit: 'kj' }).ok).toBe(true);
    expect(validateOwnTargets({ kcal: String(toEnergy(floor, 'kj') - 20), floorKcal: floor, energyUnit: 'kj' }).ok).toBe(false);
  });
});

describe('protein', () => {
  const floor = floorFor('male');
  it('is optional', () => {
    const r = validateOwnTargets({ kcal: '2500', proteinG: '', floorKcal: floor });
    expect(r.ok).toBe(true);
    expect(r.proteinG).toBeNull();
  });
  it('20 to 500 whole grams', () => {
    expect(validateOwnTargets({ kcal: '2500', proteinG: '19', floorKcal: floor }).proteinError).toBe('Enter protein between 20 and 500 g.');
    expect(validateOwnTargets({ kcal: '2500', proteinG: '501', floorKcal: floor }).ok).toBe(false);
    expect(validateOwnTargets({ kcal: '2500', proteinG: '140.5', floorKcal: floor }).ok).toBe(false);
    expect(validateOwnTargets({ kcal: '2500', proteinG: '20', floorKcal: floor }).ok).toBe(true);
    expect(validateOwnTargets({ kcal: '2500', proteinG: '500', floorKcal: floor }).ok).toBe(true); // 2000 kcal fits 2500
  });
  it('cannot be more than the calories allow', () => {
    const r = validateOwnTargets({ kcal: String(floor), proteinG: String(Math.ceil(floor / 4) + 1), floorKcal: floor });
    expect(r.ok).toBe(false);
    expect(r.proteinError).toBe('That is more protein than your calories allow.');
  });
});

describe('the stored row', () => {
  it('names the own marker and carries no engine field', () => {
    const row = ownTargetsToRow({ kcal: 2300, proteinG: 150, gdprConsented: true });
    expect(row).toEqual(expect.objectContaining({
      targetKcal: 2300, proteinG: 150, carbsG: null, fatG: null, bmr: null, tdee: null, bmrMethod: OWN_TARGETS_METHOD, gdprConsented: true,
    }));
    ['phase', 'goal', 'confidence', 'activityLevel', 'warnings', 'proteinApproach'].forEach((k) => expect(row[k]).toBeNull());
    expect(isOwnTargetsRow({ ...row })).toBe(true);
  });

  it('is never built without the Article 9 consent', () => {
    [false, undefined, null, 1, 'true'].forEach((gdprConsented) => {
      expect(() => ownTargetsToRow({ kcal: 2300, gdprConsented })).toThrow();
    });
  });

  it('removing clears every figure and the marker', () => {
    const cleared = clearedOwnTargetsRow({ gdprConsented: 1 });
    expect(cleared).toEqual(expect.objectContaining({ targetKcal: null, proteinG: null, bmrMethod: null, gdprConsented: true }));
    expect(isOwnTargetsRow(cleared)).toBe(false);
  });

  it('a set-up profile never reads the marker as an engine target: the engine says a formula, the save overwrites bmr_method', () => {
    const engine = calculateNutritionTargets({
      sex: 'male', ageYears: 30, heightCm: 180, weightKg: 80, activityLevel: 'moderate', goal: 'maintain', trainingGoal: 'general',
    });
    expect(engine.bmrMethod).not.toBe(OWN_TARGETS_METHOD);
    expect(isOwnTargetsRow({ ...engine })).toBe(false);
    const db = fs.readFileSync(path.join(__dirname, '..', 'database.js'), 'utf8');
    const update = db.slice(db.indexOf('async function saveNutritionTargetsInTx'), db.indexOf('export async function getNutritionTargets'));
    expect(update).toMatch(/UPDATE nutrition_targets SET[\s\S]*bmr_method=\?/);
    expect(update).toMatch(/targets\.bmrMethod \?\? null/);
    // Both setup paths save the engine's own object (carrying its formula), never a hand-built row.
    const onboarding = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'ProOnboardingScreen.js'), 'utf8');
    expect(onboarding).toMatch(/nutritionTargets = calculateNutritionTargets\(/);
    expect(onboarding).toMatch(/saveNutritionTargets\(user\.id, nutritionData\)/);
    const screen = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'NutritionTargetsScreen.js'), 'utf8');
    expect(screen).toMatch(/saveNutritionTargets\(user\.id, \{ \.\.\.targets, gdprConsented: true \}\)/);
  });

  it('only the engine\'s own readers ever see bmrMethod: nothing in the coach or the bank reads it', () => {
    const root = path.join(__dirname, '..');
    ['weeklyCoach.js', 'coachApply.js', 'edPatternDetector.js', 'wellbeing.js', 'maintenanceInputs.js', path.join('food', 'calorieBank.js')].forEach((f) => {
      const src = fs.readFileSync(path.join(root, f), 'utf8');
      expect(src).not.toMatch(/bmrMethod|bmr_method/);
    });
  });
});

describe('where the row is read', () => {
  const own = ownTargetsToRow({ kcal: 2300, proteinG: 150, gdprConsented: true });
  const coached = { targetKcal: 2600, bmrMethod: 'mifflin', phase: 'maintain' };
  it('a set-up person gets the stored row unchanged; without coaching only an own row counts', () => {
    expect(targetsForSurface(coached, { coachingSetUp: true })).toBe(coached);
    expect(targetsForSurface(coached, { coachingSetUp: false })).toBeNull();
    expect(targetsForSurface(own, { coachingSetUp: false })).toBe(own);
    expect(targetsForSurface(null, { coachingSetUp: false })).toBeNull();
    // R7: an own-marked row under a set-up profile is never read as coached targets.
    expect(targetsForSurface(own, { coachingSetUp: true })).toBeNull();
  });
  it('the door needs: no coaching, no withhold, consent strictly true, a loaded day', () => {
    const ok = { coachingSetUp: false, figuresWithheld: false, healthConsent: true, loaded: true };
    expect(ownTargetsDoorAvailable(ok)).toBe(true);
    expect(ownTargetsDoorAvailable({ ...ok, coachingSetUp: true })).toBe(false);
    expect(ownTargetsDoorAvailable({ ...ok, figuresWithheld: true })).toBe(false);
    [null, undefined, false, 'true', 1].forEach((healthConsent) => expect(ownTargetsDoorAvailable({ ...ok, healthConsent })).toBe(false));
    expect(ownTargetsDoorAvailable({ ...ok, loaded: false })).toBe(false);
  });
  it('the sheet starts empty without a row and from the row in the person\'s unit with one', () => {
    expect(ownTargetsFormValues(null, 'kcal')).toEqual({ kcal: '', protein: '' });
    expect(ownTargetsFormValues(coached, 'kcal')).toEqual({ kcal: '', protein: '' });
    expect(ownTargetsFormValues(own, 'kcal')).toEqual({ kcal: '2300', protein: '150' });
    expect(ownTargetsFormValues(own, 'kj').kcal).toBe(String(toEnergy(2300, 'kj')));
  });
});

describe('the surfaces that read targets go through the one gate', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
  it('food search\'s Fits today, the Diary and Today read the row through targetsForSurface / coachingSetUp', () => {
    expect(read('screens', 'FoodSearchScreen.js')).toMatch(/targetsForSurface\(storedTargetsRow, \{ coachingSetUp: isCoachingSetUp\(userProfile\) \}\)/);
    expect(read('screens', 'DiaryScreen.js')).toMatch(/targetsForSurface\(effectiveTargets, \{ coachingSetUp \}\)/);
    expect(read('lib', 'food', 'remainingToday.js')).toMatch(/targetsForSurface\(storedTargets, \{ coachingSetUp \}\)/);
    expect(read('screens', 'HomeScreen.js')).toMatch(/scoffScore: userProfile\?\.scoffScore,\n\s+coachingSetUp,/);
  });
  it('the engine-driven closed pages keep their own gate (the pages are untouched)', () => {
    ['MealPlanScreen.js', 'NutritionTargetsScreen.js', 'WeeklyCheckInScreen.js'].forEach((f) => {
      expect(read('screens', f)).not.toMatch(/ownTargets/);
    });
  });
});
