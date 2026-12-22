// Tracker sync: the public API. Every operation for one person runs one at a
// time, so a choice or a disconnect never interleaves with a running sync.
// Anything that writes first pulls the cloud diary and checks that this phone
// is the one that syncs (shared.js).

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as native from './native';
import * as store from './store';
import * as shared from './shared';
import {
  runSync, releaseRows, removeAllSynced, standDown, foodPulledKey, hasHealthConsent,
} from './reconcile';
import { TRACKER_LABEL } from './sources';
import { localDayKey } from '../../dayKey';
import { isSignOutWiping } from '../../sync/signOutGuard';

export { getSyncRowFacts } from './store';
export { openHealthSettings, isSupportedPlatform, addIntakeChangeListener } from './native';

const queues = new Map(); // userId -> tail of that person's operations
const running = new Map(); // userId -> the sync in flight
const listeners = new Set();
const again = new Set(); // userIds with a call that arrived mid-run
const notOurs = new Set(); // userIds the cloud says another install, or none, syncs
const MACRO_NOTE_DAYS = 7;

export function onTrackerSyncChange(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify(userId) {
  for (const fn of [...listeners]) {
    try { fn({ userId }); } catch (_) { /* a listener never breaks a sync */ }
  }
}

function inTurn(userId, task) {
  const next = (queues.get(userId) ?? Promise.resolve()).catch(() => {}).then(task);
  queues.set(userId, next);
  return next;
}

// The cloud diary and the shared preferences come down before anything is
// written, so a takeover, a meal removed on another phone and food the person
// already has are known first. syncAll carries its own sign-out and consent
// gates. True only when both pulls succeeded for this run.
async function pullFirst(userId) {
  try {
    if (shared.isLocalAccount()) return true;
    // eslint-disable-next-line global-require
    const runner = require('../../sync/runner');
    const before = await AsyncStorage.getItem(foodPulledKey(userId));
    // A second turn when another sync held the lock and left no newer pull.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop
      const result = await runner.syncAll({ userId, localUserId: userId, triggeredBy: 'foreground' });
      const busy = result?.reason === 'already_running';
      // eslint-disable-next-line no-await-in-loop
      if (busy) await runner.whenSyncIdle({ timeoutMs: 20000 });
      // eslint-disable-next-line no-await-in-loop
      const after = await AsyncStorage.getItem(foodPulledKey(userId));
      if (after && after !== before) {
        // eslint-disable-next-line global-require
        return require('../../sync').pullTrackerPrefs(userId);
      }
      if (!busy) return false;
    }
    return false;
  } catch (_) {
    return false; // offline or unavailable: the next run tries again
  }
}

// For a stop or a choice: 'ok' when this phone may act. Anything else has
// changed nothing in the diary.
async function mayAct(userId) {
  if (!(await pullFirst(userId))) return 'offline';
  const { who } = await shared.ownership(userId);
  if (who === 'other' || who === 'stopped') {
    await standDown(userId);
    return who === 'other' ? 'elsewhere' : 'off';
  }
  return 'ok';
}

// Sign-out wipes the state row, but the cloud owner record may still name this
// install. With consent and read access (iOS never says, so it is not ruled out)
// the row is made again. True when it was, after a successful pull.
async function restoreState(userId) {
  if (notOurs.has(userId) || isSignOutWiping() || !(await hasHealthConsent(userId))) return false;
  const status = await native.getStatus();
  if (!status.available || status.hasAccess === false) return false;
  // Sign-out cleared the cached record, so ask for it before a full pull.
  if ((await shared.ownership(userId)).who === 'free' && !shared.isLocalAccount()) {
    // eslint-disable-next-line global-require
    if (!(await require('../../sync').pullTrackerPrefs(userId))) return false;
  }
  if ((await shared.ownership(userId)).who !== 'mine') {
    notOurs.add(userId); // only connecting here can change that
    return false;
  }
  if (!(await pullFirst(userId))) return false;
  const owner = await shared.ownership(userId);
  if (owner.who !== 'mine' || isSignOutWiping()) return false;
  await store.startState(userId, Date.now());
  if (owner.tracker) await store.saveState(userId, { tracker: owner.tracker });
  return true;
}

