/**
 * E-5 / E-2 (D96 Campaign 5). The app's very first action is an account, and
 * every failure of it used to read as either "that didn't go through" or, at
 * the email form, "that email or password is not right" — the second of which
 * blames the user for a dead connection or for an account that already exists.
 *
 * This suite pins the two decisions that copy depends on:
 *   - a connection-shaped failure names connectivity, never credentials,
 *   - the one signup response shape that means "this address already has an
 *     account" is read as exactly that, so the app never promises a
 *     confirmation email Supabase does not send.
 * The raw provider string must never appear in anything returned here.
 */
import { authErrorMessage, isDuplicateSignup, isNetworkFailure, AUTH_COPY } from '../authErrorCopy';

describe('authErrorMessage: a connection failure is not a wrong password', () => {
  const networkShapes = [
    'Network request failed',
    'TypeError: Network request failed',
    'NetworkError when attempting to fetch resource.',
    'Failed to fetch',
    'fetch failed',
    'request timed out',
    'The request timeout',
    'connect ECONNREFUSED 127.0.0.1:443',
    'getaddrinfo ENOTFOUND sujrylzzxcqxxfygptns.supabase.co',
    'Unable to connect to the server',
    'The connection was lost.',
  ];

  test.each(networkShapes)('%s names connectivity', (raw) => {
    expect(authErrorMessage(new Error(raw))).toBe(AUTH_COPY.network);
    expect(authErrorMessage({ message: raw })).toBe(AUTH_COPY.network);
    expect(authErrorMessage(raw)).toBe(AUTH_COPY.network);
  });

  test('the connectivity sentence also answers Welcome\'s "Works fully offline" row', () => {
    // The trust row is true for the rest of the app, so the copy must say
    // which part needs a line rather than contradict it.
    expect(AUTH_COPY.network).toMatch(/internet connection/i);
    expect(AUTH_COPY.network).toMatch(/works offline/i);
  });

  test('a network failure never reads as bad credentials', () => {
    expect(authErrorMessage(new Error('Network request failed'))).not.toBe(AUTH_COPY.badCredentials);
  });
});

// Sentry VOLYUME-31: AuthSheet.js reuses this exact classification to log a
// network failure at info rather than error - the device's connection, not
// an application defect. One regex behind both the copy and the log level,
// so they can never disagree about what counts as "network-shaped".
describe('isNetworkFailure: the same classification the copy mapping uses', () => {
  test('every network shape the copy mapping recognises, this recognises too', () => {
    const shapes = [
      'Network request failed', 'Failed to fetch', 'request timed out',
      'connect ECONNREFUSED 127.0.0.1:443', 'The connection was lost.',
    ];
    for (const raw of shapes) {
      expect(isNetworkFailure(new Error(raw))).toBe(true);
      expect(authErrorMessage(new Error(raw))).toBe(AUTH_COPY.network);
    }
  });

  test('a non-network error is not misclassified', () => {
    expect(isNetworkFailure({ message: 'Invalid login credentials' })).toBe(false);
    expect(isNetworkFailure({ message: 'Email not confirmed' })).toBe(false);
  });

  test('handles null/undefined/plain strings without throwing', () => {
    expect(isNetworkFailure(null)).toBe(false);
    expect(isNetworkFailure(undefined)).toBe(false);
    expect(isNetworkFailure('Network request failed')).toBe(true);
  });
});

