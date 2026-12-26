/**
 * coachCallOutcome.js: what happened after a call the coach made, in one plain sentence, for Coaching history
 * (register D319).
 *
 * It is a record of the coach's own calls, never of the person: no count, no score, no praise, and a call that did not
 * work is said to have not worked. It decides nothing and stores nothing. Everything comes from the saved weekly
 * reviews (the decision, its receipt, and the facts a later review was made from), plus what the plan and the training
 * log say about a change of sets (coachSetStepFacts.js). A sentence says what came next; where another change came in between, there is no sentence.
 *
 * Null whenever it is too early or the records cannot say. Only the calls named below are ever followed up: an applied
 * change of calories or sets, an applied recovery week, and the holds that wait to see a trend. Anything else, every
 * hold the safety system made included, has no sentence.
 *
 * Pure. No I/O and no clock: `nowMs` is passed in.
 */
import { INTERVENTION_KIND, OUTCOME, classifyOutcome, observationWindowMet } from './coachIntervention';
import { isApplied } from './coachApply';
import { SIGNAL } from './coachContext';
import { safetySpeaks } from './coachOutput/coachLines';
import { trendInBand } from './trendInBand';
import { localWeekEndMs } from './dayKey';

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
// A change is judged at the first review after its own two-week window. Past the third week too much else has moved.
const LAST_WEEK_TO_JUDGE = 3;
const WEEKS = ['', 'a week', 'two weeks', 'three weeks'];
const JUDGED = [OUTCOME.IMPROVED, OUTCOME.UNCHANGED, OUTCOME.WORSENED];
// By code, never by type: the safe minimum and the Wellbeing check hold calories under the same type, with no code.
const WAITING_CODES = ['waiting_for_weeks', 'three_weeks_close'];
const TRAINING_HOLDS = ['training_volume_held', 'volume_outcome_memory'];

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const capital = (s) => s[0].toUpperCase() + s.slice(1);

/** Whole weeks between two saved reviews, or null when either has no week. A clock change does not lose a week. */
function weeksApart(from, to) {
  if (!finite(from?.weekStart) || !finite(to?.weekStart)) return null;
  return Math.round((to.weekStart - from.weekStart) / WEEK_MS);
}

/** The end of the day a review was made on, inside the week it belongs to, as the weekly review counts it. */
function reviewedAt(review, nowMs) {
  const weekEnd = localWeekEndMs(review.weekStart) - 1;
  const endOfDay = (ms) => new Date(ms).setHours(23, 59, 59, 999);
  return Math.min(weekEnd, endOfDay(nowMs), finite(review.createdAt) ? endOfDay(review.createdAt) : weekEnd);
}

/** Pain, injury, illness or a temporary limitation in a review: what it shows says nothing about an earlier change. */
const heldForHealth = (review) => !!(review?.safetyHold || review?.jointPainFlagged || review?.noteFlags?.illness
  || review?.noteFlags?.injury || review?.context?.training?.physicalConstraint?.active);

const setsMade = (review) => Number(review?.appliedAdjustments?.training?.volumeDelta) || 0;

/** The review an applied change is judged at, with the weeks since: the first one past the change's own window. */
function judgingReview(record, later, nowMs) {
  for (const review of later) {
    const at = reviewedAt(review, nowMs);
    if (!observationWindowMet(record, { nowMs: at })) continue;
    const weeks = Math.floor((at - record.appliedAt) / WEEK_MS);
    return weeks <= LAST_WEEK_TO_JUDGE ? { review, weeks } : null;
  }
  return null;
}

/** Whether any review from the decision's own week up to the judging one holds a change that would blur the answer. */
function changedBetween(later, judge, keys) {
  return later.some((r) => r.weekStart < judge.weekStart && keys.some((key) => isApplied(r, key)));
}

