/**
 * ownTargets.js: a calorie and protein target the person types in themselves
 * (usability round one, lane F4, N-025, 2026-12-20).
 *
 * Who it is for: someone who has not set coaching up (a ready-made plan, "Build
 * my own", or "Just track food and weight") and so has nothing to log food
 * against. The numbers are THEIRS. The coach never suggests, changes or reads
 * them as an engine input.
 *
 * Storage: the existing nutrition_targets row, through saveNutritionTargets,
 * with no new column and no migration. The row says it is the person's own by
 * `bmrMethod: 'own'`. Why that column is the inert one (proved by grep, each
 * reader below):
 *   - `bmr_method` is written ONLY by the engine (nutritionEngine.js, the
 *     formula it used) and by the sync push/pull copy of the same field.
 *   - It is READ in one place that interprets it: nutritionTargetsView.js
 *     (hydrateLoadedTargets), which turns it into a display label for the
 *     Nutrition targets breakdown. 'own' falls to the "Standard calorie
 *     formula" label there, on a screen a not-set-up person cannot open
 *     (NutritionTargetsScreen is closed until coaching is set up).
 *   - weeklyCoach, coachApply, effectiveMaintenance, the calorie bank,
 *     edPatternDetector and wellbeing never read bmrMethod. Phase, goal,
 *     confidence, tdee and bmr (which they DO read) are stored null on an own
 *     row, which is exactly what an absent row gave them before.
 *   - The cloud column is free text (supabase/migrate_009), so the marker
 *     round-trips with no schema change.
 *
 * When coaching is later set up, the setup's own saveNutritionTargets writes
 * every column, the marker included, so an own row can never survive as if it
 * were an engine row (and isOwnTargetsRow of a coached row is false).
 *
 * Safety (fixed, not decisions): the floor is passed IN by the caller from the
 * Diary's own safeDayFloorKcal; this module restates no number of it. A target
 * below it is never ok. No suggested figure, no pre-filled value.
 *
 * Pure.
 */
import { fromEnergy, formatEnergy, energyUnitLabel } from './format';

export const OWN_TARGETS_METHOD = 'own';
export const OWN_KCAL_MAX = 8000;
export const OWN_PROTEIN_MIN_G = 20;
export const OWN_PROTEIN_MAX_G = 500;
const KCAL_PER_G_PROTEIN = 4;

/** True when the stored row is the person's own typed targets. */
export function isOwnTargetsRow(row) {
  return !!row && row.bmrMethod === OWN_TARGETS_METHOD && Number(row.targetKcal) > 0;
}

/**
 * The targets a surface may use. A set-up person gets the stored row as it
 * always did, except that an own row is no targets for them; a person who has
 * not set coaching up gets it only when it is their own row. Anything else is
 * no targets.
 */
export function targetsForSurface(row, { coachingSetUp }) {
  if (!row) return null;
  // A set-up person never reads an own row as coached targets (a failed setup save can leave one under a set-up
  // profile): it is no targets, so their "Set nutrition targets" way out shows.
  if (coachingSetUp) return isOwnMarked(row) ? null : row;
  return isOwnTargetsRow(row) ? row : null;
}

/** Whether a stored row carries the own-targets marker (whatever else it holds). */
export function isOwnMarked(row) {
  return !!row && row.bmrMethod === OWN_TARGETS_METHOD;
}

/**
 * Whether the own-targets door may be drawn. Never under a withhold, never
 * without the Article 9 consent, never for a set-up person (they have the
 * coached screen), and only once the day has loaded.
 */
export function ownTargetsDoorAvailable({ coachingSetUp, figuresWithheld, healthConsent, loaded = true }) {
  return !!loaded && !coachingSetUp && !figuresWithheld && healthConsent === true;
}

function wholeNumber(text) {
  const s = String(text ?? '').trim().replace(/,/g, '');
  if (!/^\d+$/.test(s)) return null;
  return Number(s);
}

