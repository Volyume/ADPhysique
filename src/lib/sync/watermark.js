/**
 * sync/watermark.js
 *
 * Per-table pull watermarks for incremental delta sync (GAP row 12b).
 *
 * The legacy pullFromCloud re-pulled every row of the heavy training
 * tables (workouts, workout_sets, routines, ...) on every foreground,
 * which grows without bound as a user's history grows. migrate_012
 * already added updated_at + a (user_id, updated_at DESC) index to those
 * tables, so a pull can ask the cloud for only rows changed since the
 * last pull. This module stores that "last pulled" timestamp per
 * (user, table) and computes how far to advance it.
 *
 * Self-healing by design: the watermark lives in AsyncStorage, which
 * sign-out clears (the wipe hammer), so the next sign-in has no cursor
 * and does a FULL pull. Any row an incremental pass could theoretically
 * miss (cross-device clock skew) is recovered then. The fast path only
 * ever skips re-pulling rows we already have.
 *
 * Advancement rule: newCursor = max(existing, max updated_at received).
 * The query uses `.gte(cursorIso)` so the boundary row is re-pulled
 * (an idempotent INSERT OR REPLACE), which means a row written with the
 * exact boundary timestamp is never skipped.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const PULL_WM_PREFIX = '@volyume_pull_wm_';
export const PUSH_WM_PREFIX = '@volyume_push_wm_';

function key(userId, table) {
  return `${PULL_WM_PREFIX}${userId}_${table}`;
}

function pushKey(userId, table) {
  return `${PUSH_WM_PREFIX}${userId}_${table}`;
}

/** Parse an ISO/ms timestamp to ms, or 0 when unusable. */
export function toMs(t) {
  if (t == null) return 0;
  if (typeof t === 'number') return Number.isFinite(t) ? t : 0;
  const p = Date.parse(t);
  return Number.isFinite(p) ? p : 0;
}

/** ISO string for a ms value (the shape PostgREST `.gte` expects). */
export function isoFromMs(ms) {
  return new Date(ms).toISOString();
}

/**
 * Highest updated_at (in ms) across a row set, 0 if none. Tolerant of
 * snake_case rows (updated_at) straight off PostgREST.
 */
export function maxUpdatedAtMs(rows, field = 'updated_at') {
  if (!Array.isArray(rows)) return 0;
  let max = 0;
  for (const r of rows) {
    const ms = toMs(r?.[field]);
    if (ms > max) max = ms;
  }
  return max;
}

/**
 * The cursor to advance to after a pull: never moves backwards.
 */
export function nextWatermark(existingMs, receivedRows, field = 'updated_at') {
  return Math.max(toMs(existingMs), maxUpdatedAtMs(receivedRows, field));
}

/** Read the stored pull watermark (ms) for a table, 0 when absent. */
export async function getPullWatermark(userId, table) {
  if (!userId || !table) return 0;
  try {
    const raw = await AsyncStorage.getItem(key(userId, table));
    return usableCursor(toMs(raw ? Number(raw) : 0));
  } catch {
    return 0;
  }
}

/**
 * A cursor must never sit in this phone's future. A row stamped by a fast clock
 * (another phone's, or this one before its clock was corrected) would carry the
 * cursor past every change made until that time arrives, and none of them would
 * travel. A future value is stored a little before now instead; the few rows
 * inside the margin go again, which is idempotent.
 */
const CLOCK_MARGIN_MS = 10 * 60 * 1000;
export function clampCursor(ms, now = Date.now()) {
  return ms > now ? now - CLOCK_MARGIN_MS : ms;
}
/** A stored cursor already in the future is unusable: start again from none. */
export function usableCursor(ms, now = Date.now()) {
  return ms > now ? 0 : ms;
}

/** Persist the pull watermark (ms) for a table. Never throws. */
export async function setPullWatermark(userId, table, ms) {
  if (!userId || !table || !Number.isFinite(ms) || ms <= 0) return;
  try {
    await AsyncStorage.setItem(key(userId, table), String(clampCursor(ms)));
  } catch { /* tolerate */ }
}

/**
 * Push watermarks mirror the pull ones but track the highest updated_at
 * we have already pushed to cloud for a table, so a repeat syncAll
 * (foreground, reconnect, 15-min timer) doesn't re-upsert the entire
 * history every cycle. Only ever advanced after a CLEAN push (zero
 * failures), so a row that failed to upload is retried next cycle rather
 * than skipped. Same self-healing property as the pull side: sign-out
 * clears AsyncStorage, so the next sign-in has no cursor and pushes
 * everything. Safe only for tables whose rows are immutable once
 * pushed (e.g. completed workouts + their sets); do not key it on a
 * table whose rows can change without their updated_at advancing.
 */
