/**
 * useLocalDayChange: calls `onChange` when the local calendar day turns over
 * while the screen is left on. Coming back to the foreground is already covered
 * by each screen's own AppState listener; nothing covered midnight passing with
 * the app open.
 */
import { useEffect, useRef } from 'react';
import { msToNextDayCheck, todayLocalKey } from '../lib/dayKey';

export default function useLocalDayChange(onChange) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    let day = todayLocalKey();
    let timer = null;
    const arm = () => {
      timer = setTimeout(() => {
        const today = todayLocalKey();
        if (today !== day) {
          day = today;
          onChangeRef.current?.();
        }
        arm();
      }, msToNextDayCheck(Date.now()));
    };
    arm();
    return () => clearTimeout(timer);
  }, []);
}
