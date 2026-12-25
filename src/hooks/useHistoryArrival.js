/**
 * useHistoryArrival: for the workout screen, on a new phone whose restore is still bringing the past workouts back.
 *
 * An exercise whose history could not be read in time shows no suggested weight. This returns a number that goes up
 * once when that history is here after all, so the screen's load can run again. It waits while `isBusy()` (something is
 * typed, or a set is being saved), and never moves on a phone that holds nothing back (sync/historyHold.js).
 */
import { useEffect, useRef, useState } from 'react';
import { onHistoryArrival } from '../lib/sync/historyHold';

const LOOK_AGAIN_MS = 500;

export default function useHistoryArrival(exerciseId, isBusy) {
  const [version, setVersion] = useState(0);
  const busyRef = useRef(isBusy);
  busyRef.current = isBusy;
  useEffect(() => {
    if (!exerciseId) return undefined;
    let timer = null;
    const reload = () => {
      clearTimeout(timer);
      if (busyRef.current()) timer = setTimeout(reload, LOOK_AGAIN_MS);
      else setVersion((v) => v + 1);
    };
    const stop = onHistoryArrival(exerciseId, reload);
    return () => { stop(); clearTimeout(timer); };
  }, [exerciseId]);
  return version;
}
