/**
 * LOC-877 piece 20a, p3, F-025 (owner decision 11 Dec 2026): "the
 * email-confirmation return path works". After sign-up with confirmation on,
 * the notice gains Open mail and Send again. The resend rides the same
 * nonce-bound flow as the sign-up, so the confirmation link is accepted by
 * authDeepLink exactly as the first one was (that file is untouched).
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

jest.mock('../authCallbackState', () => ({
  beginAuthFlow: jest.fn(async () => 'nonce-9'),
  clearAuthFlow: jest.fn(async () => {}),
}));

const { resendSignupEmail, _setClientForTests } = require('../supabase');
const authCallbackState = require('../authCallbackState');

afterEach(() => { _setClientForTests(null); jest.clearAllMocks(); });

describe('resendSignupEmail', () => {
  test('asks Supabase to resend the signup email with a fresh nonce-bound redirect', async () => {
    const resend = jest.fn(async () => ({ data: {}, error: null }));
    _setClientForTests({ auth: { resend } });
    const res = await resendSignupEmail('a@b.c');
    expect(res.error).toBeNull();
    expect(authCallbackState.beginAuthFlow).toHaveBeenCalledWith('signup', 'a@b.c');
    expect(resend).toHaveBeenCalledWith(expect.objectContaining({
      type: 'signup',
      email: 'a@b.c',
      options: { emailRedirectTo: expect.stringMatching(/auth-callback\?state=nonce-9$/) },
    }));
  });

  test('an error clears the flow it began, so a stale nonce is not left open', async () => {
    _setClientForTests({ auth: { resend: jest.fn(async () => ({ data: null, error: { message: 'rate limit' } })) } });
    const res = await resendSignupEmail('a@b.c');
    expect(res.error).toBeTruthy();
    expect(authCallbackState.clearAuthFlow).toHaveBeenCalledTimes(1);
  });

  test('no client: a calm error, no throw', async () => {
    _setClientForTests(null);
    const res = await resendSignupEmail('a@b.c');
    expect(res.error.message).toMatch(/not available/);
  });
});

describe('openMailApp', () => {
  const RN = require('react-native');
  afterEach(() => { jest.restoreAllMocks(); });

  test('Android asks for the default mail app (APP_EMAIL), iOS opens Mail', async () => {
    const openMailApp = require('../openMailApp').default;
    RN.Platform.OS = 'android';
    RN.Linking.sendIntent = jest.fn().mockResolvedValue(undefined);
    expect(await openMailApp()).toBe(true);
    expect(RN.Linking.sendIntent).toHaveBeenCalledWith('android.intent.action.MAIN', [{ key: 'android.intent.category.APP_EMAIL', value: '' }]);
    RN.Platform.OS = 'ios';
    RN.Linking.openURL = jest.fn().mockResolvedValue(undefined);
    expect(await openMailApp()).toBe(true);
    expect(RN.Linking.openURL).toHaveBeenCalledWith('message://');
  });

  test('falls back to mailto, and reports false (never throws) when nothing opens', async () => {
    const openMailApp = require('../openMailApp').default;
    RN.Platform.OS = 'android';
    RN.Linking.sendIntent = jest.fn().mockRejectedValue(new Error('no app'));
    RN.Linking.openURL = jest.fn().mockResolvedValueOnce(undefined);
    expect(await openMailApp()).toBe(true);
    expect(RN.Linking.openURL).toHaveBeenCalledWith('mailto:');
    RN.Linking.openURL = jest.fn().mockRejectedValue(new Error('nothing'));
    expect(await openMailApp()).toBe(false);
  });
});

describe('the sign-up sheet', () => {
  const sheet = read('src', 'components', 'auth', 'AuthSheet.js');

  test('only the unconfirmed notice carries the confirm actions', () => {
    expect(sheet).toMatch(/setNotice\(\{ text: AUTH_COPY\.unconfirmed, confirm: true \}\)/);
    expect(sheet).toMatch(/notice\?\.confirm \? \(/);
    // The duplicate-address notice stays text only.
    expect(sheet).toMatch(/setNotice\(\{ text: AUTH_COPY\.duplicate \}\)/);
  });

  test('Open mail and Send again are shared tertiary buttons; resend waits 30 seconds between sends', () => {
    // Re-pinned 2026-12-20 (design audit nine): the two are an equal pair of outlined kit buttons, not a text action beside a small one.
    expect(sheet).toMatch(/variant="secondary" icon="mail-outline" title="Open mail"/);
    expect(sheet).toMatch(/title=\{resending \? 'Sending\.\.\.' : 'Send again'\}/);
    expect(sheet).toMatch(/setResendWaitUntil\(Date\.now\(\) \+ 30000\)/);
  });

  test('the callback handler is untouched by this change', () => {
    const deep = read('src', 'lib', 'authDeepLink.js');
    expect(deep).toMatch(/consumeAuthFlow/);
  });
});
