// Skeleton placeholder for loading states.
//
// Replaces full-screen ActivityIndicator spinners on data-heavy screens
// (HomeScreen, AnalyticsScreen, You etc.). Shows the structure
// of the real content using animated grey blocks so the app feels
// responsive before the data arrives.
//
// Usage:
//   <Skeleton width={120} height={18} />
//   <Skeleton width="80%" height={14} />
//   <SkeletonCard />            (preset: tall card shape)
//   <SkeletonRow />             (preset: list-row shape)
//
// Pattern: render the skeleton in place of the missing content, in
// the same layout slot, so when real data arrives there's no jump.
// The shimmer animation is paused under accessibility.reduceMotion.

import { useEffect, useRef } from 'react';
import { View, Animated, Easing, StyleSheet } from 'react-native';
import { radius, spacing, motion, redesignTokens } from '../styles/theme';
import useAppStore from '../store/useAppStore';
import useTheme from '../hooks/useTheme';

export function Skeleton({ width = '100%', height = 14, style, radius: r = 6 }) {
  // CP-10 stage 1: live theme instead of the static `colors` import, so the
  // skeleton fill colour re-renders correctly on a theme change.
  const t = useTheme();
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const pulse = useRef(new Animated.Value(0.45)).current;
  // LOC-742 Step 2 (kit SkeletonBlock): the approved loading state is a still
  // block shaped like what will arrive, no shimmer; the screen announces
  // "Loading" once. The pulse below is the legacy treatment.
  const still = !!t.redesign;

  useEffect(() => {
    if (reduceMotion || still) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.85,
          duration: motion.pulse,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: motion.pulse,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, still, pulse]);

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[
        styles.base,
        { backgroundColor: t.colors.surface3, width, height, borderRadius: r, opacity: still ? 1 : (reduceMotion ? 0.6 : pulse) },
        style,
      ]}
    />
  );
}

// Common compositions, use these where you have a known layout you're
// loading into, so the placeholder matches the real shape.
export function SkeletonCard({ height = 92, style }) {
  // CP-10 stage 1: live theme instead of the static `colors` import.
  const t = useTheme();
  return (
    <View
      style={[
        styles.cardWrap,
        t.redesign
          ? { backgroundColor: t.colors.surface, borderColor: 'transparent', borderRadius: redesignTokens.round.panel }
          : { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
        style,
        { minHeight: height },
      ]}
    >
      <Skeleton width={120} height={12} />
      <Skeleton width="78%" height={20} style={{ marginTop: redesignTokens.space.snug }} />
      <Skeleton width="46%" height={12} style={{ marginTop: spacing.sm }} />
    </View>
  );
}

export function SkeletonRow({ style }) {
  return (
    <View style={[styles.rowWrap, style]}>
      <Skeleton width={36} height={36} r={8} />
      <View style={{ flex: 1, marginLeft: spacing.md }}>
        <Skeleton width="68%" height={14} />
        <Skeleton width="42%" height={11} style={{ marginTop: 6 }} />
      </View>
    </View>
  );
}

// Layout-only (theme-invariant): backgroundColor / borderColor now come from
// the live theme per-render above (CP-10 stage 1) so every Skeleton variant
// follows a theme flip with no restart.
const styles = StyleSheet.create({
  base: {},
  cardWrap: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
});
