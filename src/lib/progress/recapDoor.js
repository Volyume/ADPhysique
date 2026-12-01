/**
 * recapDoor.js - the pure rules of the Recaps and Year of lifts doors (moved,
 * unchanged, from components/coach/CoachProgress.js under LOC-742 Step 6 so the
 * Coach tab's Progress rows and the redesigned Progress tab read ONE gate, ONE
 * window and ONE invitation wording). No I/O, no store.
 */
import { format } from 'date-fns/format';
import { DOT_JOIN } from '../format';

// Recaps unlock after this many logged sessions (COMP-005, ~a fortnight); the
// one number the door row, its toast and the recap invitation all read.
export const RECAP_GATE = 10;
// Year of lifts appears once the first session is a year old (as it always has).
export const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// COMP-005: which monthly recap the Recaps row opens. The last completed
// calendar month when the user was training before this month began; otherwise
// the current month-to-date (so a just-unlocked user in their first month sees
// "June so far" rather than an empty last month). Local time, like the app's
// week rule. Returns RecapStory route params.
export function recentMonthRecapParams(earliestWorkoutAt) {
  const now = new Date();
  const curMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  if (earliestWorkoutAt != null && earliestWorkoutAt < curMonthStart) {
    return {
      variant: 'month',
      startMs: prevMonthStart,
      endMs: curMonthStart,
      monthLabel: format(new Date(prevMonthStart), 'MMMM'),
    };
  }
  return {
    variant: 'month',
    startMs: curMonthStart,
    endMs: startOfTomorrow,
    monthLabel: `${format(new Date(curMonthStart), 'MMMM')} so far`,
  };
}

// S6-7 (progress-tab audit 2026-09-24): the invitation used to strip " so far"
// from monthLabel unconditionally, so a first-month user read "Your September
// recap is ready" and then opened a deck headed "September so far, in numbers"
// -- the invitation's promise didn't match the deck it opened. It agrees with
// the deck: an in-progress month keeps "so far" in both places. D231: this is
// now the Recaps row's sub line in the recap window (it was a banner). Exported
// so this pure copy rule can be pinned directly -- the window is only open in
// the first 7 days of a month, which a mounted render cannot pin on every day
// the test suite happens to run.
export function recapBannerText(monthLabel) {
  return monthLabel.endsWith(' so far')
    ? `Your recap of ${monthLabel} is ready${DOT_JOIN}45 seconds`
    : `Your ${monthLabel} recap is ready${DOT_JOIN}45 seconds`;
}

