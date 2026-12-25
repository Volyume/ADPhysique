/**
 * durationGap.js: find a long stretch with no logged activity in a workout, so
 * the finish can offer to correct a duration that includes a forgotten session
 * (brief section 7, decision 5). Pure; nothing here ends a workout or touches a
 * set.
 */

export const INACTIVITY_THRESHOLD_MS = 3 * 60 * 60 * 1000;
/** Three or more sets inside this were not trained in that time: they were written down afterwards. */
export const SHORT_SESSION_MS = 2 * 60 * 1000;
const SHORT_SESSION_SETS = 3;
// A real session's worth of sets in under ten minutes, at less than a minute for each set and its rest, is asked about too.
const QUICK_SESSION_MS = 10 * 60 * 1000;
const QUICK_SESSION_SETS = 6;
const QUICK_SET_MS = 60 * 1000;
/** Longer than this without one long gap is a clock left running through a day. */
export const LONG_SESSION_MS = 5 * 60 * 60 * 1000;
// A set and its rest, for the length offered in place of a time that is plainly not the session's.
const MINUTES_PER_SET = 3;

/**
 * The longest gap with no logged set, between the start, each set's time and
 * the finish. Set times are sorted here (any order) and times outside the
 * start-to-finish window are clamped into it.
 * @param {{ startTime: number, setTimes: Array<number|string|null>, endTime: number }} args
 * @returns {{ gapMs: number, gapStartMs: number|null, gapEndMs: number|null }}
 */
export function longestInactivityGap({ startTime, setTimes, endTime }) {
  const start = Number(startTime);
  const end = Number(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { gapMs: 0, gapStartMs: null, gapEndMs: null };
  }
  const times = (Array.isArray(setTimes) ? setTimes : [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => Math.min(Math.max(n, start), end))
    .sort((a, b) => a - b);
  const points = [start, ...times, end];
  let best = { gapMs: 0, gapStartMs: null, gapEndMs: null };
  for (let i = 1; i < points.length; i += 1) {
    const gap = points[i] - points[i - 1];
    if (gap > best.gapMs) best = { gapMs: gap, gapStartMs: points[i - 1], gapEndMs: points[i] };
  }
  return best;
}

/**
 * Whether the finish should offer a duration correction, and what to suggest.
 * Suggested minutes = the recorded duration minus the longest gap: the time
 * from the start to the last set before the gap, plus any activity after it
 * (a gap after the last set drops the idle tail). At least 1 minute.
 * `reason` says why it asks: 'gap', 'short' (three or more sets in under two minutes,
 * or six or more in under ten at less than a minute each) or 'long' (over five hours). For
 * the last two the offered length is the sets at three minutes each, since nothing in the clock can be trusted.
 * @returns {{ needsPrompt: boolean, reason: ?('gap'|'short'|'long'), setCount: number, recordedMinutes: number, suggestedMinutes: number, gapMinutes: number }}
 */
export function durationCorrectionOffer({ startTime, setTimes, endTime, thresholdMs = INACTIVITY_THRESHOLD_MS }) {
  const { gapMs } = longestInactivityGap({ startTime, setTimes, endTime });
  const totalMs = Math.max(0, Number(endTime) - Number(startTime));
  const recordedMinutes = Math.round(totalMs / 60000);
  const setCount = Array.isArray(setTimes) ? setTimes.length : 0;
  const reason = gapMs >= thresholdMs ? 'gap'
    : totalMs > 0 && ((totalMs < SHORT_SESSION_MS && setCount >= SHORT_SESSION_SETS)
      || (totalMs < QUICK_SESSION_MS && setCount >= QUICK_SESSION_SETS && totalMs < setCount * QUICK_SET_MS)) ? 'short'
      : totalMs > LONG_SESSION_MS ? 'long' : null;
  if (reason === 'short' || reason === 'long') {
    return { needsPrompt: true, reason, setCount, recordedMinutes, suggestedMinutes: Math.max(1, setCount * MINUTES_PER_SET), gapMinutes: Math.round(gapMs / 60000) };
  }
  const suggestedMinutes = Math.max(1, Math.round((totalMs - gapMs) / 60000));
  return {
    needsPrompt: reason != null,
    reason,
    setCount,
    recordedMinutes,
    suggestedMinutes: Math.min(suggestedMinutes, Math.max(1, recordedMinutes)),
    gapMinutes: Math.round(gapMs / 60000),
  };
}

/** Parse the minutes a person typed: a whole number of at least 1, else null. */
export function parseCorrectedMinutes(text) {
  const n = Number(String(text ?? '').trim());
  return Number.isInteger(n) && n >= 1 && n <= 24 * 60 ? n : null;
}
