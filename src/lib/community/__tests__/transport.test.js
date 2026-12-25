/**
 * What this suite pins (blueprint section 5.1; SD-13, SD-14):
 *
 *  - the three gates are asked IN ORDER, before any network call. A
 *    sign-out wipe wins over everything; Article 9 consent wins over the
 *    session check;
 *  - consent FAILS CLOSED. `healthConsent` of null ("not resolved yet")
 *    is not consent, and an unreadable store is not consent either. This
 *    is the CLAUDE.md rule that a transient read failure must never
 *    bypass the gate;
 *  - `hasLiveSession()` is tri-state and only an ANSWERED false blocks:
 *    null means "could not determine", which must not switch Community
 *    off for someone whose Keychain was briefly unreadable;
 *  - a refusal the server raises arrives as a CommunityError with the
 *    server's own code, and a network failure arrives as 'offline';
 *  - a deliberate refusal is NOT logged as a defect.
 */

const supabase = require('../../supabase');
const signOutGuard = require('../../sync/signOutGuard');
const errorLog = require('../../errorLog');
const store = require('../../../store/useAppStore');

jest.mock('../../supabase', () => ({
  getSupabaseClient: jest.fn(),
  hasLiveSession: jest.fn(),
}));
jest.mock('../../sync/signOutGuard', () => ({ isSignOutWiping: jest.fn(() => false) }));
jest.mock('../../errorLog', () => ({
  logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn(),
}));
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: jest.fn(() => ({ healthConsent: true })) },
}));

const {
  callCommunity, invokeCommunityFunction, CommunityError, isExpectedCommunityRefusal,
} = require('../transport');

const rpc = jest.fn();
const invoke = jest.fn();

function grantAll() {
  signOutGuard.isSignOutWiping.mockReturnValue(false);
  store.default.getState.mockReturnValue({ healthConsent: true });
  supabase.hasLiveSession.mockResolvedValue(true);
  supabase.getSupabaseClient.mockReturnValue({ rpc, functions: { invoke } });
}

async function codeOf(promise) {
  try {
    await promise;
    return null;
  } catch (e) {
    expect(e).toBeInstanceOf(CommunityError);
    return e.code;
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockReset();
  invoke.mockReset();
  grantAll();
});

describe('the three gates', () => {
  test('a sign-out wipe refuses before anything else is even asked', async () => {
    signOutGuard.isSignOutWiping.mockReturnValue(true);
    store.default.getState.mockReturnValue({ healthConsent: false });
    expect(await codeOf(callCommunity('community_get_me'))).toBe('sign_out_wiping');
    expect(supabase.getSupabaseClient).not.toHaveBeenCalled();
    expect(supabase.hasLiveSession).not.toHaveBeenCalled();
  });

  test('unresolved Article 9 consent fails CLOSED', async () => {
    store.default.getState.mockReturnValue({ healthConsent: null });
    expect(await codeOf(callCommunity('community_get_me'))).toBe('health_consent_unresolved');
    expect(supabase.getSupabaseClient).not.toHaveBeenCalled();
  });

  test('withdrawn consent refuses', async () => {
    store.default.getState.mockReturnValue({ healthConsent: false });
    expect(await codeOf(callCommunity('community_get_me'))).toBe('health_consent_unresolved');
  });

  test('an unreadable store is not consent', async () => {
    store.default.getState.mockImplementation(() => { throw new Error('store gone'); });
    expect(await codeOf(callCommunity('community_get_me'))).toBe('health_consent_unresolved');
    expect(supabase.getSupabaseClient).not.toHaveBeenCalled();
  });

  test('consent is asked before the session, so an unconsented signed-out user hears the consent answer', async () => {
    store.default.getState.mockReturnValue({ healthConsent: null });
    supabase.hasLiveSession.mockResolvedValue(false);
    expect(await codeOf(callCommunity('community_get_me'))).toBe('health_consent_unresolved');
  });

  test('an ANSWERED "no session" refuses', async () => {
    supabase.hasLiveSession.mockResolvedValue(false);
    expect(await codeOf(callCommunity('community_get_me'))).toBe('not_signed_in');
    expect(rpc).not.toHaveBeenCalled();
  });

  test('an UNDETERMINED session does not switch Community off', async () => {
    supabase.hasLiveSession.mockResolvedValue(null);
    rpc.mockResolvedValue({ data: { profile: null }, error: null });
    await expect(callCommunity('community_get_me')).resolves.toEqual({ profile: null });
  });

  test('a throwing session check does not switch Community off either', async () => {
    supabase.hasLiveSession.mockRejectedValue(new Error('keychain locked'));
    rpc.mockResolvedValue({ data: { ok: true }, error: null });
    await expect(callCommunity('community_get_me')).resolves.toEqual({ ok: true });
  });
});

