/**
 * routineVersionSnapshot.js - the previous version of a routine, kept when a
 * finished workout updates it, so the lifter can put it back.
 *
 * ONE snapshot per routine: a later update replaces it. It holds what a
 * faithful restore needs: every routine_exercises row as it was (exercise,
 * order, set count, rep range, notes, rest, starting weight, superset or
 * circuit group), the date, the workout it came from and the plain-words list
 * of what the update changed.
 *
 * AsyncStorage, device-local, keyed by account and routine (the pattern of
 * reEntryEaseState.js): no cloud schema change and no sync. So the restore
 * option exists only on the device that made the update, and not after a
 * reinstall or a data clear. Completed workouts are never part of it.
 *
 * Pure helpers (buildSnapshot, noticeState, updatedOnLabel) carry the rules;
 * the I/O is best effort and never throws.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logWarn } from './errorLog';
import { formatDate } from './displayFormat';

const KEY_PREFIX = '@volyume_routine_prev_version_';
export const SNAPSHOT_VERSION = 1;

export const snapshotKey = (userId, routineId) => `${KEY_PREFIX}${userId}_${routineId}`;

/**
 * @param {object} args
 * @param {string} args.routineId
 * @param {Array<{routineExercise: object}>} args.rows getRoutineExercisesWithDetails rows, in routine order
 * @param {?string} args.workoutId the workout the update came from
 * @param {string[]} args.changes plain-words list of what the update changed
 * @param {number} [args.savedAt] epoch ms
 */
export function buildSnapshot({ routineId, rows, workoutId = null, changes = [], savedAt = Date.now() }) {
  return {
    v: SNAPSHOT_VERSION,
    routineId,
    savedAt,
    workoutId,
    changes: Array.isArray(changes) ? changes.filter((c) => typeof c === 'string') : [],
    startedSince: false,
    rows: (Array.isArray(rows) ? rows : []).map((r) => r?.routineExercise).filter(Boolean).map((re) => ({ ...re })),
  };
}

/**
 * Where the restore option shows:
 * - plan: the notice on the routine's detail screen, while a snapshot exists.
 * - startLine: the one line where the routine is started, only until that
 *   routine has been started once since the update.
 */
export function noticeState(snapshot) {
  const has = !!snapshot && snapshot.v === SNAPSHOT_VERSION && Array.isArray(snapshot.rows);
  return { plan: has, startLine: has && !snapshot.startedSince };
}

/** "16 Dec", the day the update was made. */
export function updatedOnLabel(snapshot) {
  const t = Number(snapshot?.savedAt);
  return Number.isFinite(t) ? formatDate(new Date(t), 'short') : '';
}

export async function saveSnapshot(userId, snapshot) {
  if (!userId || !snapshot?.routineId) return false;
  try {
    await AsyncStorage.setItem(snapshotKey(userId, snapshot.routineId), JSON.stringify(snapshot));
    return true;
  } catch (e) {
    logWarn('routineVersionSnapshot.save', e?.message);
    return false;
  }
}

export async function loadSnapshot(userId, routineId) {
  if (!userId || !routineId) return null;
  try {
    const raw = await AsyncStorage.getItem(snapshotKey(userId, routineId));
    if (!raw) return null;
    const s = JSON.parse(raw);
    return noticeState(s).plan ? s : null;
  } catch (e) {
    logWarn('routineVersionSnapshot.load', e?.message);
    return null;
  }
}

export async function clearSnapshot(userId, routineId) {
  if (!userId || !routineId) return;
  try { await AsyncStorage.removeItem(snapshotKey(userId, routineId)); } catch (e) { logWarn('routineVersionSnapshot.clear', e?.message); }
}

/** The routine has been started once since the update: the start line goes. */
export async function markSnapshotStarted(userId, routineId) {
  const s = await loadSnapshot(userId, routineId);
  if (!s || s.startedSince) return;
  await saveSnapshot(userId, { ...s, startedSince: true });
}
