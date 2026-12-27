/**
 * caloriesAsDrawn: the calorie change a decision really makes, for every line that states one. The engine's figure is what
 * it asked for; the calorie floor can take part or all of it off when it is applied. Pure: nothing here works out a floor,
 * it asks the function Apply itself uses (coachApplyView.classifyCalorieApply) or reads the receipt Apply left.
 */
import { isApplied } from '../coachApply';
import { classifyCalorieApply, leanMassLineOf } from '../coachApplyView';

/**
 * @param {object|null} output a saved decision
 * @param {{ nutrition?: object|null, sex?: string|null, bodyweightKg?: number|null,
 *   bodyFatPercent?: number|null, bodyFatSource?: string|null }} now the targets, sex, weight and body fat Apply would use
 * @returns {number|null} the signed change made, or that Apply would make (0 where the floor holds all of it); null where it
 *   cannot be worked out, and the decision's own figure stands
 */
export function calorieChangeMade(output, { nutrition = null, sex = null, bodyweightKg = null, bodyFatPercent = null, bodyFatSource = null } = {}) {
  const asked = Number(output?.adjustments?.calories?.change);
  if (!asked) return null;
  if (isApplied(output, 'calories')) {
    const receipt = output.appliedAdjustments?.calories?.intervention;
    return receipt?.magnitude ? receipt.direction * receipt.magnitude : null;
  }
  const leanMassLineKcal = leanMassLineOf(output, { sex, weightKg: bodyweightKg, bodyFatPercent, bodyFatSource });
  return previewChange(classifyCalorieApply(nutrition, asked, sex, bodyweightKg, { leanMassLineKcal }), nutrition?.targetKcal);
}

/** The same figure from a preview the decision screen has already worked out. */
export function previewChange(preview, currentKcal) {
  if (preview?.kind === 'floor_hold' || preview?.kind === 'lean_mass_hold') return 0;
  if (preview?.kind === 'floor_clamp' && Number.isFinite(Number(currentKcal))) return preview.newKcal - Number(currentKcal);
  return null;
}
