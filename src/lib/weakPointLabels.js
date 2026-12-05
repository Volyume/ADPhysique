/**
 * weakPointLabels: how a weak-point muscle is written on a chip (LOC-866, F-430).
 *
 * The stored weak-point values are the canonical labels in coachingGoals.js
 * ("Lats / Back Width", "Upper Chest", "Core / Abs"); plan generation resolves them
 * through WEAK_POINT_MAP, so they must not change. The chips used to print them as
 * stored: Title Case with slashes. This is the display only: sentence case, and "and"
 * for a slash ("Lats and back width"). The chip still stores and toggles the canonical
 * label.
 */

/**
 * @param {string} label a canonical weak-point label
 * @returns {string} "Upper chest", "Lats and back width", "Core and abs"
 */
export function weakPointDisplayLabel(label) {
  if (typeof label !== 'string' || !label) return '';
  const words = label.replace(/\s*\/\s*/g, ' and ').replace(/\s+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
