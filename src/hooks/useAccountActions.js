import { useRef, useState } from 'react';
import { appAlert } from '../components/AppAlert';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { getSupabaseClient, signOut } from '../lib/supabase';
import { wipeAllUserDataWithRetry } from '../lib/database';
import { deleteOwnPhotos } from '../lib/community/transport';
import { logError } from '../lib/errorLog';
import {
  markAuthDeletionPending,
  establishAuthDeletionBackstop,
  clearDeletedAccountStorage,
  retryCredentialDeletion,
} from '../lib/deletionRetry';
import { audit } from '../lib/observability';
import { clearTrainingStatus } from '../lib/trainingStatus';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { healthConsentCacheKey } from '../lib/consent/healthConsentRead';
import { countDeviceOnlyMedia, deviceOnlyMediaWarning, accountRemovalNote } from '../lib/deviceOnlyMedia';
import { backUpDeviceOnlyMedia } from '../lib/deviceOnlyMediaBackup';
import { FUNCTIONS_REGION } from '../lib/functionsRegion';

// The account-level destructive flows (sign-out, delete account, withdraw
// health-data consent) live here, in one hook, rather than being duplicated
// across the Account and Privacy sub-pages. Withdraw-consent reuses the same
// performDeleteAccount pipeline as Delete account (UK GDPR Article 9: losing
// consent means losing the lawful basis, so it must drive a real deletion),
// so keeping a single definition avoids the two copies drifting apart.
//
// These paths are runtime-critical (identity + data ownership). The logic
// below is moved verbatim from the old single-file SettingsScreen; behaviour
// is unchanged.

// R2-12: the sign-out wipe failure alert must say WHAT failed. The old copy
// blamed "photo and scan data" for every failure class, which sent the
// founder's own debugging down the wrong path; the wipe now tags the failing
// step and this maps it to plain words.
function wipeFailedBody(step) {
  const names = {
    photo_files: 'your photo files',
    photo_meta_legacy: 'photo records',
    snapshots: 'local backup copies',
    progress_photo_meta: 'photo records',
    progress_scan_sessions: 'scan records',
    progress_scan_assets: 'scan records',
  };
  const what = step ? (names[step] ?? `local data (${step})`) : 'local data';
  return `Removing ${what} from this device failed, so sign-out stopped to protect your privacy. Try again in a moment.`;
}

// P0-1 (F-5 a): "Back up first" did not finish. Nothing has been deleted, and
// the warning comes back so the lifter can try again or choose.
function backupFailedBody(result) {
  if (result?.reason === 'unavailable') {
    return 'This phone could not open a folder to save to. Nothing has been deleted.';
  }
  return 'Not every file could be saved, so nothing has been deleted. Try again, or choose a different folder.';
}