export function syncTrackerIntake(userId, { reason = null } = {}) {
  if (!userId) return Promise.resolve({ status: 'off' });
  const current = running.get(userId);
  if (current) {
    // The running read may already be past this change: run once more after.
    again.add(userId);
    return current;
  }
  const run = inTurn(userId, async () => {
    let result;
    do {
      // eslint-disable-next-line no-await-in-loop
      const state = await store.getState(userId);
      // eslint-disable-next-line no-await-in-loop
      const fresh = state ? state.connected === 1 && await pullFirst(userId)
        // eslint-disable-next-line no-await-in-loop
        : await restoreState(userId).catch(() => false);
      again.delete(userId);
      // eslint-disable-next-line no-await-in-loop
      result = await runSync(userId, { reason, fresh });
      if (result.status !== 'off') notify(userId);
    } while (again.has(userId));
    return result;
  }).finally(() => { running.delete(userId); });
  running.set(userId, run);
  return run;
}

/**
 * For sign-out and account switch: stop the health store waking the app, after
 * any run in flight has finished writing. False when one did not finish in time.
 */
export async function quiesceTrackerSync({ timeoutMs = 5000 } = {}) {
  let timer = null;
  const idle = await Promise.race([
    Promise.allSettled([...queues.values()]).then(() => true),
    new Promise((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); }),
  ]);
  clearTimeout(timer);
  await native.setBackgroundEnabled(false);
  return idle;
}

/** `refresh`: ask the cloud which phone syncs; otherwise as last pulled. */
export async function getTrackerSyncState(userId, { refresh = false } = {}) {
  if (refresh && !shared.isLocalAccount()) {
    // eslint-disable-next-line global-require
    await require('../../sync').pullTrackerPrefs(userId);
  }
  // An unreadable keychain says nothing about which phone this is.
  const elsewhere = await shared.ownership(userId).then((o) => o.who === 'other', () => false);
  const supported = native.isSupportedPlatform();
  const [status, state] = await Promise.all([native.getStatus(), store.getState(userId)]);
  const connected = state?.connected === 1;
  const tracker = connected ? state.tracker ?? null : null;
  const trackers = connected ? await store.getSampleTrackers(userId) : [];
  const needsChoice = !tracker && trackers.length > 1;
  const recent = new Date();
  recent.setDate(recent.getDate() - MACRO_NOTE_DAYS);
  return {
    supported,
    available: status.available,
    reason: status.reason,
    connected,
    // Another phone syncs; this one only shows what arrives.
    elsewhere,
    // Whether this person has ever connected: they need no discovery offer.
    everConnected: !!state,
    trackers,
    tracker,
    trackerLabel: tracker ? TRACKER_LABEL[tracker] ?? null : null,
    hasAccess: status.hasAccess,
    lastSyncAt: state?.last_sync_at ?? null,
    lastChangeAt: state?.last_change_at ?? null,
    daysReceived: await store.countDaysReceived(userId),
    lastError: state?.last_error === 'pending' ? null : state?.last_error ?? null,
    needsChoice,
    macrosMissingDays: await store.countMacrosMissingDays(userId, localDayKey(recent.getTime())),
  };
}

// The claim is already recorded: only the check that follows it is waiting.
const savedIfOffline = (result) => (result.status === 'offline' ? { ...result, saved: true } : result);

/**
 * Android opens its permission screen in Health Connect and the call returns
 * at once, so nothing is stored until access is really there: the screen gets
 * 'awaiting_access', asks recheckAccess() when the app returns, and calls this
 * again. iOS shows its own sheet and never says what was allowed. `takeOver`
 * moves syncing from another phone to this one, keeping its tracker; rows
 * already in the diary are matched by their ids.
 */
