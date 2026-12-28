// Themed, in-app replacement for React Native's `Alert.alert`. The native
// dialog renders as a white system sheet that looks out of place on Volyume's
// dark theme; this draws the same dialog in the app's own style (dark card,
// kit Button actions: one primary, outlined secondaries, a quiet cancel, a
// destructive fill) with an identical call
// signature so every `Alert.alert(...)` site swaps to `appAlert(...)` with no
// other change.
//
// Signature: appAlert(title, message?, buttons?, options?)
//   buttons: [{ text, onPress?, style?: 'default' | 'cancel' | 'destructive' }]
//   options: { cancelable?: boolean }   // tap-outside dismiss, default true
//
// It is a module-level singleton so it can be called from anywhere, including
// non-component code (lib/*), exactly like Alert.alert. Mount <AppAlertHost />
// once near the app root.
import { useEffect, useLayoutEffect, useState, useRef, useCallback } from 'react';
import { Modal, Platform, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS } from 'react-native-reanimated';
import Text from './Text';
import Button from './Button';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useAppStore from '../store/useAppStore';
import { colors, spacing, radius, redesignTokens, motion } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';

let _enqueue = null;
const _queue = [];

export function appAlert(title, message, buttons, options) {
  const req = {
    title: title ?? '',
    message: message ?? '',
    buttons: Array.isArray(buttons) && buttons.length ? buttons : [{ text: 'OK' }],
    options: options ?? {},
  };
  if (_enqueue) _enqueue(req);
  else _queue.push(req);
}

// Longer than the phone's own closing fade.
const CLOSE_REPORT_MS = 1000;
let nextAlertId = 0;

