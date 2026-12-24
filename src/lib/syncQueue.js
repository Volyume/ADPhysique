// Sync queue with exponential-backoff retry.
//
// Mutations that fail to ship to the cloud (offline, flaky connection,
// 5xx) are enqueued in SQLite's pending_sync_ops table. A drainer runs
// on app foreground (App.js AppState 'active' handler) and tries each
// pending op, advancing retries + next_attempt_at on failure.
//
// Without this, dropped syncs were silent data loss until the next
// sign-in cycle triggered a full bulkUploadLocalData catch-up, which
// the user discovered hours later on a different device.
//
// API surface:
//   enqueueSyncOp(opType, entityId, userId, payload)
//   drainSyncQueue(supabaseClient)       , called from AppState foreground
//   getQueueStats(userId)                , for UI badge
//   clearQueueForUser(userId)            , used by Settings → Delete account
//
// Backoff schedule (ms): 0 (immediate), 1min, 5min, 30min, 2h, 8h
// After MAX_RETRIES (6 attempts) the op stays in the table with the
// last_error so an admin / debug log can see what broke.

import { db } from './database';
import { logWarn, logError, logInfo } from './errorLog';
import { generateUUID } from './uuid';

// 'clear_history' (database.CLEAR_HISTORY_OP_ID): the one delete op that carries a list.
const CLEAR_HISTORY_OP_ID = 'clear_history';
const MAX_RETRIES = 6;
const BACKOFFS_MS = [0, 60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000, 8 * 60 * 60_000];

// Queue rows keep the 'q' prefix the inline generator used (A2-036).
function uid() {
  return generateUUID('q');
}

/**
 * Enqueue an op for cloud sync. Caller has already written to local
 * SQLite, this is the retry-on-failure fallback for the cloud push.
 *
 * @param {string} opType    one of 'workout' | 'workout_delete' | 'workout_set_delete' | 'body_metric' | 'morning_weight' | 'check_in' | 'challenge_session' | 'member_email_subscription' | 'member_email_topic'
 * @param {string} entityId  the local SQLite row id we want to ship
 * @param {string} userId    supabase user.id
 * @param {object} payload   optional, extra data the worker needs (most ops
 *                           re-read from local SQLite by entityId so payload
 *                           can be null)
 */
