/**
 * applyAll: which of this week's coaching changes one Apply tap applies, in
 * order (LOC-876 s5, F-071 / F-072 / F-121, owner answer 11 Dec 2026: "One
 * combined weekly decision with one Apply, always a tap").
 *
 * Pure. The order and every guard are the ones the old Coached auto-apply
 * walk used in CoachOutputScreen (deload supersedes the training push, the
 * training push waits behind a deload row, calories only when they change,
 * then a diet break). What changed is WHO starts it: nothing is applied until
 * the person taps, in any mode. Nothing here decides a change or touches a
 * floor; every clamp and floor stays inside the handlers and coachApply.js.
 *
 * Returns [] (no combined Apply; each row keeps its own confirm-first Apply)
 * when:
 *  - the mode is Manual ('manual' strips every Apply);
 *  - any safety hold is open (output.autoApplyHoldActive, the D16 rule that a
 *    hold forces confirm-first change by change);
 *  - the decision is older than the current cycle (an old decision is never
 *    resurrected into today's block, C6 Phases 16 and 26).
 */
import { isApplied, isDeclined } from '../coachApply';

const WEEK_MS = 7 * 86400000;

/**
 * @param {object|null} output the stored coach output
 * @param {object} ctx
 * @param {'coached'|'collaborative'|'manual'} [ctx.autonomy]
 * @param {string|null} [ctx.nextTrainingWeekId]
 * @param {boolean} [ctx.nextWeekIsDeload]
 * @param {number} ctx.liveWeekStartMs localWeekStartMs() now
 * @param {number} [ctx.fallbackWeekStart] the screen's own week start
 * @param {{training?: boolean, calories?: boolean, dietBreak?: boolean}} [ctx.offers]
 *   whether each card draws an Apply now (trainingOffersApply,
 *   caloriesOfferApply, dietBreakOffersApply below, the same functions the
 *   cards use). A change whose card draws no Apply is never in the combined
 *   Apply, and a change a card does offer always is, so the combined Apply
 *   and the buttons cannot disagree.
 * @returns {Array<'deload'|'training'|'calories'|'dietBreak'>}
 */
export function pendingApplyKeys(output, {
  autonomy = 'collaborative', nextTrainingWeekId = null, nextWeekIsDeload = false,
  liveWeekStartMs, fallbackWeekStart = null, offers = {},
} = {}) {
  if (!output || autonomy === 'manual') return [];
  if (output.autoApplyHoldActive) return [];
  const outWeek = Number(output.weekStart ?? fallbackWeekStart);
  if (Number.isFinite(outWeek) && Number.isFinite(liveWeekStartMs) && liveWeekStartMs - outWeek > WEEK_MS) return [];

  // Deload supersedes the incremental push for the week, and the old walk
  // stopped there: the calorie and diet-break rows waited for their own tap.
  if (output.deloadSuggested) {
    return !isApplied(output, 'deload') && !isDeclined(output, 'deload') && nextTrainingWeekId ? ['deload'] : [];
  }
  // A change the person turned down ("Keep as is") is never in the combined
  // Apply: one tap must not apply a change they refused.
  const open = (key) => !isApplied(output, key) && !isDeclined(output, key);
  const keys = [];
  const trainingDefault = !!output.volumeSignal && !(output.volumeSignal > 0 && nextWeekIsDeload);
  if (open('training') && nextTrainingWeekId && (offers.training ?? trainingDefault)) {
    keys.push('training');
  }
  if (output.adjustments?.calories && output.adjustments.calories.change !== 0 && open('calories')
    && offers.calories !== false) {
    keys.push('calories');
  }
  if (output.dietBreakSuggested && open('dietBreak') && offers.dietBreak !== false) keys.push('dietBreak');
  return keys;
}

// The row each key's Apply sits on (the deload Apply is on the training card).
const ROW_OF_KEY = { deload: 'training', training: 'training', calories: 'calories', dietBreak: 'dietBreak' };
const ROW_OF_HERO = { training: 'training', nutrition: 'calories', dietBreak: 'dietBreak' };

/**
 * Which row carries the combined Apply. The hero card when its own change is
 * pending (the approved Decision frame puts the one Apply under the hero);
 * otherwise the row of the first pending change, so whenever anything is
 * pending exactly one row carries the Apply and no change is left with none
 * (the hero comes from output.primary.domain, not from what is pending).
 *
 * @param {Array<'deload'|'training'|'calories'|'dietBreak'>} keys pendingApplyKeys
 * @param {string|null} heroKind selectCoachOutputZones(...).heroKind
 * @returns {'training'|'calories'|'dietBreak'|null}
 */
export function combinedApplyRow(keys, heroKind) {
  if (!Array.isArray(keys) || keys.length === 0) return null;
  const rows = keys.map((k) => ROW_OF_KEY[k]).filter(Boolean);
  const hero = ROW_OF_HERO[heroKind] ?? null;
  if (hero && rows.includes(hero)) return hero;
  return rows[0] ?? null;
}

/**
 * Does the training card draw an Apply? On a plan the new planner built the
 * card's own describeCheckin verdict decides (no Apply for the plan's own +1
 * climb, Apply for a hold it offers); otherwise any step that can land.
 */
export function trainingOffersApply({ checkin = null, canApply, signal = 0, applied = false, upwardBlocked = false }) {
  if (applied || !canApply) return false;
  if (checkin) return !!checkin.showApply;
  return signal !== 0 && !upwardBlocked;
}

/** Does the calorie row draw an Apply? Not at a floor hold or a tap notice, not once declined. */
export function caloriesOfferApply({ calories, hold = false, declined = false }) {
  return !!calories && calories.change !== 0 && !calories.applied && !hold && !declined;
}

/** Does the diet break card draw an Apply? */
export function dietBreakOffersApply({ applied = false, notice = null, allowApplyWithNotice = false }) {
  return !applied && (!notice || !!allowApplyWithNotice);
}
