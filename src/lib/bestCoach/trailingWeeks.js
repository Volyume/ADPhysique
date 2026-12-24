/**
 * Best coach 2.1 (D265): judge the trailing three weeks, not one week at a time.
 *
 * One weekly rate carries about 0.15% of noise with daily weigh-ins, which is as wide as the
 * on-target band. A count of single-week verdicts therefore resets on luck. The average of three
 * weekly rates is what a coach reads, so the calorie decision reads that instead.
 *
 * Pure. The rates come from the saved reviews; nothing here is stored.
 */
import { markEarlyRepeats } from '../offTargetChain';

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
export const TRAILING_WEEKS = 3;
/** Whether a saved review belongs to a check-in that repeats the one after it (made under six days apart). */
export function earlyRepeatReviews(checkins) {
  const repeats = markEarlyRepeats(checkins).filter((c) => c?.earlyRepeat && c.weekStart != null).map((c) => Number(c.weekStart));
  return (row) => repeats.some((ws) => Math.abs(ws - Number(row?.weekStart)) <= DAY_MS);
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The weekly rates of the reviews just before this one, newest first, at most two. The run stops at
 * a missed calendar week, a review of another goal, or a week that reached no verdict. A check-in
 * made under six days after the one kept before it repeats the same weigh-ins and is stepped over
 * (`isRepeat`, offTargetChain's own rule).
 */
export function priorWeekRates(history, { weekStart, goalPhase, isRepeat = () => false } = {}) {
  const out = [];
  let expected = weekStart;
  for (const row of Array.isArray(history) ? history : []) {
    const ws = Number(row?.weekStart);
    if (!Number.isFinite(ws) || !finite(expected)) break;
    if (ws >= expected) continue;
    if (Math.abs(expected - WEEK_MS - ws) > DAY_MS) break;
    expected = ws;
    if (isRepeat(row)) continue;
    const rate = row?.trend?.coachingRatePct;
    if (!finite(rate) || row.goalPhase !== goalPhase) break;
    out.push(rate);
    if (out.length === TRAILING_WEEKS - 1) break;
  }
  return out;
}

/**
 * How far outside the band the average has to be. An average outside the band by a hair would move
 * calories on noise more often than the old count did (60 of 200 correct plans, against 7): at 1.4
 * bands it is 1 of 200. Weeks with fewer weigh-ins are noisier, so they ask for 1.6 and all three
 * weeks on the same side.
 */
export const TRAILING_MARGIN = 1.4;
export const TRAILING_MARGIN_THIN = 1.6;

/**
 * @param {boolean} args.thin this review rests on fewer weigh-ins than usual (confidence is not high)
 * @returns {{ averagePct: number, direction: -1|0|1, unanimous: boolean, off: boolean }|null}
 *   null when there are not three weeks to read: the week-by-week count then decides as before
 */
export function trailingVerdict({ ratePct, priorRates, goalRatePct, bandPct, thin = false } = {}) {
  if (!finite(ratePct) || !Array.isArray(priorRates)) return null;
  const rates = [ratePct, ...priorRates.filter(finite)].slice(0, TRAILING_WEEKS);
  if (rates.length < TRAILING_WEEKS) return null;
  const average = rates.reduce((a, b) => a + b, 0) / rates.length;
  const direction = Math.sign(average - goalRatePct);
  const sameSide = rates.filter((r) => Math.sign(r - goalRatePct) === direction).length;
  const margin = thin ? TRAILING_MARGIN_THIN : TRAILING_MARGIN;
  return {
    averagePct: Math.round(average * 100) / 100,
    direction,
    unanimous: sameSide === TRAILING_WEEKS,
    off: Math.abs(average - goalRatePct) > bandPct * margin
      && sameSide >= (thin ? TRAILING_WEEKS : 2)
      // Never move calories against the latest week: if it has already come right, wait.
      && Math.sign(ratePct - goalRatePct) === direction,
  };
}
