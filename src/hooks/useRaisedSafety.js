/**
 * useRaisedSafety: what has been RAISED, live, for a surface that holds the verdict of an earlier read (ux-review
 * item 42, founder 24 Dec 2026).
 *
 *   scoff   the saved Wellbeing check score is positive now (the store's profile, which the check writes)
 *   scoffHeld  `scoff`, kept until the surface is opened again once it has been positive while the surface was up. For
 *           the pushed pages whose own read never held the score (founder ruling 24 Dec 2026: Nutrition targets, Body
 *           metrics, the workout summary, the share card, Year of lifts), so a lowered score never lifts one in place
 *   edFlag  an ED-pattern flag was opened on this phone (src/lib/safetyRaised.js)
 *
 * A surface ORs these on top of its own loaded verdict (the raise* helpers in src/lib/safetyState.js), so a raise
 * withholds on the same render. It never lifts anything: false here means "use the loaded verdict", so lowering a
 * score or clearing a flag still waits for whatever that surface waited for before. Use `edFlag` alone on a surface
 * whose own rule does not include the screening score.
 */
import { useMemo, useRef, useSyncExternalStore } from 'react';
import useAppStore from '../store/useAppStore';
import { deriveSafetyState } from '../lib/safetyState';
import { edFlagRaisedFor, subscribeEdFlagRaised } from '../lib/safetyRaised';

export default function useRaisedSafety(explicitUserId) {
  const storeUserId = useAppStore((s) => s.user?.id);
  const scoffScore = useAppStore((s) => s.userProfile?.scoffScore);
  const userId = explicitUserId ?? storeUserId;
  const edFlag = useSyncExternalStore(subscribeEdFlagRaised, () => edFlagRaisedFor(userId));
  const scoff = deriveSafetyState({ scoffScore }).scoffPositive;
  const heldFor = useRef(null);
  if (scoff) heldFor.current = userId ?? null;
  const scoffHeld = scoff || (!!userId && heldFor.current === userId);
  return useMemo(() => ({ scoff, scoffHeld, edFlag }), [scoff, scoffHeld, edFlag]);
}