/**
 * @param {{ kcal: string|number, proteinG?: string|number, floorKcal: number, energyUnit?: 'kcal'|'kj' }} input
 *   `kcal` is what the person typed, in THEIR energy unit; the floor is in kcal.
 * @returns {{ ok: boolean, kcalError: string|null, proteinError: string|null, kcal: number|null, proteinG: number|null }}
 */
export function validateOwnTargets({ kcal, proteinG, floorKcal, energyUnit = 'kcal' } = {}) {
  let kcalError = null;
  let proteinError = null;
  let kcalValue = null;
  let proteinValue = null;

  const floor = Number(floorKcal);
  const typed = wholeNumber(kcal);
  if (typed == null || typed <= 0) {
    kcalError = 'Enter a calorie target.';
  } else if (!Number.isFinite(floor) || floor <= 0) {
    // Fail closed: with no floor to hold it against, nothing is saved.
    kcalError = 'Enter a calorie target.';
  } else {
    const k = Math.round(fromEnergy(typed, energyUnit));
    if (!Number.isFinite(k) || k < floor) {
      kcalError = `The lowest target Volyume will set for you is ${formatEnergy(floor, energyUnit)} ${energyUnitLabel(energyUnit)}.`;
    } else if (k > OWN_KCAL_MAX) {
      kcalError = `Enter a target of ${formatEnergy(OWN_KCAL_MAX, energyUnit)} ${energyUnitLabel(energyUnit)} or less.`;
    } else {
      kcalValue = k;
    }
  }

  const proteinText = String(proteinG ?? '').trim();
  if (proteinText !== '') {
    const p = wholeNumber(proteinText);
    if (p == null || p < OWN_PROTEIN_MIN_G || p > OWN_PROTEIN_MAX_G) {
      proteinError = `Enter protein between ${OWN_PROTEIN_MIN_G} and ${OWN_PROTEIN_MAX_G} g.`;
    } else if (kcalValue != null && p * KCAL_PER_G_PROTEIN > kcalValue) {
      proteinError = 'That is more protein than your calories allow.';
    } else {
      proteinValue = p;
    }
  }

  const ok = !kcalError && !proteinError && kcalValue != null;
  return { ok, kcalError, proteinError, kcal: ok ? kcalValue : null, proteinG: ok ? proteinValue : null };
}

/**
 * The row to save. Every engine-owned field is null: no bmr, tdee, phase,
 * goal, confidence, activity level, carbs or fat. `gdprConsented` is the
 * caller's proof of the Article 9 consent (store healthConsent === true),
 * never a default.
 */
export function ownTargetsToRow({ kcal, proteinG = null, gdprConsented }) {
  if (gdprConsented !== true) throw new Error('ownTargets: health consent is required before a target is stored');
  return {
    targetKcal: kcal,
    proteinG: proteinG ?? null,
    carbsG: null,
    fatG: null,
    bmr: null,
    tdee: null,
    phase: null,
    bmrMethod: OWN_TARGETS_METHOD,
    activityLevel: null,
    confidence: null,
    warnings: null,
    goal: null,
    proteinApproach: null,
    gdprConsented: true,
  };
}

/** The row "Remove targets" writes: every figure and the marker cleared. Consent stays what it was. */
export function clearedOwnTargetsRow(previous) {
  return {
    targetKcal: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
    bmr: null,
    tdee: null,
    phase: null,
    bmrMethod: null,
    activityLevel: null,
    confidence: null,
    warnings: null,
    goal: null,
    proteinApproach: null,
    gdprConsented: previous?.gdprConsented === true || previous?.gdprConsented === 1,
  };
}

/** The sheet's starting text for an existing own row, in the person's unit. Empty when there is none. */
export function ownTargetsFormValues(row, energyUnit = 'kcal') {
  if (!isOwnTargetsRow(row)) return { kcal: '', protein: '' };
  const k = Number(row.targetKcal);
  const kcal = String(energyUnit === 'kj' ? Math.round(k * 4.184) : Math.round(k));
  const p = Number(row.proteinG);
  return { kcal, protein: Number.isFinite(p) && p > 0 ? String(Math.round(p)) : '' };
}
