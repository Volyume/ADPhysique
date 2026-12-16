// F-168: measure before changing. Times a screen from its first render to
// the first effect after that render is committed (which runs after the
// frame is drawn), and logs it once per mount with the screen's name. The
// register asks for this number on Diary, Home, Plans, ExerciseDetail and
// the logger before any list is rebuilt. Report only: nothing reads it.
import { useEffect, useRef } from 'react';

export function firstPaintReport(screen, startedAt, now = Date.now()) {
  return { screen, firstPaintMs: Math.max(0, now - startedAt) };
}

export default function useFirstPaintTiming(screen) {
  const startedAt = useRef(null);
  if (startedAt.current === null) startedAt.current = Date.now();
  useEffect(() => {
    // Report only: a missing or failing logger never reaches the screen.
    try {
      // eslint-disable-next-line global-require
      require('../lib/errorLog').logInfo('Screen.firstPaint', screen, firstPaintReport(screen, startedAt.current));
    } catch (_) { /* measurement never blocks a screen */ }
  }, [screen]);
}
