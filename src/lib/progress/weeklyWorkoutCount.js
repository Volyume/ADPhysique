/**
 * The one weekly workout count (LOC-1160 / LOC-1163; owner rows R158, R200, R202).
 *
 * Today ("Your week") and Progress ("Training this week") both drew "1 of 4 workouts" from two separate
 * formulas, so they could drift. This is the single producer both read:
 *   - with a live plan week: the sessions the lifter finished (completed or ended early, executionSummary's
 *     `finished`) over the plan week's required sessions, "<done> of <N>";
 *   - with no plan, or once the block is over and awaits a decision: the calendar week's finished-workout
 *     count (getWeeklySessionStats), with no "of N".
 * Pure; the calendar figure's one local read is calendarWeekWorkouts.js.
 */
import { executionSummary } from '../blockProgression';

/** What "N of M" counts: sessions of the current plan week (programmePosition). */
// Design round 2 (2026-12-19, W-001): "Workouts done" wrapped to three lines in a half-width stat at 360; the figure
// ("1 of 4") already says how many are done, so the label is the noun.
export const PLAN_WORKOUTS_LABEL = 'Workouts';
/** Without a plan (or once the block is finished) the figure is the calendar week's count, and says so. */
export const WEEK_WORKOUTS_LABEL = 'Workouts this week';

/**
 * @param {{ position?: {sessions?: Array<object>}|null, finished?: boolean, calendarCount?: number|null }} [input]
 *   position: resolveProgrammePosition's result; finished: the block awaits the athlete's decision;
 *   calendarCount: the calendar week's finished workouts (readCalendarWeekWorkouts), used when no plan week is live.
 * @returns {{ done: number, of: number|null, hasPlan: boolean, value: string, label: string, ring: [number, number]|null }}
 */
export function weeklyWorkoutCount({ position = null, finished = false, calendarCount = 0 } = {}) {
  const sessions = Array.isArray(position?.sessions) ? position.sessions : [];
  if (sessions.length > 0 && !finished) {
    const done = executionSummary(sessions).finished;
    const of = sessions.length;
    return { done, of, hasPlan: true, value: `${done} of ${of}`, label: PLAN_WORKOUTS_LABEL, ring: [done, of] };
  }
  const done = Number(calendarCount) || 0;
  return { done, of: null, hasPlan: false, value: String(done), label: WEEK_WORKOUTS_LABEL, ring: null };
}
