/**
 * useSessionStart (F-296): the screen side of the one start path in
 * src/lib/sessionStart.js. A door prepares its routine and calls
 * `begin(pending)`; the hook asks the readiness question (the shared
 * SessionIntentSheet, rendered by the screen from `sheetProps`) unless the
 * person turned it off or was already asked today, then commits. One start at a time: the ref is
 * synchronous so a rapid double tap cannot queue a second sheet-open that
 * resolves after the workout began (R2-1).
 */
import { startTransition, useRef, useState } from 'react';
import useAppStore from '../store/useAppStore';
import { appAlert } from '../components/AppAlert';
import { openLiveWorkout } from '../navigation/navigateCrossTab';
import { logError } from '../lib/errorLog';
import {
  commitSessionStart, isReadinessAskOff, loadShortOptions, NO_READINESS, refuseStartWhileLive, rememberTodaysReadiness, todaysReadiness,
} from '../lib/sessionStart';

// The longest the readiness sheet waits for its "Short on time" row.
const SHORT_CHOICES_WAIT_MS = 400;

export default function useSessionStart({ navigation, userId, startWorkout, setSessionAdjustments, toast }) {
  const [showSheet, setShowSheet] = useState(false);
  // The guard is a ref, so a start never redraws the door it began on just to refuse a second tap: that redraw (all of
  // Train, or a whole workout page) ran before anything was saved or opened, seconds on a slow phone. Only a screen
  // that draws `starting` (Today's button) is redrawn for it, in the same draw as the logger opening.
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);
  const drawsStartingRef = useRef(false);
  const activeWorkout = useAppStore((st) => st.activeWorkout);
  // "Short on time": the shorter versions of the workout waiting on the sheet.
  const [shortChoices, setShortChoices] = useState(null);
  const pendingRef = useRef(null);
  const flowRef = useRef(false);

  // Read from the store at the moment of asking: `activeWorkout` is what this door last drew.
  function refuseIfLive() {
    return refuseStartWhileLive({
      activeWorkout: useAppStore.getState().activeWorkout, alert: appAlert, openLive: () => openLiveWorkout(navigation),
    });
  }

  async function confirm(intent, readiness, short = null) {
    if (showSheet) setShowSheet(false);
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null; // taken once: two quick taps on the sheet started two workouts
    startingRef.current = true;
    // Answered (or passed over) on the sheet: not asked again today.
    if (showSheet) await rememberTodaysReadiness(userId, intent, readiness);
    // Another door may have started a workout since this one was asked for: it is never replaced.
    if (refuseIfLive()) {
      startingRef.current = false;
      return;
    }
    try {
      await commitSessionStart({
        userId, pending, intent, readiness, setSessionAdjustments, navigation, short,
        startWorkout: (workout, exercises) => {
          if (drawsStartingRef.current) setStarting(true);
          startWorkout(workout, exercises);
        },
      });
    } catch (e) {
      logError('useSessionStart.confirm', e, { userId, routineId: pending?.routineId, intent });
      toast.show('Could not start that workout. Please try again.', { variant: 'error' });
    }
    // The start is over once the commit has opened the logger (or failed above):
    // a hook that stays mounted, such as Train's tab root, must take the next
    // start. Latching `starting` here made every start after the first a dead tap.
    startingRef.current = false;
    // Behind the logger now, so it gives way to drawing the logger.
    if (drawsStartingRef.current) startTransition(() => setStarting(false));
    pendingRef.current = null;
  }

  /** Returns true when the start was taken (sheet opened or committed). */
  async function begin(pending) {
    if (!userId || !pending) return false;
    if (refuseStartWhileLive({ activeWorkout, alert: appAlert, openLive: () => openLiveWorkout(navigation) })) return false;
    if (flowRef.current || showSheet || startingRef.current) return false;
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
      // The "Short on time" row is given a moment to be ready, so the sheet opens at its full height instead of growing
      // under the thumb. A slower read never holds the sheet up: the row then joins it when it is ready.
      setShortChoices(null);
      const choices = loadShortOptions({ userId, pending }).then((found) => {
        if (pendingRef.current === pending) setShortChoices(found);
      });
      await Promise.race([choices, new Promise((done) => { setTimeout(done, SHORT_CHOICES_WAIT_MS); })]);
      // Another door ("Start a blank workout") may have started one during the wait: no sheet over a live workout.
      if (useAppStore.getState().activeWorkout) {
        pendingRef.current = null;
        return false;
      }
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
    short: shortChoices,
  };

  // `starting` clears itself when the commit ends; a screen may still clear it on focus.
  return {
    begin,
    get starting() { drawsStartingRef.current = true; return starting; },
    sheetProps,
    showSheet,
    resetStarting: () => { startingRef.current = false; setStarting(false); },
  };
}
