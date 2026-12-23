/**
 * PressableCard
 *
 * Drop-in replacement for a TouchableOpacity wrapping a card-style
 * View. Adds a subtle press-in scale animation (0.97) plus a barely-
 * visible opacity dip so a tap feels tactile, the way Apple, Linear,
 * Whoop, and Spotify treat their primary tappable surfaces.
 *
 * Wave 6 M2 (audit 03b §4 step 2): the animation runs on Reanimated's
 * UI thread via the named spring family, springs.press in (settles
 * fast, no overshoot) and springs.release out (one tiny overshoot
 * beat), the token re-expression of the shipped speed 30/18 +
 * bounciness 6 feel. This file is the canonical press physics for
 * Button, Card, Chip, Stepper and every direct consumer.
 *
 * R6 (remediation 2026-07-11, founder defect build 2608): collapsed the
 * old two-view structure (a bare Pressable wrapping an inner
 * Reanimated.View that carried the caller's style) into ONE animated
 * pressable. The old shape silently discarded every layout-in-parent
 * style a caller passed (flex, alignSelf, width, margins): the style
 * landed on the inner view while the unstyled outer Pressable, the
 * element the parent actually lays out, shrink-wrapped its content. In
 * any flex row that left `flex: 1` buttons at text width, the class
 * behind the WorkoutSummary footer's dead band beside Close and
 * ActiveWorkout's under-width Log set bar, both regressed when those
 * bars adopted <Button> (5d98870, 2026-07-09). With a single view the
 * caller's style IS the element the parent lays out, and the press hit
 * area matches the visible bounds exactly (the old outer view could
 * stretch wider than the visible button, an invisible tap zone).
 * Pinned in pressableCard.rowLayout.guard.test.js.
 *
 * Reduce-motion users get a flat behaviour (no scale, no opacity
 * change) automatically. Honour the same a11y guard the rest of the
 * app uses.
 *
 * Use anywhere you currently have a TouchableOpacity holding a styled
 * View. Pass children just like TouchableOpacity. accessibilityRole
 * defaults to 'button'.
 */

import { useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import useAppStore from '../store/useAppStore';
import { motion, redesignTokens } from '../styles/theme';

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export default function PressableCard({
  onPress,
  onLongPress,
  delayLongPress,
  // Origin-aware variants (shared-element transitions, D31): when supplied,
  // the card measures its own on-screen rect {x, y, width, height} in window
  // coordinates at press time and hands it to the callback, so a pushed
  // screen can grow FROM the tapped card instead of the screen centre. If
  // the native handle can't be measured the callback still fires with null,
  // so a tap is never lost (the destination just falls back to centre zoom).
  // Behaviour is byte-identical for every consumer that doesn't pass these.
  onPressWithLayout,
  onLongPressWithLayout,
  disabled = false,
  style,
  children,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  // A control that has a value (a number field, a figure) says it to a screen reader.
  accessibilityValue,
  accessibilityActions,
  onAccessibilityAction,
  accessible,
  // The caller's own press-in and press-out run after the card's spring (a hold-to-repeat
  // control stops its repeat on press-out; the card used to swallow both, LOC-863).
  onPressIn,
  onPressOut,
  testID,
  hitSlop,
  // LOC-861 (F-331): a caller that needs the native node (InfoTooltip returns screen-reader
  // focus to its trigger) passes `ref`; it is merged with the card's own measuring ref.
  ref,
  // Subtle by default. Pass scale={0.94} for a more pronounced press
  // on hero CTAs; anything below 0.92 looks heavy and slow.
  scale = redesignTokens.press.scale,
}) {
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const pressed = useSharedValue(0); // 0 = at rest, 1 = fully pressed
  const viewRef = useRef(null);

  // Measure this card in window coordinates, then hand the rect to the
  // origin-aware callback. Falls back to a null rect when the native handle
  // isn't measurable so the action still fires (never a lost tap).
  // A row that a list has just recycled can hold a native handle whose
  // measureInWindow never calls back, and the tap was lost with it (fixed
  // 2026-09-16, re-applied on the 2026-09-18 revert). The callback fires
  // exactly once: with the rect if it arrives, with null otherwise.
  function measureThen(cb) {
    if (!cb) return;
    const node = viewRef.current;
    let settled = false;
    const finish = (rect) => {
      if (settled) return;
      settled = true;
      cb(rect);
    };
    if (node && typeof node.measureInWindow === 'function') {
      const fallback = setTimeout(() => finish(null), 120);
      node.measureInWindow((x, y, width, height) => {
        clearTimeout(fallback);
        finish({ x, y, width, height });
      });
    } else {
      finish(null);
    }
  }

  // Only used when the origin-aware callbacks are supplied. Consumers that pass
  // a plain onPress/onLongPress keep that exact handler identity on the
  // Pressable below (byte-compatible), so nothing about their behaviour or
  // tree shape changes.
  function handlePressWithLayout() { measureThen(onPressWithLayout); }
  function handleLongPressWithLayout() { measureThen(onLongPressWithLayout); }

  function pressIn(e) {
    if (!reduceMotion) pressed.value = withSpring(1, motion.springs.press);
    if (onPressIn) onPressIn(e);
  }

  function pressOut(e) {
    if (!reduceMotion) pressed.value = withSpring(0, motion.springs.release);
    if (onPressOut) onPressOut(e);
  }

  // The animated opacity is written over the caller's style, so it starts from the
  // caller's own: without this a disabled chip or button at 0.5 drew at full strength.
  const flatOpacity = StyleSheet.flatten(style)?.opacity;
  const restOpacity = typeof flatOpacity === 'number' ? flatOpacity : 1;

  const animatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    return {
      // The release spring's small undershoot past 0 extrapolates scale a
      // touch above 1, the deliberate settle beat the old bounciness gave.
      transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scale]) }],
      opacity: restOpacity * interpolate(pressed.value, [0, 1], [1, redesignTokens.press.dim]),
    };
  }, [reduceMotion, scale, restOpacity]);

  return (
    <AnimatedPressable
      ref={(node) => {
        viewRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      onPress={onPressWithLayout ? handlePressWithLayout : onPress}
      onLongPress={onLongPressWithLayout ? handleLongPressWithLayout : onLongPress}
      delayLongPress={delayLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      accessibilityValue={accessibilityValue}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      accessible={accessible}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
