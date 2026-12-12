/**
 * summaryPromptSlot - F-453 and F-454 (register; ruled L17 in the LOC-360
 * prompt audit, put into the build under LOC-1027).
 *
 * The workout summary has ONE prompt slot. When two prompts qualify at once
 * (the photo invitation on a milestone or personal best, and the once-only
 * Community "show people which days you trained" offer) the rule is L17's
 * order of what the lifter has just done:
 *
 *   1. the prompt tied to what the lifter just did   photoMilestone
 *   2. set-up that changes coaching                  (no occupant on the summary:
 *                                                     F-262 left the set-up offer
 *                                                     on the Coach screen only)
 *   3. community and sharing                         shareDaysOffer
 *
 * PURE: no I/O, no navigation. WorkoutSummaryScreen works out whether each
 * prompt qualifies (each keeps its own gates, evaluated where they always
 * were) and hands the booleans here. The first qualifying prompt wins; a
 * prompt that waits is never marked seen or dismissed by waiting, so it comes
 * back on the next summary it qualifies for. Same shape as src/lib/home/offerSlot.js.
 *
 * NOT prompts, and not in this slot: the Goal lock, the Wellbeing check and
 * Beat UK signposting. They keep their own show and hide conditions under calm
 * mode and an open ED flag, and nothing here can reorder, delay or hide them.
 */

/** The fixed priority order, exported for tests that assert the order itself. */
export const SUMMARY_PROMPT_ORDER = Object.freeze(['photoMilestone', 'shareDaysOffer']);

/**
 * @param {{ photoMilestone?: boolean, shareDaysOffer?: boolean }} [qualifies]
 * @returns {('photoMilestone'|'shareDaysOffer'|null)} the one prompt that shows, or null.
 */
export function resolveSummaryPromptSlot(qualifies = {}) {
  for (const key of SUMMARY_PROMPT_ORDER) {
    if (qualifies?.[key] === true) return key;
  }
  return null;
}

export default resolveSummaryPromptSlot;
