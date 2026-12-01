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
 * Where the Progress and Community rows go: a tab and the root screen of that
 * tab, as `navigateCrossTab(navigation, tab, screen)` takes them. Naming the
 * screen makes the helper pop the destination tab to its root first, so a row
 * never lands on a stale screen from an earlier visit.
 *
 * These are the one place the Coach home names the shell's routes. Step 3's
 * five-tab shell (LOC-808, `shellTabs.js`) calls the Progress tab
 * `ProgressTab` with root screen `Progress`, and Community `CommunityTab` with
 * root screen `Community`. This step is built on the LOC-807 base, where the
 * Progress tab does not exist, and the old guard `coachStackBatch4.test.js`
 * forbids that tab's name in code until Step 3 rewrites it, so the tab entry
 * below is the one line the combine of Steps 3 and 8 sets to Step 3's name.
 * The press tests in YouScreen.redesign.test.js read these constants, so they
 * pass with either value and fail if a row stops opening its target.
 */
export const PROGRESS_TAB_ROUTE = 'ProgressTab';
export const PROGRESS_TARGET = Object.freeze({ tab: PROGRESS_TAB_ROUTE, screen: 'Progress' });
export const COMMUNITY_TARGET = Object.freeze({ tab: 'CommunityTab', screen: 'Community' });
export const PROGRESS_ROW_OPEN = 'Training, body, photos and recovery';
export const PROGRESS_ROW_QUIET = 'Training and recovery';
export const PROFILE_ROW_LABEL = 'Your profile';
export const PROFILE_ROW_SUB = 'Account, settings and privacy';
export const REVIEW_BUTTON_LABEL = 'View coaching review';
export const STATUS_EYEBROW = 'Coaching review';
export const STATUS_TITLE = 'Latest weekly review';
/** The review's row to the decision: the Coach home card's own title for this week, a neutral one for a completed earlier week. */
export const REVIEW_DECISION_THIS_WEEK = "This week's decision \u00B7 See why";
export const REVIEW_DECISION_EARLIER = 'Coaching decision \u00B7 See why';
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

/** @param {boolean} isCurrentWeek */
export function reviewDecisionLabel(isCurrentWeek) {
  return isCurrentWeek ? REVIEW_DECISION_THIS_WEEK : REVIEW_DECISION_EARLIER;
}
