/**
 * coachHomeCopy.js: the words and small decisions of the redesigned Coach home
 * (LOC-742 Step 8; approved frames `coach-*`, tag loc742-samples). Pure, no
 * I/O, no engine. Display only: nothing here changes what is read, stored or
 * withheld.
 *
 *  - Progress is its own tab, so Coach holds no row and none of its figures
 *    (owner brief section 7: remove the redundant Progress shortcut).
 *  - The Injuries and limitations line (S7) exists only when one is recorded.
 *  - The status block is the approved "Current training status" (LOC-866, owner brief section 7): a verdict read from
 *    the saved decision, neutral under calm mode, an open ED flag, a positive screening score and a failed read.
 *  - The profile line (S8) is neutral: "Account, settings and privacy".
 */
import { format } from 'date-fns/format';
import { joinSep, plural } from './displayFormat';
import { decisionChangeState } from './coachOutput/applyAll';
import { addedSetsLine, recoveryWeekStory, RECOVERY_WEEK_ROW } from './coachOutput/trainingAsDrawn';
import { formatEnergy, energyUnitLabel } from './format';
import { formatUnlockDate } from './coachLedger';

/**
 * Where the Community row goes: a tab and the root screen of that
 * tab, as `navigateCrossTab(navigation, tab, screen)` takes them. Naming the
 * screen makes the helper pop the destination tab to its root first, so a row
 * never lands on a stale screen from an earlier visit.
 *
 * Step 3's five-tab shell (`shellTabs.js`) calls the Community tab `CommunityTab` with root screen `Community`.
 * The press test in YouScreen.redesign.test.js reads this constant, so it fails if the row stops opening its target.
 */
export const COMMUNITY_TARGET = Object.freeze({ tab: 'CommunityTab', screen: 'Community' });
export const PROFILE_ROW_LABEL = 'Settings';
export const PROFILE_ROW_SUB = 'Account, settings and privacy';
/**
 * The row lines under Your week, Nutrition targets and the two Safety checks. Owner brief section 7 asks for the
 * unnecessarily verbose descriptions to be reduced, so each is one short line naming only what the row holds
 * (LOC-1118; LOC-866 had them short, LOC-978 had put the long frame sentences back). Wording only: no row,
 * screen, floor, flag or gate changes with it.
 */
export const YOUR_WEEK_ROW_SUB = 'Training, eating and weigh-ins in one place.';
export const TARGETS_ROW_SUB = 'Calories, protein, carbs and fat.';
// Re-worded 2026-12-20: usability round one (F3-10, N-040), what it does for the person, from the screen it opens
// ("your coach holds the calorie target so the cut doesn't get sharper").
export const GOAL_LOCK_ROW_SUB = 'Holds your calories if a cut gets too fast.';
export const WELLBEING_ROW_SUB = 'Update your answers.';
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
/** Best coach P2: a week with most planned sessions missed is not "on track"; nothing was judged, so it says only that. */
export const STATUS_PLAN_KEPT = 'Plan kept as it is';
export const STATUS_RECOVERY_WEEK = 'Recovery week suggested';
export const STATUS_LIGHTER = 'Lighter training suggested';
/** Calm mode, an open ED flag, a positive screening score and a failed or unsettled read draw no verdict. */
export const STATUS_EYEBROW_NEUTRAL = 'Coaching';
export const STATUS_TITLE = 'Latest weekly review';
export const STATUS_NONE_TITLE = 'No weekly review yet';
export const STATUS_NONE_SUB = 'Your first one follows your first check-in.';
/** A check-in is saved but there was not yet enough data for a review, so the line says what is still waited for. */
export const STATUS_NONE_CHECKED_IN_SUB = 'Your first review needs a few more morning weigh-ins.';
/** The same state's title: the check-in screen's own words, so the two never read as a contradiction. */
export const STATUS_CHECKED_IN_TITLE = 'You have checked in this week';
/** What comes next in that state, on its real date. */
export const firstReviewDueLine = (dateLabel) => `Your first review is due on ${dateLabel}, once your coach has enough to go on.`;
/** The check-in row in that state: the status block above it already gives the review's date. */
export const CHECKIN_DONE_LINE = 'Done this week';
/** The review's row to the decision: the Coach home card's own title for this week, a neutral one for a completed earlier week. */
export const REVIEW_DECISION_THIS_WEEK = "This week's decision \u00B7 See why";
export const REVIEW_DECISION_EARLIER = 'Coaching decision \u00B7 See why';
export const DAY_MS = 24 * 60 * 60 * 1000;

