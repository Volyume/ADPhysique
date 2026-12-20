/**
 * openWorkout: the plain-words facts about a workout that was left open
 * (usability round one, B1). Today names it, says when it started and how many
 * sets are in it, and the "start another" refusal names it too. Pure helpers:
 * nothing here decides anything about training, they only word what the
 * session snapshot already holds.
 */
import { shareSessionName } from './sessionShareData';
import { slotAllSets } from './workoutHelpers';

/** The logger's own "Resume workout?" check (ActiveWorkoutScreen) fires after this long without activity. */
export const STALE_OPEN_WORKOUT_MS = 4 * 60 * 60 * 1000;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n) => String(n).padStart(2, '0');

/** The workout's name as the logger titles it: the routine's name, else its first exercises, else "Workout". */
export function openWorkoutTitle({ routineName, exerciseNames } = {}) {
  if (typeof routineName === 'string' && routineName.trim()) return routineName.trim();
  const names = Array.isArray(exerciseNames) ? exerciseNames.filter(Boolean) : [];
  return names.length ? shareSessionName(null, names) : 'Workout';
}

/** The exercise names of the open session, in order (what the logger falls back to when no routine name resolves). */
export function exerciseNamesOf(workoutExercises) {
  return (Array.isArray(workoutExercises) ? workoutExercises : [])
    .map((e) => e?.exercise?.name)
    .filter(Boolean);
}

/** Sets logged so far in the open session (swapped-out sets included, as the logger counts them). */
export function countLoggedSets(workoutExercises) {
  return (Array.isArray(workoutExercises) ? workoutExercises : [])
    .reduce((sum, e) => sum + slotAllSets(e).length, 0);
}

/** "12 sets logged", "1 set logged", or a plain "No sets logged yet". */
export function setsLoggedLine(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return 'No sets logged yet';
  return `${n} ${n === 1 ? 'set' : 'sets'} logged`;
}

/** "Started today at 18:40", "Started yesterday at 18:40", else "Started on Tue 8 Dec". Local time. Null when unknown. */
export function startedLine(startMs, nowMs = Date.now()) {
  if (!Number.isFinite(startMs) || startMs <= 0) return null;
  const start = new Date(startMs);
  const now = new Date(nowMs);
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((dayStart(now) - dayStart(start)) / 86400000);
  const time = `${pad2(start.getHours())}:${pad2(start.getMinutes())}`;
  if (diffDays === 0) return `Started today at ${time}`;
  if (diffDays === 1) return `Started yesterday at ${time}`;
  return `Started on ${DAYS[start.getDay()]} ${start.getDate()} ${MONTHS[start.getMonth()]}`;
}

/** True when the open session has had no activity for more than four hours (the logger's own threshold). */
export function isStaleOpenWorkout(lastActivityAt, nowMs = Date.now()) {
  return Number.isFinite(lastActivityAt) && lastActivityAt > 0 && nowMs - lastActivityAt > STALE_OPEN_WORKOUT_MS;
}

// The routine's name is not on the workout row, so Today resolves it once and remembers it here; the start-another
// refusal reads it back synchronously. Memory only: a miss falls back to the exercise names.
const nameByRoutine = new Map();
export function rememberOpenWorkoutName(routineId, name) {
  if (routineId && typeof name === 'string' && name.trim()) nameByRoutine.set(routineId, name.trim());
}
export function rememberedOpenWorkoutName(routineId) {
  return (routineId && nameByRoutine.get(routineId)) || null;
}
