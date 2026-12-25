/**
 * TickSettle: the logged tick settling into its box (motion pass, owner ruling 24 Dec 2026). The row and the filled
 * box change at once; only the glyph moves, from a touch large to its own size over motion.micro. SetRow mounts this only
 * for a tick that has just been logged on a mounted row, so a logged set that is merely drawn again never moves.
 * Touches are untouched (the box's own Press keeps them) and Reduce Motion draws the tick at rest.
 */
import { useEffect } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import useAppStore from '../../../store/useAppStore';
import { motion } from '../../../styles/theme';

export const TICK_FROM_SCALE = 1.2;

export default function TickSettle({ children }) {
  const reduceMotion = useAppStore((s) => !!s.accessibility?.reduceMotion);
  const scale = useSharedValue(reduceMotion ? 1 : TICK_FROM_SCALE);
  useEffect(() => {
    if (scale.value === 1) return;
    scale.value = withTiming(1, { duration: motion.micro, easing: Easing.bezier(...motion.easeDecelerate) });
  }, [scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