/** "1 limitation applied", "3 limitations applied"; null when none is recorded or the read failed. */
export function limitationsLine(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n < 1) return null;
  return `${n} ${plural(n, 'limitation')} applied`;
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
 * @returns {'recovery_week'|'lighter'|'plan_kept'|'on_track'|null}
 */
export function trainingVerdict(decision) {
  if (!decision || typeof decision !== 'object') return null;
  const held = Array.isArray(decision.heldDecisions) ? decision.heldDecisions : [];
  if (held.some((h) => h?.type === 'ed_pattern_lockout')) return null;
  if (decision.deloadSuggested) return 'recovery_week';
  if (decision.adjustments?.training?.signal === 'reduce') return 'lighter';
  if (decision.primary?.reasonKey === 'stabilise_sessions') return 'plan_kept';
  return 'on_track';
}

const VERDICT_TITLE = {
  recovery_week: STATUS_RECOVERY_WEEK,
  lighter: STATUS_LIGHTER,
  plan_kept: STATUS_PLAN_KEPT,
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
export function buildCoachHomeCopy(decision, { suppressed = true, now = Date.now(), checkedIn = false, firstReviewDate = null } = {}) {
  const date = reviewDateLabel(decision?.createdAt, now);
  if (!decision) {
    if (checkedIn && !suppressed) {
      // The due day is only promised while it is still ahead.
      const due = firstReviewDate instanceof Date && firstReviewDate.getTime() > now ? formatUnlockDate(firstReviewDate) : null;
      return { eyebrow: STATUS_EYEBROW_NEUTRAL, title: STATUS_CHECKED_IN_TITLE, sub: due ? firstReviewDueLine(due) : STATUS_NONE_CHECKED_IN_SUB, action: REVIEW_BUTTON_LABEL };
    }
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
 * The decision screen's signed calorie figure ("+150 kcal", "-628 kJ"), the same two format primitives as
 * coachApplyView.signedEnergyChange. Written here, not imported, because that module sits beside the apply engine
 * and this one imports none (coachScreens.redesign.guard: "hard bounds"); a test pins the two identical.
 */
function signedEnergyChange(change, energyUnit = 'kcal') {
  const sign = change > 0 ? '+' : '-';
  return `${sign}${formatEnergy(Math.abs(change), energyUnit)} ${energyUnitLabel(energyUnit)}`;
}

/**
 * The signed calorie change applied earlier in a week whose later check-in proposes none (the receipt outlives the
 * decision it came from), else 0.
 */
export function carriedCalorieChange(decision) {
  const calories = decision?.adjustments?.calories;
  if (calories?.change || calories?.applied) return 0;
  const receipt = decision?.appliedAdjustments?.calories?.intervention;
  return (receipt?.direction ?? 0) * (receipt?.magnitude ?? 0);
}

/**
 * The Coach home's one line stating the latest decision in numbers (owner order 19 Dec 2026): the calorie
 * target change and the training change, worded exactly as the decision screen words them (its row labels:
 * signedEnergyChange for the calories, "Pull back 1 set per muscle group" for training), read from the saved
 * decision's own fields and never recomputed. A muscle at its limit gets no more sets, so added sets are never said to
 * go to each muscle: they read as that screen's check-in card says it, "for each muscle that can take them". When
 * decisionAsDrawn has put the screen's own row on the decision (`trainingLine`), that is the training half.
 * "Targets unchanged" when neither moves.
 * Null when there is nothing to read, and, like the status verdict, whenever the state is not known to be clear
 * (calm mode, an open ED flag, a positive screening score, a failed read) or the decision carries an ED-pattern
 * lockout: a calorie figure is weight-adjacent, so under any of those the line is simply absent.
 * @param {object|null} decision
 * @param {{ suppressed?: boolean, energyUnit?: string }} [opts] defaults to suppressed
 * @returns {string|null}
 */
export function decisionNumbersLine(decision, { suppressed = true, energyUnit = 'kcal' } = {}) {
  if (!decision || suppressed) return null;
  if (trainingVerdict(decision) === null) return null;
  const change = Number(decision.adjustments?.calories?.change);
  const carried = carriedCalorieChange(decision);
  const figure = carried || (Number.isFinite(change) ? change : 0);
  const calories = !figure ? null
    : carried && decision.appliedAdjustments.calories.clampedToFloor ? 'Calories reduced to your floor'
      : `Calorie target ${signedEnergyChange(figure, energyUnit)}`;
  let training = null;
  if (decision.deloadSuggested) {
    training = 'Recovery week suggested';
  } else if (decision.trainingLine) {
    training = decision.trainingLine;
  } else if (recoveryWeekStory(decision)) {
    training = RECOVERY_WEEK_ROW[recoveryWeekStory(decision)];
  } else {
    const signal = Number(decision.volumeSignal ?? 0);
    const mag = Math.abs(signal);
    if (Number.isFinite(signal) && mag > 0) {
      training = signal > 0
        ? addedSetsLine(mag)
        : `Pull back ${mag} ${plural(mag, 'set')} per muscle group`;
    }
  }
  const dietBreak = dietBreakSaid(decision);
  if (!calories && !training && !dietBreak) return 'Targets unchanged';
  return joinSep(calories || 'Calorie target unchanged', training, dietBreak);
}

/** An applied diet break, in Coaching history's words. */
export const DIET_BREAK_SET_LABEL = 'Maintenance calories set for a diet break';
/** The decision's second calorie offer (its "Diet break worth considering" card), said as a suggested recovery week is. */
export const DIET_BREAK_SUGGESTED = 'Diet break suggested';

function dietBreakSaid(decision) {
  if (decision.appliedAdjustments?.dietBreak) return DIET_BREAK_SET_LABEL;
  return decision.dietBreakSuggested && !decision.declinedAdjustments?.dietBreak ? DIET_BREAK_SUGGESTED : null;
}

/**
 * The numbers line of a review from an EARLIER week, said as that review's, with its date: under a later week
 * that holds, "Calorie target -100 kcal" alone read as an instruction still to follow. Null without a line.
 * @param {string|null} line decisionNumbersLine's result
 * @param {{ createdAt?: number }|null} decision
 * @param {number} [now] epoch ms, injectable for tests
 * @param {{ autonomy?: string, liveWeekStartMs?: number, offered?: string[]|null }|null} [ctx] decisionChangeState's
 *   own inputs: with them the line says whether the change was made, and never reads as made when it was not.
 */
export function pastReviewLine(line, decision, now = Date.now(), ctx = null) {
  if (!line) return null;
  const date = reviewDateLabel(decision?.createdAt, now);
  const review = date ? `your ${date} review` : 'an earlier review';
  const state = ctx ? decisionChangeState(decision, ctx) : null;
  if (state?.pending.length) {
    return state.applied.length
      ? `At ${review}, partly waiting for your answer: ${line}`
      : `Proposed at ${review}, waiting for your answer: ${line}`;
  }
  const notMade = state ? state.declined.length + state.suggested.length : 0;
  if (notMade) {
    if (state.applied.length) return `At ${review}, partly applied: ${line}`;
    return state.suggested.length
      ? `Proposed at ${review}, not applied: ${line}`
      : `Proposed at ${review}, you kept things as they were: ${line}`;
  }
  return `At ${review}: ${line}`;
}

/**
 * The decision as its own screen draws it. A light step up on a plan that climbs by itself is that climb, and a step
 * up is not made into a recovery week: in both the decision screen says next week stays as planned and draws no Apply,
 * so a line naming added sets and "A change is suggested" here named a change that is not being made.
 *
 * `offered` is what that screen last offered for this decision (null: not opened yet). `live` is the same answer worked
 * out now from the screen's own inputs (coachOutput/trainingAsDrawn.js), so the line is right before the screen is ever
 * opened and in Manual mode, where the screen offers nothing and its record says nothing about the change. The words
 * (`live.line`) hold with and without a record, so opening the screen does not change them. With neither, the decision
 * comes back as it is.
 *
 * `calorieChange` is the calorie change really made, or that Apply would make (coachOutput/caloriesAsDrawn.js): the
 * calorie floor can take part or all of the engine's figure off. Null leaves the decision's own figure.
 * @param {object|null} saved
 * @param {{ calorieChange?: number|null, offered?: string[]|null, autonomy?: string, live?: { offered: string[], line: string|null, recoveryWeek: boolean, nothingToDo: boolean }|null }} [opts]
 */
export function decisionAsDrawn(saved, { offered = null, autonomy, live = null, calorieChange = null } = {}) {
  const decision = calorieChange == null || !saved?.adjustments?.calories ? saved
    : { ...saved, adjustments: { ...saved.adjustments, calories: { ...saved.adjustments.calories, change: calorieChange } } };
  if (!decision || decision.deloadSuggested) return decision;
  const recorded = autonomy !== 'manual' && Array.isArray(offered) ? offered : null;
  const keys = recorded ?? live?.offered ?? null;
  if (!keys) return decision;
  const settled = !!(decision.appliedAdjustments?.training || decision.declinedAdjustments?.training || decision.adjustments?.training?.applied);
  const notMade = !settled && !keys.includes('training')
    && (Number(decision.volumeSignal) > 0 || (Number(decision.volumeSignal) < 0 && !!live?.nothingToDo));
  const line = live?.line && (!notMade || live.recoveryWeek) ? live.line : null;
  if (!notMade && !line) return decision;
  return { ...decision, ...(notMade ? { volumeSignal: 0 } : null), ...(line ? { trainingLine: line } : null) };
}

/**
 * The line under "This week's decision": whether the plan changed (F-069), and whether a change is still
 * waiting for the person's Apply (F-071, owner answer 11 Dec 2026: the pending decision stays surfaced
 * until applied or dismissed). "Adjusted" is said only of a change that was applied; a change still
 * waiting says so until it is applied or turned down. Read from the saved decision; empty when
 * suppressed, because a calorie change is weight-adjacent and the state is not known to be clear.
 * @param {object|null} decision
 * @param {{ suppressed?: boolean, autonomy?: string, liveWeekStartMs?: number, offered?: string[]|null }} [opts]
 *   offered: the changes the decision screen offered an Apply for (decisionChangeState); only those read as waiting.
 * @returns {string|null}
 */
export function decisionVerdictLine(decision, { suppressed = true, autonomy, liveWeekStartMs, offered = null } = {}) {
  if (!decision || suppressed) return null;
  const state = decisionChangeState(decision, { autonomy, liveWeekStartMs, offered });
  if (state.pending.length) return state.pending.length > 1 ? PENDING_CHANGES_LINE : PENDING_CHANGE_LINE;
  const calories = state.applied.includes('calories') || state.applied.includes('dietBreak');
  const training = state.applied.includes('training') || state.applied.includes('deload');
  if (calories && training) return 'Calories and training adjusted';
  if (calories) return 'Calories adjusted';
  if (training) return 'Training adjusted';
  if (state.suggested.length) return state.suggested.length > 1 ? SUGGESTED_CHANGES_LINE : SUGGESTED_CHANGE_LINE;
  return 'No changes this week';
}

/** F-071: the Coach home line while a change waits for the person's Apply. */
export const PENDING_CHANGE_LINE = 'A change is ready to apply';
export const PENDING_CHANGES_LINE = 'Changes are ready to apply';
/** F-071: a change the coach suggested that has no Apply offered (Manual mode, an older decision, a floor hold, the plan's own climb). */
export const SUGGESTED_CHANGE_LINE = 'A change is suggested';
export const SUGGESTED_CHANGES_LINE = 'Changes are suggested';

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
