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
 *  - The status block is the approved "Current training status" (LOC-866, owner brief section 7): a verdict read from
 *    the saved decision, neutral under calm mode, an open ED flag, a positive screening score and a failed read.
 *  - The profile line (S8) is neutral: "Account, settings and privacy".
 */
import { format } from 'date-fns/format';
import { joinSep } from './displayFormat';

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
/**
 * The row lines under Your week, Nutrition targets and the two Safety checks, as the approved Coach frame
 * words them (`src/preview/b/coach/data.js`, tag loc742-samples): each is the app's own sentence, kept whole.
 * LOC-866 shortened them ("The limit for cutting goals", "Update your answers"); LOC-978 (render pass 2, C2)
 * restores the approved wording. Wording only: no row, screen, floor, flag or gate changes with it.
 */
export const YOUR_WEEK_ROW_SUB = "Your training, eating, weigh-ins and your coach's decision, in one place.";
export const TARGETS_ROW_SUB = 'Your daily calories, protein, carbs and fat, and why they are set where they are.';
export const GOAL_LOCK_ROW_SUB = 'Set the conservative limit for cutting goals.';
export const WELLBEING_ROW_SUB = 'Update the questions behind your safety checks.';
export const REVIEW_BUTTON_LABEL = 'View coaching review';
/**
 * The name of the list of every weekly decision, on the decision's "Plan ahead" row and as the title of the screen that row
 * opens (approved decision frame and `HELD.title`, tag loc742-samples). One constant, so the row and its screen cannot
 * drift apart. The Coach home's own row to the same screen stays "Past decisions", as the approved Coach frame words it.
 */
export const COACHING_HISTORY_TITLE = 'Coaching history';
/**
 * The approved status block (Approved-Coach.png, `Home.js`): the overline names what the block is, the
 * subject is the verdict, the sub line names the review it came from. One heading, never "Coaching review"
 * followed by "Latest weekly review" (owner brief section 7, F-069).
 */
export const STATUS_EYEBROW = 'Current training status';
export const STATUS_ON_TRACK = 'Training on track';
export const STATUS_RECOVERY_WEEK = 'Recovery week suggested';
export const STATUS_LIGHTER = 'Lighter training suggested';
/** Calm mode, an open ED flag, a positive screening score and a failed or unsettled read draw no verdict. */
export const STATUS_EYEBROW_NEUTRAL = 'Coaching';
export const STATUS_TITLE = 'Latest weekly review';
export const STATUS_NONE_TITLE = 'No weekly review yet';
export const STATUS_NONE_SUB = 'Your first one follows your first check-in.';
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
 * The date a weekly review is dated, "16 Nov": the day it was made (the stored row's `created_at`, surfaced by
 * the coach-output readers as `createdAt`), capped at today so a clock set back cannot date it in the future.
 * The approved Coach status shows one date after "Latest weekly review" (`STATUS.sub` with
 * `LAST_REVIEW_TEXT`, tag loc742-samples), the day after the reviewed week closed, never a range. A local
 * day, so a clock change cannot move it. Null when the decision carries no usable time: it is never
 * approximated from the week it covers.
 * @param {number|null|undefined} createdAtMs when the review was first saved, epoch ms
 * @param {number} [now] epoch ms, injectable for tests
 */
export function reviewDateLabel(createdAtMs, now = Date.now()) {
  const made = Number(createdAtMs);
  if (!Number.isFinite(made) || made <= 0) return null;
  try {
    return format(new Date(Math.min(made, now)), 'd MMM');
  } catch (_) {
    return null;
  }
}

/**
 * What the saved decision says about training, in words: a recovery week, a lighter week, or on track.
 * Read from the decision's own saved fields (`deloadSuggested`, `adjustments.training.signal`), never
 * recomputed. Null when there is nothing to read or when the verdict must stay neutral.
 * @param {object|null} decision
 * @returns {'recovery_week'|'lighter'|'on_track'|null}
 */
