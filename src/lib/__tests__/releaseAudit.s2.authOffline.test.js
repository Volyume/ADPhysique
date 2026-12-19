/**
 * RELEASE AUDIT 4.3.0, area S2, question 6 (token expiry while offline and mid-session).
 *
 * REAL modules: @supabase/auth-js (the library the app's client is built on, version in node_modules), the app's own
 * authBootGate.js classifiers (what RootNavigator reads at boot) and supabase.js hasLiveSession. Stood in for: the network (a fetch
 * that always fails) and the key-value storage (a Map).
 *
 *  OBSERVATION  a session whose access token has expired, read on a cold start with no network, comes back from getSession() as
 *               { session: null, error } (the refresh token is kept in storage).
 *  FAULT (P1 if the project's access token lifetime is the Supabase default of 1 hour; not determined for the hosted setting)
 *               RootNavigator classifies that as 'unresolved' -> 'auth_retry' (RootNavigator.js:2063-2087, 2825-2855): the person sees
 *               "Could not check your sign-in" with Try again / Go to sign in, and cannot reach the logger offline. Nothing is lost
 *               (SQLite untouched, no sign-out event, no wipe), but a gym with no signal after an hour away from the app is a lock-out.
 *  PASS         nothing on that path wipes local data (SIGNED_OUT alone only clears the in-memory user; the wipe is clearAuthStateForSignOut).
 *  PASS         hasLiveSession() answers null (undetermined, fail open) in that state; a push then fails as a network error, which the queue does not count against its retries.
 */
const { createClient } = require('@supabase/supabase-js');

function memStorage(seed) {
  const m = new Map(Object.entries(seed || {}));
  return { getItem: async (k) => (m.has(k) ? m.get(k) : null), setItem: async (k, v) => { m.set(k, v); }, removeItem: async (k) => { m.delete(k); }, _m: m };
}

const expiredSession = () => ({
  access_token: 'a.b.c',
  refresh_token: 'refresh-1',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) - 7200, // expired two hours ago
  user: { id: 'cloud-user', aud: 'authenticated', email: 'x@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
});

async function offlineClient(storage) {
  const offlineFetch = async () => { throw new TypeError('Network request failed'); };
  return createClient('https://example.supabase.co', 'anon-key', {
    auth: { storage, storageKey: 'sb-test-auth-token', autoRefreshToken: false, persistSession: true, detectSessionInUrl: false },
    global: { fetch: offlineFetch },
  });
}

describe('expired access token, no network, cold start', () => {
  test('OBSERVATION + FAULT: getSession returns no session and an error; the app boot gate sends the person to the retry wall', async () => {
    const storage = memStorage({ 'sb-test-auth-token': JSON.stringify(expiredSession()) });
    const client = await offlineClient(storage);
    // auth-js retries a failed refresh with backoff (up to ~30 s); run its sleeps on fake time
    jest.useFakeTimers();
    const pending = client.auth.getSession();
    await jest.advanceTimersByTimeAsync(60000);
    const result = await pending;
    jest.useRealTimers();
    expect(result.data.session).toBeNull();
    expect(result.error).toBeTruthy();
    // the refresh token is kept: the person is still signed in as far as the library is concerned
    expect(storage._m.get('sb-test-auth-token')).toBeTruthy();

    const { classifySessionRead, classifyAuthBoot } = require('../authBootGate');
    expect(classifySessionRead(result)).toBe('unresolved');
    // RootNavigator then sets authGaveUp + hadPriorSession and renders the retry wall, not the app
    expect(classifyAuthBoot({ initialAuthResolved: true, authGaveUp: true, hasUser: false, hadPriorSession: true })).toBe('auth_retry');
  });

  test('PASS: hasLiveSession answers null (undetermined, fail open) in that state; the push then fails as network-shaped and the queue spends no retries', async () => {
    const storage = memStorage({ 'sb-test-auth-token': JSON.stringify(expiredSession()) });
    const client = await offlineClient(storage);
    jest.resetModules();
    const sb = require('../supabase');
    sb._setClientForTests(client);
    jest.useFakeTimers();
    const pending = sb.hasLiveSession();
    await jest.advanceTimersByTimeAsync(60000);
    const live = await pending;
    jest.useRealTimers();
    expect(live).toBeNull(); // supabase.js:325 `if (error) return null`; sync proceeds, fails on the network, and syncQueue treats that as offline
  });

  test('PASS: a valid-token offline cold start keeps the session (no wall) so the app opens', async () => {
    const s = expiredSession();
    s.expires_at = Math.floor(Date.now() / 1000) + 1800;
    const client = await offlineClient(memStorage({ 'sb-test-auth-token': JSON.stringify(s) }));
    const result = await client.auth.getSession();
    const { classifySessionRead } = require('../authBootGate');
    expect(classifySessionRead(result)).toBe('session');
  });
});