export async function enqueueSyncOp(opType, entityId, userId, payload = null) {
  if (!opType || !entityId || !userId) return;
  try {
    const d = await db();
    await d.runAsync(
      `INSERT INTO pending_sync_ops (id, op_type, entity_id, user_id, payload, created_at, retries, next_attempt_at, last_error)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
      [uid(), opType, entityId, userId, payload ? JSON.stringify(payload) : null, Date.now(), Date.now()],
    );
    logInfo('syncQueue.enqueue', `${opType} ${entityId}`);
  } catch (e) {
    logWarn('syncQueue.enqueue', e?.message, { opType, entityId });
  }
}

/**
 * Drain the queue for the signed-in user. Picks ops where
 * next_attempt_at <= now() and tries each one. Success → delete row.
 * Failure → increment retries, schedule next attempt by backoff.
 *
 * Wired into App.js's AppState 'active' handler so it runs whenever
 * the app comes to the foreground.
 *
 * @param {object} supabaseClient  authenticated supabase client
 * @param {string} userId          the current user.id
 * @returns {{ drained: number, failed: number, skipped: number }}
 */
export async function drainSyncQueue(supabaseClient, userId) {
  if (!supabaseClient || !userId) return { drained: 0, failed: 0, skipped: 0 };
  // Re-triage 2026-08-01: draining against a dead session burns every op's
  // retry budget (MAX_RETRIES) on guaranteed 42501 rejections, after which the
  // op is never retried again - silent data loss by attrition. Defer the whole
  // drain; ops keep their retry counts untouched for the next live session.
  //
  // Local mirror of sync.js's _blockedByDeadSession (lazy-required there;
  // required here directly to avoid a require cycle - sync.js lazy-requires
  // THIS module for enqueueSyncOp). Same contract: FAIL OPEN, only an explicit
  // false blocks, so an unanswerable check can never switch the drain off.
  try {
    // eslint-disable-next-line global-require
    const live = await require('./supabase').hasLiveSession();
    if (live === false) {
      // eslint-disable-next-line global-require
      try { require('./errorLog').logInfo('syncQueue.drain', 'no usable session, deferring drain'); } catch (_) {}
      return { drained: 0, failed: 0, skipped: 0, deferred: true };
    }
  } catch (_) { /* undetermined: fail open */ }
  let drained = 0, failed = 0, skipped = 0;
  try {
    const d = await db();
    const now = Date.now();
    const rows = await d.getAllAsync(
      `SELECT * FROM pending_sync_ops
        WHERE user_id = ? AND next_attempt_at <= ? AND retries < ?
        ORDER BY created_at ASC
        LIMIT 50`,
      [userId, now, MAX_RETRIES],
    );
    for (const row of rows) {
      try {
        const ok = await _runOp(supabaseClient, row);
        if (ok) {
          await d.runAsync(`DELETE FROM pending_sync_ops WHERE id = ?`, [row.id]);
          drained++;
        } else {
          try { await _scheduleRetry(d, row, 'sync function returned false'); }
          catch (retryErr) { logWarn('syncQueue.retrySchedule', retryErr?.message ?? 'unknown', { id: row.id }); }
          failed++;
        }
      } catch (e) {
        // Belt-and-braces: a thrown _scheduleRetry was the only way an
        // error could escape this catch and tear down the entire drain
        // for every other queued op. Wrap it so a single bad row can't
        // strand the rest.
        try { await _scheduleRetry(d, row, e?.message ?? 'unknown error'); }
        catch (retryErr) { logWarn('syncQueue.retrySchedule', retryErr?.message ?? 'unknown', { id: row.id, originalError: e?.message }); }
        failed++;
      }
    }
    if (drained > 0 || failed > 0) {
      logInfo('syncQueue.drained', `drained=${drained} failed=${failed} skipped=${skipped}`);
    }
  } catch (e) {
    logError('syncQueue.drain', e, { userId });
  }
  return { drained, failed, skipped };
}

async function _scheduleRetry(d, row, errorMsg) {
  // C6 S-5 (D97-23, ruling (b) - the FQ-6.1 distinction applied here):
  // a NETWORK-SHAPED failure never spends the retry budget. Offline
  // drains used to exhaust all six attempts in ~11 foreground hours and
  // park the op for 365 days with the drain selecting retries <
  // MAX_RETRIES, so a delete made on a plane was never retried after
  // reconnecting - sign-out refused for ever and the deleted workout
  // resurrected from the cloud on reinstall. Offline now reschedules at
  // the capped backoff with the budget untouched; only DEFINITIVE
  // failures (the server answered and refused) count toward giving up.
  let networkShaped = false;
  try {
    // eslint-disable-next-line global-require
    const { isNetworkShapedError } = require('./payments/pendingCascade');
    networkShaped = isNetworkShapedError(new Error(String(errorMsg ?? '')));
  } catch (_) { networkShaped = false; }
  if (networkShaped) {
    const backoff = BACKOFFS_MS[Math.min(row.retries + 1, BACKOFFS_MS.length - 1)];
    await d.runAsync(
      `UPDATE pending_sync_ops SET last_error = ?, next_attempt_at = ? WHERE id = ?`,
      [String(errorMsg).slice(0, 500), Date.now() + backoff, row.id],
    );
    return;
  }
  const nextRetries = row.retries + 1;
  if (nextRetries >= MAX_RETRIES) {
    await d.runAsync(
      `UPDATE pending_sync_ops SET retries = ?, last_error = ?, next_attempt_at = ? WHERE id = ?`,
      [nextRetries, String(errorMsg).slice(0, 500), Date.now() + 365 * 24 * 60 * 60_000, row.id],
    );
    logWarn('syncQueue.giveUp', `op ${row.op_type} ${row.entity_id} after ${nextRetries} retries`, { error: errorMsg });
    return;
  }
  const backoff = BACKOFFS_MS[nextRetries] ?? BACKOFFS_MS[BACKOFFS_MS.length - 1];
  await d.runAsync(
    `UPDATE pending_sync_ops SET retries = ?, last_error = ?, next_attempt_at = ? WHERE id = ?`,
    [nextRetries, String(errorMsg).slice(0, 500), Date.now() + backoff, row.id],
  );
}

// Per-op-type worker. Re-reads the entity from local SQLite to ensure
// we ship the freshest state (the user may have edited the row between
// the original failed sync and this retry).
async function _runOp(supabaseClient, row) {
  // eslint-disable-next-line global-require
  const sync = require('./sync');
  // Defensive: if the named sync function isn't exported (because an
  // older op_type made it into the queue before its sync impl existed)
  // drop the row rather than crash drain for everything else. Without
  // this guard, one rogue queue row halts ALL pending syncs.
  function safeCall(fn, ...args) {
    if (typeof fn !== 'function') {
      logWarn('syncQueue.missingFn', `no sync fn for ${row.op_type}`, { id: row.id });
      return null;
    }
    return fn(...args);
  }
  switch (row.op_type) {
    case 'workout':
      // rethrow:true so a failed cloud write THROWS here and the queue records a
      // real retry/failure, instead of the helper re-enqueuing and the drain
      // reporting a false success with a reset retry counter (audit F-003).
      await safeCall(sync.syncWorkout, row.user_id, row.entity_id, { rethrow: true });
      return true;
    case 'workout_delete': {
      // "Clear workout history" queues one op for every session it removed. A
      // payload that cannot be read throws (retry), never a false success.
      if (row.entity_id === CLEAR_HISTORY_OP_ID) {
        const { workoutIds } = JSON.parse(row.payload ?? '{}') ?? {};
        if (!Array.isArray(workoutIds)) return false;
        return (await safeCall(sync.deleteWorkoutsFromCloud, row.user_id, workoutIds)) === true;
      }
      // Cloud-side removal of a locally deleted workout. Unlike the upsert
      // ops this returns the worker's real outcome: a failed delete MUST
      // retry (returning true would strand the cloud copy, and a later
      // restore pull would resurrect the session the user deleted).
      const ok = await safeCall(sync.deleteWorkoutFromCloud, row.user_id, row.entity_id);
      return ok === true;
    }
    case 'workouts_restored': {
      // A backup restore brought these sessions back: lift the cloud's deleted
      // mark, stamped with the restore time.
      const { workoutIds } = JSON.parse(row.payload ?? '{}') ?? {};
      if (!Array.isArray(workoutIds)) return false;
      return (await safeCall(sync.undeleteWorkoutsInCloud, row.user_id, workoutIds, row.created_at)) === true;
    }
    case 'workout_set_delete': {
      // Cloud-side removal of a single locally deleted set (in-session set
      // delete). Same contract as workout_delete: a failed delete MUST retry,
      // or a restore pull would resurrect the set the user removed.
      const ok = await safeCall(sync.deleteWorkoutSetFromCloud, row.user_id, row.entity_id);
      return ok === true;
    }
    case 'body_metric': {
      const payload = row.payload ? JSON.parse(row.payload) : null;
      if (!payload) return true; // payload missing, treat as drained
      // E12 step 1 retired the dedicated syncBodyMetric, so residual queued
      // ops (from builds that enqueued them) take the bulk fallback below;
      // the row itself is in SQLite, so the registry push also carries it on
      // the next cycle. The safeCall shape is kept so the fallback keeps
      // draining rather than stranding ops (audit B2).
      const r = safeCall(sync.syncBodyMetric, row.user_id, payload, { rethrow: true });
      if (r === null) await safeCall(sync.bulkUploadLocalData, row.user_id, row.user_id);
      else await r; // throws on a real failure -> queue retries (F-003)
      return true;
    }
    case 'morning_weight': {
      const payload = row.payload ? JSON.parse(row.payload) : null;
      if (!payload) return true;
      // The replay keeps the time the weight was SAVED, so it can never beat a
      // later correction. Ops queued by older builds have no updatedAt; the op's
      // own created_at is the nearest honest time.
      if (payload.updatedAt == null) payload.updatedAt = row.created_at;
      // bulkUploadLocalData is the canonical path for morning weights;
      // a queued row falls back to that so a missing dedicated sync
      // function doesn't strand the row forever.
      const r = safeCall(sync.syncMorningWeight, row.user_id, payload, { rethrow: true });
      if (r === null) await safeCall(sync.bulkUploadLocalData, row.user_id, row.user_id);
      else await r; // throws on a real failure -> queue retries (F-003)
      return true;
    }
    case 'check_in': {
      const payload = row.payload ? JSON.parse(row.payload) : null;
      if (!payload) return true;
      // E12 step 1 retired the dedicated syncWeeklyCheckin, so residual queued
      // ops from older builds take the bulk fallback; the registry
      // weekly_checkins handler carries the SQLite row on the next cycle
      // regardless. safeCall shape kept so the op drains, never strands.
      const r = safeCall(sync.syncWeeklyCheckin, row.user_id, payload, { rethrow: true });
      if (r === null) await safeCall(sync.bulkUploadLocalData, row.user_id, row.user_id);
      else await r;
      return true;
    }
    case 'challenge_session': {
      // Community challenge entry (round 3R): payload is only
      // {challengeId, sessionKey, loggedOn}. Idempotent on the session key
      // server-side. A definitive refusal (outside the window, not a member,
      // challenge ended) drops the op; a network-shaped failure throws so
      // the queue retries without spending its budget.
      const payload = row.payload ? JSON.parse(row.payload) : null;
      if (!payload?.challengeId || !payload?.sessionKey || !payload?.loggedOn) return true;
      // Community audit 2026-10-17, finding 5: the gate is read again at
      // replay, as the ambient queue does at its flush. A session queued
      // offline before calm mode came on or an ED flag opened is never sent
      // under them; it is dropped, not held (it fails closed: an unreadable
      // gate drops it too). The same gate the live path reads
      // (challengeSession.js, consistencyGateState).
      try {
        // eslint-disable-next-line global-require
        const { consistencyGateState } = require('./community/trainingConsistency');
        const { allowed } = await consistencyGateState(row.user_id, true);
        if (!allowed) return true;
      } catch (_e) {
        return true; // fail closed: never send a share the gate cannot clear
      }
      try {
        // eslint-disable-next-line global-require
        const { logChallengeSession } = require('./community/challenges');
        await logChallengeSession(payload.challengeId, payload.sessionKey, payload.loggedOn);
        return true;
      } catch (e) {
        // eslint-disable-next-line global-require
        const { isRetryableChallengeError } = require('./community/challenges');
        if (isRetryableChallengeError(e)) throw e;
        return true;
      }
    }
    case 'member_email_subscription': {
      // The Settings switch "News by email" (founder 2026-10-17):
      // a choice made offline or refused is replayed to
      // member_email_set_subscribed, oldest first so the last choice wins.
      // The worker throws when the server cannot be reached, so the queue
      // retries; a payload that can never be sent is dropped.
      // eslint-disable-next-line global-require
      const { replaySubscriptionOp } = require('./memberEmail/subscription');
      return replaySubscriptionOp(row);
    }
    case 'member_email_topic': {
      // A per-topic email choice (weekly summary), replayed to
      // member_email_set_topic with the same retry contract as above.
      // eslint-disable-next-line global-require
      const { replayTopicOp } = require('./memberEmail/topics');
      return replayTopicOp(row);
    }
    default:
      logWarn('syncQueue.unknownOp', `unknown op_type=${row.op_type}`, { id: row.id });
      return true; // unknown op, drop it rather than retry forever
  }
}

/**
 * Stats for a UI indicator. Returns { pending, failed }.
 *   pending = ops still within retry budget
 *   failed  = ops that hit MAX_RETRIES
 */
export async function getQueueStats(userId) {
  if (!userId) return { pending: 0, failed: 0 };
  try {
    const d = await db();
    const [p, f] = await Promise.all([
      d.getFirstAsync(
        `SELECT COUNT(*) as c FROM pending_sync_ops WHERE user_id = ? AND retries < ?`,
        [userId, MAX_RETRIES],
      ),
      d.getFirstAsync(
        `SELECT COUNT(*) as c FROM pending_sync_ops WHERE user_id = ? AND retries >= ?`,
        [userId, MAX_RETRIES],
      ),
    ]);
    return { pending: p?.c ?? 0, failed: f?.c ?? 0, ok: true };
  } catch (e) {
    // ERROR IS NOT EMPTY. The zeroes are kept so existing display callers do
    // not have to branch, but `ok: false` marks them as UNKNOWN rather than
    // measured. Any caller making a safety decision must read `ok`.
    logError('syncQueue.getQueueStats', e, { userId });
    return { pending: 0, failed: 0, ok: false };
  }
}

/**
 * AC-04: count un-shipped cloud DELETE tombstones for a user. workout_delete
 * and workout_set_delete are the only cloud-DELETE path; a bulk upsert cannot
 * express a deletion, so before the sign-out wipe destroys pending_sync_ops we
 * must confirm none of these remain, or a deleted workout resurrects on the
 * next sign-in. Counts every retry state (even a give-up'd op means the
 * tombstone never reached cloud).
 */
export async function getPendingDeleteOpCount(userId) {
  // P1 sync truth (adversarial audit 2026-08-26). This used to return a bare
  // number and `return 0` on a read failure, which made "the queue is empty"
  // and "I could not read the queue" indistinguishable. Its only production
  // caller is the sign-out guard, which reads `> 0` to decide whether wiping
  // pending_sync_ops is safe. A failed read therefore looked like "nothing
  // pending", the wipe destroyed the tombstones, and every workout the user
  // had deleted offline resurrected on the next sign-in. The caller's own
  // try/catch could not help, because the error never escaped this function.
  //
  // The outcome is now explicit. `ok: false` means UNKNOWN, and the caller
  // must treat unknown as unsafe, never as zero.
  if (!userId) return { ok: true, count: 0 };
  try {
    const d = await db();
    const r = await d.getFirstAsync(
      `SELECT COUNT(*) as c FROM pending_sync_ops
       WHERE user_id = ? AND op_type IN ('workout_delete', 'workout_set_delete', 'workouts_restored')`,
      [userId],
    );
    return { ok: true, count: r?.c ?? 0 };
  } catch (e) {
    logError('syncQueue.getPendingDeleteOpCount', e, { userId });
    return { ok: false, count: null };
  }
}

/**
 * The workouts and sets this phone has deleted whose cloud delete is still
 * queued. The pull skips them: the cloud still holds the rows, so applying them
 * would bring back what the user removed (and, for a set, keep it for good,
 * because the queued delete then only removes the cloud copy). `restored` is the
 * reverse: sessions a backup restore brought back, whose cloud deleted mark is
 * not lifted yet, so the pull must not delete them again.
 *
 * Throws when the queue cannot be read, so the pull fails rather than guess.
 *
 * @param {string} userId
 * @returns {Promise<{ workouts: Set<string>, sets: Set<string>, restored: Set<string> }>}
 */
export async function getPendingDeletedIds(userId) {
  const workouts = new Set();
  const sets = new Set();
  const restored = new Set();
  if (!userId) return { workouts, sets, restored };
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT op_type, entity_id, payload FROM pending_sync_ops
      WHERE user_id = ? AND op_type IN ('workout_delete', 'workout_set_delete', 'workouts_restored')`,
    [userId],
  );
  for (const row of rows ?? []) {
    if (row.op_type === 'workout_set_delete') { sets.add(row.entity_id); continue; }
    if (row.op_type === 'workout_delete' && row.entity_id !== CLEAR_HISTORY_OP_ID) { workouts.add(row.entity_id); continue; }
    const into = row.op_type === 'workouts_restored' ? restored : workouts;
    try {
      for (const id of JSON.parse(row.payload)?.workoutIds ?? []) into.add(id);
    } catch (_) { /* unreadable payload: the drain reports and retries it */ }
  }
  return { workouts, sets, restored };
}

/**
 * B3: make this user's cloud DELETE tombstones (workout_delete,
 * workout_set_delete) due now, whatever their backoff or park state.
 *
 * Sign-out refuses to wipe while any of these remain (getPendingDeleteOpCount
 * counts every retry state). An op in backoff is invisible to the drain, and a
 * parked one (retries >= MAX_RETRIES, next attempt a year away) is invisible
 * for ever, so without this a single failed delete made sign-out impossible
 * without "Sign out anyway". Resets BOTH columns the drain's SELECT filters on
 * (retries and next_attempt_at); user-scoped, delete ops only, idempotent.
 *
 * @param {string} userId
 * @returns {Promise<{ ok: boolean, reset: number }>}
 */
export async function resetDeleteOpsForRetry(userId) {
  if (!userId) return { ok: false, reset: 0 };
  try {
    const d = await db();
    const r = await d.runAsync(
      `UPDATE pending_sync_ops SET retries = 0, next_attempt_at = ?
        WHERE user_id = ? AND op_type IN ('workout_delete', 'workout_set_delete', 'workouts_restored')
          AND (retries > 0 OR next_attempt_at > ?)`,
      [Date.now(), userId, Date.now()],
    );
    return { ok: true, reset: r?.changes ?? 0 };
  } catch (e) {
    logError('syncQueue.resetDeleteOpsForRetry', e, { userId });
    return { ok: false, reset: 0 };
  }
}

/**
 * Item 8 (D141): let the user un-park ops that gave up after MAX_RETRIES.
 * The 365-day park (_scheduleRetry above) only stalls SCHEDULING - the row
 * stays in the table with its last_error - so a since-fixable failure (a
 * stale auth token, a CHECK constraint that has since relaxed) should be
 * retryable the moment the user asks, not stuck for a year.
 *
 * Resets BOTH columns the drain's own SELECT filters on
 * (`next_attempt_at <= now() AND retries < MAX_RETRIES`): next_attempt_at
 * alone would leave the row invisible to the drain forever, since retries
 * stays >= MAX_RETRIES.
 *
 * User-scoped: pending_sync_ops.user_id, matching every other query in this
 * file, so this can only ever touch the signed-in caller's own rows.
 *
 * Idempotent: a second call with nothing newly parked matches zero rows
 * (the first call already reset them below MAX_RETRIES) and is a no-op.
 *
 * Never touches the table while a sign-out wipe is in flight (SYNC-3,
 * src/lib/sync/signOutGuard.js) - those rows are about to be deleted along
 * with the rest of this user's local SQLite as part of that deliberate
 * wipe, and resetting them mid-wipe would either race the DELETE or
 * resurrect a row that sign-out is in the middle of dropping for good.
 *
 * @param {string} userId
 * @returns {{ ok: boolean, reset: number, reason?: string }}
 */
export async function retryFailedOps(userId) {
  if (!userId) return { ok: false, reset: 0 };
  try {
    // eslint-disable-next-line global-require
    const { isSignOutWiping } = require('./sync/signOutGuard');
    if (isSignOutWiping()) {
      return { ok: false, reset: 0, reason: 'sign_out_wiping' };
    }
  } catch (_) { /* undetermined: proceed, the wipe itself is the hard stop */ }
  try {
    const d = await db();
    const before = await d.getFirstAsync(
      `SELECT COUNT(*) as c FROM pending_sync_ops WHERE user_id = ? AND retries >= ?`,
      [userId, MAX_RETRIES],
    );
    const reset = before?.c ?? 0;
    if (reset > 0) {
      await d.runAsync(
        `UPDATE pending_sync_ops SET retries = 0, next_attempt_at = ? WHERE user_id = ? AND retries >= ?`,
        [Date.now(), userId, MAX_RETRIES],
      );
      logInfo('syncQueue.retryFailedOps', `reset ${reset} parked op(s) for retry`, { userId });
    }
    return { ok: true, reset };
  } catch (e) {
    logError('syncQueue.retryFailedOps', e, { userId });
    return { ok: false, reset: 0 };
  }
}

/**
 * Clear the queue for one user. Called when the user deletes their
 * account so we don't try to ship ops for a uid that no longer exists.
 */
export async function clearQueueForUser(userId) {
  if (!userId) return;
  try {
    const d = await db();
    await d.runAsync(`DELETE FROM pending_sync_ops WHERE user_id = ?`, [userId]);
  } catch (_) {}
}
