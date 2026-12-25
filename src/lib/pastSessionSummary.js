/**
 * pastSessionSummary: the words and rows the workout summary draws for a
 * session, shared by the fresh finish and the read-only past session
 * (LOC-868, F-226, F-227).
 *
 * The summary used to work a past workout's records and its 4-week comparison
 * out and then use them only for the share image. Now they are drawn on the
 * screen, from the same lists, so this module is the one place that writes:
 *   - a record row ("Bench press / New best: 34 kg × 8");
 *   - the 4-week comparison line ("+12% vs your 4-week average");
 *   - the past session's title (its name, never "Workout complete") and date.
 *
 * Pure: no I/O, no store. The calm-mode and open-flag withhold is the
 * screen's (the comparison is drawn only once that read has settled and found
 * nothing to withhold for); nothing here reads it.
 */
import { kgByReps } from './format';
import { formatDate, MINUS } from './displayFormat';
import { shareCardTitle } from './sessionShareData';
import { workoutDayMs } from './workoutDate';

/**
 * The detail line of a record row: "New best: 34 kg × 8". A most-reps record
 * says what it is ("Most reps: 34 kg × 9") and an assistance record keeps its
 * word, so a row never calls a rep record a heavier lift.
 * @param {object} pr  a record ({ type, weight, reps })
 * @param {string} units
 * @returns {string}
 */
export function recordDetailText(pr, units = 'kg') {
  if (!pr) return '';
  const u = units === 'lbs' ? 'lbs' : 'kg';
  const assisted = pr.type === 'least_assistance';
  const set = kgByReps(pr.weight, pr.reps, { units: u, assisted });
  if (!set) return pr.label || '';
  if (pr.type === 'most_reps_at_weight') return `Most reps: ${set}`;
  return `New best: ${set}`;
}

/**
 * One row per record, one per exercise (the list is already collapsed to one
 * record per lift by bestPRPerExercise). A record with no exercise id still
 * draws but cannot open the exercise.
 * @param {Array<object>} prs
 * @param {string} units
 * @returns {Array<{ key: string, exerciseId: string|null, name: string, detail: string }>}
 */
export function personalBestRows(prs, units = 'kg') {
  return (Array.isArray(prs) ? prs : []).filter(Boolean).map((pr, i) => ({
    key: `${pr.exerciseId ?? 'pr'}-${i}`,
    exerciseId: pr.exerciseId ?? null,
    name: pr.exerciseName || pr.exercise || 'Exercise',
    detail: recordDetailText(pr, units),
  }));
}

/** 1st, 2nd, 3rd, 4th, 11th, 22nd. */
const ordinal = (n) => {
  const v = Math.abs(Math.round(Number(n)));
  const last2 = v % 100;
  if (last2 >= 11 && last2 <= 13) return `${v}th`;
  return `${v}${({ 1: 'st', 2: 'nd', 3: 'rd' })[v % 10] || 'th'}`;
};

/**
 * The comparison line's words for a compareWithPriorSessions verdict, or null
 * when there is nothing true to say. `past` is a session opened from History:
 * with no earlier session of the routine there is no comparison to draw, and
 * the live finish's forward-looking "First time on this session" line is
 * never said about the past.
 *
 * @param {object|null} comparison
 * @param {{ past?: boolean, calmSuppressed?: boolean }} [opts]
 *   `calmSuppressed` withholds the 'first' verdict, as the fresh summary does
 *   under calm mode or an open flag; the screen withholds every other verdict
 *   by not calling this at all.
 * @returns {{ verdict: string, headline: string, sub: string, icon: string }|null}
 */
export function comparisonCopy(comparison, { past = false, calmSuppressed = false } = {}) {
  if (!comparison) return null;
  const { verdict, pct, position, total, priorCount } = comparison;
  if (verdict === 'first') {
    if (past || calmSuppressed) return null;
    return {
      verdict,
      icon: 'analytics-outline',
      headline: 'First time on this workout',
      sub: 'Every set is saved. Next time, these numbers show as Last workout while you lift.',
    };
  }
  if (!(priorCount > 0)) return null;
  if (verdict === 'best') {
    return {
      verdict,
      icon: 'trophy-outline',
      headline: 'Strongest workout in 4 weeks',
      sub: `The most weight you lifted across your ${total} workouts on this routine.`,
    };
  }
  const signed = `${pct < 0 ? MINUS : '+'}${Math.abs(pct)}%`;
  if (verdict === 'up') {
    return {
      verdict,
      icon: 'trending-up-outline',
      headline: `${signed} vs your 4-week average`,
      // B6 (usability round one, 2026-12-20): the rank is by total weight lifted among this workout's sessions in the last
      // 4 weeks (sessionShareData.compareWithPriorSessions), so it is said that way. The numbers are unchanged.
      sub: `${ordinal(position)} most weight lifted of your ${total} workouts of this workout in the last 4 weeks.`,
    };
  }
  if (verdict === 'down') {
    return {
      verdict,
      icon: 'trending-down-outline',
      headline: `${signed} vs your 4-week average`,
      sub: 'Workouts vary with recovery, sleep and stress. The 4-week trend tells you more than any single workout.',
    };
  }
  return {
    verdict,
    icon: 'analytics-outline',
    headline: priorCount === 1 ? 'On pace with your last workout' : `On pace with your last ${priorCount} workouts`,
    sub: 'Within about 10% of your 4-week average. Consistency is the goal.',
  };
}

/**
 * A past session's title: its own name (the routine's), else the time of day
 * it was trained ("Morning workout"). Never "Workout complete", which says a
 * workout was just finished.
 * @param {string|null} routineName
 * @param {number|string|null} startedAt
 * @returns {string}
 */
export function pastSessionTitle(routineName, startedAt) {
  const title = shareCardTitle(routineName, startedAt);
  return title === 'Workout complete' ? 'Workout' : title;
}

/**
 * The day a session was trained, as the app writes a date ("3 Dec 2026"), from
 * the day the workout is attributed to (ended, else started).
 * @param {{ startedAt?: number|string|null, endedAt?: number|string|null }} w
 * @returns {string}
 */
/**
 * The line that says who would see a workout the person posts themselves, from
 * their profile's sharing audience, by the compose screen's own default: only
 * an adult's "everyone" is everyone, anything else starts at followers.
 */
export function postAudienceLine({ audience = null, isMinor = false } = {}) {
  return !isMinor && audience === 'everyone'
    ? 'If you share this workout to Community, everyone on Community can see it.'
    : 'If you share this workout to Community, people who follow you can see it.';
}

export function sessionDateText({ startedAt = null, endedAt = null } = {}) {
  const ms = workoutDayMs({ startedAt, endedAt });
  const d = new Date(Number.isFinite(Number(ms)) ? Number(ms) : Date.now());
  return formatDate(d, 'short-year');
}
