/**
 * The live link between the workout logger and its full-screen exercise detail
 * (LOC-960 piece 2, plan D1).
 *
 * The detail screen is pushed over ActiveWorkout, which stays mounted, so
 * everything the logger holds (entered values, scroll, completed sets, the rest
 * timer's end timestamp) is exactly where it was when the person comes back.
 * Functions and live objects cannot travel in navigation params, so the logger
 * publishes the few things the detail screen needs here while it is mounted:
 * the exercise and its plan facts for the Guide, the weight in the open set,
 * the prescribed rep range, and the one action the detail screen may take on
 * the logger, `applySet`, behind the explicit "Use" control. Reading never
 * writes: nothing on the detail screen changes the logger except that control.
 *
 * Module state, not React state: a tiny external store read through
 * useSyncExternalStore so the detail screen re-renders when the logger
 * republishes (for example after the person revisits a set), and a stale
 * context never outlives the logger (it clears on unmount).
 */
import { useSyncExternalStore } from 'react';

let current = null;
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => {
    try { fn(); } catch (_) { /* a throwing subscriber must not stop the others */ }
  });
}

/** Publish the logger's context (or null to clear it). */
export function publishWorkoutDetailContext(next) {
  current = next || null;
  emit();
}

/** The current context, or null when no logger is mounted. */
export function getWorkoutDetailContext() {
  return current;
}

export function subscribeWorkoutDetailContext(fn) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** React hook: the logger's context, re-read whenever it republishes. */
export function useWorkoutDetailContext() {
  return useSyncExternalStore(subscribeWorkoutDetailContext, getWorkoutDetailContext, getWorkoutDetailContext);
}