function caloriesOutcome(week, later, nowMs) {
  const receipt = week.appliedAdjustments?.calories;
  const record = receipt?.intervention;
  if (record?.kind !== INTERVENTION_KIND.CALORIE_TARGET || !finite(record.appliedAt) || !record.direction) return null;
  // The safety system made this one, or limited it.
  if (receipt.clampedToFloor || week.adjustments?.calories?.clampedToFloor || safetySpeaks(week)) return null;
  // A later check-in that week replaced the decision this came from, and with it any word of why it was made.
  if (Number(week.adjustments?.calories?.change) !== record.direction * record.magnitude) return null;
  const judged = judgingReview(record, later, nowMs);
  if (!judged || later.some((r) => r.weekStart <= judged.review.weekStart && safetySpeaks(r))) return null;
  if (isApplied(week, 'dietBreak') || changedBetween(later, judged.review, ['calories', 'dietBreak', 'dietBreakReturn'])) return null;
  // No target saved with the review: nothing shows the person left this one in place.
  if (!finite(judged.review.context?.nutrition?.targetKcal)) return null;
  const { outcome } = classifyOutcome({ ...record, appliedValue: record.appliedValue ?? receipt.newKcal ?? null }, {
    after: judged.review.context ?? null, windowMet: true, weightTrendAlone: true,
  });
  if (!JUDGED.includes(outcome)) return null;
  const when = WEEKS[judged.weeks];
  if (outcome === OUTCOME.IMPROVED) {
    return `${capital(when)} later your weight trend was ${trendInBand(judged.review.trend) ? 'moving at' : 'close to'} the planned rate.`;
  }
  return outcome === OUTCOME.WORSENED
    ? `That change did not work: ${when} later your weight trend had gone the other way.`
    : `That change had not done its job yet: ${when} later your weight trend was still not at the planned rate.`;
}

/** The coach undid its own change within three weeks. The next change either way settles it: a repeat is not a reversal. */
function undone(week, later, made, planUntil) {
  for (const review of later) {
    const weeks = weeksApart(week, review);
    if (weeks == null || weeks < 1 || weeks > LAST_WEEK_TO_JUDGE || isApplied(review, 'deload')) return null;
    const next = setsMade(review);
    if (!next) continue;
    if (!(review.appliedAdjustments.training.appliedAt < planUntil)) return null;
    if (Math.sign(next) === Math.sign(made)) return null;
    // Sets taken out for pain or illness say nothing about the step before them.
    if (next < 0 && heldForHealth(review)) return null;
    const when = weeks === 1 ? 'at the next check-in' : `${WEEKS[weeks]} later`;
    return made > 0
      ? `That step up did not hold: your coach took sets out again ${when}.`
      : `Your coach started adding sets again ${when}.`;
  }
  return null;
}

function trainingOutcome(week, later, nowMs, { setsDone = false, planUntil = null } = {}) {
  const made = setsMade(week);
  if (!made || week.appliedAdjustments.training.musclesChanged === 0 || heldForHealth(week)) return null;
  const setsLine = made > 0 && setsDone === true ? 'The added sets were all done the week after.' : null;
  // With no known plan behind the change, nothing says the plan it was made for was still the one being trained.
  if (!finite(planUntil)) return setsLine;
  return undone(week, later, made, planUntil) ?? stepOutcome(week, later, nowMs, made, planUntil) ?? setsLine;
}

/**
 * Judged on the two facts the weekly review judges it on, each said by name: whether lifts were going up, and what the
 * check-in said about energy and soreness. classifyOutcome decides whether they can be judged at all.
 */
function stepOutcome(week, later, nowMs, made, planUntil) {
  const record = week.appliedAdjustments.training.intervention;
  if (record?.kind !== INTERVENTION_KIND.VOLUME_START || !finite(record.appliedAt)) return null;
  const judged = judgingReview(record, later, nowMs);
  if (!judged || heldForHealth(judged.review) || !(reviewedAt(judged.review, nowMs) < planUntil)) return null;
  if (isApplied(week, 'deload') || changedBetween(later, judged.review, ['training', 'deload'])) return null;
  const after = judged.review.context ?? null;
  if (!JUDGED.includes(classifyOutcome(record, { after, windowMet: true }).outcome)) return null;
  const known = (fact) => (fact?.signal === SIGNAL.GOOD || fact?.signal === SIGNAL.POOR ? fact.signal : null);
  const lifts = known(after.training?.progress);
  const recovery = known(after.recovery?.systemic);
  if (!lifts || !recovery) return null;
  const when = WEEKS[judged.weeks];
  const up = lifts === SIGNAL.GOOD;
  if (recovery === SIGNAL.GOOD) {
    if (up) return `${capital(when)} later your lifts were going up and your check-in showed good recovery.`;
    return made > 0
      ? `That step up had not paid off yet: ${when} later your lifts were not going up.`
      : `${capital(when)} later your check-in showed good recovery, but your lifts were not going up yet.`;
  }
  const before = known(week.context?.recovery?.systemic);
  const low = 'low energy or high soreness';
  if (made < 0) return `Easing off was not enough: ${when} later your check-in ${before === SIGNAL.POOR ? 'still ' : ''}showed ${low}.`;
  // Low before the step as well: the step cannot be said to have caused it.
  if (before !== SIGNAL.GOOD) return `${capital(when)} later your check-in showed ${low}.`;
  return `That step up was too much: ${when} later your check-in showed ${low}.`;
}

