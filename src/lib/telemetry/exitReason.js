/**
 * The "why did you leave" reasons for a thrown-away workout (growth telemetry,
 * founder brief 2026-10-19). Lead ruling 2026-12-23: no question after a
 * discard, so nothing opens them automatically; the reason list and its sender
 * stay with the telemetry catalogue.
 */
import { trackNow } from './growth';

/** The chips, in order: label shown, schema value sent. */
export const WORKOUT_DISCARD_REASONS = Object.freeze([
  { text: 'No time', reason: 'no_time' },
  { text: 'Felt off', reason: 'felt_off' },
  { text: 'App problem', reason: 'app_problem' },
  { text: 'Just looking', reason: 'just_browsing' },
  { text: 'Other', reason: 'other' },
]);

/** Record the person's chosen reason. */
export function sendWorkoutDiscardReason(reason) {
  trackNow('exit_reason_given', { moment: 'workout_discard', reason });
}
