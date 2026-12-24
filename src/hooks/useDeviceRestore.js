/**
 * useDeviceRestore: the live state of the sign-in restore on a phone that had none of the person's
 * data (src/lib/deviceRestore.js), for Today's one line about it. Reads local rows only.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import useAppStore from '../store/useAppStore';
import useIsOffline from './useIsOffline';
import { readRestoredCounts, restoreLine, runSignInRestore } from '../lib/deviceRestore';

const POLL_MS = 2500;
const DONE_MS = 10_000;
const SLOW_MS = 45_000;

export default function useDeviceRestore() {
  const status = useAppStore((s) => s.deviceRestore) ?? 'idle';
  const userId = useAppStore((s) => s.user?.id) ?? null;
  const [counts, setCounts] = useState(null);
  const [slow, setSlow] = useState(false);
  const seenRef = useRef('');
  const offline = useIsOffline();
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (status === 'idle' || !userId) { setCounts(null); seenRef.current = ''; return undefined; }
    let alive = true;
    const read = async () => {
      const next = await readRestoredCounts(userId).catch(() => null);
      if (!alive || !next) return;
      setCounts(next);
      // Today re-reads as rows land, so the plan and the last workout appear as they arrive.
      const sig = JSON.stringify(next);
      if (status === 'running' && seenRef.current && seenRef.current !== sig) useAppStore.getState().markDataPulled?.();
      seenRef.current = sig;
    };
    read();
    const timer = status === 'done'
      ? setTimeout(() => useAppStore.getState().setDeviceRestore('idle'), DONE_MS)
      : setInterval(read, POLL_MS);
    return () => { alive = false; clearTimeout(timer); clearInterval(timer); };
  }, [status, userId]);

  const retry = useCallback(() => {
    if (userId) runSignInRestore({ userId, triggeredBy: 'manual' }).catch(() => {});
  }, [userId]);

  // Nothing new for a while: say it is still going rather than leave the same words standing.
  useEffect(() => {
    setSlow(false);
    if (status !== 'running') return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [status, counts?.workouts, counts?.weighIns, counts?.plans]);

  // Back online after a restore that did not finish: try it again without being asked.
  useEffect(() => {
    if (offline) { wasOfflineRef.current = true; return; }
    if (!wasOfflineRef.current || status === 'running') return;
    wasOfflineRef.current = false;
    if (status === 'failed') retry();
  }, [offline, status, retry]);

  return {
    status,
    line: restoreLine(status, counts, { offline, slow }),
    // The plan is among the last things to land, and until it does "Choose your plan" would be untrue.
    waitingForPlan: status === 'running' && !counts?.plans,
    waitingForWeighIns: status === 'running' && !counts?.weighIns,
    retry,
  };
}
