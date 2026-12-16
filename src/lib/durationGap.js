/**
 * durationGap.js: find a long stretch with no logged activity in a workout, so
 * the finish can offer to correct a duration that includes a forgotten session
 * (brief section 7, decision 5). Pure; nothing here ends a workout or touches a
 * set.
 */

export const INACTIVITY_THRESHOLD_MS = 3 * 60 * 60 * 1000;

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
 * @returns {{ needsPrompt: boolean, recordedMinutes: number, suggestedMinutes: number, gapMinutes: number }}
 */
export function durationCorrectionOffer({ startTime, setTimes, endTime, thresholdMs = INACTIVITY_THRESHOLD_MS }) {
  const { gapMs } = longestInactivityGap({ startTime, setTimes, endTime });
  const totalMs = Math.max(0, Number(endTime) - Number(startTime));
  const recordedMinutes = Math.round(totalMs / 60000);
  const suggestedMinutes = Math.max(1, Math.round((totalMs - gapMs) / 60000));
  return {
    needsPrompt: gapMs >= thresholdMs,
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
