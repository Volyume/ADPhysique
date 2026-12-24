/**
 * offTargetChain.js -- how many weeks in a row a coach run chains, with early check-ins held (LOC-1205, F-066).
 *
 * Pure. The weekly check-in can now be made early (no gate page), so two check-ins can sit in adjacent calendar
 * weeks only a day or two apart. The weigh-in and session windows the engine reads overlap almost completely, so the
 * second check-in is not new evidence. Counting it as another week would let the coach change calories, escalate
 * volume or suggest a deload on about two days of new evidence. One rule serves every week counter in
 * CoachOutputScreen: a check-in made less than MIN_CHAIN_GAP_MS after the one before it does not advance a run.
 *
 * The gap is measured between check-in completion times (weekly_checkins.created_at, the same source lastCheckinAt
 * reads), never from when a review was first opened.
 */
const DAY_MS = 86400000;
const WEEK_STEP_MS = 7 * DAY_MS;
/** Six days: a check-in a day early on the next week still counts, one made two days after the last does not. */
export const MIN_CHAIN_GAP_MS = 6 * DAY_MS;

function madeAtOf(row) {
  const t = Number(row?.createdAt);
  return Number.isFinite(t) && t > 0 ? t : null;
}

/** True when the older check-in (`olderMadeAt`) is less than the minimum gap before the newer one (never when either is unknown). */
export function isEarlyRepeat(newerMadeAt, olderMadeAt) {
  if (newerMadeAt == null || olderMadeAt == null) return false;
  const gap = newerMadeAt - olderMadeAt;
  return gap >= 0 && gap < MIN_CHAIN_GAP_MS;
}

/**
 * Check-in rows newest first (getRecentCheckins order). A row made less than six days before the row kept ahead
 * of it is returned with earlyRepeat: true; the week counters step over it without counting or breaking the run.
 */
export function markEarlyRepeats(rows) {
  let keptAt = null;
  return (rows || []).map((row) => {
    const at = madeAtOf(row);
    if (isEarlyRepeat(keptAt, at)) return { ...row, earlyRepeat: true };
    if (at != null) keptAt = at;
    return row;
  });
}

/**
 * Off-target weeks in a row. `checkins` supplies the completion times: the previous review's check-in against this
 * week's own check-in (falling back to nowMs when this week has none yet). With no time for the previous check-in
 * the chain advances as it always did.
 *
 * Engine review 2026-12-24: reviews saved before the fix to 3.5 stored `onTarget: false` for a week that reached no
 * verdict at all. Such a row can be told apart by what it lacks (hasNoVerdict), so it is unknown, not off target.
 */
function hasNoVerdict(output) {
  if (output.confidence === 'data_hold') return true;
  const t = output.trend;
  // Every review that judged a rate stored the weight change it was judged beside, or the coaching rate itself.
  return 'delta' in t && t.delta == null && t.coachingRatePct == null;
}

export function consecutiveOffTargetWeeksFor({ lastOutput, weekStart, nowMs, checkins = [] }) {
  const adjacent = lastOutput?.weekStart != null
    && Math.abs(weekStart - lastOutput.weekStart - WEEK_STEP_MS) <= DAY_MS;
  if (adjacent && lastOutput?.trend && hasNoVerdict(lastOutput)) return 0;
  if (!adjacent || lastOutput?.trend?.onTarget !== false) return 0;
  const prior = lastOutput?.consecutiveOffTargetWeeks ?? 0;
  const rowFor = (ws) => checkins.find((ci) => ci?.weekStart != null && Math.abs(ci.weekStart - ws) <= DAY_MS);
  const previousMadeAt = madeAtOf(rowFor(lastOutput.weekStart));
  const thisMadeAt = madeAtOf(rowFor(weekStart)) ?? (Number.isFinite(nowMs) ? nowMs : null);
  return isEarlyRepeat(thisMadeAt, previousMadeAt) ? prior : prior + 1;
}

const isAdjacent = (expected, ws) =>
  expected == null || (ws != null && Math.abs(ws - expected) <= DAY_MS);

/**
 * Walks check-in rows newest first and counts the unbroken run of calendar-adjacent weeks that `isHit` accepts.
 * `skipNoEvidence` rows (return true) neither count nor end the run. Moved here unchanged from CoachOutputScreen
 * (C6 Phase 26 / D97 adjacency rule, Campaign 1 P0-7 D2) with one addition: an early repeat is stepped over.
 */
function weekRun(rows, { isHit, skipNoEvidence = () => false }) {
  let count = 0;
  let expected = null;
  for (const ci of markEarlyRepeats(rows)) {
    const ws = ci.weekStart ?? null;
    if (!isAdjacent(expected, ws)) break; // a calendar gap ends the run
    expected = ws != null ? ws - WEEK_STEP_MS
      : (expected != null ? expected - WEEK_STEP_MS : null);
    if (ci.earlyRepeat) continue; // LOC-1205: an early repeat neither counts nor ends the run
    if (skipNoEvidence(ci)) continue;
    if (isHit(ci)) count++;
    else break;
  }
  return count;
}

/**
 * Consecutive poor-recovery weeks. A row with NO recorded scores is no evidence and must not end the run (the
 * sleep-only row the workout summary writes); only recorded values count or end it.
 */
export function consecutivePoorRecoveryWeeksFor(rows) {
  return weekRun(rows, {
    skipNoEvidence: (ci) => ci.energyScore == null && ci.sorenessScore == null,
    isHit: (ci) => (ci.energyScore != null && ci.energyScore <= 2) || (ci.sorenessScore != null && ci.sorenessScore >= 4),
  });
}

/** Consecutive weeks whose own stored trainingPerformance verdict is 'exceeded' (D15). */
export function consecutiveExceededWeeksFor(rows) {
  return weekRun(rows, { isHit: (ci) => ci.trainingPerformance === 'exceeded' });
}
