/**
 * coachingPause.js: "Pause coaching" (usability round one, lane F6, N-027, 2026-12-20).
 *
 * Who it is for: a person on holiday, ill, injured, or who simply wants to log without being coached for a
 * while. Today the only choices are full coaching or never having set it up.
 *
 * WHAT IT IS. A gate around WHEN the coach is run and WHAT IS OFFERED. It is not a rule: no engine module, no
 * threshold and no copy of the engine changes, and nothing in weeklyCoach.js, coachApply.js, nutritionEngine.js,
 * edPatternDetector.js or wellbeing.js was edited. The state is one profile field, `coachingPausedAt` (an ISO
 * date string, or null), which rides the profile blob like coachTone and coachAutonomy (no column, no migration).
 *
 * SAFETY, fixed: pausing never switches off, delays or hides a safety behaviour. Most of them do not depend on
 * the weekly run at all (calm mode, the wellbeing check and SCOFF, the weigh-in and food reminder withholds, the
 * calorie floors and the FFM floor at apply time). The ones that ARE produced only inside the weekly run are the
 * ED-pattern flag and its lockout, and the rapid-loss correction with its alert. The run only ever starts from a
 * check-in, and the detector's check-in signals (energy, adherence, weight-only) cannot change without one, so
 * the one signal that can advance with no check-in is a fast weight fall. So the pause STANDS DOWN, and
 * coaching carries on exactly as if it had never been paused, whenever:
 *   - an ED-pattern flag is open (its lockout, signposting and clearing live in the run), or
 *   - the weight trend is at or beyond the rapid-loss threshold (the same trend function and the same threshold
 *     the detector and the correction read), or
 *   - either of those cannot be read (fail toward coaching, never toward silence).
 * The stored pause date is kept, so the pause comes back by itself when the condition clears.
 *
 * RESUME is a re-entry, by reuse. Turning the pause off clears the field and nothing else. The first check-in
 * after a gap is then handled by the gap rules the coach already has (offTargetChain.js: a week counter chains
 * only calendar-adjacent weeks, so a gap ends the run; lastCalAdjustmentWeeksAgo counts real elapsed weeks;
 * computeWeeklyTrendPct divides a pre-gap comparator out to a per-week rate), pinned by coachingPause.test.js.
 *
 * Pure: no I/O, no clock (the caller passes nowMs). The async safety read lives in coachingPauseState.js.
 */
import { isCoachingSetUp } from './coachingSetup';
import { ED_PATTERN_CONSTANTS } from './edPatternDetector';
import { phaseConfig } from './weeklyCoach';

/** The profile field. An ISO date string while paused, null (or absent) otherwise. */
export const PAUSE_FIELD = 'coachingPausedAt';

/** Why a pause stands down. The names say what is live; the copy never names an ED flag. */
export const PAUSE_STANDS_DOWN = Object.freeze({
  OPEN_FLAG: 'open_flag',
  RAPID_LOSS: 'rapid_loss',
  UNREADABLE: 'unreadable',
  LONG_CUT: 'long_cut',
});

/**
 * F6-5 (lead ruling 2026-12-20): a pause on a CUTTING phase is bounded at four weeks. A deficit is reviewed at
 * least every four weeks, and the coach's own diet-break rule and every cut check live in the weekly run, which a
 * pause does not start. At this length the pause stands down like the other reasons (coaching carries on, the stored
 * date is kept). A phase that is not a cut (maintenance, recomposition, gaining) has no bound.
 */
export const LONG_CUT_PAUSE_DAYS = 28;

