/**
 * coachApplyView.js — pure DISPLAY helpers for the CoachOutput Apply rows
 * (A1 verdict screen; audit/02-ux-audit.md NU-3, NU-4, NU-6).
 *
 * Policy lives in coachApply.js and is READ-ONLY: these helpers only CALL the
 * real compute functions and the exported kcalFloorForSex value to say, before
 * the tap, what the tap would actually write. Nothing here recomputes a floor,
 * threshold or split of its own.
 *
 * Row outcomes:
 *   'ok'          the tap applies exactly what the row label implies
 *   'floor_clamp' the tap applies, but LESS than the label implies, because
 *                 the sacred sex calorie floor catches it part-way (NU-3:
 *                 the row must say so, not pretend the full change landed)
 *   'floor_hold'  the floor blocks the change entirely (the compute function
 *                 returns null) — the row explains the hold instead of
 *                 offering a button whose tap would silently do nothing
 *   'unavailable' nothing to compute against (no current target, or the
 *                 engine suggestion no longer fits the current targets)
 *   'lean_mass_hold' the change would take the target under the lean-mass
 *                 energy line (a target or suggestion changed since)
 *   'none'        no change proposed
 *
 * Strings render through formatEnergy/energyUnitLabel so the kJ display
 * preference is honoured (NU-6). All stored and engine values stay kcal;
 * the conversion is display-only.
 */
import { computeCalorieTargets, kcalFloorForSex } from './coachApply';
import { computeFFMFloor } from './nutritionEngine';
import { formatEnergy, energyUnitLabel } from './format';

/**
 * The lean-mass line a saved reduction is checked against: the review's own figure, or, for one saved before reviews
 * carried it, the same calculation on the profile. Null when there is no weight.
 */
export function leanMassLineOf(output, { sex = null, weightKg = null, bodyFatPercent = null, bodyFatSource = null } = {}) {
  const saved = Number(output?.leanMassLineKcal);
  if (saved > 0) return saved;
  const kg = Number(weightKg);
  return kg > 0 ? computeFFMFloor(kg, { sex, bodyFatPercent, bodyFatSource }).floorKcal : null;
}

/**
 * Classify what applying a calorie change to the CURRENT targets would do.
 *
 * @param {object|null} nutrition current nutrition_targets row (targetKcal…)
 * @param {number} change kcal delta the coach proposed
 * @param {string|null} sex drives the sacred floor via kcalFloorForSex
 * @param {number|null} [bodyweightKg] sizes the fat floor, as the apply does
 * @param {{ leanMassLineKcal?: number|null }} [limits] as computeCalorieTargets
 * @returns {{ kind: string, floorKcal: number, newKcal?: number }}
 */
export function classifyCalorieApply(nutrition, change, sex, bodyweightKg = null, limits = {}) {
  const floorKcal = kcalFloorForSex(sex);
  const current = nutrition?.targetKcal ?? null;
  if (!change) return { kind: 'none', floorKcal };
  const computed = computeCalorieTargets(nutrition, change, sex, bodyweightKg, limits);
  if (!computed) {
    // computeCalorieTargets nulls for two reasons: nothing to scale from
    // (no current target), or the floor clamps a cut straight back to the
    // current value. Attribute the hold to the floor only when it IS the
    // floor; anything else is a plain "nothing to apply".
    if (current && change < 0 && current <= floorKcal) {
      return { kind: 'floor_hold', floorKcal };
    }
    if (current && change < 0 && limits?.leanMassLineKcal > 0
      && Math.max(floorKcal, current + change) < limits.leanMassLineKcal) {
      return { kind: 'lean_mass_hold', floorKcal };
    }
    return { kind: 'unavailable', floorKcal };
  }
  // An increase is never held by a floor; its figure can only be the macros' true sum.
  if (change < 0 && computed.newKcal !== current + change) {
    return { kind: 'floor_clamp', floorKcal, newKcal: computed.newKcal, macros: macrosOf(computed.targets) };
  }
  return { kind: 'ok', floorKcal, newKcal: computed.newKcal, macros: macrosOf(computed.targets) };
}

const macrosOf = (t) => ({ proteinG: t?.proteinG ?? null, fatG: t?.fatG ?? null, carbsG: t?.carbsG ?? null });

/** Review section 7.9: the grams the tap also sets, so nothing moves unsaid. Null unless all three are known. */
export function macroLine(macros, from = null) {
  const { proteinG, fatG, carbsG } = macros ?? {};
  if (![proteinG, fatG, carbsG].every((g) => Number.isFinite(g))) return null;
  // Old figure and size of the change beside each new one, on the rounded grams shown, so the three always agree.
  const was = (now, before) => {
    if (!Number.isFinite(before)) return '';
    const diff = Math.round(now) - Math.round(before);
    return diff ? ` (was ${Math.round(before)} g, ${diff > 0 ? '+' : '-'}${Math.abs(diff)} g)` : ' (no change)';
  };
  return `Protein ${Math.round(proteinG)} g${was(proteinG, from?.proteinG)}, fat ${Math.round(fatG)} g${was(fatG, from?.fatG)}, carbs ${Math.round(carbsG)} g${was(carbsG, from?.carbsG)}.`;
}

// ── Row strings (NU-3 / NU-4) ────────────────────────────────────────────────
// Calm, plain register; no em dash (lint-enforced); energy figures honour the
// kJ display preference.

/** The floor blocked the change entirely: rendered instead of the button. */
export function floorHoldLine(floorKcal, energyUnit = 'kcal') {
  return `Held at your safe minimum of ${formatEnergy(floorKcal, energyUnit)} ${energyUnitLabel(energyUnit)}.`;
}

/** The floor caught the change part-way: the applied row must say so. */
export function floorClampLine(newKcal, energyUnit = 'kcal') {
  return `Applied to your safe minimum, ${formatEnergy(newKcal, energyUnit)} ${energyUnitLabel(energyUnit)}.`;
}

/**
 * NU-4: the pre-tap absolute + duration for an indefinite target write.
 * "Until your next check-in" is when the target is next reviewed; the write
 * itself has no expiry, so no "next week" framing.
 */
export function preTapTargetLine(newKcal, energyUnit = 'kcal', { clampedToFloor = false, fromKcal = null, noDuration = false } = {}) {
  const old = Number(fromKcal);
  const has = fromKcal != null && Number.isFinite(old) && old > 0 && old !== newKcal;
  const size = has ? ` (${signedEnergyChange(newKcal - old, energyUnit)})` : '';
  const base = `${has ? `${formatEnergy(old, energyUnit)} ` : ''}→ ${formatEnergy(newKcal, energyUnit)} ${energyUnitLabel(energyUnit)}/day${size}${noDuration ? '.' : ', stays until your next check-in.'}`;
  return clampedToFloor ? `${base} That is your safe minimum.` : base;
}

/** Signed change figure for the row label ("+150 kcal" / "-628 kJ"). */
export function signedEnergyChange(change, energyUnit = 'kcal') {
  const sign = change > 0 ? '+' : '-';
  return `${sign}${formatEnergy(Math.abs(change), energyUnit)} ${energyUnitLabel(energyUnit)}`;
}
