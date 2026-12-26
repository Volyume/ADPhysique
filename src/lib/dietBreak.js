/**
 * dietBreak.js: a diet break with a length (lead's decision, 25 December 2026). Pure: no I/O, no clock.
 *
 * Stored in the coach-output receipts that already exist (no schema change, and they sync and restore):
 *   the break itself    appliedAdjustments.dietBreak        { appliedAt, newKcal, weeks, raiseKcal }
 *   the answer "yes"    appliedAdjustments.dietBreakReturn  { appliedAt, newKcal, breakAt }
 *   the answer "no"     declinedAdjustments.dietBreakReturn { declinedAt, breakAt, ended? }
 * An answer names its break (breakAt, the break's own appliedAt), so a clock moved back cannot unanswer it.
 * A receipt with no `weeks` (every break started before this) is not read at all, so it behaves as it did.
 */
import { computeCalorieTargets } from './coachApply';

export const DIET_BREAK_WEEK_CHOICES = Object.freeze([1, 2]);
export const DIET_BREAK_DEFAULT_WEEKS = 1;
export const DIET_BREAK_RETURN_QUESTION = 'Your break has finished. Go back to your plan?';

const DAY_MS = 24 * 60 * 60 * 1000;
// Days 0 to 7 after an answer: no cut is offered, and nothing is asked.
const SETTLE_MS = 8 * DAY_MS;

/** A history that could not be read: cuts are held, because there may be a break in it. */
export const DIET_BREAK_UNREAD = Object.freeze({ readFailed: true });

/** What the apply records beside its usual receipt: the length, and how many calories the break added. */
export function dietBreakReceipt(weeks, currentKcal, breakKcal) {
  return {
    weeks: DIET_BREAK_WEEK_CHOICES.includes(weeks) ? weeks : DIET_BREAK_DEFAULT_WEEKS,
    raiseKcal: Math.round(breakKcal - currentKcal),
  };
}

/**
 * The latest break that has a length, from saved reviews (getCoachOutputHistory rows).
 * Null when there is none, when the calorie target has gone below the break's (unanswered), or when a new
 * cut has since been set at another target.
 *
 * The answers: "Go back" ends it. The first "Stay" puts the question off for a settle week, and the next
 * check-in after that asks once more; the second "Stay" (or ending it by hand) ends it.
 *
 * @returns {null | { breakAt: number, weeks: number, raiseKcal: number, levelKcal: number, canReturn: boolean,
 *   endsAtMs: number, resolvedAtMs: ?number, snoozedUntilMs: ?number, settlesUntilMs: ?number }}
 */
export function dietBreakRecord(outputs, { currentCalTarget = null, goalStartDate = null } = {}) {
  const list = Array.isArray(outputs) ? outputs : [];
  let latest = null;
  for (const o of list) {
    const r = o?.appliedAdjustments?.dietBreak;
    if (!DIET_BREAK_WEEK_CHOICES.includes(r?.weeks) || !(r.raiseKcal > 0) || !Number.isFinite(r.appliedAt)
      || !Number.isFinite(r.newKcal)) continue;
    if (!latest || r.appliedAt > latest.appliedAt) latest = r;
  }
  if (!latest) return null;
  const breakAt = latest.appliedAt;

  let returnedAtMs = null;
  let endedAtMs = null;
  const stays = [];
  let raise = null;
  for (const o of list) {
    const yes = o?.appliedAdjustments?.dietBreakReturn;
    if (yes?.breakAt === breakAt) returnedAtMs = Math.max(returnedAtMs ?? 0, yes.appliedAt);
    const no = o?.declinedAdjustments?.dietBreakReturn;
    if (no?.breakAt === breakAt) {
      stays.push(no.declinedAt);
      if (no.ended) endedAtMs = Math.max(endedAtMs ?? 0, no.declinedAt);
    }
    // An increase accepted since the break started is the person's: it is part of the break level now.
    const up = o?.appliedAdjustments?.calories;
    if (Number.isFinite(up?.newKcal) && up.appliedAt > breakAt && up.newKcal > latest.newKcal
      && (!raise || up.appliedAt > raise.appliedAt)) raise = up;
  }
  const lastStay = stays.length ? Math.max(...stays) : null;
  const stayedFinal = endedAtMs ?? (stays.length >= 2 ? lastStay : null);
  const resolvedAtMs = returnedAtMs ?? stayedFinal;

  const levelKcal = Math.round(raise ? raise.newKcal : latest.newKcal);
  const target = currentCalTarget == null ? null : Math.round(currentCalTarget);
  if (resolvedAtMs == null && target != null) {
    if (target < Math.round(latest.newKcal)) return null;
    const cutSetAt = goalStartDate == null ? NaN : new Date(goalStartDate).getTime();
    if (Number.isFinite(cutSetAt) && cutSetAt > breakAt && target !== levelKcal) return null;
  }
  return {
    breakAt,
    weeks: latest.weeks,
    raiseKcal: latest.raiseKcal,
    levelKcal,
    // Going back takes the break's calories off the level. A target set by hand above it is left alone.
    canReturn: target == null || target === levelKcal,
    // A day early, so the weekly check-in that falls on the last day asks rather than the one a week later.
    endsAtMs: breakAt + (latest.weeks * 7 - 1) * DAY_MS,
    resolvedAtMs,
    snoozedUntilMs: resolvedAtMs == null && lastStay != null ? lastStay + SETTLE_MS : null,
    // Going back, or staying for good, settles first: no further cut is offered.
    settlesUntilMs: resolvedAtMs == null ? null : resolvedAtMs + SETTLE_MS,
  };
}

/**
 * The targets "Go back to my plan" writes: the break's calories taken off again, through the same
 * path as every calorie change, so the floors apply. Null when there is nothing to apply.
 */
export function computeDietBreakReturnTargets(nutrition, raiseKcal, sex, bodyweightKg = null) {
  if (!(raiseKcal > 0)) return null;
  return computeCalorieTargets(nutrition, -Math.round(raiseKcal), sex, bodyweightKg);
}
