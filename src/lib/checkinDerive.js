/**
 * Pure derivations for the weekly check-in.
 *
 * Extracted from WeeklyCheckInScreen so the verdict thresholds and date/text
 * derivations are locked with tests. NOTE: these are DISPLAY-tier pre-selections
 * the user always sees and can override — they are NOT the ED safety system
 * (calorie floors, rapid-loss threshold), which lives in src/coaching/safety/
 * and is untouched here. deriveCalsAdherence is an adherence read against the
 * user's own target, never a floor check.
 */
import { localDayKey, todayLocalKey, localWeekStartMs } from './dayKey';
import { DOT_JOIN } from './format';
import { plural } from './displayFormat';

// Local Monday 00:00 of the current week (UK-local, never UTC). Returns a
// Date so the existing callers (.getTime() for storage, formatWeekRange for
// display) are unchanged in shape.
export function getCurrentWeekStart() {
  return new Date(localWeekStartMs());
}

export function formatWeekRange(weekStart) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sun = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000);
  const fmt = (d) => `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
  return `${fmt(weekStart)} – ${fmt(sun)}`;
}

// C5-P22-01 (D96): Pro enrolment writes the typed body weight into
// morning_weights so the check-in gate can count enrolment day
// (ProOnboardingScreen). That row is a STARTING POINT the user typed, not a
// morning the user weighed, and it is marked as such at the write. Surfaces
// that speak about the user's own weigh-in behaviour ("Logged", "not yet
// today") must not count it; the gate's MIN_WEIGH_INS count deliberately
// still does, because tightening that gate would be a worse defect than the
// disclosure gap (see the note at WeeklyCheckInScreen's trailing-7-day
// window).
export const ENROLMENT_WEIGHT_NOTE = 'enrolment';

export function isEnrolmentSeedWeight(row) {
  if (!row) return false;
  const notes = row.notes ?? row.note ?? null;
  return typeof notes === 'string' && notes.trim() === ENROLMENT_WEIGHT_NOTE;
}

export function hasLoggedToday(weights) {
  if (!weights || weights.length === 0) return false;
  const todayStr = todayLocalKey(); // TZ-1: local "today", matches weight buckets
  return weights.some((w) => {
    if (isEnrolmentSeedWeight(w)) return false;
    const ts = w.loggedAt ?? w.logged_at ?? w.createdAt ?? w.created_at;
    return ts && localDayKey(new Date(ts).getTime()) === todayStr;
  });
}

// Earliest morning-weight timestamp in the user's history. Stand-in
// for "when did this user actually start using the coaching flow",
// preferable to user.created_at (which can be old for a Free user
// upgrading to Pro) or proEnrolledAt (which we don't store yet).
export function earliestWeightTs(weights) {
  if (!weights || weights.length === 0) return null;
  return Math.min(...weights.map(w => w.loggedAt ?? w.logged_at ?? Infinity)
    .filter(Number.isFinite));
}

// Derive training performance from logged session data. Used to pre-select
// the chip on step 3 so the user doesn't subjectively rate what the app
// already measured. Combines session adherence, PRs and the week-over-week
// change in total working-set volume so the verdict reflects real progress,
// stagnation or decline, not just attendance. volDeltaPct is the fractional
// change in working sets vs last week (e.g. 0.08 = +8%), or null when there
// is no prior week to compare. Returns null when there is no session data.
// hasPriorWeek says whether there is an earlier completed week to compare
// against. Default true so existing callers are unchanged.
export function deriveTrainingPerformance({ completed, planned, prs, volDeltaPct, hasPriorWeek = true }) {
  if (!planned || completed === 0) return null;
  const ratio = completed / planned;
  const volUp = volDeltaPct != null && volDeltaPct >= 0.05;     // clearly more work
  const volDown = volDeltaPct != null && volDeltaPct <= -0.10;  // clear drop-off
  // C5-P19-01 (D96): week 1. Every verdict the app speaks back on the
  // downgrade side ("a bit below your usual", "well down on your usual",
  // "Performance dropped") asserts a personal baseline the user does not have
  // yet, and the two upgrade paths that would avoid the fall-through
  // (a week-over-week volume rise, a PR) are structurally unavailable in a
  // first week: volDeltaPct is null with no prior week and a first-ever lift
  // is deliberately not a PR (database.js detectPR). So a first week derives
  // only the two NON-comparative reads, and anything else stays unselected -
  // the neutral "How did your sessions go compared to what you expected?"
  // subtitle shows and the user says how the week went. The plain session and
  // PR counts are unchanged, so the user still sees exactly what the app read.
  if (!hasPriorWeek) {
    if (ratio >= 1.0 && (prs > 0 || volUp)) return 'exceeded';
    if (ratio >= 0.9) return 'hit';
    return null;
  }
  if (ratio < 0.5) return 'dropped';                       // missed most sessions
  if (ratio >= 1.0 && (prs > 0 || volUp)) return 'exceeded'; // full + improving
  if (volDown) return 'struggled';                          // volume fell away
  if (ratio >= 0.9) return 'hit';                           // on plan, holding
  return 'struggled';
}

// Wave C item 2 (whole-app coherence campaign 24, 2026-08-17,
// WAVE-C-FINDINGS.md DUPLICATION finding): the ONE named adherence-band
// constant. weeklyStory.buildEatingChapter used to carry its own
// independent 5% "close" band, so the same week could read as "Hit it" here
// (inside 10%) and "above target" on Your Week's narration (outside 5%) --
// two verdicts, two unreconciled constants, same data. This is now the
// single derivation home; weeklyStory.js imports this constant rather than
// hardcoding its own. Untouched: the threshold value and deriveCalsAdherence's
// own verdict logic (do not change the check-in side).
export const CALS_ADHERENCE_BAND = 0.10;

/**
 * The days the check-in's pre-filled food answer and its "From your diary" average read: over (before
 * today's local day, as the coach reads them) with calories above zero. The STORED answer is safety input
 * (the eating-disorder detector reads it): see storedCalsAnswer below.
 */
export function finishedLoggedDays(rollups, todayKey = todayLocalKey()) {
  return everyLoggedDays(rollups).filter((r) => r.entry_date < todayKey);
}

// Every day with a logged intake, today's included. Number.isFinite excludes a NaN kcal_total, which
// would poison the average.
export function everyLoggedDays(rollups) {
  return (rollups || []).filter((r) => Number.isFinite(r.kcal_total) && r.kcal_total > 0);
}

function calsVerdict(logged, targetKcal) {
  if (!targetKcal || logged.length < 1) return null;
  const avg = logged.reduce((a, r) => a + r.kcal_total, 0) / logged.length;
  return Math.abs(avg - targetKcal) / targetKcal <= CALS_ADHERENCE_BAND ? 'yes' : 'no';
}

// The same verdict over every logged day: what the stored answer has always been read from.
export function deriveCalsAdherenceEveryDay({ rollups, targetKcal }) {
  return calsVerdict(everyLoggedDays(rollups), targetKcal);
}

/**
 * The food answer to SAVE. An answer the person tapped (or one already saved) is kept as it is. One the
 * app pre-filled from finished days is never saved less cautious than the every-logged-day reading: a
 * 'no' from either reading is saved, so the eating-disorder detector keeps every under-target week it
 * had. The coach re-reads a saved 'no' against full days (coachFoodAnswer).
 */
export function storedCalsAnswer({ answer, fromDiary, everyDayAnswer, everyDayCount, minDays }) {
  if (!fromDiary) return answer ?? null;
  const everyDay = everyDayCount >= minDays ? everyDayAnswer : null;
  if (answer === 'no' || everyDay === 'no') return 'no';
  return answer ?? everyDay ?? null;
}

/**
 * The food answer to PRE-FILL: the one storedCalsAnswer would save if left untouched, so what the person
 * sees is what is stored when the two readings disagree. Nothing is pre-filled where finished days cannot
 * be read or fewer than `minDays` days were logged.
 */
export function prefillCalsAnswer({ finishedAnswer, everyDayAnswer, everyDayCount, minDays }) {
  if (!finishedAnswer || !(everyDayCount >= minDays)) return null;
  return storedCalsAnswer({ answer: finishedAnswer, fromDiary: true, everyDayAnswer, everyDayCount, minDays });
}

/**
 * What the eating-disorder detector is given for one check-in week. `mapped` is the saved answer split by
 * the every-logged-day average; where a saved 'no' has its finished days under target, the detector is
 * told 'under' even if a big day in progress lifted that average over. It never turns 'under' into less.
 */
export function detectorCalsReading({ stored, mapped, rollups, targetKcal, todayKey }) {
  if (stored !== 'no' || !(targetKcal > 0)) return mapped;
  const finished = finishedLoggedDays(rollups, todayKey);
  if (finished.length < 1) return mapped;
  const avg = finished.reduce((a, r) => a + r.kcal_total, 0) / finished.length;
  return avg < targetKcal * (1 - CALS_ADHERENCE_BAND) ? 'under' : mapped;
}

// Derive calorie adherence from the week's food rollups. Returns a verdict
// from whatever finished days were logged (the screen shows the days-logged count and
// the average alongside, so the user sees the confidence and can override).
// Returns null only when there is no target or no finished logged day. Threshold:
// within 10% of target on the average daily intake counts as "hit".
export function deriveCalsAdherence({ rollups, targetKcal, todayKey }) {
  return calsVerdict(finishedLoggedDays(rollups, todayKey), targetKcal);
}

// Recover the user's free-text note from a stored notes string by removing the
// joint/sore lines handleSubmit appends, so prefill-then-resubmit cannot
// duplicate them. Kept in sync with the append format in handleSubmit.
export function stripAutoNotes(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/Joint pain flagged this week\./g, '')
    .replace(/My week has changed lately\./g, '')
    .replace(/Sore:[^.]*\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Plain-language read of the derived training verdict, shown next to the
// session count so the user sees what the app concluded before overriding.
// C6 RD6-5 (D97-25): "your usual" asserted a personal baseline the
// verdict does not have - struggled rests on the plan ratio OR one
// adjacent week's volume, and dropped is purely a plan-adherence read
// with no volume evidence at all. Each downgrade string now names the
// comparison actually made (plan / last week), which is also what the
// narration sentence beside it already shows the user in numbers. The
// user's own tappable chip labels are their self-report and unchanged.
export const PERF_VERDICT_TEXT = {
  exceeded: 'looks like you beat your targets',
  hit: 'on track with your plan',
  struggled: 'a lighter week than planned or last week',
  dropped: 'well short of the plan this week',
};

// F-080 / F-078 (LOC-855 piece 9): the quick check-in's plain sentences. The
// summary rows say a fact from the same derived data the verdict rests on, not
// a hedged phrase ("looks like you beat your targets"), and the footnote names
// what the figures cover. Pure display text; nothing here feeds the coach, a
// stored answer or any threshold.

const workoutsWord = (n) => (n === 1 ? 'workout' : 'workouts');

// How the verdict reads at the end of the Training sentence. Plain statements of
// the comparison the verdict made (plan, last week), no "looks like".
const TRAINING_TAIL = {
  exceeded: ', ahead of your targets',
  hit: ', on track with your plan',
  struggled: ', a lighter week than planned',
  dropped: ', well under what you planned',
};
// The same verdicts when there is no session count to lead with (a saved answer
// restored without this week's sessions): one short sentence.
const TRAINING_ALONE = {
  exceeded: 'Ahead of your targets.',
  hit: 'On track with your plan.',
  struggled: 'A lighter week than planned.',
  dropped: 'Well under what you planned.',
};

/**
 * The Training row of the quick check-in: "You did 2 of 4 planned
 * workouts, a lighter week than planned." Leads with the count read from the
 * log; the verdict follows in plain words. Null when there is nothing to say.
 * @param {{ completed?: number|null, planned?: number|null, performance?: string|null }} args
 * @returns {string|null}
 */
export function trainingSummarySentence({ completed, planned, performance } = {}) {
  const tail = TRAINING_TAIL[performance] ?? '';
  if (Number.isFinite(completed) && completed >= 0) {
    if (Number.isFinite(planned) && planned > 0) {
      return `You did ${completed} of ${planned} planned ${workoutsWord(planned)}${tail}.`;
    }
    // No plan to measure against: say what was logged, never a share of nothing.
    if (completed > 0) return `You did ${completed} ${workoutsWord(completed)} this week${tail}.`;
  }
  return TRAINING_ALONE[performance] ?? null;
}

// The Training row's value on the quick card: the verdict alone, a short phrase that sits on one muted line
// under the row name (approved `CHECKIN.summary`, tag loc742-samples: ['Training', 'a lighter week than
// planned or last week']). The session counts are not repeated here: the footnote under the panel
// (coverageSentence) carries them. "or last week" is true of the verdict itself: `deriveTrainingPerformance`
// reads 'struggled' from the share of planned sessions or from working volume falling on last week.
const TRAINING_PHRASE = {
  exceeded: 'ahead of your targets',
  hit: 'on track with your plan',
  struggled: 'a lighter week than planned or last week',
  dropped: 'well under what you planned',
};

/**
 * The Training row's value: the verdict as one short phrase ("a lighter week than planned or last week").
 * With no verdict yet it names the count read from the log in the same few words; null when there is
 * nothing to say. Pure display text, like trainingSummarySentence.
 * @param {{ completed?: number|null, planned?: number|null, performance?: string|null }} args
 * @returns {string|null}
 */
export function trainingSummaryPhrase({ completed, planned, performance } = {}) {
  if (TRAINING_PHRASE[performance]) return TRAINING_PHRASE[performance];
  if (Number.isFinite(completed) && completed > 0) {
    return Number.isFinite(planned) && planned > 0
      ? `${completed} of ${planned} planned ${workoutsWord(planned)}`
      : `${completed} ${workoutsWord(completed)} this week`;
  }
  return null;
}

/**
 * The Weight row, one line: "5 days logged · trend 80 kg". `trendText` is the
 * already formatted trend (the caller passes null to withhold it, as under an
 * open ED flag), so days logged and the trend appear once each.
 * @param {{ days?: number, trendText?: string|null }} args
 * @returns {string}
 */
export function weightSummaryLine({ days, trendText } = {}) {
  const n = Number.isFinite(days) ? days : 0;
  const base = `${n} ${plural(n, 'day')} logged`;
  return trendText ? `${base}${DOT_JOIN}trend ${trendText}` : base;
}

/**
 * The one footnote under the quick check-in's summary: it says what the figures
 * cover, with a noun for every count. "Based on 3 of 4 planned workouts and 0
 * of 7 days in your diary this week." Either half is left out when its source
 * does not exist (no plan, no nutrition target); neither gives the generic line.
 * @param {{ completed?: number|null, planned?: number|null, diaryDays?: number|null }} args
 * @returns {string}
 */
export function coverageSentence({ completed, planned, diaryDays } = {}) {
  const parts = [];
  if (Number.isFinite(planned) && planned > 0 && Number.isFinite(completed)) {
    parts.push(`${completed} of ${planned} planned ${workoutsWord(planned)}`);
  }
  if (Number.isFinite(diaryDays)) {
    parts.push(`${diaryDays} of 7 days in your diary this week`);
  }
  return parts.length ? `Based on ${parts.join(' and ')}.` : 'Filled in from what you have logged this week.';
}

// The hint under the eating question when the diary is too thin to judge the
// week. It says how many days the diary holds and why the answer matters, as the
// approved check-in words it ("Your diary has 1 of the last 7 days, which is too
// few to judge your week. Your answer is what your coach reads."). LOC-866 (F-078)
// dropped the count because the footnote above states it; the approved frame keeps
// it in the hint too (LOC-978, render pass 2, K2), so the figure is said here.
const THIN_DIARY_REASON = 'which is too few to judge your week. Your answer is what your coach reads.';
// The line when the diary's day count is not known: the reason alone, no figure.
export const THIN_DIARY_EAT_HINT = 'Your diary has too few days to judge this week, so your answer is what your coach reads.';

/**
 * The hint under the eating question, with the diary's day count.
 * @param {number|null|undefined} diaryDays days with food logged in the last 7
 * @returns {string}
 */
export function thinDiaryEatHint(diaryDays) {
  return Number.isFinite(diaryDays) && diaryDays >= 0
    ? `Your diary has ${diaryDays} of the last 7 days, ${THIN_DIARY_REASON}`
    : THIN_DIARY_EAT_HINT;
}
