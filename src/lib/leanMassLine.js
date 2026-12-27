/**
 * leanMassLine.js: a recalculation for the SAME goal never lowers a calorie target under the lean-mass energy line
 * (founder approval, 27 Dec 2026, Option A). Without this, Recalculate stepped round the coach's hold: a stalled week
 * lowers learned maintenance, and the fresh figure came out under the target the coach had just refused to cut.
 *
 * It never raises a target above the one held now, never applies when the goal changes, and restates no threshold: the
 * line is computeFFMFloor's. First set-up does not come through here. Pure.
 */
import { computeFFMFloor } from './nutritionEngine';
import { applyChoiceToResults } from './energyChoiceView';
import { LEAN_MASS_RECALC_LINE } from './leanMassWords';

const DEFICIT_GOALS = ['recomp', 'mild_cut', 'aggressive_cut'];
/** Whether a nutrition goal is one of the calorie deficits. */
export const isDeficitKey = (goal) => DEFICIT_GOALS.includes(goal);

/** The line for several input sets (saved and form): the highest any of them gives, or null when none has a weight. */
export function leanMassLineKcal(inputSets) {
  const lines = (inputSets || [])
    .filter((i) => Number.isFinite(i?.weightKg) && i.weightKg > 0)
    .map((i) => computeFFMFloor(i.weightKg, i).floorKcal);
  return lines.length ? Math.max(...lines) : null;
}

/** The lowest a same-goal recalculation may set: the line, or the target held now when that is already lower. */
export function lowestRecalculated(currentKcal, lineKcal) {
  const current = Number(currentKcal);
  const line = Number(lineKcal);
  return current > 0 && line > 0 ? Math.min(current, line) : 0;
}

/**
 * The recalculated targets, held where they would have dropped under the line. Protein and fat are the new
 * calculation's; carbohydrate takes the rest. The low-energy caution and the weekly rate are read again for the figure.
 * @returns {object} `next` itself when nothing is held
 */
export function holdRecalculatedTargets(next, { currentKcal, lineKcal, inputs }) {
  const kcal = lowestRecalculated(currentKcal, lineKcal);
  if (!next || !(kcal > next.targetKcal)) return next;
  const at = applyChoiceToResults(next, next, kcal, inputs, null);
  return {
    ...at,
    targetKcal: kcal,
    carbsG: Math.max(0, Math.round((kcal - next.proteinG * 4 - next.fatG * 9) / 4)),
    kcalMin: Math.round(kcal * 0.9),
    kcalMax: Math.round(kcal * 1.1),
    warnings: [...at.warnings, LEAN_MASS_RECALC_LINE],
  };
}