export function AppAlertHost() {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const { height: windowHeight } = useWindowDimensions();
  const largeText = useStackAtLargeText();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const [current, setCurrent] = useState(null);
  const queueRef = useRef([]);
  const showingRef = useRef(false);
  // The dialog leaves as one piece: on Android, unmounting the Modal at once removed the words before the buttons, so
  // the whole of it (scrim, card, text, buttons) fades together and is unmounted afterwards.
  const opacity = useSharedValue(1);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const leavingRef = useRef(false);
  // iOS: the dialog is hidden first, and only once the phone reports it gone is the press acted on or another dialog
  // drawn. iOS refuses a second dialog while the first is still closing, and says nothing: "Delete account?" then
  // "Are you sure?" left an unseen dialog that every later one queued behind (owner report, 28 Dec 2026, 4.7.3).
  const [closing, setClosing] = useState(false);
  const closedRef = useRef(null);
  const closeTimerRef = useRef(null);
  const finishClose = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    const done = closedRef.current;
    closedRef.current = null;
    done?.();
  }, []);
  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  const showNext = useCallback(() => {
    if (queueRef.current.length === 0) {
      showingRef.current = false;
      setCurrent(null);
      return;
    }
    showingRef.current = true;
    setCurrent(queueRef.current.shift());
  }, []);

  // Only a dialog about to be drawn is made opaque and pressable again, never the one that has just faded out.
  useLayoutEffect(() => {
    if (!current) return;
    leavingRef.current = false;
    opacity.value = 1;
  }, [current, opacity]);

  const enqueue = useCallback((req) => {
    nextAlertId += 1;
    queueRef.current.push({ ...req, id: nextAlertId });
    if (!showingRef.current) showNext();
  }, [showNext]);

  useEffect(() => {
    _enqueue = enqueue;
    // Drain anything queued before the host mounted.
    if (_queue.length) _queue.splice(0, _queue.length).forEach(enqueue);
    return () => { if (_enqueue === enqueue) _enqueue = null; };
  }, [enqueue]);

  const dismiss = useCallback((onPress) => {
    // A dialog already leaving takes no second press.
    if (leavingRef.current) return;
    if (Platform.OS === 'ios') {
      leavingRef.current = true;
      closedRef.current = () => {
        setClosing(false);
        showNext();
        if (typeof onPress === 'function') {
          setTimeout(() => { try { onPress(); } catch (_) { /* swallow */ } }, 0);
        }
      };
      setClosing(true);
      // The report can be lost (the app goes to the background mid-close); a press must never be lost with it.
      closeTimerRef.current = setTimeout(finishClose, CLOSE_REPORT_MS);
      return;
    }
    if (typeof onPress === 'function') {
      // Defer so the modal close animation is not blocked by the handler.
      setTimeout(() => { try { onPress(); } catch (_) { /* swallow */ } }, 0);
    }
    if (Platform.OS !== 'android' || reduceMotion) { showNext(); return; }
    leavingRef.current = true;
    // showNext is made on the JS thread and passed in whole: runOnJS must never be given a function made in the worklet.
    opacity.value = withTiming(0, { duration: motion.micro }, () => { runOnJS(showNext)(); });
  }, [showNext, finishClose, opacity, reduceMotion]);

  if (!current) return null;

  const { title, message, buttons, options } = current;
  const cancelable = options.cancelable !== false;
  const onBackdrop = () => {
    if (!cancelable) return;
    const cancelBtn = buttons.find((b) => b.style === 'cancel');
    // RB-11 (D96, Review B): options.onDismiss was accepted and silently
    // ignored - two call sites pass it, and both survived only because
    // their cancel button resolves the same promise. Honour it (React
    // Native Alert parity) alongside the cancel path, so a future confirm
    // that relies on onDismiss alone cannot hang its await.
    dismiss(() => {
      try { cancelBtn?.onPress?.(); } catch (_) { /* swallow */ }
      try { options.onDismiss?.(); } catch (_) { /* swallow */ }
    });
  };
  // Row layout for the common 1-2 button case (matches the native dialog's
  // bottom-aligned actions); stack when there are more.
  // CC33 round 8 (J2/J5, the horizontal axis): a two-button ROW has no
  // wrap and no width bound, and this campaign's own long pairs ("Leave
  // it as it is" + "Stop working around it") overflow a narrow card at
  // default type - with overflow:'hidden', the leading button clipped.
  // Long pairs stack instead (full-width buttons have no horizontal
  // problem at all); the 26-character threshold keeps ordinary pairs
  // (Cancel/Delete, OK) on one row. The row style also wraps and the
  // buttons shrink as a safety net for anything the threshold misses at
  // large font scales - a wrapped or narrowed button stays fully
  // visible and tappable, where a clipped one did not.
  const combinedLabelLength = buttons.reduce((n, b) => n + String(b?.text ?? '').length, 0);
  // Large text (the app's one stacking switch) stacks too: two 48 dp-plus buttons
  // side by side cannot hold a wrapped label at that size.
  const stacked = buttons.length > 2 || combinedLabelLength > 26 || largeText;

  // Exactly ONE primary: the first button that is neither cancel nor
  // destructive. Every other non-cancel button is the kit's outlined
  // secondary; cancel is the kit's quiet tertiary (text) variant; destructive
  // is the kit's destructive variant (solid error fill).
  const primaryIndex = buttons.findIndex((b) => b.style !== 'cancel' && b.style !== 'destructive');
  const variantFor = (b, i) => {
    if (b.style === 'cancel') return 'tertiary';
    if (b.style === 'destructive') return 'destructive';
    return i === primaryIndex ? 'primary' : 'secondary';
  };
  // A row keeps the caller's order. A stack reads primary first, then the
  // other actions in the caller's order, and cancel last.
  const rank = (b, i) => (b.style === 'cancel' ? 2 : (i === primaryIndex ? 0 : 1));
  const ordered = buttons
    .map((b, i) => ({ b, i }))
    .sort((x, y) => (stacked ? (rank(x.b, x.i) - rank(y.b, y.i)) || (x.i - y.i) : 0));

  // D42 + the clipping fix (19 Dec 2026): bounds are WINDOW-based numbers.
  // The old actions cap was '60%' of the card, but the card is auto height, so
  // the percentage resolved against a short card and cut the last button.
  // cardMax never exceeds the viewport (minus the backdrop padding either
  // side); the actions region may take at most 60% of the card's inner height
  // and scrolls inside that bound, so the message always keeps the rest.
  const cardMax = Math.min(windowHeight * 0.88, windowHeight - spacing.xl * 2);
  const actionsMax = Math.max(spacing.xxxl, (cardMax - spacing.xl * 2) * 0.6);

  return (
    <Modal key={current.id} visible={!closing} onDismiss={finishClose} transparent animationType={reduceMotion ? 'none' : 'fade'} statusBarTranslucent onRequestClose={onBackdrop}>
      <Animated.View style={[styles.leaving, fadeStyle]} needsOffscreenAlphaCompositing>
        <TouchableOpacity
          style={[styles.backdrop, live.backdrop]}
          activeOpacity={1}
          onPress={onBackdrop}
          // AX-3: when cancelable, name the backdrop so a screen reader
          // announces tap-to-dismiss instead of landing on a blank control.
          // When not cancelable the tap is already a no-op, so it stays
          // roleless/unlabelled rather than announcing a dead "Close".
          accessibilityRole={cancelable ? 'button' : undefined}
          accessibilityLabel={cancelable ? 'Close' : undefined}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.card, live.card, { maxHeight: cardMax }]}
            onPress={() => {}}
            // accessible={false} stops the backdrop's "Close" label from
            // swallowing the card's own content into one opaque node; the
            // title/message/buttons below stay individually reachable.
            // accessibilityViewIsModal traps screen-reader navigation to
            // the dialog while it's open (same pattern as BottomSheet.js).
            accessible={false}
            accessibilityViewIsModal
          >
            {/* D42 (founder defect, 2026-07-11): title/message are the only
                unbounded-length part of the card in the ordinary case, so
                they alone sit inside this scroll region (styles.card caps
                maxHeight and clips overflow, see that style's comment for
                the full geometry evidence). The action row below stays a
                SIBLING, outside this ScrollView, so the buttons are never
                carried off-screen inside scrollable content and are always
                reachable without scrolling first -- the same "footer stays
                put, body scrolls" shape as the sup-modal/BottomSheet
                convention. Round 6 (CC33 J5): the action region is itself
                a bounded ScrollView now, because a STACKED action list is
                also unbounded (the CC33 revisit chooser renders one button
                per conversation) - when actions alone exceed the capped
                card at large type, they used to be clipped by the card's
                overflow:'hidden' with the last buttons unreachable. Round
                7 (R7-6): the region is bounded by a maxHeight cap and
                NEVER by flexShrink - shrinkable, it competed with the
                message for the deficit at the 88% cap and a long message
                squeezed ordinary two-button rows to a sliver. Normal
                alerts render actions at full height with the message
                alone scrolling (D42's shape); only an oversized stacked
                list scrolls within its own bound. */}
            <ScrollView style={styles.cardScroll} showsVerticalScrollIndicator={false}>
              {!!title && <Text {...live.titleProps} style={[styles.title, live.titleProps.style]} accessibilityRole="header">{title}</Text>}
              {!!message && <Text {...live.messageProps} style={[styles.message, live.messageProps.style]}>{message}</Text>}
            </ScrollView>
            <ScrollView
              style={[styles.actionsScroll, { maxHeight: actionsMax }]}
              contentContainerStyle={[styles.actions, stacked ? styles.actionsStacked : styles.actionsRow]}
              showsVerticalScrollIndicator={false}
            >
              {ordered.map(({ b, i }) => (
                <Button
                  key={`${b.text}-${i}`}
                  title={b.text}
                  accessibilityLabel={b.text}
                  variant={variantFor(b, i)}
                  onPress={() => dismiss(b.onPress)}
                  style={stacked ? undefined : styles.rowCell}
                />
              ))}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  leaving: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  // D42 (founder defect report, 2026-07-11): the card had no height cap and
  // no scroll, so a long alert (title + message + a stacked multi-button
  // row -- the reported case was the recurring unilateral one-side-at-a-time
  // confirm) could be taller than the viewport with the actions rendered
  // off-screen and unreachable, on both platforms. maxHeight: '88%' (the
  // same cap ActiveWorkoutScreen's supSheet uses, see git 60ebbd9) plus
  // overflow: 'hidden' (clips scrolled content to the rounded corners) fixes
  // that: the card can never exceed the viewport, and cardScroll below makes
  // the excess scroll instead of clip.
  //
  // Bottom safe-area inset: NOT applied here, by evidence, not omission.
  // The sup-modal Math.max(token, insets.bottom + token) contract (D36a)
  // exists because those sheets are flush to the physical bottom edge
  // (supOverlay: justifyContent: 'flex-end') with zero built-in clearance.
  // This card is centred (backdrop: justifyContent: 'center', padding:
  // spacing.xl on every edge) with two independent layers of clearance the
  // flush sheets don't have: (1) centring itself guarantees at least half of
  // whatever headroom the 88% cap leaves is free on EACH side (a card at the
  // cap on a 411dp-tall short/landscape viewport still leaves ~46dp between
  // the card's own edge and the screen edge, before backdrop padding); (2)
  // the actions row is a further spacing.xl (24dp) inboard of the card's own
  // bottom edge (this card style's padding applies to the actions row too).
  // Stacking both layers keeps the actions comfortably clear (~70dp in that
  // worked example) of even a 48dp three-button nav bar in the shortest
  // realistic viewports; a centred dialog's geometry structurally cannot
  // reproduce the flush-sheet failure mode. Revisit only if AppAlert is ever
  // re-anchored to an edge instead of centred.
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%', // fallback only; the component sets a window-based number inline
    backgroundColor: colors.surfaceElevated ?? colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  // Scroll wrapper for the title/message region only (see the D42 comment
  // above the JSX for why the actions stay outside this). Same
  // flexShrink/minHeight shape as ActiveWorkoutScreen's supSheetScroll: lets
  // the ScrollView shrink to whatever the capped card leaves it, instead of
  // forcing its own natural (unbounded) content height onto the card.
  cardScroll: { flexShrink: 1, minHeight: 0 },
  // Type comes from the redesign roles in buildLiveStyles (sheetTitle, body);
  // these carry only spacing so the face and cap are written once.
  title: { marginBottom: spacing.sm },
  message: { marginBottom: spacing.xl },
  actions: { gap: spacing.sm },
  actionsRow: { flexDirection: 'row' },
  actionsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // The action region's scroll wrapper. flexGrow 0 / flexShrink 0: content
  // height in every ordinary alert, never competing with the message (R7-6);
  // its maxHeight is a window-based NUMBER set inline from the component
  // (never a percentage of the auto-height card).
  actionsScroll: { flexGrow: 0, flexShrink: 0 },
  // Two buttons in a row: equal widths, equal heights (the row stretches).
  rowCell: { flex: 1, minWidth: 0 },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  const redesign = !!t.redesign;
  const title = designRole('sheetTitle', t.colors.textPrimary);
  const message = designRole('body', t.colors.textSecondary);
  return {
    backdrop: { backgroundColor: t.colors.scrim },
    // Same surface as the kit's sheets: the page paper and the sheet radius,
    // no outline, with the redesign on.
    card: redesign
      ? { backgroundColor: t.colors.background, borderRadius: redesignTokens.round.sheet, borderWidth: 0 }
      : { backgroundColor: t.colors.surfaceElevated ?? t.colors.surface, borderColor: t.colors.border },
    titleProps: { maxFontSizeMultiplier: title.maxFontSizeMultiplier, style: title.style },
    messageProps: { maxFontSizeMultiplier: message.maxFontSizeMultiplier, style: message.style },
  };
}
