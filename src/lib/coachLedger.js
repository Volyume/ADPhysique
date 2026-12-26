/**
 * coachLedger.js — A3 (Wave 1): week-one proof.
 *
 * Pure builders for the "what your coach is reading" ledger: the live counts
 * against the PUBLISHED first-review thresholds (MIN_WEIGH_INS weigh-ins in
 * the trailing week, FIRST_CHECKIN_MIN_DAYS days of data, adjustments from
 * week 2). The integrated loop is invisible in week one unless the app shows
 * the coach reading the logs (audit 04 §4); this module is that ledger.
 *
 * No React, no DB, no Date.now() reads without an injectable `now` — the same
 * testability contract as trialActivation.js, whose gate constants and unlock
 * maths are imported so the ledger can never disagree with the check-in gate.
 *
 * ED-safety: with an open ED-pattern flag the ledger drops to a neutral
 * variant with NO weigh-in counts and no weight ask, mirroring the
 * trialBannerLine rule (COMP-004/COMP-023).
 */

import {
  MIN_WEIGH_INS,
  FIRST_CHECKIN_MIN_DAYS,
  firstReviewUnlockDate,
} from './trialActivation';

const DAY_MS = 86400000;
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Sunday 5 July" — the named unlock date for the kept-promise copy. */
export function formatUnlockDate(date) {
  if (!date) return null;
  return `${DAYS_FULL[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * The check-in's one set of status words (F-137, F-300): "Check-in is open"
 * on or after the unlock day (the words the Coach tab's own card already
 * uses, so the two screens never say "open" and "today" for one state),
 * "Tomorrow", then "In 4 days". It is the ongoing (post-first-review) sibling
 * of formatUnlockDate, for Today's Next check-in row. Pure date maths against
 * the SAME unlockDate the ledger below returns (built from the SAME checkinDay
 * the WeeklyCheckIn gate reads), so the count can never disagree with the
 * gate. Day-count only, no weigh-in or session data, so it stays safe to show
 * under the neutral (ED-flag/calm) variant exactly like buildHoldReceipt's
 * unlockLine already does. The row's label already says "Next check-in", so
 * the words do not repeat it.
 */
export const CHECKIN_OPEN_LINE = 'Check-in is open';

export function formatCheckinCountdown(unlockDate, now = Date.now()) {
  if (!unlockDate) return null;
  const nowMidnight = new Date(now);
  nowMidnight.setHours(0, 0, 0, 0);
  const days = Math.round((unlockDate.getTime() - nowMidnight.getTime()) / DAY_MS);
  if (days <= 0) return CHECKIN_OPEN_LINE;
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/**
 * The ledger. Inputs mirror what HomeScreen's trial banner already gathers.
 *
 * @param {object} args
 * @param {number}      args.weighIns7d        weigh-ins in the trailing 7 days
 * @param {number}      args.completedSessions completed sessions since trial start
 * @param {number|null} args.firstWeightAt     epoch ms of the earliest morning weight
 * @param {number}      args.checkinDay        0=Sunday … 6=Saturday
 * @param {boolean}     args.edFlagOpen        open ED-pattern flag → neutral variant
 * @param {number}      [args.now]             epoch ms, injectable for tests
 * @returns {{ variant:'full'|'neutral', title:string, rows:Array<{key:string,done:boolean,label:string}>, unlockDate:Date|null, unlockLabel:string|null }}
 */
export function buildCoachLedger({
  weighIns7d = 0,
  completedSessions = 0,
  firstWeightAt = null,
  checkinDay = 0,
  edFlagOpen = false,
  now = Date.now(),
} = {}) {
  const unlockDate = firstReviewUnlockDate(firstWeightAt, checkinDay, now);
  const unlockLabel = formatUnlockDate(unlockDate);

  if (edFlagOpen) {
    // Neutral: no weigh-in counts, no weight ask, on top of an open flag.
    return {
      variant: 'neutral',
      title: 'Your coach is getting to know you',
      rows: [],
      unlockDate,
      unlockLabel,
    };
  }

  const daysOfData = firstWeightAt != null
    ? Math.floor((now - firstWeightAt) / DAY_MS)
    : 0;

  const rows = [
    {
      key: 'weighIns',
      done: weighIns7d >= MIN_WEIGH_INS,
      missing: Math.max(0, MIN_WEIGH_INS - weighIns7d),
      // X11 (cross-surface audit 2026-07-30): weighIns7d is a TRAILING 7-DAY
      // count, which is the published MIN_WEIGH_INS contract, but the label
      // read "this week" and so disagreed with every genuinely Monday-anchored
      // weekly figure elsewhere. The window is correct and unchanged; the label
      // now says what it actually measures.
      // Campaign 2 (D93): the count is DISTINCT mornings, mirroring the
      // engine's per-day credit, so the label names days rather than
      // readings - two logs on one morning are one morning.
      label: `${Math.min(weighIns7d, MIN_WEIGH_INS)} of ${MIN_WEIGH_INS} mornings with a weigh-in in the last 7 days`,
    },
    {
      key: 'days',
      done: firstWeightAt != null && daysOfData >= FIRST_CHECKIN_MIN_DAYS,
      label: firstWeightAt != null
        ? `Day ${Math.min(daysOfData + 1, FIRST_CHECKIN_MIN_DAYS)} of ${FIRST_CHECKIN_MIN_DAYS} days of data`
        : 'First morning weight starts the clock',
    },
    {
      key: 'sessions',
      done: completedSessions >= 1,
      label: completedSessions >= 1
        ? `${plural(completedSessions, 'workout')} logged`
        : 'No workouts yet',
    },
  ];

  return {
    variant: 'full',
    title: 'What your coach is reading',
    rows,
    unlockDate,
    unlockLabel,
  };
}

/**
 * The week-one hold as a full held-decision receipt (audit 04 §4: "rendering
 * the week-one hold as a full held-decision receipt instead of the bare
 * baseline view"). Consumed by CoachOutputScreen's InsufficientDataView.
 *
 * @param {object} args             same inputs as buildCoachLedger, plus:
 * @param {string|null} args.dataNote  the engine's own hold message (the rule)
 * @param {boolean} [args.hasEarlierReview]  a review has been made before: this is a wait, not a first one
 * @param {string|null} [args.nextCheckinDate] "Sunday 4 January", the next check-in, for that case
 * @returns {{ title:string|null, ledger:object, rule:string, unlockLine:string }}
 */
export function buildHoldReceipt({ dataNote = null, hasEarlierReview = false, nextCheckinDate = null, ...ledgerArgs } = {}) {
  const ledger = buildCoachLedger(ledgerArgs);
  const rule = dataNote
    || `Your coach needs at least ${MIN_WEIGH_INS} morning weigh-ins and ${FIRST_CHECKIN_MIN_DAYS} days of data before the first review. The first change can come at your week 3 check-in; the first review sets your starting point.`;
  // The named date is future-conditional on data the gate still requires, so
  // every framing stays soft. The neutral (ED-flag) variant cannot mention
  // the weigh-in requirement, so it says "around" rather than promising a
  // date the gate could hold.
  // Best coach P1, P10, P11: what is missing, how many and by when. The neutral
  // variant never counts or asks for weigh-ins, so it keeps its own words.
  const needed = Math.max(0, MIN_WEIGH_INS - (Number(ledgerArgs.weighIns7d) || 0));
  // The one line that answers "what would change that", keyed on the engine's own reason: its early-weeks note
  // (weeklyCoach.js) waits on time, every other on weigh-ins. Never under the neutral variant.
  const waitsOnWeeks = /week 3 check-in/.test(dataNote ?? '');
  let changeLine = null;
  if (ledger.variant !== 'neutral') {
    if (waitsOnWeeks) changeLine = 'What would change that: two weeks of weigh-ins to compare, at your week 3 check-in.';
    else if (hasEarlierReview) {
      changeLine = needed > 0
        ? `What would change that: ${needed} more morning weigh-in${needed === 1 ? '' : 's'}, so your coach can read your weight trend.`
        : 'What would change that: weighing in on most mornings, so your coach can read your weight trend.';
    }
  }
  if (hasEarlierReview) {
    const day = nextCheckinDate ? `on ${nextCheckinDate}` : 'at your next check-in';
    return {
      title: ledger.variant === 'neutral' || (waitsOnWeeks && needed === 0) ? null : 'Waiting on a few more weigh-ins',
      ledger,
      rule,
      changeLine,
      // With a changeLine the date stands alone under it, so nothing is said twice.
      dateLine: changeLine ? `Your next review is ${day}.` : null,
      unlockLine: ledger.variant === 'neutral'
        ? `Your next review is ${day}.`
        : needed > 0
          ? `Your next review is ${day}. ${needed} more morning weigh-in${needed === 1 ? '' : 's'} before then and your coach can read your weight trend.`
          : `Your next review is ${day}. Keep weighing in on most mornings and your coach can read your weight trend.`,
    };
  }
  const unlockLine = ledger.unlockLabel
    ? (ledger.variant === 'neutral'
      ? `Your first coaching review is ready around ${ledger.unlockLabel}.`
      : needed > 0
        ? `${needed} more morning weigh-in${needed === 1 ? '' : 's'} and your first coaching review is ready on ${ledger.unlockLabel}.`
        : `Keep logging and your first coaching review is ready on ${ledger.unlockLabel}.`)
    : 'Log your first morning weight and your first review date is set.';
  return { title: null, ledger, rule, changeLine, dateLine: null, unlockLine };
}
