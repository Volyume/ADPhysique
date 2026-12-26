/**
 * A finished workout has been written on this phone (not synced: written). database.js says so on both finish
 * paths; Today reads its week again on it, so the card never waits for a sync or for the next full load.
 */
const listeners = new Set();

/** @param {() => void} fn @returns {() => void} unsubscribe */
export function subscribeWorkoutSaved(fn) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function notifyWorkoutSaved() {
  for (const fn of listeners) {
    try { fn(); } catch (_) { /* a listener must never fail a save */ }
  }
}