export async function getPushWatermark(userId, table) {
  if (!userId || !table) return 0;
  try {
    const raw = await AsyncStorage.getItem(pushKey(userId, table));
    return usableCursor(toMs(raw ? Number(raw) : 0));
  } catch {
    return 0;
  }
}

/** Persist the push watermark (ms) for a table. Never throws. */
export async function setPushWatermark(userId, table, ms) {
  if (!userId || !table || !Number.isFinite(ms) || ms <= 0) return;
  try {
    await AsyncStorage.setItem(pushKey(userId, table), String(clampCursor(ms)));
  } catch { /* tolerate */ }
}

/**
 * What a table's push last sent, row by row, for tables whose rows can change
 * without their updated_at advancing (routines and their exercises), so a plain
 * watermark would miss edits. `{ [rowId]: signature }`: a row whose signature
 * matches is already in the cloud and is not sent again. Recorded only after a
 * chunk is accepted. Under the push prefix, so sign-out and a backup restore
 * forget it and the next push is complete.
 */
const sentKey = (userId, table) => pushKey(userId, `${table}_rows`);

export async function getSentRows(userId, table) {
  try {
    const v = JSON.parse(await AsyncStorage.getItem(sentKey(userId, table)));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export async function setSentRows(userId, table, sent) {
  try {
    await AsyncStorage.setItem(sentKey(userId, table), JSON.stringify(sent));
  } catch { /* tolerate: the rows go again */ }
}

/** A 53-bit hash of a row's values (cyrb53), short enough to keep one per row. */
export function rowSignature(row) {
  const s = Object.values(row).join('\u0001');
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * B4: remove every pull and push watermark for one user (all tables).
 *
 * Sign-out wipes SQLite and then AsyncStorage. If the SQLite wipe lands and
 * the AsyncStorage clear fails, the surviving pull watermarks make the next
 * pull incremental over an EMPTY database (only rows newer than the cursor
 * come back). Sign-out removes these first, so any failure after this point
 * leaves a cursor-less user, whose next pull is full. Throws on a storage
 * failure so the caller can decide; scoped to this user's keys only.
 *
 * @param {string} userId
 * @returns {Promise<number>} how many keys were removed
 */
export async function clearWatermarksForUser(userId) {
  if (!userId) return 0;
  const pull = `${PULL_WM_PREFIX}${userId}_`;
  const push = `${PUSH_WM_PREFIX}${userId}_`;
  const keys = await AsyncStorage.getAllKeys();
  const mine = (keys ?? []).filter((k) => typeof k === 'string' && (k.startsWith(pull) || k.startsWith(push)));
  if (mine.length > 0) await AsyncStorage.multiRemove(mine);
  return mine.length;
}

/**
 * After a backup restore: forget what this user has pushed, so every restored
 * row is offered to the cloud once (the cloud still refuses an older write).
 * The food push keeps its own cursor key (sync/tables/foodDomain.js).
 */
export async function clearPushWatermarksForUser(userId) {
  if (!userId) return 0;
  const push = `${PUSH_WM_PREFIX}${userId}_`;
  const food = `@volyume_food_last_pushed_${userId}`;
  const keys = await AsyncStorage.getAllKeys();
  const mine = (keys ?? []).filter((k) => typeof k === 'string' && (k.startsWith(push) || k === food));
  if (mine.length > 0) await AsyncStorage.multiRemove(mine);
  return mine.length;
}

/**
 * Reset and restore (founder answer 2026-10-17): remove every pull and push
 * watermark on this phone, for every user.
 *
 * Used only when the local database file has been deleted and no signed-in
 * user is known, so there is no single user to scope the clear to. Any
 * surviving cursor would make the next pull incremental over an EMPTY
 * database, so every key under the two watermark prefixes goes; no other
 * key is touched. Throws on a storage failure so the caller can decide.
 *
 * @returns {Promise<number>} how many keys were removed
 */
export async function clearAllWatermarks() {
  const keys = await AsyncStorage.getAllKeys();
  const all = (keys ?? []).filter((k) => typeof k === 'string' && (k.startsWith(PULL_WM_PREFIX) || k.startsWith(PUSH_WM_PREFIX)));
  if (all.length > 0) await AsyncStorage.multiRemove(all);
  return all.length;
}
