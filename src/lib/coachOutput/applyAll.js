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
import { isApplied } from '../coachApply';

const WEEK_MS = 7 * 86400000;

/**
 * @param {object|null} output the stored coach output
 * @param {object} ctx
 * @param {'coached'|'collaborative'|'manual'} [ctx.autonomy]
 * @param {string|null} [ctx.nextTrainingWeekId]
 * @param {boolean} [ctx.nextWeekIsDeload]
 * @param {number} ctx.liveWeekStartMs localWeekStartMs() now
 * @param {number} [ctx.fallbackWeekStart] the screen's own week start
 * @returns {Array<'deload'|'training'|'calories'|'dietBreak'>}
 */
export function pendingApplyKeys(output, {
  autonomy = 'collaborative', nextTrainingWeekId = null, nextWeekIsDeload = false,
  liveWeekStartMs, fallbackWeekStart = null,
} = {}) {
  if (!output || autonomy === 'manual') return [];
  if (output.autoApplyHoldActive) return [];
  const outWeek = Number(output.weekStart ?? fallbackWeekStart);
  if (Number.isFinite(outWeek) && Number.isFinite(liveWeekStartMs) && liveWeekStartMs - outWeek > WEEK_MS) return [];

  // Deload supersedes the incremental push for the week, and the old walk
  // stopped there: the calorie and diet-break rows waited for their own tap.
  if (output.deloadSuggested) {
    return !isApplied(output, 'deload') && nextTrainingWeekId ? ['deload'] : [];
  }
  const keys = [];
  if (output.volumeSignal && !isApplied(output, 'training') && nextTrainingWeekId
    && !(output.volumeSignal > 0 && nextWeekIsDeload)) {
    keys.push('training');
  }
  if (output.adjustments?.calories && output.adjustments.calories.change !== 0 && !isApplied(output, 'calories')) {
    keys.push('calories');
  }
  if (output.dietBreakSuggested && !isApplied(output, 'dietBreak')) keys.push('dietBreak');
  return keys;
}
