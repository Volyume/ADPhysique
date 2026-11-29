/**
 * The confirm dialogs of Sign out, Delete account and Withdraw health-data
 * consent, word for word from src/hooks/useAccountActions.js (handleSignOut,
 * handleDeleteAccount, handleWithdrawConsent, wipeFailedBody). Wording is G and
 * S: copied, never edited. The signed-in (cloud) variants are drawn, as for the
 * persona; the "signed in locally" variants are not.
 *
 * LOC-396 wording (commit b85940495, useAccountActions.js and lib/deviceOnlyMedia.js; LOC-768 round 2,
 * item 40): sign-out, delete and withdraw never say "Your data is safe in the cloud" while photos, scans,
 * workout videos or profile pictures exist only on the phone. They name them with their counts (the
 * persona's are `DEVICE_ONLY_MEDIA` in the sample world), offer "Back up first" and, for sign-out, name the
 * deleting button "Sign out and delete". The older "Your data is safe in the cloud. Sign in again on any
 * device..." sentence is the wording for a person with nothing kept only on the phone; it is not drawn
 * for this persona and is not kept here. Button text is sentence case.
 *   sign-out        'Sign out?', the device-only media warning, Back up first, Sign out and delete, Cancel
 *   sign-out-failed the one alert that names local photos: the wipe of the
 *                   photo files failed, so sign-out stopped to protect privacy
 *   delete          'Delete account?' with the same warning, then 'Are you sure?' (two steps)
 *   withdraw        'Withdraw health-data consent?' with the same warning, then 'Are you sure?'
 */
import { DEVICE_ONLY_MEDIA } from '../../sampleWorld';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// "A", "A and B", "A, B and C" (no serial comma, as the F-5 wording).
const joinList = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/** "9 progress photos, 3 scans, 2 workout videos and 1 profile picture"; a kind with none is left out (deviceOnlyMediaList). */
export function deviceOnlyMediaList(counts) {
  const parts = [];
  if (counts.photos > 0) parts.push(plural(counts.photos, 'progress photo', 'progress photos'));
  if (counts.scans > 0) parts.push(plural(counts.scans, 'scan', 'scans'));
  if (counts.videos > 0) parts.push(plural(counts.videos, 'workout video', 'workout videos'));
  if (counts.avatars > 0) parts.push(plural(counts.avatars, 'profile picture', 'profile pictures'));
  return joinList(parts);
}

/** "Your 9 progress photos are only on this phone. Signing out deletes them. Back them up first." (deviceOnlyMediaWarning). */
export function deviceOnlyMediaWarning(counts, verb) {
  const total = counts.photos + counts.scans + counts.videos + counts.avatars;
  const one = total === 1;
  return `Your ${deviceOnlyMediaList(counts)} ${one ? 'is' : 'are'} only on this phone. ${verb} deletes ${one ? 'it' : 'them'}. Back ${one ? 'it' : 'them'} up first.`;
}

/** The Account screen's Sign out row note (signOutRowNote): says what sign-out deletes instead of "after your local data is safe". */
export const signOutRowNote = (counts) => `Ends this session and deletes the ${deviceOnlyMediaList(counts)} kept only on this phone.`;

const BACK_UP = { text: 'Back up first', next: 'close' }; // the folder picker is the phone's own and is not drawn
const MEDIA_WARNING = {
  'sign-out': deviceOnlyMediaWarning(DEVICE_ONLY_MEDIA, 'Signing out'),
  delete: deviceOnlyMediaWarning(DEVICE_ONLY_MEDIA, 'Deleting your account'),
  withdraw: deviceOnlyMediaWarning(DEVICE_ONLY_MEDIA, 'Withdrawing consent'),
};
export const ALERTS = {
  'sign-out': {
    title: 'Sign out?',
    body: MEDIA_WARNING['sign-out'],
    buttons: [BACK_UP, { text: 'Sign out and delete', style: 'destructive', next: 'close' }, { text: 'Cancel', style: 'cancel' }],
  },
  'sign-out-failed': {
    title: "Couldn't sign out safely",
    body: 'Removing your photo files from this device failed, so sign-out stopped to protect your privacy. Try again in a moment.',
    buttons: [{ text: 'OK' }],
  },
  delete: {
    title: 'Delete account?',
    body: `This permanently deletes your account and all your training data across every device, including your Community profile and posts. This cannot be undone.\n\n${MEDIA_WARNING.delete}`,
    buttons: [BACK_UP, { text: 'Continue', style: 'destructive', next: 'delete-2' }, { text: 'Cancel', style: 'cancel' }],
  },
  'delete-2': {
    title: 'Are you sure?',
    body: "There's no undo. All your workouts, plans, check-ins, and progress are wiped from every device.",
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete forever', style: 'destructive', next: 'close' }],
  },
  withdraw: {
    title: 'Withdraw health-data consent?',
    body: `Withdrawing consent means we lose the legal basis to keep your weight, food, body composition, and check-in data. Your account will be deleted and your data wiped from our servers immediately, with backups purged within 30 days. This cannot be undone.\n\n${MEDIA_WARNING.withdraw}`,
    buttons: [BACK_UP, { text: 'Continue', style: 'destructive', next: 'withdraw-2' }, { text: 'Cancel', style: 'cancel' }],
  },
  'withdraw-2': {
    title: 'Are you sure?',
    body: "There's no undo. All your workouts, plans, check-ins, food log, and progress are wiped from every device and our servers immediately, with backups purged within 30 days.",
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Withdraw and delete', style: 'destructive', next: 'close' }],
  },
};

/** The buttons of one alert, each wired to the screen's set-dialog function (null closes it). */
export function alertButtons(kind, setDialog) {
  return ALERTS[kind].buttons.map((b) => ({
    text: b.text,
    style: b.style,
    onPress: () => setDialog(b.next && b.next !== 'close' ? b.next : null),
  }));
}
