/**
 * useCoachingPause: whether coaching is paused right now (lane F6, N-027).
 *
 * Cheap when nobody has paused: the profile field is read from the store and no database read happens. When the
 * field is set, the safety read (coachingPauseState.js) runs on mount and again every time the screen regains
 * focus, so a flag raised or a fast fall seen elsewhere ends the pause here too. Until that read resolves the
 * pause is NOT in effect (`paused` false, `ready` false): a surface never goes quiet on an unchecked state.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import { NavigationContext } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';
import { resolveCoachingPause, resumedProfile, PAUSE_COPY } from '../lib/coachingPause';
import { useToast } from '../components/Toast';
import { readCoachingPauseSafety } from '../lib/coachingPauseState';
import useRaisedSafety from './useRaisedSafety';

const NoNavigationContext = createContext(null);

export default function useCoachingPause() {
  const userId = useAppStore((s) => s.user?.id);
  const profile = useAppStore((s) => s.userProfile);
  const navigation = useContext(NavigationContext ?? NoNavigationContext);
  const flagged = resolveCoachingPause(profile, null).flagged;
  const [safety, setSafety] = useState(null);
  const raised = useRaisedSafety(userId);

  useEffect(() => {
    if (!flagged) { setSafety(null); return undefined; }
    let alive = true;
    const read = async () => {
      const next = await readCoachingPauseSafety(userId).catch(() => ({ edFlag: 'read_failed', weeklyTrendPct: 'read_failed' }));
      if (alive) setSafety(next);
    };
    read();
    const unsubscribe = typeof navigation?.addListener === 'function'
      ? navigation.addListener('focus', () => { read(); })
      : null;
    return () => {
      alive = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [flagged, userId, navigation]);

  // A flag opened on this phone since the last read ends the pause now, as that read would.
  const live = safety && raised.edFlag && !safety.edFlag ? { ...safety, edFlag: true } : safety;
  return resolveCoachingPause(profile, flagged ? live : null);
}

/**
 * The one "Resume coaching" action every surface uses (Coach tab, the paused check-in page, the paused decision
 * page). One tap: clears coachingPausedAt, lays the coaching pushes again, says so in a toast. Nothing else is
 * written, so the first check-in is judged by the gap rules the coach already has (see coachingPause.js).
 */
export function useResumeCoaching() {
  const userId = useAppStore((s) => s.user?.id);
  const saveLocalProfile = useAppStore((s) => s.saveLocalProfile);
  const toast = useToast();
  return async function resumeCoaching() {
    if (!userId) return;
    const current = useAppStore.getState().userProfile || {};
    await saveLocalProfile(userId, resumedProfile(current));
    // eslint-disable-next-line global-require
    try { require('../lib/notifications/scheduler').relayCoachingPauseReminders().catch(() => {}); } catch (_) { /* best effort */ }
    toast.show(PAUSE_COPY.toastOff, { variant: 'success' });
  };
}