/** The recovery week is the week after the decision, so the check-in that can speak for it is two weeks on. */
function recoveryWeekOutcome(week, later) {
  if (!isApplied(week, 'deload') || !week.appliedAdjustments?.deload || heldForHealth(week)) return null;
  const review = later.find((r) => weeksApart(week, r) === 2);
  if (!review || heldForHealth(review) || changedBetween(later, review, ['training', 'deload'])) return null;
  const signal = review.context?.recovery?.systemic?.signal;
  if (signal === SIGNAL.GOOD) return 'After the recovery week, your check-in showed good recovery.';
  if (signal !== SIGNAL.POOR) return null;
  return 'That recovery week was not enough: after it, your check-in showed low energy or high soreness.';
}

function heldOutcome(week, held, next, caloriesSilent) {
  if (!next || next.hasEnoughData === false) return null;
  if (held.type === 'calories' && WAITING_CODES.includes(held.code)) {
    if (caloriesSilent || safetySpeaks(week) || safetySpeaks(next)) return null;
    if (typeof next.trend?.onTarget !== 'boolean' || !week.goalPhase || week.goalPhase !== next.goalPhase) return null;
    if (trendInBand(next.trend)) return 'The week after, your weight trend was moving at the planned rate.';
    return `The week after, your weight trend was still not at the planned rate${isApplied(next, 'calories') ? ', and your calorie target was changed' : ''}.`;
  }
  if (TRAINING_HOLDS.includes(held.type)) return setsMade(next) > 0 ? 'The hold ended at the next check-in, when your coach added sets.' : null;
  return null;
}

/**
 * What came of one listed decision, or null.
 *
 * @param {object} p
 * @param {object} p.week              the saved review that made it
 * @param {Array<object>} p.history    every saved review, in any order
 * @param {'calories'|'training'|'deload'|'held'} p.decision
 * @param {object} [p.held]            the held decision itself, for 'held'
 * @param {number} p.nowMs
 * @param {{ setsDone?: boolean, planUntil?: number }} [p.stepFacts]  for 'training' (coachSetStepFacts.js)
 * @param {boolean} [p.suppressed]     calm mode, an open flag or a failed read. Fails closed: only `false` speaks
 * @param {boolean} [p.figuresWithheld] the wider gate over weight and food (coachFiguresWithheld). Fails closed too
 * @returns {string|null}
 */
export function callOutcome({
  week, history = [], decision, held = null, nowMs, stepFacts, suppressed = true, figuresWithheld = true,
} = {}) {
  if (suppressed !== false || !finite(week?.weekStart) || !finite(nowMs)) return null;
  const caloriesSilent = figuresWithheld !== false;
  const later = (Array.isArray(history) ? history : [])
    .filter((r) => finite(r?.weekStart) && r.weekStart > week.weekStart && r.weekStart <= nowMs)
    .sort((a, b) => a.weekStart - b.weekStart);
  if (decision === 'calories') return caloriesSilent ? null : caloriesOutcome(week, later, nowMs);
  if (decision === 'training') return trainingOutcome(week, later, nowMs, stepFacts);
  if (decision === 'deload') return recoveryWeekOutcome(week, later);
  if (decision === 'held' && held) return heldOutcome(week, held, later.find((r) => weeksApart(week, r) === 1), caloriesSilent);
  return null;
}
