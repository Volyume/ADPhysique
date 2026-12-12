/**
 * pendingSessionDelete.js: the five seconds between "Delete" and the delete (F-228).
 *
 * Deleting a past session used to be at once and for good. Now the session
 * leaves the History list the moment it is deleted (the only surface that
 * filters on `pendingDeletes`; Today and Progress still show it until the window
 * closes) and is really removed (the local
 * rows, then the cloud tombstone through the caller's `commit`) only when the
 * Undo window closes. Undo puts it straight back, because nothing has been
 * removed yet. The same rule the logger uses for a deleted set: a process kill
 * inside the window leaves the session stored, which is the cost of an Undo that
 * cannot lose a session.
 *
 * Module state, not component state: the Summary screen that starts a delete
 * goes back to History at once, and the window must outlive it.
 */
export const SESSION_DELETE_UNDO_MS = 5000;

const pending = new Map(); // workoutId -> { timer, commit }
const listeners = new Set();

function emit() {
  for (const l of [...listeners]) {
    try { l(); } catch (_) { /* a listener never blocks the delete */ }
  }
}

/** The ids hidden while their Undo window is open. */
export function pendingDeleteIds() {
  return new Set(pending.keys());
}

export function subscribePendingDeletes(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function run(workoutId) {
  const entry = pending.get(workoutId);
  if (!entry) return;
  clearTimeout(entry.timer);
  pending.delete(workoutId);
  try {
    await entry.commit();
  } finally {
    emit();
  }
}

/**
 * Start the window. `commit` does the real delete and runs once, when the
 * window closes.
 */
export function scheduleSessionDelete(workoutId, commit, ms = SESSION_DELETE_UNDO_MS) {
  if (!workoutId || typeof commit !== 'function') return;
  if (pending.has(workoutId)) return;
  const timer = setTimeout(() => { run(workoutId).catch(() => {}); }, ms);
  pending.set(workoutId, { timer, commit });
  emit();
}

/** Undo: the session was never removed, so cancelling the timer is all it takes. */
export function cancelSessionDelete(workoutId) {
  const entry = pending.get(workoutId);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pending.delete(workoutId);
  emit();
  return true;
}
