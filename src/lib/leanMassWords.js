/**
 * leanMassWords.js: how the coach names the lean-mass energy line (30 kcal per kg of ESTIMATED lean mass) in a sentence.
 *
 * Founder approval, 27 Dec 2026 (Option A): it is an estimate of what lean mass needs, and set-up can start a person
 * under it, so it is never called her safety floor. Every figure carries its unit (Hide numbers covers a figure by its
 * unit), and an average is quoted only when food was logged. Pure words: no import, no arithmetic, no threshold.
 */
const need = (lineKcal) => `We estimate your lean mass needs about ${Math.round(lineKcal)} kcal a day`;

/**
 * Why a reduction was held at the line.
 * @param {{ lineKcal: number, averagedKcal?: number|null, targetKcal?: number|null }} a
 *   `averagedKcal` is the logged average when that is at or under the line, else null
 */
export function leanMassHoldWords({ lineKcal, averagedKcal = null, targetKcal = null }) {
  const eaten = averagedKcal == null ? '' : `, and you have averaged ${Math.round(averagedKcal)} kcal`;
  let end = 'Your target is already close to that estimate, so your coach will not take it lower.';
  if (targetKcal != null && targetKcal <= lineKcal) {
    end = 'Your target is already at or below that estimate, so your coach will not take it lower.';
  } else if (averagedKcal != null) {
    end = 'That average is at or below the estimate, so your coach will not lower your target this week.';
  }
  return `${need(lineKcal)}${eaten}. ${end}`;
}

/** Added to a reduction that was made smaller so the target stays at or above the line. */
export const leanMassStopWords = (lineKcal) => `${need(lineKcal)}, so this change goes no lower than that.`;

/** The week's reason when the target itself, not logged food, is what holds. */
export const LEAN_MASS_TARGET_WHY = 'Your calorie target holds. It is already close to or below what we estimate your lean mass needs.';

/** On targets a recalculation would have lowered under the line. No figure: it is saved with the row. */
export const LEAN_MASS_RECALC_LINE = 'This target was not lowered further, because we estimate your lean mass needs at least this much energy.';

/** A saved suggestion that no longer fits: in place of its Apply. No figure. */
export const LEAN_MASS_APPLY_LINE = 'This change is not offered. It would take your target below the energy we estimate your lean mass needs.';
