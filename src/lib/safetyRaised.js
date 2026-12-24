/**
 * safetyRaised.js: "an ED-pattern flag was opened on this phone just now" (ux-review item 42, founder 24 Dec 2026).
 *
 * The flag itself lives in SQLite, and every surface keeps the verdict of its last read. This is the in-memory half:
 * database.js marks it in the same tick as the write that opens a flag, and src/hooks/useRaisedSafety.js re-renders
 * every mounted surface from it. It can only ADD a withhold on top of a surface's own read. Closing the mark lifts
 * nothing by itself: a surface that has read the open flag keeps that verdict until it reads again, as it always has.
 *
 * Bound to the account epoch, so a mark never outlives a sign-out. Holds no health data beyond "open". No imports
 * from the store or the database, so both may use it.
 */
import { currentEpoch } from './accountEpoch';

let open = null; // { userId, epoch }
const listeners = new Set();

function set(next) {
  open = next;
  listeners.forEach((fn) => { try { fn(); } catch (_) { /* one listener never stops the rest */ } });
}

export function markEdFlagOpened(userId) {
  if (userId && !edFlagRaisedFor(userId)) set({ userId, epoch: currentEpoch() });
}

export function markEdFlagClosed(userId) {
  if (open && open.userId === userId) set(null);
}

export function edFlagRaisedFor(userId) {
  return !!open && !!userId && open.userId === userId && open.epoch === currentEpoch();
}

export function subscribeEdFlagRaised(fn) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
