/**
 * Best coach 2.8 (D267): maintenance and recomp are coached, not only watched.
 *
 * Three weeks running on the same side of the plan, with their average well outside the band, is a
 * drift. The answer is one small step, the same size in either direction. These goals still get no
 * other calorie lever: the step is never resized from the energy balance and never made larger
 * after one that did not work (weeklyCoach.js). Every floor, cap, cooldown and hold runs after it.
 *
 * Recomp was ruled off the cut levers (EN-4). A reduction on recomp can therefore never go further
 * than one step under where recomp starts, 5% below maintenance calories, and with no maintenance
 * figure on file there is no reduction at all.
 */
export const STEADY_STEP_KCAL = 100;
const RECOMP_START_SHARE = 0.95;

/** @returns {number} the signed step, or 0 */
export function steadyGoalStep({ goalPhase, trailingOff, unanimous, direction, targetKcal, maintenanceKcal } = {}) {
  if (!['maint', 'recomp'].includes(goalPhase) || !trailingOff || !unanimous || !direction) return 0;
  const change = -Math.sign(direction) * STEADY_STEP_KCAL;
  if (goalPhase === 'recomp' && change < 0) {
    const lowest = Number(maintenanceKcal) > 0 ? maintenanceKcal * RECOMP_START_SHARE - STEADY_STEP_KCAL : Infinity;
    if (!(targetKcal + change >= lowest)) return 0;
  }
  return change;
}
