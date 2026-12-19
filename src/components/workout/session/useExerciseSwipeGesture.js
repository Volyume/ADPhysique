/**
 * useExerciseSwipeGesture: the page-level horizontal swipe between exercises (modern react-native-gesture-handler API).
 *
 * Returns a Gesture.Pan() for a GestureDetector around the exercise page. The decision lives in exerciseSwipe.js; this
 * only reads the finger and calls onNext / onPrevious, which the screen passes as the Next / Previous button handlers.
 *
 *  - Horizontal intent only: activates past 24 px sideways, fails past 12 px vertically, so scrolling is untouched.
 *  - Never starts in the left 24 px of the screen (iOS system back swipe); hitSlop is inset there.
 *  - Fires once, on a successful end. A cancelled or failed gesture does nothing.
 *  - Set rows: SwipeableSetRow's Swipeable is a separate (legacy) pan handler that activates after 10 px, earlier than
 *    this one, and handlers are exclusive unless declared simultaneous, so a drag that starts on a set row belongs to
 *    the row and this gesture is cancelled (success false, ignored). No ref is shared between the two APIs.
 *  - runOnJS: the callbacks run on the JS thread, so they may call the screen's handlers directly.
 *
 * Unproven until run on a device: Jest cannot drive gestures.
 */
import { useMemo, useRef } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { exerciseSwipeTarget, LEFT_EDGE_GUARD } from './exerciseSwipe';

export default function useExerciseSwipeGesture({ onNext, onPrevious, index, count, isLast, blocked }) {
  const latest = useRef({});
  latest.current = { onNext, onPrevious, index, count, isLast, blocked };

  return useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-24, 24])
    .failOffsetY([-12, 12])
    .hitSlop({ left: -LEFT_EDGE_GUARD })
    .onEnd((e, success) => {
      if (!success) return;
      const cur = latest.current;
      const target = exerciseSwipeTarget({
        dx: e?.translationX, dy: e?.translationY, vx: e?.velocityX,
        index: cur.index, count: cur.count, isLast: cur.isLast, blocked: cur.blocked,
      });
      if (target === 'next') cur.onNext?.();
      else if (target === 'previous') cur.onPrevious?.();
    }), []);
}