export default function useAccountActions() {
  const { user, clearAuthStateForSignOut, setHealthConsent } = useAppStore(
    useShallow(s => ({
      user: s.user,
      clearAuthStateForSignOut: s.clearAuthStateForSignOut,
      setHealthConsent: s.setHealthConsent,
    })),
  );

  const [signingOut, setSigningOut] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  // A ref as well as state: a second tap must not reach a wipe while the
  // files are still being copied, and state lags a render behind.
  const backingUpRef = useRef(false);

  // "Back up first" (F-5 a): save this account's device-only photos, videos
  // and app data to a folder the lifter picks. Only a backup proven complete
  // goes on to `onSaved` (the step the lifter was taking, as before). A
  // cancelled pick, an unavailable picker or any file that could not be
  // saved deletes nothing and returns to the warning (`onNotSaved`).
  async function backUpFirst(onSaved, onNotSaved) {
    if (backingUpRef.current) return;
    backingUpRef.current = true;
    setBackingUp(true);
    audit('account.backupFirst.tap');
    let result;
    try {
      result = await backUpDeviceOnlyMedia(user?.id);
    } catch (e) {
      logError('SettingsScreen.backUpFirst', e);
      result = { ok: false, reason: 'failed' };
    } finally {
      backingUpRef.current = false;
      setBackingUp(false);
    }
    if (result?.ok) {
      await onSaved();
      return;
    }
    if (result?.reason === 'cancelled') {
      onNotSaved();
      return;
    }
    appAlert("Backup didn't finish", backupFailedBody(result), [{ text: 'OK', onPress: onNotSaved }]);
  }

  async function handleSignOut() {
    if (backingUpRef.current) return;
    audit('auth.signout.tap');
    // Block sign-out mid-workout. The workout row stays in SQLite, but the
    // in-memory active state is cleared and the user lands on Login mid-set,
    // which reads as data loss even though nothing is lost.
    const activeWorkout = useAppStore.getState().activeWorkout;
    if (activeWorkout) {
      appAlert(
        'Finish your workout first',
        'You have a session in progress. Finish or discard it before signing out so nothing gets left in a half-state.',
      );
      return;
    }
    // P0-1 (audit A-10, founder decision F-5 option a). Progress photos,
    // scans and workout videos are never synced, and the wipe below deletes
    // them. When this account has any on the phone (or the count cannot be
    // read), the confirmation says so with the counts, offers "Back up
    // first", and never claims the data is safe in the cloud. The counts come
    // from the one shared helper every destructive confirmation reads.
    const mediaWarning = deviceOnlyMediaWarning(await countDeviceOnlyMedia(user?.id), 'signOut');
    if (mediaWarning) {
      appAlert('Sign out?', mediaWarning, [
        { text: 'Back up first', onPress: () => backUpFirst(performSignOut, handleSignOut) },
        { text: 'Sign out and delete', style: 'destructive', onPress: performSignOut },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    appAlert(
      'Sign out?',
      user?.isLocal
        ? "You're signed in locally on this device. Your data stays on this phone. Sign back in any time."
        : 'Your data is safe in the cloud. Sign in again on any device to pick up where you left off.',
      [
        { text: 'Cancel', style: 'cancel' },
        // F-398 (LOC-1027): plain "Sign out" in the row, the title and the button, with this confirmation in front.
        // There is no second title-case spelling behind the redesign flag any more.
        { text: 'Sign out', style: 'destructive', onPress: performSignOut },
      ],
    );
  }

  // The sign-out itself, reached from either confirmation above (and from
  // "Back up first" once the backup is proven). Behaviour unchanged: the
  // push-first guard, the wipe and its failure alerts are exactly as before.
  async function performSignOut() {
    setSigningOut(true);
    // The steps after the local wipe: cloud sign-out (after the wipe so
    // a failed wipe doesn't strand a dead session) then reload the JS
    // bundle (an install-on-top leaves the old bundle running until the
    // process restarts). Best-effort; dev / Expo Go can't reload.
    async function finishCloudSignOut() {
      if (!user?.isLocal) {
        // AUTH-3 (I4): retry once so a transient cloud signOut failure
        // doesn't leave the supabase client holding a live in-memory
        // session (which a later INITIAL_SESSION could re-enter on).
        // The SecureStore tokens were already deleted in
        // clearAuthStateForSignOut, so storage can't revive it either.
        let signedOut = false;
        for (let attempt = 0; attempt < 2 && !signedOut; attempt += 1) {
          try { await signOut(); signedOut = true; }
          catch (e) { logError('SettingsScreen.handleSignOut.cloudSignOut', e); }
        }
      }
      // NO reload on ANY platform. Updates.reloadAsync() straight
      // after the sign-out alert (a native Modal) leaves the app on
      // a permanent black screen: the React root reloads but the
      // presented modal hierarchy is not torn down. First hit on
      // iOS TestFlight, then reproduced identically on the
      // founder's Android walk (2026-07-13) after only iOS was
      // exempted. The reload is not needed for correctness -
      // clearing the user routes RootNavigator back to Welcome -
      // so sign-out is state-driven navigation everywhere.
    }
    try {
      // Push-first sign-out: wipes local SQLite only after a
      // successful cloud sync, so unsynced edits aren't lost.
      // If the push fails, sign-out is aborted and the user
      // stays signed in (unless they choose "Sign out anyway").
      const result = await clearAuthStateForSignOut();
      if (result?.ok === false) {
        if (result.reason === 'wipe_failed') {
          appAlert("Could not sign out safely", wipeFailedBody(result.step));
          return;
        }
        // AUTH-5 escape hatch: rather than a dead-end "couldn't sign
        // out", let the user decide. 'skipped'/'error' often means the
        // device is offline or a background sync held the lock; the
        // user may accept losing unsynced changes to sign out anyway.
        appAlert(
          'Sync incomplete',
          "We could not sync your latest changes (you might be offline). Sign out anyway? Any changes since your last successful sync may be lost.",
          [
            { text: 'Stay signed in', style: 'cancel' },
            {
              text: 'Sign out anyway',
              style: 'destructive',
              onPress: async () => {
                setSigningOut(true);
                try {
                  const forced = await clearAuthStateForSignOut({ force: true });
                  if (forced?.ok === false && forced.reason === 'wipe_failed') {
                    appAlert("Could not sign out safely", wipeFailedBody(forced.step));
                    return;
                  }
                  await finishCloudSignOut();
                } finally {
                  setSigningOut(false);
                }
              },
            },
          ],
        );
        return;
      }
      await finishCloudSignOut();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    if (backingUpRef.current) return;
    audit('account.delete.tap', { isLocal: !!user?.isLocal });
    // P0-1 (B-J12-2): the delete wipes the device-only photos, scans and
    // videos too, so the first step names them with the counts from the
    // shared helper and offers "Back up first" before anything is deleted.
    // F-003 (LOC-870): the same first step with or without media. "Back up
    // first" is always offered (the backup writes the app data file even when
    // there are no photos, scans or videos), and the consequence paragraph is
    // the shared accountRemovalNote, the one Withdraw consent reads too.
    const removalNote = accountRemovalNote(await countDeviceOnlyMedia(user?.id), 'deleteAccount');
    const body = user?.isLocal
      ? 'This permanently deletes your local data on this device. Local accounts have no cloud backup. This cannot be undone.'
      : 'This permanently deletes your account and all your training data across every device, including your Community profile and posts. This cannot be undone.';
    // Two-step confirmation so a thumb-tap can't nuke an account.
    appAlert(
      'Delete account?',
      `${body}\n\n${removalNote}`,
      [
        { text: 'Back up first', onPress: () => backUpFirst(confirmDeleteAccount, handleDeleteAccount) },
        { text: 'Continue', style: 'destructive', onPress: confirmDeleteAccount },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  }

  // Second confirmation (unchanged).
  function confirmDeleteAccount() {
    appAlert(
      'Are you sure?',
      user?.isLocal
        ? "There's no undo. All your workouts, plans, and progress are wiped from this device."
        : "There's no undo. All your workouts, plans, check-ins, and progress are wiped from every device.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () => {
            audit('account.delete.confirm', { isLocal: !!user?.isLocal });
            performDeleteAccount();
          },
        },
      ],
    );
  }

  async function performDeleteAccount(reason = 'user_requested') {
    if (!user?.id) return;
    setDeletingAccount(true);
    const userId = user.id;
    let cloudOk = true;
    // SC-2: true when the data wipe succeeded via the delete_user_data RPC
    // fallback only. The RPC cannot reach auth.users, so the sign-in
    // credentials survive until the Edge Function is reachable again; the
    // user is told honestly and a device-local marker drives an automatic
    // retry on the next launch (src/lib/deletionRetry.js).
    let authRemovalPending = false;
    let serverAuthRetryRecorded = false;
    let localAuthRetryRecorded = false;
    try {
      if (!user?.isLocal) {
        // Server-side wipe via the delete-account Edge Function. The
        // function wipes public.* rows AND deletes auth.users, the RPC
        // alone can't reach auth.users (different schema, lacks rights),
        // which left zombie auth records that resurrected on next sign-in.
        // Falls back to the RPC if the function isn't deployed, so the
        // client keeps working until the function lands in production.
        const sb = getSupabaseClient();
        if (sb) {
          // The Community profile photo is a stored file, which the database wipe
          // cannot reach. The function deletes it as well; this covers the fallback
          // below. It never stops the deletion: without the profile nobody can read it.
          await deleteOwnPhotos(userId);
          let invokeErr = null;
          let fnBody = null;
          let fnErrorBody = null;
          try {
            // Pass deletion metadata so the Edge Function can write
            // a rich row to account_deletions_log. reason is 'in_app'
            // by default; the consent-withdrawal flow (when SettingsScreen
            // ships the privacy management section) will pass
            // 'consent_withdrawal' so Panel 8 can compute the
            // withdrawal-to-deletion ratio.
            let appVersion = null;
            try {
              // eslint-disable-next-line global-require
              const Application = require('expo-application');
              appVersion = Application.nativeApplicationVersion ?? null;
            } catch (_) { /* tolerate */ }
            const result = await sb.functions.invoke('delete-account', {
              region: FUNCTIONS_REGION,
              body: {
                reason,
                app_version: appVersion,
                platform: Platform.OS,
              },
            });
            if (result.error) invokeErr = result.error;
            fnBody = result.data;
          } catch (e) {
            invokeErr = e;
          }
          if (invokeErr) {
            // FunctionsHttpError stores the Response on `.context`. Read its
            // body so we can see which branch of the Edge Function actually
            // failed (missing env var, RPC error, admin deleteUser error).
            try {
              const ctx = invokeErr?.context;
              if (ctx && typeof ctx.text === 'function') {
                fnErrorBody = await ctx.text();
              }
            } catch (_) { /* body already consumed or unreadable */ }
            logError('SettingsScreen.deleteAccount.fnInvoke', invokeErr, {
              userId,
              fnBody: fnBody ? JSON.stringify(fnBody).slice(0, 500) : null,
              fnErrorBody: fnErrorBody ? String(fnErrorBody).slice(0, 500) : null,
              status: invokeErr?.context?.status ?? null,
            });
            // Fall back to the RPC so a missing or un-deployed Edge Function
            // doesn't block the user. RPC v3 (migrate_008) tolerates missing
            // tables; older RPCs may still fail on a missing table.
            const { error: rpcErr } = await sb.rpc('delete_user_data');
            if (rpcErr) {
              cloudOk = false;
              logError('SettingsScreen.deleteAccount.rpc', rpcErr, { userId });
            } else if (!(await retryCredentialDeletion(sb))) {
              // F-004: the data rows are wiped; the credential deletion was
              // just retried once while the session is valid and still did
              // not go through (the retry succeeding falls through as a
              // complete deletion).
              // The RPC wiped the data rows but the auth.users row is
              // still there. Not full success: mark it pending so the
              // Edge Function is retried on the next sign-in.
              authRemovalPending = true;
              // Establish BOTH available backstops before sign-out/local
              // destruction. A resolved Supabase `{ error }` is a failure,
              // and at least one server/device record must be verified.
              // Server backstop (founder decision 2026-07-02): log the
              // fallback deletion so the scheduled sweeper (migration 098)
              // finishes the auth-row removal even if this user never signs
              // in again. The RPC verifies the wipe actually happened
              // before logging, so it cannot be used to enqueue a live
              // account.
              const backstop = await establishAuthDeletionBackstop(userId, {
                recordServer: () => sb.rpc('record_rpc_fallback_deletion'),
              });
              serverAuthRetryRecorded = backstop.serverRecorded;
              localAuthRetryRecorded = backstop.localRecorded;
              if (backstop.serverError) {
                logError('SettingsScreen.deleteAccount.logFallback', backstop.serverError, { userId });
              }
              if (backstop.localError) {
                logError('SettingsScreen.deleteAccount.markAuthPending', backstop.localError, { userId });
              }
              if (!backstop.durable) cloudOk = false;
            }
          }
        } else {
          cloudOk = false;
          logError('SettingsScreen.deleteAccount.supabaseMissing', new Error('Supabase client unavailable'), { userId });
        }

        // CRITICAL: if the cloud wipe failed, ABORT. Previously we still
        // called signOut() and wipeAllUserData() unconditionally, which
        // left the user logged out locally with their cloud account fully
        // intact, and on next sign-in they were dumped back into the
        // main app because firstRunComplete=true still lived in the cloud
        // profile they thought they deleted. Now we surface the failure
        // and leave the session alone so they can retry or contact us.
        if (!cloudOk) {
          appAlert(
            authRemovalPending ? 'Account deletion needs attention' : "Could not delete your account",
            authRemovalPending
              ? 'Your account data was deleted, but removal of the remaining sign-in record could not be safely scheduled. You are still signed in on this device. Try deletion again or contact support.'
              : 'Try again.',
          );
          setDeletingAccount(false);
          return;
        }

        try { await signOut(); }
        catch (e) { logError('SettingsScreen.deleteAccount.signOut', e); }
      }
      // Wipe local SQLite. Reached only when (a) cloud user and cloud
      // wipe succeeded, or (b) local-only user (no cloud to wipe).
      // Sign-out escape ruling (2026-07-11): same bounded retry + verified-
      // clean escape as sign-out, and the failure alert names the actual
      // failing step instead of blaming photos for every failure class.
      const localWipe = await wipeAllUserDataWithRetry(userId);
      if (!localWipe.ok) {
        logError('SettingsScreen.deleteAccount.wipeLocal', new Error(`wipe failed at ${localWipe.step ?? 'unknown step'}`), { userId });
        appAlert("Could not finish deletion on this device", wipeFailedBody(localWipe.step));
        setDeletingAccount(false);
        return;
      }
      // Clear in-memory state.
      await clearAuthStateForSignOut();
      // Delete-account is the "truly wipe everything" path, distinct
      // from sign-out, which is session-only by policy. The selective
      // @volyume_ prefix wipe used to miss three keys that don't carry
      // the @ (volyume_review_prompted, volyume_notif_prompt_seen,
      // volyume_sessions_since_install) and any future un-prefixed key.
      // The storage helper removes every app-scoped key, except a verified
      // auth-deletion retry marker when that is the only durable backstop.
      // Without this, next launch sees a stale
      // firstRunComplete=true and re-routes into the home flow as a
      // phantom user.
      try {
        // When the device marker is the only durable retry channel, retain it
        // continuously rather than clearing it and hoping a later rewrite
        // succeeds. Every other app-scoped key is still removed.
        localAuthRetryRecorded = await clearDeletedAccountStorage(
          userId,
          authRemovalPending && localAuthRetryRecorded,
        );
      } catch (e) {
        localAuthRetryRecorded = false;
        logError('SettingsScreen.deleteAccount.wipeAsyncStorage', e);
      }

      // SC-2: re-verify/persist the pending-auth-removal marker AFTER the
      // account storage wipe so it survives to the next launch.
      // RootNavigator's auth listener retries the Edge Function once
      // when it sees the marker for this uid. Best-effort.
      if (authRemovalPending) {
        try { localAuthRetryRecorded = await markAuthDeletionPending(userId); }
        catch (e) { logError('SettingsScreen.deleteAccount.markAuthPending', e, { userId }); }
      }

      const authRetryDurable = !authRemovalPending || serverAuthRetryRecorded || localAuthRetryRecorded;

      // Belt-and-braces SecureStore wipe. signOut() above should have
      // cleared the supabase-js auth tokens, but if the network call
      // failed the tokens can persist and restoreSessionFromCloud will
      // happily revive a session for an account that no longer exists.
      // The Supabase storage key is `sb-<projectref>-auth-token`, which
      // we can derive from the public URL. Best-effort: any failure
      // here is a logged warning, not a blocker.
      try {
        const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
        const projectRef = url.replace(/^https?:\/\//, '').split('.')[0];
        if (projectRef) {
          await SecureStore.deleteItemAsync(`sb-${projectRef}-auth-token`).catch(() => {});
        }
        // Older supabase-js versions used this key.
        await SecureStore.deleteItemAsync('supabase.auth.token').catch(() => {});
      } catch (e) { logError('SettingsScreen.deleteAccount.wipeSecureStore', e); }
      // D226: the private training status (SecureStore, this phone only).
      // Best effort; clearTrainingStatus never throws.
      await clearTrainingStatus();

      // SC-2: honest partial-success message. The data is gone but the
      // sign-in credentials could not be removed yet (Edge Function
      // unreachable); say so plainly instead of reporting full success.
      // The reload waits for the acknowledgement so the alert is read.
      if (authRemovalPending && authRetryDurable) {
        await new Promise((resolve) => {
          appAlert(
            'Your data is deleted',
            'All your data has been deleted. One step is still waiting: removing your sign-in details. We tried twice and could not reach the server just now. You do not need to do anything. We will finish it for you automatically, and if you sign in again with the same Apple, Google or email account we will finish it first, before anything else happens.',
            [{ text: 'OK', onPress: resolve }],
            { cancelable: false },
          );
        });
      } else if (authRemovalPending) {
        await new Promise((resolve) => {
          appAlert(
            'Sign-in removal needs support',
            'Your account data was deleted, but this device could not safely schedule removal of the remaining sign-in record. Contact support before trying to use this sign-in again.',
            [{ text: 'OK', onPress: resolve }],
            { cancelable: false },
          );
        });
      }
      // NO reload here either (2026-07-13, same black-screen class as
      // sign-out): Updates.reloadAsync() fired straight after the
      // appAlert modal above leaves the presented modal hierarchy alive
      // over a reloaded React root - a permanent black screen. Clearing
      // the user routes RootNavigator back to Welcome by state. The old
      // install-on-top bundle-adoption concern is handled by the process
      // restart the user naturally does long before re-signing up on a
      // deleted account.
    } finally {
      setDeletingAccount(false);
    }
  }

  // Health-data consent withdrawal (UK GDPR Article 9).
  // Per PRIVACY_CONSENT_LOCKED.md lines 71-72 and 251: withdrawing
  // Article 9 consent is the legal end of our lawful basis to process
  // the user's special-category data, so it must queue account
  // deletion (not merely flip a flag). The earlier behaviour
  // (record_health_consent(false) + UI gate) left the data on our
  // servers without a lawful basis, which is itself a UK GDPR
  // breach. This flow now records the withdrawal in consent_log
  // (the immutable audit trail) THEN drives the standard delete-
  // account pipeline so SQLite, Supabase rows, and auth.users are
  // all wiped immediately (the delete-account Edge Function deletes
  // them synchronously; backups are purged within 30 days).
  async function handleWithdrawConsent() {
    if (withdrawing || deletingAccount || backingUpRef.current) return;
    // P0-1: withdrawal runs the account delete, which wipes the device-only
    // photos, scans and videos too. The first step names them with the counts
    // from the shared helper and offers "Back up first"; withdrawing itself
    // is exactly as before.
    // F-003 (LOC-870): "Back up first" is offered with or without media, and the
    // consequence paragraph is the same shared note Delete account reads.
    const removalNote = accountRemovalNote(await countDeviceOnlyMedia(user?.id), 'withdrawConsent');
    const body = "Withdrawing consent means we lose the legal basis to keep " +
      "your weight, food, body composition, and check-in data. " +
      "Your account will be deleted and your data wiped from our " +
      "servers immediately, with backups purged within 30 days. " +
      "This cannot be undone.";
    const confirmWithdraw = () => {
      appAlert(
        'Are you sure?',
        "There's no undo. All your workouts, plans, check-ins, " +
          "food log, and progress are wiped from every device and " +
          "our servers immediately, with backups purged within 30 days.",
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Withdraw and delete',
            style: 'destructive',
            onPress: async () => {
              audit('consent.article9.withdraw.tap');
              setWithdrawing(true);
              try {
                // B6 (final audit 2026-10-17): drop the local
                // "consented" cache FIRST, before the audit RPC and
                // the delete. If either fails offline, a cache still
                // reading 'true' would restore consent on the next
                // sign-in for a person who has withdrawn it. Removal
                // failing is logged, never blocking: the withdrawal
                // itself must still go ahead.
                if (user?.id) {
                  try {
                    await AsyncStorage.removeItem(healthConsentCacheKey(user.id));
                  } catch (cacheErr) {
                    logError('SettingsScreen.withdrawConsent.cache', cacheErr, { uid: user?.id });
                  }
                }
                // Record the withdrawal in consent_log before we
                // tear the account down. The Edge Function's
                // delete sequence wipes consent_log via FK
                // cascade, but Panel 8's withdrawal-rate
                // dashboard reads via the engine_telemetry
                // event below (account_deletions_log is the
                // non-cascading audit trail that survives).
                const sb = getSupabaseClient();
                if (sb) {
                  const { error: rpcErr } = await sb.rpc('record_health_consent', {
                    _granted: false,
                    _app_version: null,
                    _platform: Platform.OS,
                  });
                  if (rpcErr) {
                    logError('SettingsScreen.withdrawConsent.rpc', rpcErr, { uid: user?.id });
                    // Soft-fail: we still proceed with the
                    // delete. The user's intent is clear and
                    // delaying for a server hiccup would be
                    // worse than a missing audit row.
                  }
                }
                setHealthConsent(false, true);
                // Stop reading the health store now: the delete below can fail
                // and leave the person signed in. Rows already in stay.
                try {
                  // eslint-disable-next-line global-require
                  if (user?.id) await require('../lib/food/trackerSync').stopReading(user.id);
                } catch (trackerErr) {
                  logError('SettingsScreen.withdrawConsent.tracker', trackerErr, { uid: user?.id });
                }
                try {
                  // eslint-disable-next-line global-require
                  const { track } = require('../lib/engineTelemetry');
                  if (user?.id) {
                    track(user.id, 'article9_consent_withdrawn', {
                      surface: 'settings',
                    }).catch(() => {});
                  }
                } catch (_) {}
                // Now drive the standard delete-account flow
                // with reason='consent_withdrawal' so Panel 8
                // can compute the withdrawal-to-deletion
                // ratio against the engine_telemetry event.
                audit('account.delete.confirm', { isLocal: !!user?.isLocal, source: 'consent_withdrawal' });
                await performDeleteAccount('consent_withdrawal');
              } catch (e) {
                logError('SettingsScreen.withdrawConsent', e, { uid: user?.id });
                appAlert("Could not withdraw", 'Try again in a moment.');
              } finally {
                setWithdrawing(false);
              }
            },
          },
        ],
      );
    };
    appAlert(
      'Withdraw health-data consent?',
      `${body}\n\n${removalNote}`,
      [
        { text: 'Back up first', onPress: () => backUpFirst(confirmWithdraw, handleWithdrawConsent) },
        { text: 'Continue', style: 'destructive', onPress: confirmWithdraw },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  }

  return {
    signingOut,
    deletingAccount,
    withdrawing,
    backingUp,
    handleSignOut,
    handleDeleteAccount,
    handleWithdrawConsent,
  };
}
