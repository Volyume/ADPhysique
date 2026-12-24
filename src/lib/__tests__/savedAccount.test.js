/**
 * Opening from the sign-in saved on this phone when its token expired and there is no network
 * (24 Dec 2026: the app locked people out of their own log). Every rule fails closed on its own.
 */
import fs from 'fs';
import path from 'path';
import { readSavedAccount, OWNER_KEY } from '../savedAccount';

const NOW = 1_800_000_000_000;
const session = (over = {}) => ({
  refresh_token: 'r', expires_at: NOW / 1000 - 3600, user: { id: 'u1', email: 'x@example.com' }, ...over,
});
const GOOD = {
  [OWNER_KEY]: 'u1',
  '@volyume_first_run_complete_u1': 'true',
  '@volyume_health_consent_u1': 'true',
};
const storageOf = (values, throwOn) => ({
  getItem: jest.fn(async (k) => { if (k === throwOn) throw new Error('locked'); return values[k] ?? null; }),
  setItem: jest.fn(),
});
const read = (values, s = session(), opts = {}, throwOn) => readSavedAccount({
  storage: storageOf(values, throwOn), readSession: async () => s, nowMs: NOW, ...opts,
});

test('the owner of this phone, consented and set up, opens on their own data', async () => {
  expect((await read(GOOD))?.id).toBe('u1');
});

test.each([
  ['no stored session (signed out or deleted)', GOOD, null],
  ['no refresh token', GOOD, session({ refresh_token: null })],
  ['another account owns this phone', { ...GOOD, [OWNER_KEY]: 'u2' }, session()],
  ['no owner marker (after a sign-out wipe)', { ...GOOD, [OWNER_KEY]: null }, session()],
  ['an account deletion is waiting', { ...GOOD, '@volyume_deletion_auth_pending_u1': '1' }, session()],
  ['consent not recorded here', { ...GOOD, '@volyume_health_consent_u1': null }, session()],
  ['set-up not finished here', { ...GOOD, '@volyume_first_run_complete_u1': 'false' }, session()],
])('refused: %s', async (_name, values, s) => {
  expect(await read(values, s)).toBeNull();
});

test('an unreadable deletion marker or session refuses', async () => {
  expect(await read(GOOD, session(), {}, '@volyume_deletion_auth_pending_u1')).toBeNull();
  expect(await readSavedAccount({ storage: storageOf(GOOD), readSession: async () => { throw new Error('x'); } })).toBeNull();
});

test('expiredOnly leaves a token that is still good to the ordinary start-up', async () => {
  const live = session({ expires_at: NOW / 1000 + 600 });
  expect(await read(GOOD, live, { expiredOnly: true })).toBeNull();
  expect((await read(GOOD, session(), { expiredOnly: true }))?.id).toBe('u1');
});

describe('the wiring in RootNavigator (it cannot mount here)', () => {
  const NAV = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8').replace(/\r\n/g, '\n');
  const open = NAV.slice(NAV.indexOf('async function openSavedAccount'), NAV.indexOf('async function bootstrap()'));
  test('it waits for the database, publishes no session, and never overrides a real answer', () => {
    expect(open).toMatch(/if \(!localReady \|\| useAppStore\.getState\(\)\.user\) return false;/);
    expect(open).not.toMatch(/setSession\(/);
    expect(open).toMatch(/authGenuinelyResolvedRef\.current\) return savedAccountRef\.current;/);
  });
  test('a renewed token runs admission and the ordinary enter pipeline, only for the account still open', () => {
    expect(NAV).toMatch(/const confirmsSavedSignIn = event === 'TOKEN_REFRESHED' && savedAccountRef\.current\n\s*&& !!session\?\.user\?\.id && localUserIdBeforeSignIn === session\.user\.id;/);
    expect(NAV).toMatch(/if \(!admission\.ok\) return;\n\s*savedAccountRef\.current = false;/);
  });
  test('a real sign-out always closes it; only the first null answer is passed over', () => {
    expect(NAV).toMatch(/if \(event === 'INITIAL_SESSION' && !session && savedAccountRef\.current\) return;/);
    expect(NAV).toMatch(/if \(event === 'SIGNED_OUT'\) \{\n\s*_lastAuthEnter = \{ uid: null, at: 0 \};\n\s*savedAccountRef\.current = false;/);
  });
});
