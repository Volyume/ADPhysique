/**
 * The calendar week's finished-workout count: the no-plan figure weeklyWorkoutCount takes (LOC-1163).
 */
import { getWeeklySessionStats } from '../database';
import { localWeekStartMs } from '../dayKey';
import { logError } from '../errorLog';

/**
 * The calendar week's finished-workout count (Monday-anchored, one-set evidence test), the no-plan figure.
 * A failed read is logged and reads as 0 rather than throwing into the screen.
 * @param {string} userId
 * @param {number} [now]
 * @returns {Promise<number>}
 */
export async function readCalendarWeekWorkouts(userId, now = Date.now()) {
  try {
    const stats = await getWeeklySessionStats(userId, localWeekStartMs(now));
    return Number(stats?.finishedWorkouts ?? stats?.finished ?? stats?.completed) || 0;
  } catch (e) {
    logError('weeklyWorkoutCount.readCalendarWeekWorkouts', e, { userId });
    return 0;
  }
}
