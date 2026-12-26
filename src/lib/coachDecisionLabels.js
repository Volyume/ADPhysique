/**
 * coachDecisionLabels.js: how an applied weekly decision is named when it is read back later.
 *
 * Moved verbatim out of CoachHeldHistoryScreen so Coaching history and the Block review name the same decision in the
 * same words. Pure, display only: nothing here decides or recomputes anything.
 */
import { signedEnergyChange } from './coachApplyView';
import { isApplied } from './coachApply';
import { decisionAsDrawn } from './coachHomeCopy';
import { plannedWeekWords } from './coachOutput/coachLines';
import { moreSetsWords, recoveryWeekStory } from './coachOutput/trainingAsDrawn';

/** The decision screen's own title for its training card: all that is sure of a step whose drawing was not kept. */
export const TRAINING_NEXT_WEEK_LABEL = 'Training next week';
/** Under a change applied before a later check-in, or a fresh reading, replaced the decision it came from. */
export const APPLIED_EARLIER_DETAIL = "You applied this earlier that week. Your coach's decision changed after that.";

const setsWords = (count) => (count > 0 ? moreSetsWords(count) : `Pull back ${-count} ${count === -1 ? 'set' : 'sets'} per muscle group`);

/**
 * The training row of a saved decision, or null when it has none: title, number and reason from what its own screen
 * showed, never from `adjustments.training.signal` alone. That stays 'push' in a week whose step was held back, where
 * the saved count is 0 and the screen adds nothing (weeklyCoach.js, the coordination gate).
 *
 *  - Applied: the receipt, which keeps the card's heading and the count applied. One row holds a whole week, so a later
 *    check-in replaces the decision and keeps the receipt: the later reason is then not this change's.
 *  - Not applied, this week (`live` given): as the Coach tab and the screen draw it now (coachHomeCopy.decisionAsDrawn).
 *  - Not applied, an earlier week: a kept offer record that names training proves the step was drawn, so it is said in
 *    full. A record without it proves nothing (an old decision opened again offers nothing), and with no record nothing
 *    kept says whether the screen offered the step, left it to the plan's own climb or gave way to a recovery week. So
 *    no number, and no "room for" more sets; only the card's title and the part of the reason it showed in every case.
 *
 * @param {object} week a saved coach output
 * @param {{ live?: object|null, offered?: string[]|null, autonomy?: string }} [opts] see decisionAsDrawn
 * @returns {{ label: string, detail: string|null }|null}
 */
export function trainingRow(week, { live = null, offered = null, autonomy } = {}) {
  const { signal, note = null } = week.adjustments?.training ?? {};
  const count = week.volumeSignal == null ? null : Number(week.volumeSignal);
  const story = recoveryWeekStory(week);
  if (story) {
    if (live) return live.recoveryWeek ? { label: live.line, detail: note } : null;
    return { label: story === 'now' ? 'Recovery week' : 'Recovery week next', detail: note };
  }
  if (isApplied(week, 'training')) {
    const receipt = week.appliedAdjustments?.training;
    if (receipt?.musclesChanged === 0) return null;
    const made = Number(receipt?.volumeDelta ?? count) || 0;
    if (!made && (signal ?? 'hold') === 'hold') return null;
    const label = receipt?.checkinHeading || (made ? setsWords(made) : null);
    const replaced = receipt?.volumeDelta != null && (made !== (count || 0) || !!week.deloadSuggested);
    return label ? { label, detail: replaced ? APPLIED_EARLIER_DETAIL : note } : null;
  }
  // A suggested recovery week takes the training card's place on the screen.
  if (week.deloadSuggested || !note || count === 0 || (signal ?? 'hold') === 'hold') return null;
  if (live) {
    const drawn = decisionAsDrawn(week, { live, offered, autonomy });
    if (live.recoveryWeek) return { label: drawn.trainingLine, detail: plannedWeekWords(note, null, count, { recoveryWeek: true }).note };
    const label = drawn.volumeSignal ? drawn.trainingLine ?? setsWords(count) : null;
    return label ? { label, detail: note } : null;
  }
  if (count && offered?.includes('training')) return { label: setsWords(count), detail: note };
  return { label: TRAINING_NEXT_WEEK_LABEL, detail: note.replace(/, so there is room for [^.]*\./, '.') };
}

// When the ED calorie floor clamped the applied cut below the proposed one,
// the proposed figure overstates what landed. Drop the number (the floor
// only ever clamps cuts) so the label never claims a cut bigger than it was.
function calorieLabel(calories, energyUnit) {
  return calories?.clampedToFloor
    ? 'Calories reduced to your floor'
    : `Calorie target ${signedEnergyChange(calories?.change, energyUnit)}`;
}

/**
 * The calorie row of a saved decision, or null when it has none. A receipt carried over from an earlier check-in that
 * week keeps the change that was really made, so the row says that one and not the later figure nobody applied.
 */
export function calorieRow(week, energyUnit = 'kcal') {
  const calories = week.adjustments?.calories;
  const receipt = week.appliedAdjustments?.calories;
  const made = (receipt?.intervention?.direction ?? 0) * (receipt?.intervention?.magnitude ?? 0);
  // A later check-in that week may propose no change at all: the one already applied is still listed.
  if (made && !calories?.applied && made !== (calories?.change ?? 0)) {
    return { label: calorieLabel({ change: made, clampedToFloor: receipt.clampedToFloor }, energyUnit), detail: APPLIED_EARLIER_DETAIL };
  }
  if (!calories?.change) return null;
  return { label: calorieLabel(calories, energyUnit), detail: calories.note ?? null };
}

export const DIET_BREAK_SET_LABEL = 'Maintenance calories set for a diet break';
export const DIET_BREAK_RETURN_LABEL = 'Back to your plan after a diet break';

/** The row for an applied diet break, or null. Its receipt lasts after a later check-in stops suggesting one. */
export function dietBreakRow(week) {
  if (week.appliedAdjustments?.dietBreakReturn) return { label: DIET_BREAK_RETURN_LABEL, detail: APPLIED_EARLIER_DETAIL };
  if (!week.appliedAdjustments?.dietBreak) return null;
  return { label: DIET_BREAK_SET_LABEL, detail: week.dietBreakNote || APPLIED_EARLIER_DETAIL };
}

export const RECOVERY_WEEK_SET_LABEL = 'Recovery week set for next week';