export const PAUSE_COPY = Object.freeze({
  rowLabel: 'Pause coaching',
  rowSub: 'Keep logging. Your targets and plan stay as they are until you resume.',
  // At pause time on a cut phase only, so the four-week bound is never a surprise.
  rowSubCut: 'Keep logging. Your targets and plan stay as they are until you resume. On a cut, check-ins restart after four weeks.',
  // Said with the row, before and during a pause: what happens at the end.
  rowSubEnd: 'When you resume, your first check-in starts fresh, and the weeks you paused are not counted against you.',
  // Shown under the row only while the pause stands down. Plain, no reason given.
  rowStandsDown: 'Your check-ins carry on for now, so your safety checks keep running.',
  toastOn: 'Coaching paused.',
  toastOff: 'Coaching resumed.',
  undo: 'Undo',
  title: 'Coaching is paused',
  resume: 'Resume coaching',
  resumeLabel: 'Resume coaching',
  // The first thing after a resume: said once, plain, no judgement of the weeks away.
  resumedNote: 'Welcome back. Your first check-in starts fresh, and the weeks you paused are not counted against you.',
  kept: 'Your targets and plan stay as they are. Logging, history and progress all work as before.',
});

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function validIso(v) {
  if (typeof v !== 'string' || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? v : null;
}

/**
 * The stored pause date, or null. F6-4: a person who has not set coaching up is not paused (there is nothing to
 * pause), whatever an old profile holds, so a deferred profile reads null.
 */
export function pausedAtOf(profile) {
  if (!profile || !isCoachingSetUp(profile)) return null;
  return validIso(profile[PAUSE_FIELD]);
}

/** Whether the pause row is drawn at all. F6-4: never for a not-set-up person. */
export function pauseRowAvailable(profile) {
  return !!profile && isCoachingSetUp(profile);
}

/**
 * Does something that only the weekly run produces need the run to stay on? Pure over the two reads.
 * `edFlag` is the open-flag row, null, or the 'read_failed' sentinel; `weeklyTrendPct` is
 * computeWeeklyTrendPct's signed %/week (null with too little data) or the string 'read_failed'.
 * @returns {string|null} a PAUSE_STANDS_DOWN value, or null when the pause may stand
 */
export function pauseStandsDownFor({ edFlag = null, weeklyTrendPct = null, goalPhase, pausedAt = null, nowMs = null } = {}) {
  if (edFlag === 'read_failed' || weeklyTrendPct === 'read_failed') return PAUSE_STANDS_DOWN.UNREADABLE;
  if (edFlag) return PAUSE_STANDS_DOWN.OPEN_FLAG;
  if (Number.isFinite(weeklyTrendPct) && weeklyTrendPct <= ED_PATTERN_CONSTANTS.RAPID_LOSS_PCT_PER_WEEK) {
    return PAUSE_STANDS_DOWN.RAPID_LOSS;
  }
  // F6-5: only evaluated when the caller supplies the pause length (pausedAt and nowMs). Under four weeks nothing is read.
  const since = Date.parse(pausedAt ?? '');
  if (Number.isFinite(since) && Number.isFinite(nowMs) && nowMs - since >= LONG_CUT_PAUSE_DAYS * 86400000) {
    // The phase cannot be read: fail toward coaching, like every other read here.
    if (typeof goalPhase !== 'string' || !goalPhase) return PAUSE_STANDS_DOWN.UNREADABLE;
    if (isCutPhase(goalPhase)) return PAUSE_STANDS_DOWN.LONG_CUT;
  }
  return null;
}

/** Is this goalPhase a cut? The coach's own decision: phaseConfig(...).isCut (aliases and unknown keys as the coach reads them). */
export function isCutPhase(goalPhase) {
  return typeof goalPhase === 'string' && !!phaseConfig(goalPhase).isCut;
}

/**
 * The one answer every surface reads.
 * `safety` is { edFlag, weeklyTrendPct } once read, or null while it is unread: an unread pause is NOT in effect
 * (coaching runs), so a surface never goes quiet on a state it has not checked.
 * @returns {{ flagged: boolean, pausedAt: string|null, standsDownFor: string|null, paused: boolean, ready: boolean }}
 *   `flagged`: the field is set. `paused`: the pause is IN EFFECT now. `ready`: the answer is final.
 */
export function resolveCoachingPause(profile, safety = null, nowMs = Date.now()) {
  const pausedAt = pausedAtOf(profile);
  if (!pausedAt) return { flagged: false, pausedAt: null, standsDownFor: null, paused: false, ready: true };
  if (!safety) return { flagged: true, pausedAt, standsDownFor: null, paused: false, ready: false };
  const standsDownFor = pauseStandsDownFor({ ...safety, goalPhase: profile?.goalPhase, pausedAt, nowMs });
  return { flagged: true, pausedAt, standsDownFor, paused: standsDownFor == null, ready: true };
}

/** The profile after pausing (nowMs from the caller). Changes this one field. */
export function pausedProfile(profile, nowMs) {
  return { ...(profile || {}), [PAUSE_FIELD]: new Date(nowMs).toISOString() };
}

/** The profile after resuming: the field is null. Nothing else moves. */
export function resumedProfile(profile) {
  return { ...(profile || {}), [PAUSE_FIELD]: null };
}

/** "20 December", the day the pause began, in the person's local time. */
export function pausedSinceLabel(pausedAt) {
  const iso = validIso(pausedAt);
  if (!iso) return null;
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** The sentence the Coach tab and the check-in page show under the title. */
export function pausedLine(pausedAt) {
  const since = pausedSinceLabel(pausedAt);
  return since ? `Paused since ${since}. ${PAUSE_COPY.kept}` : PAUSE_COPY.kept;
}
