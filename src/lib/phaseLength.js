/**
 * phaseLength.js: how long a cut is planned for, as a range of weeks, and after that how long it has run (founder rulings,
 * 24 Dec 2026).
 *
 * The two sentences and their gate. Never a date, never a countdown and never tied to a body weight, and not an
 * instruction: nothing in the engine reads it, and the diet break after eight weeks (nutritionEngine.js) is as it was.
 * Left out in calm mode, with a concerning Wellbeing check score, an open flag, a failed or unsettled read, under 18, a
 * low BMI, or in pregnancy and after birth. Pure.
 */
import { withholdsFiguresWiderChain } from './safetyState';

export const CUT_LENGTH_WEEKS = Object.freeze({ min: 10, max: 12 });

const CUTS = ['cut', 'mild_cut', 'aggressive_cut'];

/**
 * Pure. The cut a target page speaks of: `shown` false when the saved phase is a cut whose start is not known. The stored
 * start counts only while the saved phase is itself a cut; a cut worked out from any other phase is a new one.
 */
export function cutUnderWay(profile) {
  if (!CUTS.includes(profile?.trainingPhase)) return { shown: true, startedAt: null };
  const startedAt = profile.goalStartDate ?? profile.phaseStartedAt ?? null;
  return { shown: startedAt != null, startedAt };
}

/**
 * @param {object} p
 * @param {?string} p.goal          a training phase or nutrition goal key
 * @param {?object} p.safety        a safetyState result
 * @param {?string} p.holdReason    deficitHold's reason
 * @param {?number|string} [p.startedAt] when a cut already under way began (goalStartDate, or a time); none for a new one
 * @param {number} [p.nowMs]
 * @returns {?string}
 */
export function phaseLengthLine({ goal = null, safety = null, holdReason = null, startedAt = null, nowMs = Date.now() } = {}) {
  if (!CUTS.includes(goal) || holdReason || withholdsFiguresWiderChain(safety) || safety?.weightReadOff) return null;
  // Full weeks since it began: days 0 to 83 are weeks 1 to 12.
  const began = startedAt == null ? NaN : new Date(startedAt).getTime();
  const weeks = Number.isFinite(began) ? Math.floor((nowMs - began) / (7 * 86400000)) : 0;
  if (weeks >= CUT_LENGTH_WEEKS.max) return `This cut has run for ${weeks} weeks.`;
  return `This cut is planned for ${CUT_LENGTH_WEEKS.min} to ${CUT_LENGTH_WEEKS.max} weeks.`;
}
