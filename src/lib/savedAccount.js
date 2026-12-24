/**
 * savedAccount.js -- who this phone is signed in as, answered without the network.
 *
 * An access token lasts an hour. Opened with no signal after that, the app could not renew it and
 * showed "Could not check your sign-in" instead of the person's own plan and log, which are on the
 * phone. auth-js keeps the refresh token in that state, so they ARE still signed in. This reads
 * the stored session and says whose data may be shown.
 *
 * It fails closed. All of these must hold, or the retry screen stays as before:
 *   a stored session with a user and a refresh token (sign-out and account deletion remove it);
 *   the phone's owner marker names the same account (sign-out and an account switch clear it);
 *   no account deletion is waiting to finish for it (an unreadable marker counts as waiting);
 *   health-data consent was given and is recorded on this phone;
 *   set-up was finished on this phone.
 * It grants nothing on the server: no session is published, so nothing is sent until a real one is.
 */
import { deletionAuthPendingKey } from './deletionRetry';
import { readHealthConsentStatus } from './consent/healthConsentRead';

export const OWNER_KEY = '@volyume_last_supabase_user_id';
const FIRST_RUN_PREFIX = '@volyume_first_run_complete_';

/**
 * @param {{ storage: { getItem: Function, setItem: Function }, readSession: () => Promise<object|null>, expiredOnly?: boolean, nowMs?: number }} args
 * @returns {Promise<object|null>} the stored user, or null
 */
export async function readSavedAccount({ storage, readSession, expiredOnly = false, nowMs = Date.now() }) {
  try {
    const session = await readSession();
    const user = session?.user;
    if (typeof user?.id !== 'string' || !user.id || !session.refresh_token) return null;
    if (expiredOnly && !(Number(session.expires_at) * 1000 <= nowMs)) return null;
    if (await storage.getItem(OWNER_KEY) !== user.id) return null;
    if (await storage.getItem(deletionAuthPendingKey(user.id))) return null;
    if (await storage.getItem(FIRST_RUN_PREFIX + user.id) !== 'true') return null;
    const consent = await readHealthConsentStatus({ client: null, userId: user.id, storage });
    return consent.status === 'granted' ? user : null;
  } catch (_) {
    return null;
  }
}
