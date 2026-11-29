/**
 * The confirm dialogs of Sign out, Delete account and Withdraw health-data
 * consent, word for word from src/hooks/useAccountActions.js (handleSignOut,
 * handleDeleteAccount, handleWithdrawConsent, wipeFailedBody). Wording is G and
 * S: copied, never edited. The signed-in (cloud) variants are drawn, as for the
 * persona; the "signed in locally" variants are not.
 *   sign-out        'Sign out?', cloud body, Cancel and Sign Out
 *   sign-out-failed the one alert that names local photos: the wipe of the
 *                   photo files failed, so sign-out stopped to protect privacy
 *   delete          'Delete account?', then 'Are you sure?' (two steps)
 *   withdraw        'Withdraw health-data consent?', then 'Are you sure?'
 */
export const ALERTS = {
  'sign-out': {
    title: 'Sign out?',
    body: 'Your data is safe in the cloud. Sign in again on any device to pick up where you left off.',
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign Out', style: 'destructive', next: 'close' }],
  },
  'sign-out-failed': {
    title: "Couldn't sign out safely",
    body: 'Removing your photo files from this device failed, so sign-out stopped to protect your privacy. Try again in a moment.',
    buttons: [{ text: 'OK' }],
  },
  delete: {
    title: 'Delete account?',
    body: 'This permanently deletes your account and all your training data across every device, including your Community profile and posts. This cannot be undone.',
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', style: 'destructive', next: 'delete-2' }],
  },
  'delete-2': {
    title: 'Are you sure?',
    body: "There's no undo. All your workouts, plans, check-ins, and progress are wiped from every device.",
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete forever', style: 'destructive', next: 'close' }],
  },
  withdraw: {
    title: 'Withdraw health-data consent?',
    body: 'Withdrawing consent means we lose the legal basis to keep your weight, food, body composition, and check-in data. Your account will be deleted and your data wiped from our servers immediately, with backups purged within 30 days. This cannot be undone.',
    buttons: [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', style: 'destructive', next: 'withdraw-2' }],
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
