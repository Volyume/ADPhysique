/**
 * trainingAsDrawn: what the decision screen's training card says and offers, worked out from the inputs that screen uses,
 * so the Coach tab's one line says the same before the screen is ever opened. Pure: the reads are in
 * readTrainingAsDrawn.js. CoachOutputScreen takes its own facts from here too, so the two cannot drift.
 */
import { isApplied, isDeclined } from '../coachApply';
import { offeredChangeKeys, trainingOffersApply } from './applyAll';

/** The training row for a decision beside the block's recovery week, on every surface (founder ruling, 26 Dec 2026). */
export const RECOVERY_WEEK_ROW = Object.freeze({
  next: 'Next week is your recovery week',
  now: 'This is your recovery week',
});
/** The same decision after "Keep building", until it is opened and made again. */
export const BUILD_WEEK_NEXT = 'Next week is a build week';
export const isRecoveryWeekRow = (line) => Object.values(RECOVERY_WEEK_ROW).includes(line);

/**
 * Is this decision told as the recovery week's, and which: 'next', 'now' or null. A suggested recovery week and a pull
 * back speak for themselves.
 */
export function recoveryWeekStory(output) {
  if (!output || output.deloadSuggested || Number(output.volumeSignal) < 0) return null;
  return RECOVERY_WEEK_ROW[output.recoveryWeek] ? output.recoveryWeek : null;
}

/**
 * The training card's row for added sets, on every plan: the check-in card's own words (checkinPlacement.describeCheckin).
 * A muscle at its limit gets none (coachApply.computeVolumeApply), so it never says "each muscle group".
 */
export function addedSetsLine(count) {
  return `Next week: ${moreSetsWords(count)}`;
}

/** The same words with no week named, for a list of past decisions; a null count (none saved) names no number. */
export function moreSetsWords(count) {
  if (count === 1) return '1 more set for each muscle that can take it';
  return `${count == null ? 'More' : `${count} more`} sets for each muscle that can take them`;
}

/**
 * Where the plan stands, from getCurrentMesocycleWeek's week and getNextMesocycleWeek's raw row (null when there is none).
 * Those two are the dates' weeks: the week a change of sets is written to, and whether sets may be added to it. `recovery`
 * is what is said, 'next', 'now' or null, from the one reading of the person's week (`at`, blockWeek.readBlockWeek).
 */
export function trainingWeekFacts(cur, next, at = null) {
  const nextWeekIsDeload = next?.is_deload === 1;
  const currentWeekIsDeload = !!cur?.isDeload && !cur?.awaitingDecision;
  return {
    nextTrainingWeekId: next?.id ?? null,
    nextWeekIsDeload,
    currentWeekIsDeload,
    recovery: at ? at.recovery : currentWeekIsDeload ? 'now' : nextWeekIsDeload ? 'next' : null,
  };
}

/** Does the training card draw an Apply for this decision now? `checkin` is the check-in card, or null. */
export function trainingOffer(output, { checkin = null, nextTrainingWeekId = null, nextWeekIsDeload = false } = {}) {
  return trainingOffersApply({
    checkin: !isApplied(output, 'training') && !output?.deloadSuggested ? checkin : null,
    canApply: !!nextTrainingWeekId,
    signal: output?.volumeSignal ?? 0,
    applied: isApplied(output, 'training'),
    upwardBlocked: (output?.volumeSignal ?? 0) > 0 && nextWeekIsDeload,
    declined: isDeclined(output, 'training'),
  });
}

/**
 * The training half of a decision as its screen draws it, for coachHomeCopy.decisionAsDrawn.
 *
 * Manual mode takes the Apply off a change, not the change off the screen, so the question asked for it is the one a
 * confirm-first mode asks.
 *
 * @returns {{ offered: string[], line: string|null, recoveryWeek: boolean, nothingToDo: boolean }|null}
 *   offered: ['training'] when the card stands behind a change; line: the card's row in its own words, or null where the
 *   caller words the saved count; recoveryWeek: the week ahead, or this one, is a recovery week; nothingToDo: a pull back that
 *   has nothing to take off
 */
export function trainingAsDrawn(output, {
  autonomy, checkin = null, nextTrainingWeekId = null, nextWeekIsDeload = false, currentWeekIsDeload = false, liveWeekStartMs,
  recovery = currentWeekIsDeload ? 'now' : nextWeekIsDeload ? 'next' : null,
} = {}) {
  if (!output || output.deloadSuggested) return null;
  const applied = isApplied(output, 'training');
  const card = applied ? null : checkin;
  const signal = output.volumeSignal ?? 0;
  const offered = offeredChangeKeys(output, {
    autonomy: autonomy === 'manual' ? 'collaborative' : autonomy,
    nextTrainingWeekId, nextWeekIsDeload, liveWeekStartMs,
    offers: { training: trainingOffer(output, { checkin, nextTrainingWeekId, nextWeekIsDeload }), calories: false, dietBreak: false },
  }).filter((key) => key === 'training');
  const story = recoveryWeekStory(output);
  // An earlier week's decision is told as it was made; this week's follows the plan as it stands now.
  const past = Number(output.weekStart) < liveWeekStartMs;
  const recoveryWeek = (story && past)
    || ((!!story || (!applied && !card && (signal > 0 || (signal === 0 && !past)))) && !!recovery);
  let line = null;
  if (recoveryWeek) line = RECOVERY_WEEK_ROW[story && past ? story : recovery];
  else if (story === 'next') line = BUILD_WEEK_NEXT;
  else if (applied) line = output.appliedAdjustments?.training?.checkinHeading ?? null;
  else if (card && (signal !== 0 || card.showApply)) line = card.heading || null;
  return { offered, line, recoveryWeek: !!recoveryWeek, nothingToDo: !!card && signal < 0 && !card.showApply };
}
