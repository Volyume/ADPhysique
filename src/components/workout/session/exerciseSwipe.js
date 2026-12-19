/**
 * exerciseSwipe: the decision behind swiping between exercises in the workout logger.
 *
 * Pure: no gesture library, no store. The page gesture (useExerciseSwipeGesture) hands it what the finger did and where
 * the lifter is, and it answers 'next', 'previous' or null. The screen then calls the SAME handlers the Next exercise
 * and Previous exercise buttons call; the swipe is only another trigger.
 *
 *  - Swipe LEFT (dx < 0) = next exercise. Swipe RIGHT (dx > 0) = previous exercise.
 *  - Travel: at least SWIPE_DISTANCE px, or a quick flick (at least SWIPE_FLICK_VELOCITY px/s) over at least
 *    SWIPE_MIN_FLICK_DISTANCE px.
 *  - Mostly horizontal: vertical travel above HORIZONTAL_RATIO of the horizontal travel is a scroll, not a swipe. 0.75
 *    (about 37 degrees) since the owner's phone review, 19 Dec 2026: a thumb swipe arcs, and at 0.6 a 100 px swipe with
 *    61 px of drift was dropped. A drag that starts vertical never gets here: the gesture fails at 24 px vertical first.
 *  - First exercise: a right swipe does nothing. Last exercise (`isLast`: nothing after it still counts, the same
 *    test the Next button uses): a left swipe does nothing, because there is no Next exercise there (the slot is empty).
 *  - `blocked` (keyboard or number bar open, a sheet or prompt open, the rest overlay up) always answers null.
 */

export const SWIPE_DISTANCE = 64;
export const SWIPE_FLICK_VELOCITY = 600;
export const SWIPE_MIN_FLICK_DISTANCE = 32;
export const HORIZONTAL_RATIO = 0.75;
/** Pixels from the left screen edge where the page gesture never starts (the iOS system back swipe lives there). */
export const LEFT_EDGE_GUARD = 24;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * @param {{dx:number, dy?:number, vx?:number, index:number, count:number, isLast?:boolean, blocked?:boolean}} p
 * @returns {'next'|'previous'|null}
 */
export function exerciseSwipeTarget({ dx, dy = 0, vx = 0, index, count, isLast, blocked = false } = {}) {
  if (blocked) return null;
  const x = num(dx);
  const y = num(dy);
  const v = num(vx);
  const i = num(index);
  const n = num(count);
  if (n < 2 || i < 0 || i >= n) return null;
  if (x === 0) return null;
  const travel = Math.abs(x);
  if (Math.abs(y) > travel * HORIZONTAL_RATIO) return null;
  const farEnough = travel >= SWIPE_DISTANCE;
  // A flick must also point the way the finger moved.
  const flicked = travel >= SWIPE_MIN_FLICK_DISTANCE && Math.abs(v) >= SWIPE_FLICK_VELOCITY && Math.sign(v) === Math.sign(x);
  if (!farEnough && !flicked) return null;
  if (x < 0) {
    const last = typeof isLast === 'boolean' ? isLast : i >= n - 1;
    return last ? null : 'next';
  }
  return i > 0 ? 'previous' : null;
}