export async function connectTracker(userId, { takeOver = false } = {}) {
  const status = await native.getStatus();
  if (!status.available) return { status: 'unavailable', reason: status.reason };
  if (status.hasAccess === false) {
    const opened = await native.requestAccess();
    return { status: 'awaiting_access', opened };
  }
  if (status.hasAccess !== true) await native.requestAccess();
  const refused = await inTurn(userId, async () => {
    if (!(await pullFirst(userId))) return 'offline';
    const owner = await shared.ownership(userId);
    if (owner.who === 'other' && !takeOver) return 'elsewhere';
    const state = await store.getState(userId);
    // Someone already syncing here who is allowing access again keeps their
    // history floor and cursor. The followed tracker carries over, unless sync
    // was turned off.
    const keep = state?.connected === 1 && (owner.who === 'mine' || owner.who === 'free');
    const tracker = keep ? state.tracker : owner.tracker;
    if (!(await shared.claim(userId, tracker))) return 'offline';
    notOurs.delete(userId);
    if (!keep) {
      await standDown(userId);
      await store.startState(userId, Date.now());
      if (tracker) await store.saveState(userId, { tracker });
    }
    return null;
  });
  notify(userId);
  if (refused) return { status: refused };
  await native.setBackgroundEnabled(true);
  // A sync queued before the connection must not be handed back as its result.
  await (running.get(userId) ?? Promise.resolve());
  return savedIfOffline(await syncTrackerIntake(userId, { reason: 'connect' }));
}

/** true, false, or null where the platform does not say (iOS). */
export async function recheckAccess() {
  return (await native.getStatus()).hasAccess;
}

export async function chooseTracker(userId, tracker) {
  if (!TRACKER_LABEL[tracker]) throw new TypeError('chooseTracker: unknown tracker');
  const may = await inTurn(userId, async () => {
    const allowed = await mayAct(userId);
    if (allowed !== 'ok') return allowed;
    const state = await store.getState(userId);
    // Claim before any write, so a failed claim changes nothing.
    if (!(await shared.claim(userId, tracker))) return 'offline';
    // The rows of the tracker being left become the person's own.
    if (state?.tracker && state.tracker !== tracker) await releaseRows(userId, state.tracker);
    // The pending mark makes the next run reconcile every stored day.
    await store.saveState(userId, { tracker, last_error: 'pending' });
    return 'ok';
  });
  notify(userId);
  if (may !== 'ok') return { status: may };
  await (running.get(userId) ?? Promise.resolve());
  return savedIfOffline(await syncTrackerIntake(userId, { reason: 'choose' }));
}

export async function disconnectTracker(userId, { removeRows = false } = {}) {
  const result = await inTurn(userId, async () => {
    const may = await mayAct(userId);
    if (may !== 'ok') return { status: may, removed: 0 };
    // Rows first and `connected` last, so a failure part-way leaves the
    // connection, and the Stop button, in place to try again.
    const state = await store.getState(userId);
    let removed = 0;
    if (removeRows) {
      removed = await removeAllSynced(userId);
    } else if (state?.connected === 1 && state.tracker) {
      await releaseRows(userId, state.tracker);
    }
    if (!(await shared.unclaim(userId))) throw new Error('disconnectTracker: owner not recorded');
    await standDown(userId);
    return { status: 'off', removed };
  });
  notify(userId);
  return result;
}

/**
 * Consent withdrawn: stop reading the health store at once, offline or not.
 * The diary is left as it is.
 */
export async function stopReading(userId) {
  await inTurn(userId, async () => {
    try {
      await standDown(userId);
      // Only give up the syncing-phone record on fresh knowledge, so a phone
      // that has since taken over is never switched off from here.
      const fresh = shared.isLocalAccount() || (await require('../../sync').pullTrackerPrefs(userId));
      if (fresh && (await shared.ownership(userId)).who === 'mine') await shared.unclaim(userId);
    } catch (_) {
      // Best effort: reading has already stopped.
    }
  });
  notify(userId);
}
