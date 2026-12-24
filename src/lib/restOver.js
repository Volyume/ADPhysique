/**
 * restOver.js: when the last rest ran out, so the logger can say how far over the person is.
 *
 * The rest timer itself (useAppStore) ends at zero. This keeps one more fact beside it, in memory only: the moment it
 * ended by itself. A new rest, a logged set, Skip or the end of the workout clears it. It counts up from the wall clock,
 * so time with the phone locked is counted. After OVER_LIMIT_MS nobody is resting and it stops.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import useAppStore from '../store/useAppStore';

export const OVER_LIMIT_MS = 10 * 60 * 1000;
// The tick rounds to the nearest second, so a natural end can land half a second before the anchor.
const END_SLACK_MS = 700;

export const useRestOver = create(() => ({ since: null }));

const setCount = (list) => (list || []).reduce((n, e) => n + (e?.sets?.length || 0), 0);

/** What one store change means for the count up: a time (it just ran out), null (clear it) or undefined (no change). */
export function restOverChange(s, prev, now = Date.now()) {
  if (!s || !prev) return undefined;
  if (s.restTimerActive) return prev.restTimerActive ? undefined : null;
  if (s.activeWorkout?.id !== prev.activeWorkout?.id) return null;
  if (prev.restTimerActive) {
    const end = Number(prev.restTimerEndsAt);
    return Number.isFinite(end) && end > 0 && end <= now + END_SLACK_MS ? end : null;
  }
  if (s.workoutExercises !== prev.workoutExercises && setCount(s.workoutExercises) > setCount(prev.workoutExercises)) return null;
  return undefined;
}

useAppStore.subscribe?.((s, prev) => {
  const next = restOverChange(s, prev);
  if (next !== undefined && next !== useRestOver.getState().since) useRestOver.setState({ since: next });
});

/** Seconds since the rest ran out, ticking once a second; null when no rest has run out. */
export function useRestOverSeconds() {
  const since = useRestOver((s) => s.since);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since == null) return undefined;
    setNow(Date.now());
    const id = setInterval(() => {
      if (Date.now() - since > OVER_LIMIT_MS) useRestOver.setState({ since: null });
      else setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [since]);
  return since == null ? null : Math.max(0, Math.floor((Math.max(now, since) - since) / 1000));
}
