/**
 * Swap in place (motion pass, owner ruling 24 Dec 2026): the exercise that replaces another fades in where the header
 * is, over motion.state. In only: the old one is not held on screen, so the swap is never delayed. Opacity on a shared
 * value, never a layout animation (those left logger rows drawn apart from where they are touched), so the header's
 * controls are where they are drawn from the first frame. Reduce Motion changes it at once.
 */
import { useEffect, useRef } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import useAppStore from '../../../store/useAppStore';
import { motion } from '../../../styles/theme';

/**
 * True while the exercise on screen is one a swap has just brought into the workout. A swap with sets already logged
 * adds the new exercise after the old one and then moves to it, so the arrival is remembered until it is first shown.
 * Moving between exercises, adding, removing and reordering are not swaps.
 *
 * @param {Array<object>} entries the workout's slots, in order (a swapped-in one carries `_swappedIn`)
 * @param {number} index the position on screen
 */
export function useSwappedIn(entries, index) {
  const state = useRef({ ids: [], arrived: new Set(), shown: undefined, swapped: false });
  const s = state.current;
  const ids = entries.map((e) => e?.exercise?.id);
  if (s.ids.length) {
    entries.forEach((e, i) => { if (e?._swappedIn && !s.ids.includes(ids[i])) s.arrived.add(ids[i]); });
  }
  s.ids = ids;
  if (s.shown !== ids[index]) {
    s.shown = ids[index];
    s.swapped = s.arrived.delete(ids[index]);
  }
  return s.swapped;
}

function FadeInPlace({ children }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = withTiming(1, { duration: motion.state, easing: Easing.bezier(...motion.easeStandard) });
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Mounted afresh for each exercise (the caller's keyed parent); fades only when that exercise was swapped in. */
export default function SwapArrival({ swapped = false, children }) {
  const reduceMotion = useAppStore((s) => !!s.accessibility?.reduceMotion);
  if (reduceMotion || !swapped) return children;
  return <FadeInPlace>{children}</FadeInPlace>;
}
