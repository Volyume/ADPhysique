/**
 * coachDecisionLabels.js: how an applied weekly decision is named when it is read back later.
 *
 * Moved verbatim out of CoachHeldHistoryScreen so Coaching history and the Block review name the same decision in the
 * same words. Pure, display only: nothing here decides or recomputes anything.
 */
import { signedEnergyChange } from './coachApplyView';
import { moreSetsWords } from './coachOutput/trainingAsDrawn';

// F-139: the decision screen's own words for the same event
// (CoachOutputScreen TrainingNextWeekCard / NextWeekCard), so a past decision
// reads as it did when it was made. The saved week carries the signed set count
// as `volumeSignal` (the same field the decision screen reads); a week saved
// without a usable count (older rows, or a signal whose count was zeroed by a
// later rule) says the direction with no number rather than inventing one.
export function trainingLabel(week) {
  const signal = week.adjustments?.training?.signal;
  const count = Number(week.volumeSignal);
  const mag = Number.isFinite(count) ? Math.abs(count) : 0;
  const rightWay = signal === 'push' ? count > 0 : count < 0;
  const known = mag > 0 && rightWay;
  const setWord = mag === 1 ? 'set' : 'sets';
  if (signal === 'push') return moreSetsWords(known ? mag : null);
  return known ? `Pull back ${mag} ${setWord} per muscle group` : 'Pull back sets per muscle group';
}

// When the ED calorie floor clamped the applied cut below the proposed one,
// the proposed figure overstates what landed. Drop the number (the floor
// only ever clamps cuts) so the label never claims a cut bigger than it was.
export function calorieLabel(week, energyUnit = 'kcal') {
  const calories = week.adjustments?.calories;
  return calories?.clampedToFloor
    ? 'Calories reduced to your floor'
    : `Calorie target ${signedEnergyChange(calories?.change, energyUnit)}`;
}

export const RECOVERY_WEEK_SET_LABEL = 'Recovery week set for next week';
