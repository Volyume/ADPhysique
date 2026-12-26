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
import { executionSummary, SESSION_STATE } from '../blockProgression';
import { localWeekStartMs, localWeekEndMs } from '../dayKey';

/** What "N of M" counts: sessions of the current plan week (programmePosition). */
// Design round 2 (2026-12-19, W-001): "Workouts done" wrapped to three lines in a half-width stat at 360; the figure
// ("1 of 4") already says how many are done, so the label is the noun.
export const PLAN_WORKOUTS_LABEL = 'Workouts';
/** Without a plan (or once the block is finished) the figure is the calendar week's count, and says so. */
export const WEEK_WORKOUTS_LABEL = 'Workouts this week';

/**
 * This calendar week's workouts that the plan week's count does not hold, from the position's own ledger
 * (`blockWorkouts`): `earlier` counted towards an earlier plan week, `extra` are repeats, blank workouts and
 * routines outside the plan. `counted` is the ids the count holds; `ledger` every dated row.
 * @param {object|null} position
 * @param {number} [now]
 */
export function weekLedger(position, now = Date.now()) {
  const ledger = (Array.isArray(position?.blockWorkouts) ? position.blockWorkouts : [])
    .filter((x) => Number.isFinite(x?.startedAt));
  const start = localWeekStartMs(now);
  const end = localWeekEndMs(start);
  const counted = new Set((Array.isArray(position?.sessions) ? position.sessions : [])
    .filter((x) => x?.workoutId && (x.state === SESSION_STATE.COMPLETED || x.state === SESSION_STATE.ENDED_EARLY))
    .map((x) => x.workoutId));
  const active = Number(position?.activeWeekIndex);
  const thisWeek = ledger.filter((x) => x.startedAt >= start && x.startedAt < end).sort((a, b) => a.startedAt - b.startedAt);
  const earlier = thisWeek.filter((x) => !counted.has(x.id) && Number.isFinite(active) && x.weekIndex != null && x.weekIndex < active);
  const extra = thisWeek.filter((x) => !counted.has(x.id) && !earlier.includes(x));
  return { ledger, counted, start, earlier, extra };
}

/**
 * @param {{ position?: {sessions?: Array<object>}|null, finished?: boolean, calendarCount?: number|null }} [input]
 *   position: resolveProgrammePosition's result; finished: the block awaits the athlete's decision;
 *   calendarCount: the calendar week's finished workouts (readCalendarWeekWorkouts), used when no plan week is live.
 *   With a live plan week `done` counts planned sessions only; `extra` is this week's other workouts, said beside it.
 * @returns {{ done: number, of: number|null, hasPlan: boolean, value: string, label: string, ring: [number, number]|null }}
 */
export function weeklyWorkoutCount({ position = null, finished = false, calendarCount = 0, now = Date.now() } = {}) {
  const sessions = Array.isArray(position?.sessions) ? position.sessions : [];
  if (sessions.length > 0 && !finished) {
    const done = executionSummary(sessions).finished;
    const of = sessions.length;
    const extra = weekLedger(position, now).extra.length;
    // Short enough for a half-width stat: "3 of 3" over "Plus 1 extra".
    const label = extra > 0 ? `Plus ${extra} extra` : PLAN_WORKOUTS_LABEL;
    return { done, of, extra, hasPlan: true, value: `${done} of ${of}`, label, ring: [done, of] };
  }
  const done = Number(calendarCount) || 0;
  return { done, of: null, extra: 0, hasPlan: false, value: String(done), label: WEEK_WORKOUTS_LABEL, ring: null };
}
