/**
 * setTickGuard.js: one touch logs one set.
 *
 * Ticking a set moves the table: on a first-time lift the opening line and the warm-up card leave above it, so the next
 * set's Done box lands exactly where the finger still is. A second touch of the same spot (a double tap, a finger that
 * bounced) then logged the next set too, or opened the sheet of the set just logged. A repeat is a touch on the same spot
 * within a second of the touch that logged; a deliberate tick on the next set is one row lower and stays live.
 *
 * The times are the touch's own (nativeEvent.timestamp), not the moment the app got round to it, so a busy phone cannot
 * stretch a double tap into two sets. A tick with no position (a screen reader, a notification) is never a repeat.
 *
 * Pure: no I/O, no clock.
 */
export const REPEAT_TOUCH_MS = 1000;
export const REPEAT_TOUCH_DP = 28; // half a row: under it the finger has not moved to another set

/** The time and height of a press event, or null when it carries none. */
export function touchOf(event) {
  const n = event?.nativeEvent;
  const at = Number(n?.timestamp);
  const y = Number(n?.pageY);
  return n?.timestamp != null && n?.pageY != null && Number.isFinite(at) && Number.isFinite(y) ? { at, y } : null;
}

/** True when `touch` is the finger that logged (`logged`) coming down again on the same spot. */
export function isRepeatTouch(logged, touch) {
  if (!logged || !touch) return false;
  const gap = touch.at - logged.at;
  return gap >= 0 && gap < REPEAT_TOUCH_MS && Math.abs(touch.y - logged.y) < REPEAT_TOUCH_DP;
}
