/**
 * The year-of-lifts notification body (docs/NOTIFICATIONS_LOCKED.md, LOC-742
 * Step 3, decision D232).
 *
 * D231 ruling 8 named the Coach tab because Progress had been folded into it.
 * D232 puts Progress back on the bar when the redesign flag is on, and the owner
 * approved "Progress tab" for that shell (2026-11-30). The words are tied to the
 * flag so the copy never points at a tab that is not there. Pure.
 */
import { REDESIGN_ENABLED } from '../redesign';

export function yearOfLiftsBody(redesign = REDESIGN_ENABLED) {
  const tab = redesign ? 'Progress' : 'Coach';
  return `What a year. Your wrap-up is ready, swipe through it on the ${tab} tab.`;
}
