/**
 * unseenCoachChange.js — Item 6 (founder order 2026-09-04, D141).
 *
 * What changed and why: the You-tab "unseen coach review" badge used to
 * mirror HomeScreen's own coach banner exactly (`showCoachBanner`), which
 * carried a `(now - weekStart) < 7 days` freshness window AND cleared on the
 * banner's own dismiss button. That meant the "you have an unread review"
 * signal expired on a clock, and tapping the banner's close X (which is
 * about the banner's time-relevant TEXT going stale, not about having read
 * the review) silently cleared the badge for a review nobody had opened.
 *
 * The badge now tracks a durable, per-user "last viewed" marker written by
 * CoachOutputScreen the moment a real (decision-complete) review is actually
 * shown -- see COACH_OUTPUT_VIEWED_KEY_FOR below. No time expiry: the badge
 * stays lit until the marker for THIS output's week (or a later one) exists.
 *
 * Pure, no I/O: this module only decides the boolean given the facts. The
 * AsyncStorage read/write lives in HomeScreen (read) and CoachOutputScreen
 * (write).
 */

/**
 * Per-user AsyncStorage key for the "last viewed coach output" marker.
 * Matches the repo's existing per-user key convention (e.g. PlansScreen's
 * `BLOCK_SNOOZE_KEY_FOR`). Namespacing by user id means there is nothing to
 * clear on sign-out: a different account reads its own (absent) key and
 * simply starts unread, never another user's marker.
 *
 * @param {string|null|undefined} userId
 * @returns {string}
 */
export function COACH_OUTPUT_VIEWED_KEY_FOR(userId) {
  return `@volyume_coach_output_viewed_${userId ?? 'anon'}`;
}

/**
 * F-071: per-user key for the decision screen's offer record, the changes it
 * drew an Apply for on its last render ({ weekStart, keys }, keys from
 * offeredChangeKeys in lib/coachOutput/applyAll.js). Written by
 * CoachOutputScreen, read by HomeScreen and YouScreen, so the home line and
 * the badge only call a change waiting when the screen really offers it.
 *
 * @param {string|null|undefined} userId
 * @returns {string}
 */
export function COACH_OFFERED_APPLY_KEY_FOR(userId) {
  return `@volyume_coach_offered_apply_${userId ?? 'anon'}`;
}

/**
 * The offered keys recorded for THIS decision, or null when the record is
 * missing, unreadable or belongs to another week (nothing is then waiting).
 *
 * @param {string|null} raw the stored JSON
 * @param {number|null|undefined} weekStart the decision's weekStart
 * @returns {string[]|null}
 */
export function readOfferedApplyKeys(raw, weekStart) {
  if (!raw || weekStart == null) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Number(parsed?.weekStart) !== Number(weekStart) || !Array.isArray(parsed?.keys)) return null;
    return parsed.keys.filter((k) => typeof k === 'string');
  } catch (_) {
    return null; // a corrupt record reads as "nothing recorded"
  }
}

/**
 * Decide whether the You-tab badge should show.
 *
 * @param {object} args
 * @param {{weekStart?: number, hasEnoughData?: boolean}|null} args.latestOutput
 *   the latest saved coach output row (or null if none exists yet)
 * @param {boolean} args.latestDecisionComplete
 *   isCompletedCoachDecision(latestOutput, itsCheckin) -- the same predicate
 *   the Home banner and the Coach tab already share
 * @param {number|null} args.viewedWeekStart
 *   the weekStart from the persisted marker, or null if never viewed
 * @param {boolean} args.markerLoaded
 *   false while the marker read is still in flight. While loading, this
 *   resolver returns false rather than guessing "unread" -- the CALLER is
 *   responsible for keeping the store's previous value in that state
 *   instead of writing this false through (see HomeScreen's guard).
 * @param {boolean} [args.pendingApply]
 *   F-071 (owner answer 11 Dec 2026): a change in the latest decision still
 *   waits for the person's Apply (decisionChangeState(...).pending in
 *   lib/coachOutput/applyAll.js). The badge then stays lit after viewing,
 *   until the change is applied or turned down, so leaving the decision
 *   without tapping Apply does not lose it.
 * @param {boolean} [args.safetyClear]
 *   true only when the safety state is KNOWN to be clear (no calm mode, no
 *   open ED flag, no positive screening score, no failed read). A waiting
 *   change may be weight-adjacent, so it keeps the badge lit only then; the
 *   You line withholds it under the same states. Defaults to false (fail closed).
 * @returns {boolean}
 */
export function resolveHasUnseenCoachChange({
  latestOutput,
  latestDecisionComplete,
  viewedWeekStart,
  markerLoaded,
  pendingApply = false,
  safetyClear = false,
}) {
  if (!markerLoaded) return false;
  if (!latestOutput || !latestDecisionComplete) return false;
  const latestWeekStart = Number(latestOutput.weekStart);
  if (!Number.isFinite(latestWeekStart)) return false;
  if (pendingApply && safetyClear) return true;
  if (viewedWeekStart == null) return true;
  return latestWeekStart > Number(viewedWeekStart);
}

export default resolveHasUnseenCoachChange;
