/**
 * liveSafetyHolds: which safety holds the LIVE weekly-coach run carries (LOC-866).
 *
 * The decision screen judges a PAST week on that week's own clock (so the same week reads the same on every day),
 * and, for a past week, also runs the engine exactly as it always ran: on today's clock, with today's food average and
 * today's open-flag read. That second run is the safety pass. It is never saved. When it carries any hold below the
 * screen shows it, in full, instead of the week's own decision or the stored one, so a safety hold that exists today
 * is never hidden behind an older week: the lockout copy shows and no downward calorie change is offered, as before.
 *
 * Pure: it reads a result object and names the holds; it changes no threshold, floor or copy.
 *
 * @param {object} live  a runWeeklyCoach result from the live-clock pass
 * @param {{calm?: boolean}} [opts]  calm: calmer coaching is on, or the wellbeing read failed (fail closed)
 * @returns {string[]} the holds found, empty when none
 */
export function liveSafetyHolds(live, { calm = false } = {}) {
  if (!live) return [];
  const held = Array.isArray(live.heldDecisions) ? live.heldDecisions : [];
  const has = (type) => held.some((d) => d?.type === type);
  const names = [];
  // The ED-pattern lockout, a hold the engine raises this run, or the one-time "hold lifted" notice that goes with
  // the flag being cleared by this same run (the state change is the live run's, so is its notice).
  if (live.edPatternFired || has('ed_pattern_lockout')) names.push('ed_pattern_lockout');
  if (live.edPatternClearedThisWeek || has('ed_pattern_cleared')) names.push('ed_pattern_cleared');
  // The FFM energy floor.
  if (live.ffmFloorHeld || has('ffm_floor')) names.push('ffm_floor');
  // The rapid-loss gate.
  if (live.rapidLossCorrectionApplied || has('rapid_loss_corrected')) names.push('rapid_loss');
  // A food-diary read that failed holds every calorie cut (so a failed read never bypasses the floor gate).
  if (has('intake_read_failed')) names.push('intake_read_failed');
  // Calmer coaching, or a wellbeing read that failed (the screen fails closed).
  if (calm) names.push('calm_mode');
  return names;
}
