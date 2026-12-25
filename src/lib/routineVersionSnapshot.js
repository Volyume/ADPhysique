/**
 * routineVersionSnapshot.js - the previous version of a routine, kept when a
 * finished workout updates it, so the lifter can put it back.
 *
 * ONE snapshot per routine: a later update replaces it. It holds what a
 * faithful restore needs: every routine_exercises row as it was (exercise,
 * order, set count, rep range, notes, rest, starting weight, superset or
 * circuit group), the date, the workout it came from and the plain-words list
 * of what the update changed. For a programme routine it also holds the plan
 * it belonged to (programme, its creation stamp and the running block) and the
 * plan facts from before, so a restore brings back the ladder, typed counts and
 * every fact keyed to a row. A snapshot whose plan has since changed (another
 * programme, a new block, a regenerated plan) is cleared quietly, never offered.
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
 * @param {?object} [args.identity] readPlanIdentity output: the plan the routine belonged to
 * @param {?object} [args.planFacts] getProgrammePlanFacts output from before the update
 * @param {number} [args.savedAt] epoch ms
 */
export function buildSnapshot({
  routineId, rows, workoutId = null, changes = [], identity = null, planFacts = null, savedAt = Date.now(),
}) {
  return {
    v: SNAPSHOT_VERSION,
    routineId,
    savedAt,
    workoutId,
    changes: Array.isArray(changes) ? changes.filter((c) => typeof c === 'string') : [],
    startedSince: false,
    noticeDone: false,
    partialRestore: [],
    identity: identity ?? null,
    planFacts: planFacts ?? null,
    rows: (Array.isArray(rows) ? rows : []).map((r) => r?.routineExercise).filter(Boolean).map((re) => ({ ...re })),
  };
}

/**
 * Where the update is mentioned:
 * - plan: the notice on the routine's detail screen, while a snapshot exists.
 * - startLine: Train's "Updated last time" on the workout's row, only until
 *   that routine has been started once since the update.
 * The logger's one-off notice has its own rule, sessionNoticeDue.
 */
export function noticeState(snapshot) {
  const has = !!snapshot && snapshot.v === SNAPSHOT_VERSION && Array.isArray(snapshot.rows);
  // After a restore that only partly worked, "the version you updated last time" is no longer true.
  const partial = has && Array.isArray(snapshot.partialRestore) && snapshot.partialRestore.length > 0;
  return { plan: has, startLine: has && !snapshot.startedSince && !partial };
}

/**
 * The logger's one-off notice: until it is dismissed, a set is logged or the
 * version is restored. Starting the workout alone does not use it up.
 */
export function sessionNoticeDue(snapshot) {
  // A version the released build saved carries no noticeDone: if its workout has been started since, the
  // update has been seen.
  const done = snapshot?.noticeDone ?? snapshot?.startedSince;
  return noticeState(snapshot).plan && !done && !(snapshot.partialRestore?.length > 0);
}

/** "16 Dec", the day the update was made. */
export function updatedOnLabel(snapshot) {
  const t = Number(snapshot?.savedAt);
  return Number.isFinite(t) ? formatDate(new Date(t), 'short') : '';
}

/**
 * The plan the routine belongs to now: its programme, that programme's
 * creation stamp (a regenerated plan is a new programme) and, for a programme
 * routine, the running block. A routine that is gone reads as null.
 */
export async function readPlanIdentity(userId, routineId) {
  // eslint-disable-next-line global-require
  const d = require('./database');
  const routine = await d.getRoutineById(routineId);
  if (!routine) return null;
  const programmeId = routine.programmeId ?? null;
  if (!programmeId) return { programmeId: null, programmeCreatedAt: null, mesocycleId: null };
  const programme = await d.getProgrammeById(programmeId);
  const block = await d.getActiveBlock(userId);
  return { programmeId, programmeCreatedAt: programme?.createdAt ?? null, mesocycleId: block?.id ?? null };
}

/** True when the snapshot belongs to the plan the routine is in now. */
export function snapshotMatchesPlan(snapshot, identity) {
  if (!snapshot || !identity) return false;
  const was = snapshot.identity ?? {};
  return ['programmeId', 'programmeCreatedAt', 'mesocycleId'].every((k) => (was[k] ?? null) === (identity[k] ?? null));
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

/**
 * The snapshot only while it still belongs to the routine's plan. One that no
 * longer does (programme changed, block advanced, plan regenerated, routine
 * gone) is cleared quietly and reads as none. If the plan cannot be read just
 * now the snapshot stands (restore checks again before it writes anything).
 */
export async function loadCurrentSnapshot(userId, routineId) {
  const s = await loadSnapshot(userId, routineId);
  if (!s) return null;
  try {
    const identity = await readPlanIdentity(userId, routineId);
    if (!snapshotMatchesPlan(s, identity)) {
      await clearSnapshot(userId, routineId);
      return null;
    }
  } catch (e) {
    logWarn('routineVersionSnapshot.identity', e?.message);
  }
  return s;
}

export async function clearSnapshot(userId, routineId) {
  if (!userId || !routineId) return;
  try { await AsyncStorage.removeItem(snapshotKey(userId, routineId)); } catch (e) { logWarn('routineVersionSnapshot.clear', e?.message); }
}

/** The logger's one-off notice has been dealt with for this saved version. */
export async function markSessionNoticeDone(userId, routineId) {
  const s = await loadSnapshot(userId, routineId);
  if (!s || s.noticeDone) return;
  await saveSnapshot(userId, { ...s, noticeDone: true });
}

/** The routine has been started once since the update: Train's line goes. */
export async function markSnapshotStarted(userId, routineId) {
  const s = await loadSnapshot(userId, routineId);
  if (!s || s.startedSince) return;
  // This start is the first since the update, so the logger's notice is still to be seen.
  await saveSnapshot(userId, { ...s, startedSince: true, noticeDone: s.noticeDone ?? false });
}