describe('calling', () => {
  test('passes the name and params straight through', async () => {
    rpc.mockResolvedValue({ data: [1, 2], error: null });
    // PostgREST names arguments; the RPCs declare them underscore-prefixed
    // (house convention, migrate_102 / 147 / 160), so the transport must
    // pass the caller's object through untouched.
    await expect(callCommunity('community_feed', { _cursor: null, _limit: 20 })).resolves.toEqual([1, 2]);
    expect(rpc).toHaveBeenCalledWith('community_feed', { _cursor: null, _limit: 20 });
  });

  test('an edge function goes through the same gates', async () => {
    store.default.getState.mockReturnValue({ healthConsent: null });
    expect(await codeOf(invokeCommunityFunction('community-notify', {}))).toBe('health_consent_unresolved');
  });

  test('an edge function invoke passes its body', async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await expect(invokeCommunityFunction('community-notify', { kind: 'follow' }))
      .resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledWith('community-notify', { body: { kind: 'follow' }, region: 'eu-west-1' });
  });
});

describe('errors', () => {
  test.each([
    'rate_limited', 'forbidden_field', 'content_not_allowed', 'handle_taken',
    'no_profile', 'blocked', 'not_found', 'not_allowed', 'already_reported', 'not_moderator',
  ])('the server code %s arrives as itself', async (code) => {
    rpc.mockResolvedValue({ data: null, error: { message: code } });
    expect(await codeOf(callCommunity('community_create_post'))).toBe(code);
  });

  test('a deliberate refusal is not logged as a defect', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'rate_limited' } });
    await codeOf(callCommunity('community_create_post'));
    expect(errorLog.logError).not.toHaveBeenCalled();
  });

  test('a network failure arrives as offline', async () => {
    rpc.mockRejectedValue(new Error('Network request failed'));
    expect(await codeOf(callCommunity('community_feed'))).toBe('offline');
  });

  test('an unrecognised failure arrives as unavailable AND is logged', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'something nobody planned for' } });
    expect(await codeOf(callCommunity('community_feed'))).toBe('unavailable');
    expect(errorLog.logError).toHaveBeenCalledWith('Community.community_feed', expect.anything(), expect.anything());
  });

  test('no client at all is unavailable, not a crash', async () => {
    supabase.getSupabaseClient.mockReturnValue(null);
    expect(await codeOf(callCommunity('community_feed'))).toBe('unavailable');
  });

  test('an unknown code cannot be forged into a CommunityError', () => {
    expect(new CommunityError('made_up').code).toBe('unavailable');
  });
});

// Sentry VOLYUME-36: the Supabase instrumentation (src/lib/observability.js)
// asks this before turning a P0001 refusal into a warning. The catalogue is
// the transport's own EXPECTED_CODES, so the two can never disagree.
describe('isExpectedCommunityRefusal', () => {
  test('every catalogued refusal is expected', () => {
    for (const code of ['no_profile', 'handle_taken', 'rules_outdated', 'not_connected', 'minor_restricted']) {
      expect(isExpectedCommunityRefusal(code)).toBe(true);
    }
  });

  test('tolerates the whitespace a RAISE message can carry', () => {
    expect(isExpectedCommunityRefusal(' no_profile\n')).toBe(true);
  });

  test('anything else, including nothing, is not', () => {
    expect(isExpectedCommunityRefusal('division by zero')).toBe(false);
    expect(isExpectedCommunityRefusal('permission denied for function community_list_my_groups')).toBe(false);
    expect(isExpectedCommunityRefusal('')).toBe(false);
    expect(isExpectedCommunityRefusal(null)).toBe(false);
    expect(isExpectedCommunityRefusal(undefined)).toBe(false);
  });
});

