/**
 * useCommunityQuiet: may this VIEWER be shown ranks, counters or presence in
 * Community? Standing ruling: consistency sharing, boards' counters, cohort
 * pages, friends-trained and presence are withheld under calm mode or an open
 * ED flag.
 *
 * Returns 'unknown' until the first read answers, 'quiet' when calm mode is on,
 * an ED flag is open or the read fails, and 'open' only on a clear answer.
 * Fails CLOSED: callers treat anything but 'open' as quiet for parts of a
 * screen. The reads are `readEdOrCalmSuppressed`'s own, never reimplemented.
 *
 * Modelled on `usePhotoSuppression`: the store's user when no id is passed, a
 * re-read whenever the enclosing screen regains focus, and the last verdict
 * stands while that re-read resolves.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import { NavigationContext } from '@react-navigation/native';
import { readEdOrCalmSuppressed } from './usePhotoSuppression';
import useAppStore from '../store/useAppStore';
import useRaisedSafety from './useRaisedSafety';

// Same test-double guard as `usePhotoSuppression`: no context, no listener.
const NoNavigationContext = createContext(null);

export default function useCommunityQuiet(explicitUserId) {
  const storeUserId = useAppStore((s) => s.user?.id);
  const userId = explicitUserId ?? storeUserId;
  const navigation = useContext(NavigationContext ?? NoNavigationContext);
  // Held with the id it was read for: one person's 'open' never serves another.
  const [verdict, setVerdict] = useState({ userId, state: 'unknown' });
  const raised = useRaisedSafety(userId);

  useEffect(() => {
    let alive = true;
    let latest = 0;
    const read = async () => {
      latest += 1;
      const mine = latest;
      let state = 'quiet';
      try {
        state = (await readEdOrCalmSuppressed(userId)) === false ? 'open' : 'quiet';
      } catch (_e) { /* a failed read stays quiet */ }
      if (alive && mine === latest) setVerdict({ userId, state });
    };
    read();
    const unsubscribe = typeof navigation?.addListener === 'function'
      ? navigation.addListener('focus', () => { read(); })
      : null;
    return () => {
      alive = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [userId, navigation]);

  if (raised.edFlag) return 'quiet'; // a flag opened on this phone since the last read
  return verdict.userId === userId ? verdict.state : 'unknown';
}
