/**
 * Auth failure copy (E-5 / E-2, D96 Campaign 5).
 *
 * Every failure at the app's first action used to resolve to one sentence
 * ("That didn't go through. Try again.") or, worse, to "That email or
 * password is not right." A user on a train who reads "Works fully offline"
 * on Welcome and then cannot sign in was being told their details were
 * wrong. These helpers map the provider's raw message onto calm, plain,
 * accurate wording, and read the one signup response shape that means
 * "this email already has an account" rather than "we sent you a link".
 *
 * Pure and dependency-free: the raw string never reaches the user (FR-2),
 * and no message here ever names a Supabase/SDK internal.
 */

// Connection-shaped failures. React Native's fetch reports "Network request
// failed"; the SDK, the OS and the in-app browser add their own variants.
const NETWORK_RE = /network request failed|network error|networkerror|failed to fetch|fetch failed|timed? ?out|offline|no internet|econnreset|econnrefused|econnaborted|enotfound|etimedout|unable to (connect|resolve)|connection (was |is )?(failed|refused|error|lost|unavailable)/i;

// Supabase's per-request cooldown and hourly caps, e.g. "For security
// purposes, you can only request this after 51 seconds".
const RATE_LIMIT_RE = /only request this after|rate limit|too many requests|email rate limit exceeded/i;

export const AUTH_COPY = Object.freeze({
  // E-5: names connectivity, and repairs the apparent contradiction with
  // Welcome's "Works fully offline" trust row (this one step needs a line).
  network: 'You need an internet connection to create an account or sign in. Everything else works offline.',
  rateLimited: 'Too many attempts just now. Wait a minute, then try again.',
  badCredentials: 'That email or password is not right.',
  duplicate: 'That email already has an account. Try signing in instead.',
  unconfirmed: 'Check your email to confirm your account, then sign in. If it is not in your inbox, look in your spam or junk folder.',
  weakPassword: 'Use a password of at least 6 characters.',
  // Sentry VOLYUME-2Z (2026-10-17): the provider's "Unable to validate email
  // address: invalid format" reached people as the fallback and Sentry as an
  // error. It is a typing slip, so it says what to check.
  invalidEmail: 'That email address does not look right. Check it and try again.',
  fallback: "That did not go through. Please try again.",
});

/**
 * Is this provider error connection-shaped (device offline, DNS failure,
 * request timeout)? Exported so a caller can classify the SAME condition
 * `authErrorMessage` already maps to calm copy for - e.g. AuthSheet.js
 * logs it at info rather than error, since a network failure during
 * sign-in is the user's connection, never an application defect (Sentry
 * VOLYUME-31). One regex, never two copies to drift apart.
 * @param {unknown} error an Error, a Supabase error object, or a string.
 * @returns {boolean}
 */
/**
 * Is this the provider refusing an email address's format (Sentry
 * VOLYUME-2Z)? A typing slip, never an application defect, so AuthSheet logs
 * it at info and the person sees AUTH_COPY.invalidEmail.
 * @param {unknown} error an Error, a Supabase error object, or a string.
 * @returns {boolean}
 */
export function isInvalidEmailError(error) {
  const raw = String((error && typeof error === 'object' ? error.message : error) || '');
  return /unable to validate email|invalid format|invalid email/i.test(raw);
}

/**
 * Does this look like an address a confirmation email could reach? Asked before a sign-up is sent. The provider
 * accepts "name@examplecom" (no dot in the domain), and the person then waits for an email that never comes
 * (emulator pass, 2026-12-23). Deliberately loose: one @, something before it, a dot in the domain, an ending of
 * two or more characters, no spaces. Sign-in is not checked, so nobody is kept out of an account that exists.
 * @param {unknown} address
 * @returns {boolean}
 */
export function looksLikeEmail(address) {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(String(address || '').trim());
}

export function isNetworkFailure(error) {
  const raw = String((error && typeof error === 'object' ? error.message : error) || '');
  return NETWORK_RE.test(raw);
}

/**
 * Map a provider error (or its message) onto one calm sentence.
 * @param {unknown} error an Error, a Supabase error object, or a string.
 * @returns {string} user-facing copy, never the raw provider text.
 */
export function authErrorMessage(error) {
  const raw = String((error && typeof error === 'object' ? error.message : error) || '');
  if (NETWORK_RE.test(raw)) return AUTH_COPY.network;
  if (RATE_LIMIT_RE.test(raw)) return AUTH_COPY.rateLimited;
  if (/invalid login credentials/i.test(raw)) return AUTH_COPY.badCredentials;
  if (/already registered|already been registered|user already exists/i.test(raw)) return AUTH_COPY.duplicate;
  if (/email not confirmed|confirm/i.test(raw)) return AUTH_COPY.unconfirmed;
  if (/password.*(6|characters|short)/i.test(raw)) return AUTH_COPY.weakPassword;
  if (isInvalidEmailError(raw)) return AUTH_COPY.invalidEmail;
  return AUTH_COPY.fallback;
}

/**
 * E-2: with "Confirm email" ON and Supabase's email-enumeration protection
 * enabled, signing up with an address that already exists returns a user
 * object, NO session, and an EMPTY identities array instead of an error, so
 * the app promised a confirmation email that Supabase never sends. An empty
 * identities array is the documented duplicate signal; an absent array means
 * enumeration protection is off, in which case signUp returns an explicit
 * "User already registered" error that authErrorMessage already maps.
 * @param {any} data the signUp response's data object.
 * @returns {boolean} true when this signup was really an existing account.
 */
export function isDuplicateSignup(data) {
  const identities = data?.user?.identities;
  return Array.isArray(identities) && identities.length === 0;
}
