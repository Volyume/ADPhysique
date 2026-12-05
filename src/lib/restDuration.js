/**
 * restDuration: the one way a rest length is written on a settings control
 * (LOC-866, F-087).
 *
 * The Workout settings stepper wrote "45s" under a minute and "1:30" over it,
 * two formats on one control. It now always writes minutes and seconds
 * ("0:45", "1:30", "10:00"), the form the rest countdown itself uses.
 */

/**
 * @param {number|string|null|undefined} seconds
 * @returns {string} "m:ss"
 */
export function formatRestSeconds(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 90));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
