/**
 * useIsOffline: true while the phone reports no network (LOC-742 Step 4, the
 * approved "Offline. Changes are saved on this phone." line on Today, S11).
 *
 * Read-only: it listens to NetInfo and changes nothing about sync, saving or
 * retrying (the app is offline-first, so everything is saved on the phone
 * either way). NetInfo is lazy-required, as App.js and RootNavigator do, so a
 * build or a test without the native module simply never reports offline.
 * Only an explicit `isConnected === false` counts: an unknown state is online,
 * so the line never appears on a guess.
 */
import { useEffect, useState } from 'react';

export default function useIsOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let unsubscribe = null;
    try {
      // eslint-disable-next-line global-require
      const NetInfo = require('@react-native-community/netinfo').default;
      unsubscribe = NetInfo.addEventListener((state) => {
        setOffline(state?.isConnected === false);
      });
    } catch (_) { unsubscribe = null; } // best-effort: no native module means no notice
    return () => {
      try { if (typeof unsubscribe === 'function') unsubscribe(); } catch (_) { /* best-effort */ }
    };
  }, []);
  return offline;
}
