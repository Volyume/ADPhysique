/**
 * deviceRestore.js -- the sign-in restore, with a truthful answer for a phone that has none of the
 * person's data yet. A returning person on a new phone used to see "Choose your plan" and "Not
 * logged today" for about a minute while their data was still on its way, with nothing said, and a
 * restore that failed was never mentioned at all.
 *
 * The store's `deviceRestore` is 'idle' | 'running' | 'done' | 'failed'. It leaves 'idle' only when
 * the phone holds nothing of theirs, or an earlier restore here did not finish (a marker kept until
 * one does), so an ordinary launch says nothing. The sync itself is the existing runner, which brings the
 * plan down first while that marker stands (sync.js, pullTrainingFirst; sync/historyHold.js keeps the rest honest).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from './database';
import { logError } from './errorLog';
import { pendingKey, markRestorePending, noteRestoreEnded } from './sync/historyHold';

// A lifecycle sync can hold the runner's lock when the restore starts; wait for it, not for ever.
const LOCK_WAIT_MS = 60_000;
const LOCK_TRIES = 3;

// eslint-disable-next-line global-require
const store = () => require('../store/useAppStore').default.getState();

/** What this phone holds of theirs (`plans`: the active plan, as getActivePlan reads it). Throws when it cannot be read. */
export async function readRestoredCounts(userId) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT
       (SELECT COUNT(*) FROM workouts WHERE user_id = ? AND is_completed = 1) AS workouts,
       (SELECT COUNT(*) FROM morning_weights WHERE user_id = ? AND deleted_at IS NULL) AS weighIns,
       (SELECT COUNT(*) FROM programmes WHERE user_id = ? AND is_active = 1 AND (is_library = 0 OR is_library IS NULL)) AS plans`,
    [userId, userId, userId],
  );
  return { workouts: row?.workouts ?? 0, weighIns: row?.weighIns ?? 0, plans: row?.plans ?? 0 };
}

const isEmpty = (c) => !c.workouts && !c.weighIns && !c.plans;

/** Null when nothing is owed, else whether the phone holds none of their data. */
async function restoreNeeded(userId) {
  try {
    const pending = await AsyncStorage.getItem(pendingKey(userId));
    const counts = await readRestoredCounts(userId).catch((e) => { if (pending) return null; throw e; });
    const empty = !!counts && isEmpty(counts);
    return pending || empty ? { empty } : null;
  } catch (_) {
    return null; // cannot tell: say nothing, sync as always
  }
}

// One full cycle that really ran: a cycle refused only because another held the lock is tried again.
async function syncOnce(userId, triggeredBy) {
  // eslint-disable-next-line global-require
  const { syncAll } = require('./sync');
  let res;
  for (let attempt = 0; attempt < LOCK_TRIES; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    res = await syncAll({ userId, localUserId: userId, triggeredBy });
    if (res?.status !== 'skipped' || res?.reason !== 'already_running') return res;
    // eslint-disable-next-line global-require, no-await-in-loop
    await require('./sync/runner').whenSyncIdle({ timeoutMs: LOCK_WAIT_MS });
  }
  return res;
}

/** Bring the account's data down, saying so on Today when this phone has none of it. */
export async function runSignInRestore({ userId, triggeredBy = 'sign_in' }) {
  const needed = await restoreNeeded(userId);
  const restoring = needed !== null;
  const mine = () => store().user?.id === userId;
  if (!mine()) return;
  store().markCloudSyncing();
  if (restoring) {
    store().setDeviceRestore('running');
    await markRestorePending(userId, needed).catch(() => {});
  }
  let failure = null;
  try {
    const res = await syncOnce(userId, triggeredBy);
    if (restoring && (res?.status === 'skipped' || (res?.errored_count ?? 0) > 0)) {
      if (res.status !== 'skipped') await noteRestoreEnded(userId, res.errored_count);
      failure = new Error(`restore incomplete (${res?.reason ?? `${res.errored_count} errors`})`);
    }
  } catch (e) {
    failure = e;
  }
  if (!mine()) return; // signed out meanwhile: nothing to say, and nothing may be written
  if (failure) {
    store().markCloudSyncError(failure?.message);
    if (restoring) {
      logError('deviceRestore.run', failure, { userId });
      store().setDeviceRestore('failed');
    }
    return;
  }
  store().markCloudSyncComplete();
  if (!restoring) return;
  await AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});
  // A new account has nothing to bring back, so nothing is announced.
  const counts = await readRestoredCounts(userId).catch(() => null);
  store().setDeviceRestore(counts && !isEmpty(counts) ? 'done' : 'idle');
}

/** "23 workouts and 40 weigh-ins", or null when neither is there. */
export function restoredCountsText(counts) {
  const part = (n, one) => (n > 0 ? `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}` : null);
  return [part(counts?.workouts, 'workout'), part(counts?.weighIns, 'weigh-in')].filter(Boolean).join(' and ') || null;
}

/**
 * The line Today says for each state, or null. A cycle on a dead connection retries every table before
 * it reports a failure, which takes minutes, so being offline or slow is said while it still runs.
 */
export function restoreLine(status, counts, { offline = false, slow = false } = {}) {
  const got = restoredCountsText(counts);
  if (status === 'running' && offline) return 'The rest of your data arrives when you are back online.';
  if (status === 'running' && slow) return got ? `Still bringing your data back. ${got} so far.` : 'Still bringing your data back. Your connection may be slow.';
  if (status === 'running') return got ? `Bringing your data back. ${got} so far.` : 'Bringing your data back to this phone.';
  if (status === 'done') return got ? `Your data is back: ${got}.` : 'Your data is back.';
  if (status === 'failed') return got ? `Some of your data has not arrived yet. ${got} so far.` : 'Your data has not arrived yet.';
  return null;
}
