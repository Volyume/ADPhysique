/**
 * coachingPauseState.js: the async read behind "Pause coaching" (lane F6, N-027).
 *
 * Reads the two things the weekly run alone would act on (an open ED-pattern flag, and a rapid-loss weight
 * trend) so the pause can stand down when either is live. See coachingPause.js for why. Read-only: it raises,
 * clears and changes nothing, and it fails toward coaching (a read that throws returns the 'read_failed'
 * sentinel, which stands the pause down).
 *
 * The trend is computeWeeklyTrendPct from weeklyCoach.js (imported, not edited), the exact function the ED
 * detector's rapid-loss signal reads, against the same -1.5 %/week threshold.
 */
import { getOpenEdPatternFlag, getMorningWeights } from './database';
import { computeWeeklyTrendPct } from './weeklyCoach';
import { resolveCoachingPause } from './coachingPause';

/** @returns {Promise<{edFlag: any, weeklyTrendPct: number|null|string}>} */
export async function readCoachingPauseSafety(userId, { nowMs = Date.now() } = {}) {
  if (!userId) return { edFlag: 'read_failed', weeklyTrendPct: 'read_failed' };
  const [edFlag, weeklyTrendPct] = await Promise.all([
    getOpenEdPatternFlag(userId).catch(() => 'read_failed'),
    getMorningWeights(userId, 90)
      .then((weights) => computeWeeklyTrendPct(weights, null, nowMs))
      .catch(() => 'read_failed'),
  ]);
  return { edFlag, weeklyTrendPct };
}

/**
 * Is the pause in effect right now, for a non-React caller (the reminder scheduler)? Cheap when the field is
 * unset (no reads). Any failure answers false: coaching reminders are never withheld on a state we could not read.
 */
export async function isCoachingPausedNow(profile, userId, opts = {}) {
  try {
    const first = resolveCoachingPause(profile, null);
    if (!first.flagged) return false;
    return resolveCoachingPause(profile, await readCoachingPauseSafety(userId, opts), opts.nowMs ?? Date.now()).paused;
  } catch (_) {
    return false;
  }
}
