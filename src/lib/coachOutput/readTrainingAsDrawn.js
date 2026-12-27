/**
 * readTrainingAsDrawn: the reads behind trainingAsDrawn, the same ones the decision screen makes for its training card
 * (CoachOutputScreen: the plan position at the end of its load, then the check-in card preview). It writes nothing, and a
 * read that fails falls back as that screen does: no plan position means no week to change, no check-in card means the
 * plain row.
 */
import { getCurrentMesocycleWeek, getNextMesocycleWeek } from '../database';
import { resolveCheckinPlan, checkinWithheld } from '../checkinPlan';
import { loadVolumeIncreaseHolds } from '../coachApplySafety';
import { isApplied } from '../coachApply';
import { readBlockWeek } from '../blockWeek';
import { localWeekStartMs } from '../dayKey';
import { logError } from '../errorLog';
import { trainingAsDrawn, trainingWeekFacts } from './trainingAsDrawn';

/** What the check-in card is resolved from, for the decision screen's preview and for the Coach tab alike. */
export function checkinPreviewInput(output, { userId, profile }) {
  return {
    userId,
    profile,
    signal: output.volumeSignal ?? 0,
    withheld: checkinWithheld(output),
    holdMuscles: () => loadVolumeIncreaseHolds(userId),
  };
}

/** trainingAsDrawn for a saved decision, from what is on the device now. Never throws. */
export async function readTrainingAsDrawn(output, { userId, profile = null, autonomy }) {
  if (!userId || !output || output.deloadSuggested) return null;
  let week = trainingWeekFacts(null, null);
  try {
    const cur = await getCurrentMesocycleWeek(userId);
    week = trainingWeekFacts(cur, cur?.id ? await getNextMesocycleWeek(cur.id) : null, cur ? await readBlockWeek(userId) : null);
  } catch (e) {
    logError('readTrainingAsDrawn.week', e, { userId });
  }
  let checkin = null;
  if (output.hasEnoughData && week.nextTrainingWeekId && !isApplied(output, 'training')) {
    try {
      checkin = (await resolveCheckinPlan(checkinPreviewInput(output, { userId, profile })))?.card ?? null;
    } catch (e) {
      logError('readTrainingAsDrawn.checkin', e, { userId });
    }
  }
  return trainingAsDrawn(output, { ...week, autonomy, checkin, liveWeekStartMs: localWeekStartMs() });
}
