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
// Year of lifts opens on the same count as Recaps (lead ruling 2026-12-24; it
// used to wait a year). Under a year it is "Your lifting so far"; a first
// workout a year old opens it whatever the count, as before. F-240: the row is
// always shown; until it opens it says what it waits for.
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


// F-240: the two doors' rows, from ONE place (CoachProgress and ProgressHome
// both read this, so the Coach tab and the Progress tab cannot drift). Both
// rows are always visible; a locked row says what it waits for and a tap on it
// explains once in a toast (never a dead tap).
//   sessionsRead: the session read has landed without error (a count of 0 from
//     a failed read must not print "10 sessions to go").
//   invite: the recap invitation text when it is showing (it is the Recaps
//     row's sub line in the first days of a month), else null.
// Returns { recap, year }, each { unlocked, sub, lockedMessage }.
export function recapDoorRows({ sessionsRead, sessionCount, earliestWorkoutAt, invite = null, now = Date.now() }) {
  const recapUnlocked = !!sessionsRead && sessionCount >= RECAP_GATE;
  const recapToGo = Math.max(0, RECAP_GATE - sessionCount);
  const recap = {
    unlocked: recapUnlocked,
    sub: invite ?? (recapUnlocked || !sessionsRead ? null : `${recapToGo} workout${recapToGo === 1 ? '' : 's'} to go`),
    lockedMessage: sessionsRead
      ? `Your first monthly recap is ready after ${RECAP_GATE} logged workouts. ${recapToGo} to go.`
      : `Your first monthly recap is ready after ${RECAP_GATE} logged workouts.`,
  };

  const fullYear = !!earliestWorkoutAt && (now - earliestWorkoutAt) >= YEAR_MS;
  const yearUnlocked = fullYear || recapUnlocked;
  let ySub = null;
  let yMessage = `Year of lifts opens after ${RECAP_GATE} finished workouts.`;
  if (yearUnlocked) {
    if (!fullYear) ySub = 'Your lifting so far';
  } else if (sessionsRead) {
    ySub = `${recapToGo} workout${recapToGo === 1 ? '' : 's'} to go`;
    yMessage = `Year of lifts opens after ${RECAP_GATE} finished workouts. ${recapToGo} to go.`;
  }
  return { recap, year: { unlocked: yearUnlocked, sub: ySub, lockedMessage: yMessage } };
}