export function trainingVerdict(decision) {
  if (!decision || typeof decision !== 'object') return null;
  const held = Array.isArray(decision.heldDecisions) ? decision.heldDecisions : [];
  if (held.some((h) => h?.type === 'ed_pattern_lockout')) return null;
  if (decision.deloadSuggested) return 'recovery_week';
  if (decision.adjustments?.training?.signal === 'reduce') return 'lighter';
  return 'on_track';
}

const VERDICT_TITLE = {
  recovery_week: STATUS_RECOVERY_WEEK,
  lighter: STATUS_LIGHTER,
  on_track: STATUS_ON_TRACK,
};

/**
 * The status block under the header: the approved "Current training status" with its verdict and the
 * week of the review it comes from, and the button that opens that review. `suppressed` is the same
 * verdict the check-in line uses (calm mode, an open ED flag, a positive screening score, a failed or
 * unsettled read): then the block states no judgement about training and says only which review is
 * the latest, as it did before.
 * @param {{ weekStart?: number, createdAt?: number }|null} decision this week's or the latest earlier decision (createdAt: when it was made)
 * @param {{ suppressed?: boolean, now?: number }} [opts] defaults to suppressed so nothing is judged until the state is known
 */
export function buildCoachHomeCopy(decision, { suppressed = true, now = Date.now() } = {}) {
  const date = reviewDateLabel(decision?.createdAt, now);
  if (!decision) {
    return { eyebrow: STATUS_EYEBROW_NEUTRAL, title: STATUS_NONE_TITLE, sub: STATUS_NONE_SUB, action: REVIEW_BUTTON_LABEL };
  }
  const verdict = suppressed ? null : trainingVerdict(decision);
  if (!verdict) {
    return { eyebrow: STATUS_EYEBROW_NEUTRAL, title: STATUS_TITLE, sub: date, action: REVIEW_BUTTON_LABEL };
  }
  return {
    eyebrow: STATUS_EYEBROW,
    title: VERDICT_TITLE[verdict],
    sub: date ? joinSep(STATUS_TITLE, date) : STATUS_TITLE,
    action: REVIEW_BUTTON_LABEL,
  };
}

/**
 * The line under "This week's decision": whether the plan changed (F-069). Read from the saved decision;
 * empty when suppressed, because a calorie change is weight-adjacent and the state is not known to be clear.
 * @param {object|null} decision
 * @param {{ suppressed?: boolean }} [opts]
 * @returns {string|null}
 */
export function decisionVerdictLine(decision, { suppressed = true } = {}) {
  if (!decision || suppressed) return null;
  const calories = Number(decision.adjustments?.calories?.change) !== 0 && decision.adjustments?.calories != null;
  const training = Number(decision.volumeSignal) > 0 || Number(decision.volumeSignal) < 0 || !!decision.deloadSuggested;
  if (calories && training) return 'Calories and training adjusted';
  if (calories) return 'Calories adjusted';
  if (training) return 'Training adjusted';
  return 'No changes this week';
}

/**
 * The check-in row's status once a person is past their first check-in and this week's is not open yet:
 * the real due day ("Due in 5 days", "Due tomorrow", "Due today"). Day count only, so it reads the same
 * under calm mode and an open flag. Null when the due date is unknown.
 * @param {Date|null} dueDate the next check-in day
 * @param {number} [now] epoch ms, injectable for tests
 */
export function checkinDueLine(dueDate, now = Date.now()) {
  if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime())) return null;
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const days = Math.round((dueDate.getTime() - midnight.getTime()) / DAY_MS);
  if (days <= 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

/** @param {boolean} isCurrentWeek */
export function reviewDecisionLabel(isCurrentWeek) {
  return isCurrentWeek ? REVIEW_DECISION_THIS_WEEK : REVIEW_DECISION_EARLIER;
}
