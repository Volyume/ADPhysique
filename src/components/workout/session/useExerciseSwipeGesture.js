/**
 * useExerciseSwipeGesture: the page-level horizontal swipe between exercises (modern react-native-gesture-handler API).
 *
 * Returns `{ gesture, pageStyle }`. `gesture` is a Gesture.Pan() for the ONE GestureDetector around the whole logger
 * body (top bar, scroll area and docked column), so a sideways swipe works anywhere on the screen. `pageStyle` is the
 * exercise page's transform: the page follows the finger and, on release, slides off and the next exercise comes in
 * from the other side, or it springs back. The decision lives in exerciseSwipe.js; this only reads the finger, moves the
 * page and calls onNext / onPrevious, which the screen passes as the Next / Previous button handlers.
 *
 *  - Horizontal intent: activates past ACTIVE_OFFSET_X px sideways and fails past FAIL_OFFSET_Y px vertically (owner
 *    review on the phone, 19 Dec 2026: the old 24 / 12 pair failed a slightly diagonal thumb swipe before it started).
 *    A mostly vertical drag still belongs to the scroll view, which starts scrolling after its own few px of travel.
 *  - Never starts in the left LEFT_EDGE_GUARD px of the screen (iOS system back swipe); hitSlop is inset there.
 *  - Fires once, on a successful end. A cancelled or failed gesture springs the page back and does nothing.
 *  - Where there is nowhere to go (a right swipe on the first exercise, a left swipe on the last, or `blocked`) the page
 *    moves a damped EDGE_DAMPING share of the drag, so the finger still sees the page respond, and it springs back.
 *  - Set rows: SwipeableSetRow's Swipeable is a separate (legacy) pan handler that activates after 10 px either way
 *    (its default dragOffsetFromLeftEdge / dragOffsetFromRightEdge), earlier than this one's ACTIVE_OFFSET_X, and
 *    handlers are exclusive unless declared simultaneous, so a drag that starts on a set row belongs to the row (its
 *    remove action) and this gesture never activates there. That includes a right drag on a closed row, which the row
 *    takes and does nothing with. No ref is shared between the two APIs.
 *  - Reduce Motion: no travel. The page stays put while dragging and the exercise changes at once.
 *  - The exercise changes with the screen's own handlers; the page comes in only once the index has moved. If the
 *    handler did not move (nothing to move to), the page comes back from the side it left.
 *  - runOnJS: the callbacks run on the JS thread, so they may call the screen's handlers directly. The page moves on
 *    a Reanimated shared value (the UI thread draws it; motion fit rule 4: no new JS-thread Animated). The slide-off is
 *    timed on the JS side (SLIDE_MS), so no worklet callback is needed to call the handler.
 *
 * Unproven until run on a device: Jest cannot drive gestures, and the feel of the drag is not measured here.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { exerciseSwipeTarget, LEFT_EDGE_GUARD } from './exerciseSwipe';
import { motion } from '../../../styles/theme';

/** Sideways travel (px) before the page gesture takes the touch. */
export const ACTIVE_OFFSET_X = 16;
/** Vertical travel (px) that hands the touch to the scroll view before the page gesture has started. */
export const FAIL_OFFSET_Y = 24;
/** Share of the drag the page moves where there is nowhere to go. */
export const EDGE_DAMPING = 0.25;
/** How long the page takes to slide off, then in (ms). */
export const SLIDE_MS = motion?.state ?? 200;
/** How long to wait for the index to move before bringing the page back (ms). */
const SETTLE_MS = 300;
const SPRING_BACK = { damping: 24, stiffness: 260, overshootClamping: true };

/** Which way the drag can go from here: the page moves in full only towards a real neighbour. */
export function dampedTravel(dx, { index, count, isLast, blocked }) {
  const x = typeof dx === 'number' && Number.isFinite(dx) ? dx : 0;
  const last = typeof isLast === 'boolean' ? isLast : index >= count - 1;
  const canGo = !blocked && count > 1 && (x < 0 ? !last : index > 0);
  return canGo ? x : x * EDGE_DAMPING;
}

export default function useExerciseSwipeGesture({ onNext, onPrevious, index, count, isLast, blocked, reduceMotion = false }) {
  const { width } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const latest = useRef({});
  latest.current = { onNext, onPrevious, index, count, isLast, blocked, reduceMotion: !!reduceMotion, width: width || 360 };
  // The direction of a swipe whose handler has been called and whose new page has not yet come in: -1 next, 1 previous.
  const pending = useRef(0);
  const timers = useRef([]);
  const later = (fn, ms) => { const id = setTimeout(() => { timers.current = timers.current.filter((t) => t !== id); fn(); }, ms); timers.current.push(id); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const springBack = () => { translateX.value = withSpring(0, SPRING_BACK); };

  // The index moved after a swipe: the new exercise comes in from the side opposite the one the old page left by.
  useEffect(() => {
    const dir = pending.current;
    if (!dir) return;
    pending.current = 0;
    clearTimers();
    if (latest.current.reduceMotion) { translateX.value = 0; return; }
    translateX.value = -dir * latest.current.width;
    translateX.value = withTiming(0, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) });
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => clearTimers, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The Reanimated babel plugin turns a Gesture chain's callbacks (and the local functions they name) into worklets, and a
  // worklet calling a plain local helper is the VOLYUME-2A crash class (workletClosure.guard). So the chain's callbacks
  // only reach the plain handlers through a ref, as member calls on a JS object; with runOnJS(true) the gesture system
  // calls them on the JS thread, where the handlers and the screen's own callbacks live.
  const handlers = useRef(null);
  if (!handlers.current) {
    const handleUpdate = (e) => {
      const cur = latest.current;
      if (cur.reduceMotion || pending.current) return;
      translateX.value = dampedTravel(e?.translationX, cur);
    };
    const handleEnd = (e, success) => {
      const cur = latest.current;
      if (!success) { springBack(); return; }
      const target = exerciseSwipeTarget({
        dx: e?.translationX, dy: e?.translationY, vx: e?.velocityX,
        index: cur.index, count: cur.count, isLast: cur.isLast, blocked: cur.blocked,
      });
      if (!target) { springBack(); return; }
      const call = target === 'next' ? cur.onNext : cur.onPrevious;
      const dir = target === 'next' ? -1 : 1;
      const go = () => {
        pending.current = dir;
        call?.();
        // The handler may not move (nothing to move to): bring the page back from the side it left by.
        later(() => {
          if (!pending.current) return;
          pending.current = 0;
          if (latest.current.reduceMotion) { translateX.value = 0; return; }
          springBack();
        }, SETTLE_MS);
      };
      if (cur.reduceMotion) { translateX.value = 0; go(); return; }
      translateX.value = withTiming(dir * cur.width, { duration: SLIDE_MS, easing: Easing.in(Easing.cubic) });
      later(go, SLIDE_MS);
    };
    // A gesture that never succeeded (a set row took it, or it was cancelled) leaves the page where it belongs.
    const handleFinalize = (_e, success) => { if (!success && !pending.current) springBack(); };
    handlers.current = { update: handleUpdate, end: handleEnd, finalize: handleFinalize };
  }

  const gesture = useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-ACTIVE_OFFSET_X, ACTIVE_OFFSET_X])
    .failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])
    .hitSlop({ left: -LEFT_EDGE_GUARD })
    .onUpdate((e) => handlers.current.update(e))
    .onEnd((e, success) => handlers.current.end(e, success))
    .onFinalize((e, success) => handlers.current.finalize(e, success)), []);

  const pageStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));
  return { gesture, pageStyle };
}