describe('profile photos (migrate_217)', () => {
  const photo = require('../transport');
  const ME = 'u1';
  const files = { upload: jest.fn(), list: jest.fn(), remove: jest.fn() };
  const from = jest.fn(() => files);
  const getSession = jest.fn();
  const signIn = (id) => store.default.getState.mockReturnValue({ healthConsent: true, user: { id } });

  beforeEach(() => {
    files.upload.mockReset().mockResolvedValue({ error: null });
    files.list.mockReset().mockResolvedValue({ data: [{ name: 'a.jpg' }, { name: 'b.jpg' }], error: null });
    files.remove.mockReset().mockImplementation(async (paths) => ({ data: paths, error: null }));
    getSession.mockReset().mockResolvedValue({ data: { session: { access_token: 't1', user: { id: ME }, expires_at: Date.now() / 1000 + 3600 } } });
    supabase.getSupabaseClient.mockReturnValue({ rpc, storage: { from }, auth: { getSession } });
    signIn(ME);
  });

  test('an upload is a new JPEG in the private bucket and waits for consent', async () => {
    const bytes = Uint8Array.from([0xff, 0xd8, 1]);
    await photo.uploadPhoto('u1/x.jpg', bytes);
    expect(from).toHaveBeenCalledWith('community-avatars');
    expect(files.upload).toHaveBeenCalledWith('u1/x.jpg', bytes.buffer, { contentType: 'image/jpeg', upsert: false });

    store.default.getState.mockReturnValue({ healthConsent: false });
    expect(await codeOf(photo.uploadPhoto('u1/y.jpg', bytes))).not.toBeNull();
    expect(files.upload).toHaveBeenCalledTimes(1);
  });

  test('deleting your own works with consent withdrawn, and can keep the one in use', async () => {
    store.default.getState.mockReturnValue({ healthConsent: false });
    await expect(photo.deleteOwnPhotos(ME, 'u1/b.jpg')).resolves.toBe(true);
    expect(files.list).toHaveBeenCalledWith(ME);
    expect(files.remove).toHaveBeenCalledWith(['u1/a.jpg']);
  });

  test('it never throws, and says so when a file may be left', async () => {
    files.remove.mockResolvedValueOnce({ data: [], error: null }); // what a refused delete answers
    await expect(photo.deleteOwnPhotos(ME)).resolves.toBe(false);
    files.list.mockResolvedValueOnce({ data: null, error: new Error('Network request failed') });
    await expect(photo.deleteOwnPhotos(ME)).resolves.toBe(false);
    supabase.getSupabaseClient.mockReturnValue({ rpc });
    await expect(photo.deleteOwnPhotos(ME)).resolves.toBe(false);
    await expect(photo.deleteOwnPhotos(null)).resolves.toBe(false);
  });

  test('a source carries the sign-in, is the same answer for every row, and is nobody else\'s', async () => {
    rpc.mockResolvedValue({ data: { is_minor: false }, error: null });
    expect(photo.photoSource('u2/x.jpg')).toBeNull();
    await Promise.all([photo.loadPhotoAccess(), photo.loadPhotoAccess()]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(getSession).toHaveBeenCalledTimes(1);
    const source = photo.photoSource('u2/x.jpg');
    expect(source).toMatchObject({ cacheKey: 'u2/x.jpg', headers: { Authorization: 'Bearer t1' } });
    expect(source.uri).toMatch(/\/storage\/v1\/object\/authenticated\/community-avatars\/u2\/x\.jpg$/);
    expect(photo.photoSource('u2/x.jpg').headers).toBe(source.headers);
    expect(photo.photoSource(null)).toBeNull();
    signIn('someone-else');
    expect(photo.photoSource('u2/x.jpg')).toBeNull();
    signIn(ME);
    signOutGuard.isSignOutWiping.mockReturnValue(true);
    expect(photo.photoSource('u2/x.jpg')).toBeNull();
  });

  test.each([
    ['under 18', { is_minor: true }], ['an answer without an age', {}], ['no answer', null],
  ])('%s: no photo, and no sign-in is handed out', async (_name, me) => {
    rpc.mockResolvedValue({ data: { is_minor: false }, error: null });
    signIn('kid');
    await callCommunity('community_get_me');
    await photo.loadPhotoAccess();
    rpc.mockResolvedValue({ data: me, error: null });
    await callCommunity('community_get_me'); // the age is corrected while the app is open
    expect(photo.photosAllowed()).toBe(false);
    expect(photo.photoSource('u2/x.jpg')).toBeNull();
    getSession.mockClear();
    expect(await codeOf(photo.loadPhotoAccess())).toBe('minor_restricted');
    expect(getSession).not.toHaveBeenCalled();
  });

  test('age not known yet, or not readable: closed; another person\'s age never counts', async () => {
    rpc.mockResolvedValue({ data: { is_minor: false }, error: null });
    signIn('adult');
    await callCommunity('community_get_me');
    expect(photo.photosAllowed()).toBe(true);
    signIn('new-person');
    expect(photo.photosAllowed()).toBe(false);
    rpc.mockResolvedValue({ data: null, error: new Error('Network request failed') });
    expect(await codeOf(photo.loadPhotoAccess())).toBe('offline');
    expect(photo.photosAllowed()).toBe(false);
  });
});
