/**
 * useSessionStart (F-296): the screen side of the one start path in
 * src/lib/sessionStart.js. A door prepares its routine and calls
 * `begin(pending)`; the hook asks the readiness question (the shared
 * SessionIntentSheet, rendered by the screen from `sheetProps`) unless the
 * person turned it off or was already asked today, then commits. One start at a time: the ref is
 * synchronous so a rapid double tap cannot queue a second sheet-open that
 * resolves after the workout began (R2-1).
 */
import { useRef, useState } from 'react';
import useAppStore from '../store/useAppStore';
import { appAlert } from '../components/AppAlert';
import { openLiveWorkout } from '../navigation/navigateCrossTab';
import { logError } from '../lib/errorLog';
import {
  commitSessionStart, isReadinessAskOff, NO_READINESS, refuseStartWhileLive, rememberTodaysReadiness, todaysReadiness,
} from '../lib/sessionStart';

export default function useSessionStart({ navigation, userId, startWorkout, setSessionAdjustments, toast }) {
  const [showSheet, setShowSheet] = useState(false);
  const [starting, setStarting] = useState(false);
  const activeWorkout = useAppStore((st) => st.activeWorkout);
  const pendingRef = useRef(null);
  const flowRef = useRef(false);

  async function confirm(intent, readiness) {
    setShowSheet(false);
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null; // taken once: two quick taps on the sheet started two workouts
    setStarting(true);
    // Answered (or passed over) on the sheet: not asked again today.
    if (showSheet) await rememberTodaysReadiness(userId, intent, readiness);
    try {
      await commitSessionStart({
        userId, pending, intent, readiness, startWorkout, setSessionAdjustments, navigation,
      });
    } catch (e) {
      setStarting(false);
      logError('useSessionStart.confirm', e, { userId, routineId: pending?.routineId, intent });
      toast.show('Could not start that workout. Please try again.', { variant: 'error' });
    }
    // The start is over once the commit has opened the logger (or failed above):
    // a hook that stays mounted, such as Train's tab root, must take the next
    // start. Latching `starting` here made every start after the first a dead tap.
    setStarting(false);
    pendingRef.current = null;
  }

  /** Returns true when the start was taken (sheet opened or committed). */
  async function begin(pending) {
    if (!userId || !pending) return false;
    if (refuseStartWhileLive({ activeWorkout, alert: appAlert, openLive: () => openLiveWorkout(navigation) })) return false;
    if (flowRef.current || showSheet || starting) return false;
    flowRef.current = true;
    try {
      pendingRef.current = pending;
      if (await isReadinessAskOff()) {
        await confirm(null, NO_READINESS);
        return true;
      }
      // Already asked today: go straight in with the answer given then.
      const earlier = await todaysReadiness(userId);
      if (earlier) {
        await confirm(earlier.intent, earlier.readiness);
        return true;
      }
      // The sheet clears any readiness from a previously-cancelled prompt each
      // time it opens, so each session starts from blank chips.
      setShowSheet(true);
      return true;
    } finally {
      flowRef.current = false;
    }
  }

  const sheetProps = {
    visible: showSheet,
    onClose: () => { setShowSheet(false); pendingRef.current = null; },
    onConfirm: confirm,
  };

  // `starting` clears itself when the commit ends; a screen may still clear it on focus.
  return { begin, starting, sheetProps, showSheet, resetStarting: () => setStarting(false) };
}
