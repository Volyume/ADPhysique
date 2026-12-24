/**
 * Best coach 5.1 item 3 (D268): a calorie change a person can actually eat to.
 *
 * Rounded towards zero to the nearest 25 kcal after the 5% cap, so rounding can never pass a cap.
 * Under 50 kcal there is no change, and so no two-week wait started by one. The exception is an
 * increase that slows a loss: it protects the person, so it is made 50 rather than dropped. The
 * rapid-loss increase never comes through here.
 */
export const MIN_STEP_KCAL = 50;
export const STEP_ROUND_KCAL = 25;

export function tidyStep(change, { protective = false } = {}) {
  if (!Number.isFinite(change) || change === 0) return 0;
  const size = Math.floor(Math.abs(change) / STEP_ROUND_KCAL) * STEP_ROUND_KCAL;
  if (size >= MIN_STEP_KCAL) return Math.sign(change) * size;
  return protective && change > 0 ? MIN_STEP_KCAL : 0;
}
