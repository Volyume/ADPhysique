/**
 * todayTargetReason.js: the reason behind today's calorie target, on demand on
 * Today (F-203, owner answer 11 Dec 2026; register: "carry the explanation on
 * demand behind an info control, in the weekly check-in output and on Today
 * ... same inputs must give the same reason text (reason-code function)").
 *
 * Pure and deterministic: fixed reason codes, each with one fixed sentence; no
 * generated text and no figures. It decides no target and reads no engine: it
 * only names what already set the stored target (the goal, the coach's applied
 * weekly change, the safe-minimum hold), so it can never disagree with the
 * number Today shows.
 *
 * Safety: under calm mode, an open ED flag, a positive screening score or a
 * state not yet known to be clear (`withheld`), the coach's calorie change is
 * not named (a calorie change is weight-adjacent). The safe-minimum line is
 * protective and is said in every state. Nothing here gates or moves a floor.
 */
import { nutritionPhaseLabel } from '../nutritionEngine';
import { isApplied } from '../coachApply';

export const TARGET_REASON_TITLE = 'Your calorie target';
export const TARGET_REASON_MORE = 'How these numbers are worked out';

const TEXT = Object.freeze({
  goal_named: (label) => `It is worked out from your goal, ${label}, and the body and activity details you gave.`,
  goal: () => 'It is worked out from your goal and the body and activity details you gave.',
  coach_raised: () => 'Your latest weekly check-in raised it, and you applied that change.',
  coach_lowered: () => 'Your latest weekly check-in lowered it, and you applied that change.',
  floor: () => 'It is held at the safe minimum for you, so it does not go any lower.',
});

/**
 * @param {object} args
 * @param {{ phase?: string|null, targetKcal?: number|null, floored?: boolean }|null} args.target
 *   the stored target as readRemainingToday reports it
 * @param {object|null} [args.latestOutput] the latest saved coach output
 * @param {boolean} [args.withheld] calm mode, an open flag, a positive screen or an unknown state
 * @returns {{ title: string, more: string, lines: Array<{ id: string, text: string }> }|null}
 *   null when there is no stored target to explain
 */
export function todayTargetReason({ target, latestOutput = null, withheld = true }) {
  const kcal = Number(target?.targetKcal);
  if (!target || !Number.isFinite(kcal) || kcal <= 0) return null;
  const lines = [];
  const label = nutritionPhaseLabel(target.phase);
  lines.push(label ? { id: 'goal_named', text: TEXT.goal_named(label) } : { id: 'goal', text: TEXT.goal() });
  const calories = latestOutput?.adjustments?.calories;
  const change = Number(calories?.change);
  // Named only while the stored target is still the one that change set, so a later
  // edit in Nutrition targets is never credited to the coach.
  if (!withheld && calories && isApplied(latestOutput, 'calories') && Number.isFinite(change) && change !== 0
    && Math.round(Number(calories.newKcal)) === Math.round(kcal)) {
    lines.push(change > 0 ? { id: 'coach_raised', text: TEXT.coach_raised() } : { id: 'coach_lowered', text: TEXT.coach_lowered() });
  }
  if (target.floored) lines.push({ id: 'floor', text: TEXT.floor() });
  return { title: TARGET_REASON_TITLE, more: TARGET_REASON_MORE, lines };
}

export default todayTargetReason;
