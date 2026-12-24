/**
 * Best coach 5.2: small reads that decide what training evidence says. Pure; livePrescription.js,
 * algorithms.js and workoutHelpers.js each call one of them from one marked line.
 */

/**
 * 5.2 item 3 (D276): a heavy single before the real work does not set the weight for the next
 * session. The top set is left out when it stands alone, stops at half the bottom of the range or
 * fewer, and at least two other sets of the day reached the range at a lighter weight. Assistance
 * machines are left as they are.
 * @param {Array<{weight: number, reps: number}>} working
 * @param {{min: number}} band the range those sets were done in
 */
export function withoutHeavySingle(working, band) {
  if (!Array.isArray(working) || working.length < 3 || !(band?.min > 1)) return working;
  const top = Math.max(...working.map((s) => s.weight));
  const heavy = working.filter((s) => s.weight === top);
  if (heavy.length !== 1 || heavy[0].reps > band.min / 2) return working;
  const inRange = working.filter((s) => s.weight < top && s.weight > 0 && s.reps >= band.min);
  return inRange.length >= 2 ? working.filter((s) => s !== heavy[0]) : working;
}

/**
 * 5.2 item 4 (D277): the plan moved to a higher rep range, so last time's weight is too heavy for
 * it. The estimated max gives the weight for the bottom of the new range. Only ever lighter: a move
 * to a lower range keeps the old weight and lets the sets themselves earn more.
 * @returns {number|null} kilograms before rounding, or null when last time's weight still fits
 */
export function loadForHigherRange({ weight, reps, fromBand, toBand }) {
  if (!(weight > 0) || !(reps > 0) || !fromBand || !toBand) return null;
  if (!(fromBand.max < toBand.min) || reps >= toBand.min) return null;
  return weight * ((1 + reps / 30) / (1 + toBand.min / 30));
}

/** 5.2 item 5 (D278): a weight only carries across a swap between the same kind of equipment, loaded the same way. */
export function weightCarriesAcross(from, to) {
  const kit = (e) => String(e?.equipmentCategory ?? e?.equipment_category ?? '').toLowerCase();
  const load = (e) => String(e?.loadSemantics ?? e?.load_semantics ?? 'total');
  return kit(from) !== '' && kit(from) === kit(to) && load(from) === load(to);
}

/**
 * 5.2 item 6 (D279): pain and soreness, both at the top of their scale in at least three of the
 * four weeks, are enough on their own to suggest a recovery week.
 */
export function painAndSorenessPersist(weeks) {
  return (Array.isArray(weeks) ? weeks : [])
    .filter((w) => Number(w?.avgJointDiscomfort) >= 2.5 && Number(w?.avgSoreness) >= 2.5).length >= 3;
}

/** 5.2 item 7 (D280): a week is lighter against the person's own usual week, and never at more than 15 sets. */
export const LIGHT_WEEK_SHARE = 0.65;
export const LIGHT_WEEK_SETS = 15;
export function lighterWeekLine(weekSetTotals) {
  const trained = (Array.isArray(weekSetTotals) ? weekSetTotals : []).filter((n) => n > 0).sort((a, b) => a - b);
  if (!trained.length) return LIGHT_WEEK_SETS;
  return Math.min(LIGHT_WEEK_SETS, trained[Math.floor(trained.length / 2)] * LIGHT_WEEK_SHARE);
}
