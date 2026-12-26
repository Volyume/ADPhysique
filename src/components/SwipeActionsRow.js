/**
 * SwipeActionsRow: the one swipe-to-act row for lists of the person's own data.
 *
 * Swipe a row to the LEFT to reveal up to three buttons, the destructive one (if any) last, at the far right, in the
 * destructive fill. The same pattern the food diary (SwipeableEntryRow) and the logger set row (SwipeableSetRow) ship:
 * the same library entry point (react-native-gesture-handler/Swipeable), `renderRightActions`, `overshootRight={false}`
 * and `rightThreshold={48}`, and nothing on the left so the iOS edge back-swipe stays free.
 *
 * A swipe is a faster route to an action the row ALREADY has (its menu, its button); it never adds a capability. So
 * `onPress` of each action is the screen's existing handler, with whatever confirmation or Undo that handler carries.
 * A full swipe runs ONLY the action named by `fullSwipeKey`, and a screen names one only when that action is already
 * undoable; otherwise the full swipe just opens the buttons.
 *
 *  - Only one row is open at a time: opening a row closes the one that was open.
 *  - People who cannot swipe: every action is also an accessibility action on the row. The row's own focusable (a Press)
 *    must carry them, so `children` may be a function `({ accessibilityActions, onAccessibilityAction, close })`
 *    and the screen spreads the first two onto that Press. `swipeAccessibilityProps(actions)` is the same pair for a
 *    caller that builds its own. The existing tap, menu and long-press routes are untouched.
 *  - An action that fires gives the light press haptic (src/lib/haptics).
 *  - The row is always wrapped (toggled with `enabled`, never mounted and unmounted).
 *
 * Presentation only. Props
 *   actions       [{ key, label, icon?, destructive?, onPress }], 1 to 3, shown left to right
 *   fullSwipeKey  optional key of the action a full swipe (past 60% of the row) runs
 *   enabled       false turns the pan off
 *   rowBackground optional opaque fill for the sliding row (when the list's page colour should hide the buttons)
 *   haptic        false silences the action haptic (the weight screen has none, by its guard)
 *   keepContent   the row's text stays where it is and the buttons slide over its right end, so the start of the row (its
 *                 name) can still be read while they show. Needs `rowBackground`.
 *   children      the row, or a function of the accessibility props
 *
 * Gestures cannot be exercised by Jest: the tests pin the wiring (the props the Swipeable gets, the buttons it draws,
 * the accessibility actions, one open at a time). The swipe itself is unproven until it is run on a device.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';
import * as haptics from '../lib/haptics';

const pv = redesignTokens;

export const SWIPE_ACTION_WIDTH = 80;
export const FULL_SWIPE_SHARE = 0.6;
export const MAX_SWIPE_ACTIONS = 3;

// The one row open now; a row that opens closes this one.
let openRow = null;
/** Close whichever row is open (a screen can call this when its list scrolls or its data changes). */
export function closeOpenSwipeRow() {
  try { openRow?.close?.(); } catch (_) { /* best effort */ }
  openRow = null;
}

/** The accessibility pair for a set of swipe actions: each action is a named action on the row. */
export function swipeAccessibilityProps(actions) {
  const list = (actions || []).slice(0, MAX_SWIPE_ACTIONS);
  return {
    accessibilityActions: list.map((a) => ({ name: a.key, label: a.label })),
    onAccessibilityAction: (e) => {
      const name = e?.nativeEvent?.actionName;
      const hit = list.find((a) => a.key === name);
      if (hit) hit.onPress?.();
    },
  };
}

// Tracks the live drag so the release can tell a full swipe from a short one.
function DragProbe({ drag, valueRef, onDrag }) {
  useEffect(() => { onDrag?.(drag); }, [drag, onDrag]);
  useEffect(() => {
    if (!drag || typeof drag.addListener !== 'function') return undefined;
    const id = drag.addListener(({ value }) => { valueRef.current = value; });
    return () => { try { drag.removeListener(id); } catch (_) { /* best effort */ } };
  }, [drag, valueRef]);
  return null;
}

