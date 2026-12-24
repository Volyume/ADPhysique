/**
 * useHeldWhileCovered(navigation, selector): a store value that stands still while another screen covers this one, and is
 * current again the moment this one is back. Today sits under the workout logger; without this every ticked set also
 * re-rendered the whole of Today before the logger could show the next set as ready.
 */
import { useCallback, useReducer, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import useAppStore from '../store/useAppStore';

export default function useHeldWhileCovered(navigation, selector) {
  const held = useRef(null);
  const [, refresh] = useReducer((n) => n + 1, 0);
  const select = useRef(selector);
  select.current = selector;
  useFocusEffect(useCallback(() => {
    if (held.current && !Object.is(held.current.value, select.current(useAppStore.getState()))) refresh();
  }, []));
  return useAppStore((s) => {
    if (!held.current || navigation?.isFocused?.() !== false) held.current = { value: selector(s) };
    return held.current.value;
  });
}
