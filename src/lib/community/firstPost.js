/**
 * Automatic posting needs the person's own act (D228 item 1, D254).
 *
 * The server's `share_sessions` is on by default, so the stored setting alone
 * does not say the person asked for automatic posting. This device flag does.
 * It is set only by their own act: turning "Share what I did" on, or creating
 * a profile on the Join screen with the switch showing on. There is no pop-up.
 * Until it is set, nothing is posted automatically, and the switches show the
 * effective value (`automaticPostingOn`), which is off.
 *
 * It is one device key per person, and it FAILS CLOSED. A key that cannot be
 * read answers "not confirmed", so a storage fault can only ever hold a post
 * back; it can never release one. Only the exact stored value '1' confirms.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const FIRST_POST_CONFIRMED_PREFIX = '@volyume_community_first_post_confirmed_';

/** The audiences a first post could name. A minor is offered only the second
 * (the server holds a minor to followers). */
export const FIRST_POST_AUDIENCES = Object.freeze(['everyone', 'followers']);

export function firstPostConfirmedKey(uid) {
  return `${FIRST_POST_CONFIRMED_PREFIX}${uid}`;
}

/** Has this person turned automatic posting on themselves? An unreadable key, a
 * missing account id or any value other than '1' reads as NOT confirmed. */
export async function readFirstPostConfirmed(uid) {
  if (!uid) return false;
  try {
    return (await AsyncStorage.getItem(firstPostConfirmedKey(uid))) === '1';
  } catch (_e) {
    return false;
  }
}

/** Record the confirmation. Never throws. Answers whether the key was
 * written; a failed write leaves the person unconfirmed, which is the closed
 * direction. */
export async function markFirstPostConfirmed(uid) {
  if (!uid) return false;
  try {
    await AsyncStorage.setItem(firstPostConfirmedKey(uid), '1');
    return true;
  } catch (_e) {
    return false;
  }
}

/** What the sharing switches show: the stored setting AND the device flag,
 * which is what actually happens to a finished workout. */
export function automaticPostingOn(storedOn, confirmed) {
  return !!storedOn && confirmed === true;
}

/** Record the person's own act. Answers whether automatic posting is now
 * confirmed: false only when the write failed and no earlier one stands. */
export async function confirmAutomaticPosting(uid) {
  return (await markFirstPostConfirmed(uid)) || readFirstPostConfirmed(uid);
}
