// useOnUnmount: run something once, when the screen or component goes.
//
// For work a component started that must not outlive it and that lives
// outside React state: a module-level timer, a pending callback. Kept as its
// own hook so a file that deliberately does not import React (see
// SettingsAboutScreen and its debugGate guard) can still tidy up.
import { useEffect, useRef } from 'react';

export default function useOnUnmount(fn) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => () => { latest.current?.(); }, []);
}
