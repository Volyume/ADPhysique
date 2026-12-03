/**
 * CountdownLine
 *
 * The auto-advance's track (LOC-863, piece 6 of LOC-855): once the target is met
 * the screen moves on to the next exercise after a short count, and this 2 dp
 * line, on top of the Next exercise button, fills left to right over `ms` so
 * the person can see it coming. It lived on the old exercise card's footer.
 * Decorative: hidden from the accessibility tree (the screen announces "Next
 * exercise in a moment" once), and drawn full at once under reduce motion.
 * Mounted only while the countdown is armed, so each arming restarts from empty.
 */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

export default function CountdownLine({ ms, reduceMotion }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return undefined;
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: ms, useNativeDriver: false }).start();
    return () => progress.stopAnimation();
  }, [ms, reduceMotion, progress]);
  return (
    <View
      testID="volyume-countdown-line"
      style={styles.track}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {reduceMotion ? (
        <View style={[styles.fill, styles.full]} />
      ) : (
        <Animated.View style={[styles.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 2, backgroundColor: pv.color.line, marginBottom: pv.space.sm },
  fill: { height: 2, backgroundColor: pv.color.ink },
  full: { width: '100%' },
});
