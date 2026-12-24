/**
 * Best coach 5.1 item 7 (D274): for someone who has turned cycle tracking on, compare weight with
 * the same point four weeks earlier before lowering calories. Water moves with the cycle, so three
 * weeks inside one cycle can all read slow while the four-week change is exactly as planned.
 *
 * It can only hold a reduction. Too few weigh-ins at either end is no answer, and changes nothing.
 */
const DAY = 86400000;
const MIN_DAYS = 4;

function meanBetween(weights, fromMs, toMs) {
  const byDay = new Map();
  for (const w of weights) {
    const kg = Number(w?.weightKg);
    const at = Number(w?.loggedAt);
    if (kg > 0 && at > fromMs && at <= toMs) byDay.set(Math.floor((at - fromMs) / DAY), kg);
  }
  if (byDay.size < MIN_DAYS) return null;
  return [...byDay.values()].reduce((a, b) => a + b, 0) / byDay.size;
}

/** The weekly rate between the last seven days and the same seven days four weeks before, in % a week. */
export function samePointRatePct(weights, nowMs) {
  const list = Array.isArray(weights) ? weights : [];
  const now = meanBetween(list, nowMs - 7 * DAY, nowMs);
  const then = meanBetween(list, nowMs - 35 * DAY, nowMs - 28 * DAY);
  return now == null || then == null ? null : ((now - then) / then) * 100 / 4;
}

/** @returns {boolean} the four-week change is on plan, so the reduction waits */
export function cycleExplainsIt({ cycleTracking, weights, nowMs, goalRatePct, bandPct } = {}) {
  if (!cycleTracking) return false;
  const rate = samePointRatePct(weights, nowMs);
  return rate != null && rate <= goalRatePct + bandPct;
}

export const CYCLE_POINT_REASON = 'Calorie target stays the same. Compared with the same point four weeks ago your weight is moving as planned, so this week\'s reading is most likely water from your cycle.';
