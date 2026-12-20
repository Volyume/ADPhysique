/**
 * The "Resume workout?" decision, pure (Lane P-2, usability round one 2026-12-20).
 *
 * The logger offers "Resume workout?" when a session has had no activity for
 * more than four hours. It used to ask only on mount, so a person who left the
 * phone on the logger overnight, or came back from another screen, was never
 * asked. The same rule now runs when the logger regains focus and when the app
 * returns to the foreground. Same threshold, same sheet, same buttons; this
 * file only answers "should it open now?".
 *
 * Quiet by design: never while a rest timer is live, never while a set row
 * holds an unlogged change, never while the sheet is already open, and never
 * twice for the same pause (offeredFor remembers the lastActivityAt it asked
 * about; answering "Resume" stamps a new lastActivityAt, so the next ask needs
 * another four hours of inactivity).
 */
export const STALE_WORKOUT_MS = 4 * 60 * 60 * 1000;

/**
 * @param {{ lastActivityAt: (number|null|undefined), now: number, offeredFor: (number|null|undefined),
 *   sheetOpen?: boolean, restActive?: boolean, hasUnloggedEntry?: boolean, guarded?: boolean }} p
 *   guarded: true for the focus and foreground triggers (the rest/unlogged guards apply);
 *   false for the original mount check, which keeps its old behaviour.
 */
export function shouldOfferResume({ lastActivityAt, now, offeredFor, sheetOpen = false, restActive = false, hasUnloggedEntry = false, guarded = true }) {
  if (!lastActivityAt || !Number.isFinite(lastActivityAt)) return false;
  if (sheetOpen) return false;
  if (!(now - lastActivityAt > STALE_WORKOUT_MS)) return false;
  if (offeredFor === lastActivityAt) return false;
  if (guarded && (restActive || hasUnloggedEntry)) return false;
  return true;
}
