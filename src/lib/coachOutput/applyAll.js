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
export function pendingApplyKeys(output, ctx = {}) {
  if (!output) return [];
  if (output.autoApplyHoldActive) return [];
  return offeredChangeKeys(output, ctx);
}

/**
 * Every change the decision screen offers an Apply for right now, whether the
 * combined Apply carries it or (under a safety hold) its own row does. This is
 * the one reading of "waiting for the person's tap" (F-071): the screen saves
 * it (COACH_OFFERED_APPLY_KEY_FOR) so the Coach home line, the Coach tab badge
 * and the timing line can never call a change "ready to apply" that the
 * screen draws no Apply for (a floor hold, the new planner's own climb, a
 * Manual-mode or older decision). Same ctx as pendingApplyKeys.
 *
 * @returns {Array<'deload'|'training'|'calories'|'dietBreak'>}
 */
export function offeredChangeKeys(output, {
  autonomy = 'collaborative', nextTrainingWeekId = null, nextWeekIsDeload = false,
  liveWeekStartMs, fallbackWeekStart = null, offers = {},
} = {}) {
  if (!output || autonomy === 'manual') return [];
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
export function trainingOffersApply({ checkin = null, canApply, signal = 0, applied = false, upwardBlocked = false, declined = false }) {
  if (applied || declined || !canApply) return false;
  if (checkin) return !!checkin.showApply;
  return signal !== 0 && !upwardBlocked;
}

/** Does the calorie row draw an Apply? Not at a floor hold or a tap notice, not once declined. */
export function caloriesOfferApply({ calories, hold = false, declined = false }) {
  return !!calories && calories.change !== 0 && !calories.applied && !hold && !declined;
}

/** Does the diet break card draw an Apply? Not once applied or turned down. */
export function dietBreakOffersApply({ applied = false, declined = false, notice = null, allowApplyWithNotice = false }) {
  return !applied && !declined && (!notice || !!allowApplyWithNotice);
}

/**
 * Where each of the decision's changes stands: applied, turned down, still
 * waiting for the person's tap, or only suggested (F-071, owner answer 11 Dec
 * 2026: "The pending decision stays surfaced until applied or dismissed").
 * Pure; it reads the saved output and the screen's saved offer record.
 *
 * "Waiting" means exactly "the decision screen offered an Apply for it"
 * (offeredChangeKeys, saved by the screen as `offered`), and every such
 * change has a "Keep as is" beside its Apply, so it can always be dismissed.
 * A change the screen drew no Apply for (held at the calorie floor, the new
 * planner's own climb, Manual mode, an older decision), or one the screen has
 * not recorded an offer for yet, is only suggested: never "ready to apply".
 *
 * @param {object|null} output the stored coach output
 * @param {{ autonomy?: string, liveWeekStartMs?: number, offered?: string[]|null }} [ctx]
 *   offered: the keys the decision screen last offered for THIS decision
 *   (readOfferedApplyKeys in lib/home/unseenCoachChange.js), or null if none
 *   is recorded.
 * @returns {{ applied: string[], declined: string[], pending: string[], suggested: string[] }}
 */
export function decisionChangeState(output, { autonomy = 'collaborative', liveWeekStartMs, offered = null } = {}) {
  const state = { applied: [], declined: [], pending: [], suggested: [] };
  if (!output) return state;
  const offeredKeys = Array.isArray(offered) ? offered : [];
  const keys = [];
  if (output.deloadSuggested) keys.push('deload');
  else if (Number(output.volumeSignal) > 0 || Number(output.volumeSignal) < 0
    || offeredKeys.includes('training') || isApplied(output, 'training')) keys.push('training');
  if (output.adjustments?.calories && Number(output.adjustments.calories.change) !== 0) keys.push('calories');
  if (output.dietBreakSuggested) keys.push('dietBreak');
  const outWeek = Number(output.weekStart);
  const stale = Number.isFinite(outWeek) && Number.isFinite(liveWeekStartMs) && liveWeekStartMs - outWeek > WEEK_MS;
  for (const key of keys) {
    if (isApplied(output, key)) state.applied.push(key);
    else if (isDeclined(output, key)) state.declined.push(key);
    else if (autonomy !== 'manual' && !stale && offeredKeys.includes(key)) state.pending.push(key);
    else state.suggested.push(key);
  }
  return state;
}
