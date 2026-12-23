/**
 * SC-2 source guards: delete-account never over-reports success.
 *
 * The hook drives alerts + native modules, so it is device-walked, not
 * jest-mounted (repo convention); these scoped source guards pin the
 * founder-facing honesty rules instead:
 *
 *   1. Total cloud failure (Edge Function AND RPC fallback both fail)
 *      aborts BEFORE any sign-out or local wipe: the user is told it
 *      failed, never shown success.
 *   2. RPC-only fallback success is PARTIAL success (auth.users row
 *      survives): the pending marker is written AFTER the
 *      AsyncStorage.clear() so it survives to the next launch, and the
 *      user is told credential removal is still pending.
 *   3. RootNavigator's auth listener retries the Edge Function via the
 *      uid-keyed marker (fire-and-forget, never blocking boot).
 *
 * The marker/retry behaviour itself is behaviourally tested in
 * src/lib/__tests__/deletionRetry.test.js.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const HOOK = read('../useAccountActions.js');
const NAV = read('../../navigation/RootNavigator.js');

describe('SC-2: total cloud failure aborts honestly', () => {
  test('a failed RPC fallback marks the cloud wipe as failed', () => {
    expect(HOOK).toMatch(/if \(rpcErr\) \{\s*\n\s*cloudOk = false;/);
  });
  test('the abort (alert + return) runs BEFORE sign-out and the local wipe', () => {
    const abortAt = HOOK.indexOf('if (!cloudOk) {');
    const signOutAt = HOOK.indexOf('try { await signOut(); }');
    // RE-ANCHORED 2026-07-11 (sign-out escape ruling): the local wipe now
    // routes through wipeAllUserDataWithRetry (bounded retry + verified-clean
    // escape); the ordering rule this pin protects is unchanged.
    const localWipeAt = HOOK.indexOf('await wipeAllUserDataWithRetry(userId);');
    expect(abortAt).toBeGreaterThan(-1);
    expect(signOutAt).toBeGreaterThan(-1);
    expect(localWipeAt).toBeGreaterThan(-1);
    expect(abortAt).toBeLessThan(signOutAt);
    expect(abortAt).toBeLessThan(localWipeAt);
    // The abort block surfaces the failure and returns without falling
    // through to the success path.
    const abortBlock = HOOK.slice(abortAt, HOOK.indexOf('}', HOOK.indexOf('return;', abortAt)));
    expect(abortBlock).toContain('Could not delete your account');
    expect(abortBlock).toContain('return;');
  });
});

describe('SC-2: RPC-only fallback is reported as partial success', () => {
  test('RPC success (after Edge Function failure) flags pending auth removal', () => {
    // F-004 (11 Dec 2026): the pending flag is reached only after the
    // in-session credential retry has failed.
    expect(HOOK).toMatch(/\} else if \(!\(await retryCredentialDeletion\(sb\)\)\) \{[\s\S]{0,900}?authRemovalPending = true;/);
  });
  test('F-004: the credential deletion is retried once in the session before it is left pending', () => {
    const rpcAt = HOOK.indexOf("sb.rpc('delete_user_data')");
    const retryAt = HOOK.indexOf('retryCredentialDeletion(sb)');
    const backstopAt = HOOK.indexOf('establishAuthDeletionBackstop(userId');
    expect(rpcAt).toBeGreaterThan(-1);
    expect(retryAt).toBeGreaterThan(rpcAt);
    expect(backstopAt).toBeGreaterThan(retryAt);
    // Exactly one retry call site: no loop, no repeat.
    expect(HOOK.match(/retryCredentialDeletion\(sb\)/g)).toHaveLength(1);
  });
  test('the marker is written AFTER AsyncStorage.clear() so it survives it', () => {
    const clearAt = HOOK.indexOf('await clearDeletedAccountStorage(');
    const markAt = HOOK.indexOf('await markAuthDeletionPending(userId);');
    expect(clearAt).toBeGreaterThan(-1);
    expect(markAt).toBeGreaterThan(-1);
    expect(markAt).toBeGreaterThan(clearAt);
  });
  test('resolved server errors and failed local persistence cannot reach the destructive path', () => {
    expect(HOOK).toMatch(/if \(!backstop\.durable\) cloudOk = false;/);
    expect(HOOK).toMatch(/serverAuthRetryRecorded = backstop\.serverRecorded;/);
    expect(HOOK).toMatch(/localAuthRetryRecorded = backstop\.localRecorded;/);
  });
  test('the user is told honestly that credential removal is pending', () => {
    // Wave-3 review fix: the alert names the TRUE trigger (a future sign-in
    // with the same identity), never a plain app restart, which the delete
    // flow makes session-less by design.
    expect(HOOK).toMatch(/if \(authRemovalPending && authRetryDurable\) \{[\s\S]{0,900}?sign in again with the same Apple, Google or email account/);
    expect(HOOK).toMatch(/We tried twice and could not reach the server just now\. You do not need to do anything/);
    expect(HOOK).not.toMatch(/completes automatically the next time the app starts/);
  });
  test('account flows never reload the bundle (black-screen class, 2026-07-13)', () => {
    // Updates.reloadAsync() fired straight after an appAlert modal leaves
    // the presented modal hierarchy alive over a reloaded React root - a
    // permanent black screen. Hit on iOS TestFlight, then reproduced on the
    // founder's Android walk after only iOS was exempted. Sign-out and
    // delete-account are state-driven navigation everywhere; the reload
    // must never return.
    expect(HOOK).not.toMatch(/Updates\.reloadAsync\(\)\s*;/);
    expect(HOOK).not.toMatch(/import \* as Updates from 'expo-updates'/);
  });
});

describe('SC-2: sign-in retry seam (Wave-3 review fix)', () => {
  test('the retry is awaited at the top of the sign-in pipeline, never fire-and-forget beside it', () => {
    expect(NAV).toMatch(/const retry = await retryPendingAuthDeletion\(incomingUid\);/);
    expect(NAV).not.toMatch(/retryPendingAuthDeletion\(incomingUid\)\.catch\(\(\) => \{\}\);/);
  });
  test('a standing marker blocks the session: sign-out + explanation + return before any restore', () => {
    const gateAt = NAV.indexOf('if (retry.attempted || retry.pending)');
    expect(gateAt).toBeGreaterThan(-1);
    // The sign-in pipeline's own restore call sits DOWNSTREAM of the gate
    // (the file's earlier restoreSessionFromCloud occurrences are the import
    // and the boot path, which a deleted account cannot reach).
    expect(NAV.indexOf('restoreSessionFromCloud(', gateAt)).toBeGreaterThan(gateAt);
    const block = NAV.slice(gateAt, gateAt + 1600);
    expect(block).toMatch(/queueIncomingSessionRefusal\(client\)/);
    expect(block).toMatch(/return \{ ok: false, reason: 'account_deletion_pending' \};/);
    expect(NAV).toMatch(/const queueIncomingSessionRefusal = \(client\) => \{[\s\S]*client\.auth\.signOut\(\)/);
  });
});
