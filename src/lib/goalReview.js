/**
 * goalReview.js -- the confirm step of a goal change. The two setup forms work the change out
 * (previewGoalPhase, no writes) and open the summary; nothing is saved until the person presses Save
 * there, which runs commitGoalReview. The save itself is still goalPhaseSave's one producer.
 */
import { getActivePeakWeekPlan, setPeakWeekShowDate } from './database';
import { goalPhaseSnapshot, restoreGoalPhase, saveGoalPhase } from './goalPhaseSave';
import { logError } from './errorLog';

// The form that opened the review sits under it, still holding its edits. It is told when they are
// saved, so leaving it does not ask about losing them. One review is open at a time.
let onSaved = null;
export function setGoalReviewSaved(callback) { onSaved = callback; }

/**
 * Save the reviewed change. `showDate` is undefined when the form had no show date question, null to
 * clear it. Throws when the goal could not be saved; a show date that could not be stored is only said.
 * @returns {Promise<() => Promise<boolean>>} undo, which puts back exactly what was there before
 */
export async function commitGoalReview({ user, userProfile, review, saveLocalProfile, notify }) {
  const { selectedPhase, proteinApproach, showDate } = review;
  const before = await goalPhaseSnapshot(user.id);
  const saved = await saveGoalPhase({ user, userProfile, selectedPhase, proteinApproach, saveLocalProfile, notify });

  let showDateBefore;
  if (showDate !== undefined) {
    try {
      showDateBefore = (await getActivePeakWeekPlan(user.id))?.showDate ?? null;
      await setPeakWeekShowDate(user.id, showDate);
    } catch (e) {
      logError('goalReview.showDate', e, { userId: user.id });
      showDateBefore = undefined;
      notify('Goal saved, but the show date could not be stored. Please try again from Update goal and phase.', { variant: 'warning' });
    }
  }

  const tell = onSaved;
  onSaved = null;
  tell?.(saved.updatedProfile);

  return async () => {
    const restored = await restoreGoalPhase(before, saveLocalProfile);
    if (restored && showDateBefore !== undefined) await setPeakWeekShowDate(user.id, showDateBefore);
    return restored;
  };
}
