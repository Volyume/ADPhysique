import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';

/**
 * Re-read a tab's local data when a cloud pull has finished, so what another
 * phone changed (or a restore brought back) shows without leaving the tab. The
 * same rule Home follows: only while the tab is in view, because its focus load
 * covers a pull that landed while it was away.
 */
export default function useReloadOnPull(reload) {
  const version = useAppStore((s) => s.dataPulledVersion);
  const focused = useRef(false);
  const seen = useRef(version);
  const latest = useRef(reload);
  latest.current = reload;
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    if (focused.current) latest.current?.();
  }, [version]);
}
