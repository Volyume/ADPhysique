// Tracker sync as the app triggers it (App.js: launch, return to the front,
// the health store's change event): at most once a minute per person where
// throttled, never awaited by the UI, errors swallowed.

import { AppState } from 'react-native';

let trackerPull = { userId: null, at: 0 };
// A foreground pull that got in before the launch call: the person and consent
// it ran for, so that launch call does not read a second time.
let cameToFront = null;

export function pullTrackerIntake(reason, { throttle = true } = {}) {
  try {
    // iOS also launches the app in the background (a push, a background
    // fetch), often with the phone locked and Apple Health unreadable. The
    // launch read is left to the 'foreground' pull when the app becomes
    // active.
    if (reason === 'launch' && AppState.currentState !== 'active') return;
    // eslint-disable-next-line global-require
    const { user, healthConsent } = require('../../../store/useAppStore').default.getState();
    const userId = user?.id;
    const key = `${userId}|${healthConsent === true}`;
    const now = Date.now();
    if (!userId || (throttle && trackerPull.userId === userId && now - trackerPull.at < 60_000)) return;
    if (reason === 'launch') {
      const covered = cameToFront?.key === key && now - cameToFront.at < 5_000;
      cameToFront = null;
      if (covered) return;
    } else if (reason === 'foreground') cameToFront = { key, at: now };
    // A change event never holds back the next launch or foreground pull.
    if (throttle) trackerPull = { userId, at: now };
    // eslint-disable-next-line global-require
    require('.').syncTrackerIntake(userId, { reason }).catch(() => {});
  } catch (_) { /* never block launch or the foreground */ }
}