export default function SwipeActionsRow({
  actions, fullSwipeKey = null, enabled = true, rowBackground, haptic = true, keepContent = false, children,
}) {
  const t = useTheme();
  const ref = useRef(null);
  const dragRef = useRef(0);
  const widthRef = useRef(0);
  const list = (actions || []).slice(0, MAX_SWIPE_ACTIONS);
  const listRef = useRef(list);
  listRef.current = list;
  // The library's own drag value, so the text can be held still against it as the row slides (keepContent).
  const [drag, setDrag] = useState(null);
  const onDrag = useCallback((v) => { if (keepContent) setDrag(v ?? null); }, [keepContent]);

  // A row that unmounts while open must not stay as the open row.
  useEffect(() => () => { if (openRow === ref.current) openRow = null; }, []);

  const close = useCallback(() => { try { ref.current?.close?.(); } catch (_) { /* best effort */ } }, []);
  const run = useCallback((key) => {
    const hit = listRef.current.find((a) => a.key === key);
    if (!hit) return;
    close();
    if (haptic) haptics.press();
    hit.onPress?.();
  }, [close, haptic]);

  const renderRightActions = useCallback((_progress, rowDrag) => (
    <View style={styles.actions}>
      <DragProbe drag={rowDrag} valueRef={dragRef} onDrag={onDrag} />
      {listRef.current.map((a) => (
        <Press
          key={a.key}
          testID={`volyume-swipe-${a.key}`}
          style={[styles.action, { backgroundColor: a.destructive ? t.colors.errorFill : t.colors.surface2 }]}
          label={a.label}
          onPress={() => run(a.key)}
        >
          {a.icon ? <Icon name={a.icon} role="row" color={a.destructive ? t.colors.onError : undefined} /> : null}
          <Type role="detail" tone="ink" style={a.destructive ? { color: t.colors.onError } : null} numberOfLines={1}>{a.shortLabel || a.label}</Type>
        </Press>
      ))}
    </View>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [run, onDrag, t.colors.surface2, t.colors.errorFill, t.colors.onError, list.map((a) => a.key).join('|')]);

  const onWillOpen = useCallback(() => {
    if (openRow && openRow !== ref.current) { try { openRow.close?.(); } catch (_) { /* best effort */ } }
    openRow = ref.current;
    const width = widthRef.current;
    if (fullSwipeKey && width > 0 && dragRef.current <= -(width * FULL_SWIPE_SHARE)) run(fullSwipeKey);
  }, [fullSwipeKey, run]);
  const onClose = useCallback(() => { if (openRow === ref.current) openRow = null; }, []);

  const a11y = swipeAccessibilityProps(list);
  const child = typeof children === 'function' ? children({ ...a11y, close }) : children;
  if (!list.length) return <>{child}</>;
  const width = SWIPE_ACTION_WIDTH * list.length;
  const still = keepContent && typeof drag?.interpolate === 'function'
    ? { transform: [{ translateX: drag.interpolate({ inputRange: [-width, 0], outputRange: [width, 0], extrapolate: 'clamp' }) }] }
    : null;
  const content = keepContent ? <Animated.View style={still}>{child}</Animated.View> : child;

  return (
    <View
      style={styles.clip}
      onLayout={(e) => { widthRef.current = e?.nativeEvent?.layout?.width ?? 0; }}
      testID="volyume-swipe-actions-row"
    >
      <Swipeable
        ref={ref}
        renderRightActions={renderRightActions}
        overshootRight={false}
        rightThreshold={48}
        onSwipeableWillOpen={onWillOpen}
        onSwipeableClose={onClose}
        enabled={enabled !== false}
      >
        {rowBackground ? <View style={[{ backgroundColor: rowBackground }, keepContent && styles.clip]}>{content}</View> : content}
      </Swipeable>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  actions: { flexDirection: 'row' },
  action: { width: SWIPE_ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: pv.space.xs },
});
