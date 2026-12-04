/**
 * lastWorkoutRow.js: the words of Today's "Last workout" row (LOC-869; the
 * approved frame's "Last workout · Yesterday" and its one row). Pure, no I/O.
 *
 * The name is the order RecentSessionCard already uses (the routine's name,
 * else the session's own, else "Session"). The day is counted in local days
 * (dayKey.js), so a session finished at 23:50 reads "Yesterday" at 00:10, never
 * "Today". The facts are minutes and sets the workout row already carries and
 * the total lifted, which is the summary's own tonnage (sessionSummaryParams,
 * the one producer Train, History and this row's door all open the summary
 * with) so the row and the summary cannot disagree; a figure that is not known
 * is left out, never guessed.
 */
import { localDayKey } from '../dayKey';
import { formatDate, joinSep } from '../displayFormat';
import { formatNumber, formatWithUnit } from '../format';

const DAY_MS = 86400000;

/**
 * @param {object|null} workout - a completed workouts row (camelCase)
 * @param {number} [now]
 * @param {{ tonnage?: number|null, setCount?: number|null, units?: string }} [lifted]
 *   - the summary's own tonnage and set count (sessionSummaryParams(...)) and
 *   the person's unit; the row's set count is the workouts row's only until
 *   they arrive
 * @returns {{ id: string, name: string, when: string, facts: string|null }|null}
 */
export function lastWorkoutRow(workout, now = Date.now(), lifted = null) {
  const startedAt = Number(workout?.startedAt);
  if (!workout?.id || !Number.isFinite(startedAt)) return null;
  const todayKey = localDayKey(now);
  const thatKey = localDayKey(startedAt);
  const days = Math.round((Date.parse(`${todayKey}T00:00:00Z`) - Date.parse(`${thatKey}T00:00:00Z`)) / DAY_MS);
  let when;
  if (days <= 0) when = 'Today';
  else if (days === 1) when = 'Yesterday';
  else if (days <= 13) when = `${days} days ago`;
  else when = formatDate(new Date(startedAt));
  const minutes = Number(workout.durationMinutes);
  const sets = Number(lifted?.setCount > 0 ? lifted.setCount : (workout.setCount ?? workout.set_count));
  const tonnage = Number(lifted?.tonnage);
  const liftedFact = Number.isFinite(tonnage) && Math.round(tonnage) > 0
    ? `${formatWithUnit(formatNumber(Math.round(tonnage)), lifted?.units === 'lbs' ? 'lbs' : 'kg')} lifted`
    : null;
  return {
    id: workout.id,
    name: workout.routineName || workout.name || 'Session',
    when,
    facts: joinSep(
      Number.isFinite(minutes) && minutes > 0 ? `${Math.round(minutes)} min` : null,
      Number.isFinite(sets) && sets > 0 ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : null,
      liftedFact,
    ) || null,
  };
}