describe('authErrorMessage: the mapped provider cases keep their wording', () => {
  test('genuinely wrong details still say so', () => {
    expect(authErrorMessage({ message: 'Invalid login credentials' })).toBe(AUTH_COPY.badCredentials);
  });

  test('an explicit duplicate points at signing in', () => {
    expect(authErrorMessage({ message: 'User already registered' })).toBe(AUTH_COPY.duplicate);
    expect(AUTH_COPY.duplicate).toMatch(/sign(ing)? in/i);
  });

  test('an unconfirmed account is told to confirm', () => {
    expect(authErrorMessage({ message: 'Email not confirmed' })).toBe(AUTH_COPY.unconfirmed);
  });

  test('a short password is named', () => {
    expect(authErrorMessage({ message: 'Password should be at least 6 characters' })).toBe(AUTH_COPY.weakPassword);
  });

  test('the Supabase cooldown asks for a wait, not a retry loop', () => {
    expect(authErrorMessage({ message: 'For security purposes, you can only request this after 51 seconds' }))
      .toBe(AUTH_COPY.rateLimited);
    expect(authErrorMessage({ message: 'Email rate limit exceeded' })).toBe(AUTH_COPY.rateLimited);
  });

  test('anything else gets the calm fallback, never the raw text', () => {
    const raw = 'AuthApiError: internal_server_error {"code":500}';
    expect(authErrorMessage({ message: raw })).toBe(AUTH_COPY.fallback);
    expect(authErrorMessage(null)).toBe(AUTH_COPY.fallback);
    expect(authErrorMessage(undefined)).toBe(AUTH_COPY.fallback);
    expect(authErrorMessage({})).toBe(AUTH_COPY.fallback);
  });

  test('no message ever leaks the provider string', () => {
    for (const copy of Object.values(AUTH_COPY)) {
      expect(copy).not.toMatch(/supabase|auth ?api|sdk|http|\{|\}/i);
    }
  });
});

describe('isDuplicateSignup: enumeration protection is read honestly (E-2)', () => {
  test('an empty identities array means the address already has an account', () => {
    expect(isDuplicateSignup({ user: { id: 'u1', identities: [] }, session: null })).toBe(true);
  });

  test('a real new signup is not a duplicate', () => {
    expect(isDuplicateSignup({ user: { id: 'u1', identities: [{ provider: 'email' }] }, session: null })).toBe(false);
  });

  test('an absent identities array is NOT treated as a duplicate', () => {
    // Enumeration protection off: signUp returns an explicit "User already
    // registered" error instead, which authErrorMessage maps. Guessing here
    // would tell a genuine new user to sign in to an account they lack.
    expect(isDuplicateSignup({ user: { id: 'u1' }, session: null })).toBe(false);
    expect(isDuplicateSignup({ user: null })).toBe(false);
    expect(isDuplicateSignup(null)).toBe(false);
    expect(isDuplicateSignup(undefined)).toBe(false);
  });
});

// Sentry VOLYUME-2Z (2026-10-17): a refused email format is a typing slip.
// It gets its own plain line (not the fallback) and is classed so the sign-in
// sheet logs it at info, never as an error.
describe('an email address the provider refuses', () => {
  const { isInvalidEmailError } = require('../authErrorCopy');
  test('reads as a plain request to check the address', () => {
    expect(authErrorMessage({ message: 'Unable to validate email address: invalid format' })).toBe(AUTH_COPY.invalidEmail);
    expect(AUTH_COPY.invalidEmail).toBe('That email address does not look right. Check it and try again.');
  });
  test('is classed as a typing slip, and other errors are not', () => {
    expect(isInvalidEmailError({ message: 'Unable to validate email address: invalid format' })).toBe(true);
    expect(isInvalidEmailError({ message: 'Invalid login credentials' })).toBe(false);
    expect(isInvalidEmailError(null)).toBe(false);
  });
});

// Emulator pass, 2026-12-23: "name@examplecom" was accepted at sign-up, and the confirmation email could never arrive.
describe('looksLikeEmail: asked before a sign-up is sent', () => {
  const { looksLikeEmail } = require('../authErrorCopy');

  test.each([
    'sam@example.com', 'sam.jones+gym@mail.example.co.uk', '  sam@example.com  ', 'S_A-M@Sub.Example.io', 'a@b.cd',
  ])('accepts %s', (address) => {
    expect(looksLikeEmail(address)).toBe(true);
  });

  test.each([
    '', '   ', null, undefined, 'sam', 'sam@', '@example.com', 'sam@examplecom', 'sam@example.', 'sam@.com',
    'sam@example..com', 'sam @example.com', 'sam@exam ple.com', 'sam@@example.com', 'sam@example.c',
  ])('refuses %p', (address) => {
    expect(looksLikeEmail(address)).toBe(false);
  });
});
