/**
 * accountProof.js -- has this person shown that the email on their account is theirs? Asked in two
 * places only: the quiet row in Settings, Account, and before a post goes to Community. Nothing else
 * in the app waits for it (founder ruling 24 Dec 2026).
 */
import { appAlert } from '../components/AppAlert';
import { authErrorMessage } from './authErrorCopy';
import { logError } from './errorLog';
import { getCurrentUser, resendSignupEmail } from './supabase';

/**
 * True only for an email account whose link has not been opened. Apple and Google prove the address
 * themselves, and an account whose sign-in methods are not known is never called unconfirmed.
 */
export function isEmailUnconfirmed(user) {
  if (!user || user.email_confirmed_at) return false;
  const methods = [user.app_metadata?.provider, ...(user.app_metadata?.providers ?? []), ...(user.identities ?? []).map((i) => i?.provider)].filter(Boolean);
  return methods.length > 0 && methods.every((m) => m === 'email');
}

function signedInUser() {
  // eslint-disable-next-line global-require
  try { return require('../store/useAppStore').default.getState().user; } catch (_) { return null; }
}

/** Read from the server, since the link may have been opened on another device; the signed-in user when offline. */
export async function readEmailUnconfirmed() {
  let user = null;
  try { user = await getCurrentUser(); } catch (_) { /* offline: what this phone knows */ }
  return isEmailUnconfirmed(user ?? signedInUser());
}

/** Send the link again. Returns the toast to show; never throws. */
export async function sendConfirmEmail(email) {
  try {
    const { error } = await resendSignupEmail(email);
    if (error) return { text: authErrorMessage(error), variant: 'error' };
    return { text: `Link sent to ${email}. Look in your spam folder too.`, variant: 'success' };
  } catch (e) {
    logError('accountProof.resend', e, {});
    return { text: authErrorMessage(e), variant: 'error' };
  }
}

/**
 * May this account post to Community yet? When it may not, says why and offers the link again; the
 * draft stays on the screen. Community is told only yes or no, never the address.
 */
export async function mayPostYet(notify) {
  if (!(await readEmailUnconfirmed())) return true;
  const email = signedInUser()?.email ?? 'your email address';
  appAlert(
    'Confirm your email first',
    `Posting needs a confirmed email, which keeps spam accounts out of Community. Open the link sent to ${email}, then post again. What you wrote is still here.`,
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Send the link', onPress: () => { sendConfirmEmail(email).then(({ text, variant }) => notify(text, { variant })); } },
    ],
  );
  return false;
}
