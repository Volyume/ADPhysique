/**
 * Piece 2b, lane "shell" (LOC-767): the screens and states that belong to the
 * app rather than to a tab. Rows A3 to A6 of the checklist:
 *   A3  biometric app lock (G)             shell/Lock.js
 *   A4  boot: splash, retry, open-failed   shell/Boot.js
 *   A5  toast, confirm dialog, error page  shell/Sync.js (toast), shell/Boot.js
 *                                          (the AppAlert), shell/ErrorPage.js
 *   A6  offline, pending, failed-save      shell/Sync.js, one tab each
 * Every string is the app's own (source named at the top of each file). None of
 * these has a current render in the paper-render set (they are not registered
 * screens), so `source` is null except where the frame is a state of a screen
 * that has one (the Your data page, the diary, food search). The routes are
 * registered under `full` so each can be opened and inspected in the preview.
 * No journeys: the shell states are not a path a person walks.
 */
import Lock from './shell/Lock';
import { Splash, Retry, OpenFailed } from './shell/Boot';
import ErrorPage from './shell/ErrorPage';
import { YourData, FoodOffline, FailedSave } from './shell/Sync';

const frame = (id, title, covers, states, source, route, Component, params, more = {}) => ({
  id, title, covers, states, source, route, Component, params, tab: null, ...more,
});

// One component per route name, so each drawn state opens by its own name in the preview.
const withParams = (name, C, params) => {
  const W = ({ navigation, route }) => <C navigation={navigation} route={{ ...route, params: { ...params, ...(route && route.params) } }} />;
  W.displayName = name;
  return W;
};
const OpenFailedConfirm = withParams('ShellConfirmDialog', OpenFailed, { failures: 2, dialog: 'reset' });
const YourDataToast = withParams('ShellToast', YourData, { sync: 'saved', toast: true });
const YourDataPending = withParams('ShellSyncPending', YourData, { sync: 'pending' });

export const frames = [
  frame('shell-biometric-lock', 'App lock: "Volyume is locked" over the whole app, with Unlock', ['A3'], ['default'], null, 'ShellBiometricLock', Lock, {}, { flags: ['G'], sampleFree: true }),
  frame('shell-boot-splash', 'Boot splash: a bare page, no logo and no text', ['A4'], ['splash'], null, 'ShellBootSplash', Splash, {}, { sampleFree: true }),
  frame('shell-boot-retry', 'Boot, sign-in not checked: "Could not check your sign-in", Try again, Go to sign in', ['A4'], ['retry'], null, 'ShellBootRetry', Retry, {}, { sampleFree: true }),
  frame('shell-boot-open-failed', 'Boot, data not opened: "Could not open your data" and Try again', ['A4'], ['open-failed'], null, 'ShellBootOpenFailed', OpenFailed, { failures: 1 }, { sampleFree: true }),
  frame('shell-toast', 'Toast: "Everything is backed up and safe." above the tab bar after a manual sync', ['A5'], ['toast'], 'SettingsDataScreen', 'ShellToast', YourDataToast, { sync: 'saved', toast: true }, { tab: 'Coach' }),
  frame('shell-confirm-dialog', 'Confirm dialog: "Reset this phone\'s copy?" over the dimmed boot page (after two failed opens)', ['A5'], ['confirm'], null, 'ShellConfirmDialog', OpenFailedConfirm, { failures: 2, dialog: 'reset' }, { sampleFree: true }),
  frame('shell-error-page', 'Error page: "This screen hit a problem." in place of one screen, tab bar kept', ['A5'], ['error-page'], null, 'ShellErrorPage', ErrorPage, {}, { tab: 'Nutrition', sampleFree: true }),
  frame('shell-sync-offline', 'Offline, Nutrition tab: food search says it is offline and what still works', ['A6'], ['offline'], 'FoodSearchScreen', 'ShellSyncOffline', FoodOffline, {}, { tab: 'Nutrition' }),
  frame('shell-sync-pending', 'Sync pending, Coach tab: Your data says one change is waiting to be saved online', ['A6'], ['pending'], 'SettingsDataScreen', 'ShellSyncPending', YourDataPending, { sync: 'pending' }, { tab: 'Coach' }),
  frame('shell-sync-failed-save', 'Failed save, Nutrition tab: toast "That food was not logged. Try again in a moment."', ['A6'], ['failed-save'], 'DiaryScreen', 'ShellSyncFailedSave', FailedSave, {}, { tab: 'Nutrition' }),
];

export const routes = {
  tabs: {},
  stack: {},
  full: {
    ShellBiometricLock: Lock,
    ShellBootSplash: Splash,
    ShellBootRetry: Retry,
    ShellBootOpenFailed: OpenFailed,
    ShellToast: YourDataToast,
    ShellConfirmDialog: OpenFailedConfirm,
    ShellErrorPage: ErrorPage,
    ShellSyncOffline: FoodOffline,
    ShellSyncPending: YourDataPending,
    ShellSyncFailedSave: FailedSave,
  },
};

export const journeys = [];
