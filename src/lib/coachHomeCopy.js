/**
 * coachHomeCopy.js: the words and small decisions of the redesigned Coach home
 * (LOC-742 Step 8; approved frames `coach-*`, tag loc742-samples). Pure, no
 * I/O, no engine. Display only: nothing here changes what is read, stored or
 * withheld.
 *
 *  - Progress is its own tab, so Coach holds ONE row that opens it and none of
 *    its figures (review item 26). The row names only what the Progress tab
 *    shows. The Body figure and the Progress photos row are withheld there
 *    under calm mode and an open ED flag (components/coach/CoachProgress.js,
 *    `pillarFigure`, `useVisualPillar`), under a positive screening score
 *    (YouScreen's own `edSuppressed`), and while the state is unknown. Coach
 *    cannot say "body" or "photos" in any of those states, so it fails closed:
 *    the quiet line is drawn unless the state is known and clear.
 *  - The Injuries and limitations line (S7) exists only when one is recorded.
 *  - The profile line (S8) is neutral: "Account, settings and privacy".
 */
import { format } from 'date-fns/format';
import { DASH } from './displayFormat';

export const PROGRESS_ROW_LABEL = 'Progress';
/**
 * The route name the Progress row opens: the Progress tab of the five-tab shell
 * (plan Step 3, the same word the approved frames navigate to). The shell does
 * not exist at this step, so the name is written once, here, and the shell step
 * edits this one line if it names its tab differently. The old guard
 * `coachStackBatch4.test.js` pins that no code names the retired
 * "ProgressTab" route before Step 3 rewrites it, so this is deliberately not
 * that word.
 */
export const PROGRESS_TAB_ROUTE = 'Progress';
export const PROGRESS_ROW_OPEN = 'Training, body, photos and recovery';
export const PROGRESS_ROW_QUIET = 'Training and recovery';
export const PROFILE_ROW_LABEL = 'Your profile';
export const PROFILE_ROW_SUB = 'Account, settings and privacy';
export const REVIEW_BUTTON_LABEL = 'View coaching review';
export const STATUS_EYEBROW = 'Coaching review';
export const STATUS_TITLE = 'Latest weekly review';
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The Progress row's line. `known` is true once the read that decides it has
 * settled; `suppressed` is the same verdict the check-in line uses (calm mode,
 * an open ED flag, a positive screening score, a failed read).
 * @param {{ known: boolean, suppressed: boolean }} state
 */
export function progressRowDetail({ known, suppressed }) {
  return known && !suppressed ? PROGRESS_ROW_OPEN : PROGRESS_ROW_QUIET;
}

/** "1 limitation applied", "3 limitations applied"; null when none is recorded or the read failed. */
export function limitationsLine(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n < 1) return null;
  return `${n} ${n === 1 ? 'limitation' : 'limitations'} applied`;
}

/**
 * The week the latest decision covers, "17 Nov – 23 Nov" (the Monday it starts
 * on and the Sunday it ends on, local days). Null when there is no usable week.
 * @param {number|null|undefined} weekStartMs
 */
export function reviewWeekRange(weekStartMs) {
  const start = Number(weekStartMs);
  if (!Number.isFinite(start) || start <= 0) return null;
  try {
    return `${format(new Date(start), 'd MMM')} ${DASH} ${format(new Date(start + 6 * DAY_MS), 'd MMM')}`;
  } catch (_) {
    return null;
  }
}

/**
 * The status block under the header: a plain line about the latest weekly
 * review and the button that opens it. It states no verdict about the person's
 * training (no "on track"): the review itself says what it found.
 * @param {{ weekStart?: number }|null} decision this week's or the latest earlier decision
 */
export function buildCoachHomeCopy(decision) {
  return {
    eyebrow: STATUS_EYEBROW,
    title: STATUS_TITLE,
    sub: reviewWeekRange(decision?.weekStart),
    action: REVIEW_BUTTON_LABEL,
  };
}
