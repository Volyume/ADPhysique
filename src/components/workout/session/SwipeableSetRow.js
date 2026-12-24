/**
 * SwipeableSetRow
 *
 * Swipe a set row to the LEFT to reveal two actions: "Add" (one more set on this exercise) and "Delete" (in the
 * destructive fill, at the far right). A full swipe deletes. The same pattern the food diary ships
 * (SwipeableEntryRow, src/components/food/EntryRow.js): the same library entry point
 * (react-native-gesture-handler/Swipeable), `renderRightActions`, `overshootRight={false}` and `rightThreshold={48}`.
 *
 *  - Left swipes only. Nothing is rendered on the left, so the left screen edge stays the phone's swipe-back.
 *  - The row is the Swipeable's child and is always wrapped (the wrapper is toggled with `enabled`, never mounted and
 *    unmounted), so a well being typed into is never remounted.
 *  - The wrapper clips its child (`overflow: hidden`) with the same corner radii the row block draws (`blockEdge`),
 *    so a row sliding left is cut by the block's rounded corners and the action fill never shows outside it.
 *  - The row that slides must be opaque, or the actions would show through it: a pending row is drawn on the page
 *    colour inside the wrapper.
 *  - `onLayout` is the wrapper's, so the table's row y (used to scroll the typed row above the keypad) is read from the
 *    outermost view.
 *
 * Presentation only. Props
 *   swipe        { enabled, onAdd, onDelete, deleteLabel } | undefined. Without it the row is drawn as it always was
 *   blockEdge    'single' | 'first' | 'middle' | 'last' | undefined, from the table
 *   onLayout     the table's row measure
 *   animateIn    true once the table is on screen: a row added then fades in
 *   children     the SetRow
 *
 * Gestures cannot be exercised by Jest: the tests pin the wiring (the props the Swipeable gets, the actions it draws,
 * that the row's own controls are still its children), not the pan itself.
 */
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import useAppStore from '../../../store/useAppStore';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import useTheme from '../../../hooks/useTheme';
import { redesignTokens, motion } from '../../../styles/theme';

const pv = redesignTokens;

/** The two buttons are this wide; a swipe past 60% of the row's width, released, is the full swipe that deletes. */
export const SWIPE_ACTION_WIDTH = 80;
export const FULL_SWIPE_SHARE = 0.6;

// The radii the row block draws, copied onto the clipping wrapper.
const EDGE_RADII = Object.freeze({
  single: { borderRadius: pv.round.secondary },
  first: { borderTopLeftRadius: pv.round.secondary, borderTopRightRadius: pv.round.secondary },
  last: { borderBottomLeftRadius: pv.round.secondary, borderBottomRightRadius: pv.round.secondary },
  middle: {},
});

// Tracks the live drag so the release can tell a full swipe from a short one.
function DragProbe({ drag, valueRef }) {
  useEffect(() => {
    if (!drag || typeof drag.addListener !== 'function') return undefined;
    const id = drag.addListener(({ value }) => { valueRef.current = value; });
    return () => { try { drag.removeListener(id); } catch (_) { /* best effort */ } };
  }, [drag, valueRef]);
  return null;
}

// One row is open at a time: opening a second closes the first, as in the phone's own lists.
let openRow = null;

export default function SwipeableSetRow({ swipe, blockEdge, onLayout, animateIn = false, children }) {
  const t = useTheme();
  const reduceMotion = useAppStore((st) => st.accessibility?.reduceMotion);
  const ref = useRef(null);
  const dragRef = useRef(0);
  const widthRef = useRef(0);
  const swipeRef = useRef(swipe);
  swipeRef.current = swipe;

  const closeThen = useCallback((fn) => {
    try { ref.current?.close?.(); } catch (_) { /* best effort */ }
    if (typeof fn === 'function') fn();
  }, []);

  const renderRightActions = useCallback((_progress, drag) => (
    <View style={styles.actions}>
      <DragProbe drag={drag} valueRef={dragRef} />
      <Press
        testID="volyume-swipe-add"
        style={[styles.action, { backgroundColor: t.colors.surface2 }]}
        label="Add set"
        onPress={() => closeThen(swipeRef.current?.onAdd)}
      >
        <Icon name="plus" role="row" />
        <Type role="detail" tone="ink">Add</Type>
      </Press>
      <Press
        testID="volyume-swipe-delete"
        style={[styles.action, { backgroundColor: t.colors.errorFill }]}
        label={swipeRef.current?.deleteLabel || 'Delete set'}
        onPress={() => closeThen(swipeRef.current?.onDelete)}
      >
        <Icon name="close" role="row" color={t.colors.onError} />
        <Type role="detail" style={{ color: t.colors.onError }}>Delete</Type>
      </Press>
    </View>
  ), [closeThen, t.colors.surface2, t.colors.errorFill, t.colors.onError]);

  // A swipe released past most of the row is the full swipe: the row opens, and the delete runs.
  const onWillOpen = useCallback(() => {
    if (openRow && openRow !== ref.current) { try { openRow.close?.(); } catch (_) { /* best effort */ } }
    openRow = ref.current;
    const width = widthRef.current;
    if (width > 0 && dragRef.current <= -(width * FULL_SWIPE_SHARE)) {
      closeThen(swipeRef.current?.onDelete);
    }
  }, [closeThen]);

  if (!swipe) return <View onLayout={onLayout}>{children}</View>;

  // B4: the wrapper is the row's outermost view, so it carries the layout transition (siblings glide into the space a
  // logged, added or removed set leaves) and the fade-in of a set added after the table was on screen. The Swipeable
  // inside is untouched. Reduce motion draws the plain View.
  const Wrapper = reduceMotion ? View : Animated.View;
  const motionProps = reduceMotion ? null : {
    layout: LinearTransition.duration(motion.state),
    entering: animateIn ? FadeIn.duration(motion.enter) : undefined,
  };
  return (
    <Wrapper
      {...motionProps}
      style={[blockEdge ? EDGE_RADII[blockEdge] : null, styles.clip]}
      onLayout={(e) => { widthRef.current = e?.nativeEvent?.layout?.width ?? 0; onLayout?.(e); }}
      testID="volyume-swipe-row"
    >
      <Swipeable
        ref={ref}
        renderRightActions={renderRightActions}
        overshootRight={false}
        rightThreshold={48}
        onSwipeableWillOpen={onWillOpen}
        enabled={swipe.enabled !== false}
      >
        {children}
      </Swipeable>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  actions: { flexDirection: 'row' },
  action: { width: SWIPE_ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: pv.space.xs },
});
