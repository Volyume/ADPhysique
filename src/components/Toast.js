// Toast / snackbar system
//
// Lightweight ephemeral notification, replaces 30-40 Alert.alert
// callsites that were showing routine success / info messages and
// forcing a modal dismissal. Alert is now reserved for destructive
// confirmations only (Delete account, Switch to Free, Reset history).
//
// Usage:
//   import { useToast } from '../components/Toast';
//   const toast = useToast();
//   toast.show('Set logged');
//   toast.show('Plan saved', { variant: 'success' });
//   toast.show('Could not save', { variant: 'error', duration: 5000 });
//
// Mount the provider once at the app root (App.js):
//   <ToastProvider>...</ToastProvider>
//
// Design notes:
//   - Slides up from the bottom with a fade. respects reduceMotion.
//   - Queue is FIFO; only one toast visible at a time so messages
//     don't pile up. New show() while one is visible pushes onto
//     the queue and shows after current dismisses.
//   - Tap-to-dismiss for impatient users.
//   - Auto-dismiss default 2.5s; errors get 4s (more important to
//     read).

import { createContext, useContext, useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, Animated, Easing, AccessibilityInfo, useWindowDimensions, Keyboard, Platform } from 'react-native';
import Text from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import Press from './Press';
import { spacing, radius, motion, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useAppStore from '../store/useAppStore';
import useTheme from '../hooks/useTheme';
import { ToastSlotContext } from './toastSlot';

// D2 (pre-release sweep 2026-07-27, LANE D): the real tab bar is a 49pt
// content zone plus the safe-area bottom inset (VolyumeTabBar.js:127,
// `49 + insets.bottom`), which is 83pt on every notched iPhone. The host
// used to pin at a fixed `bottom: 80`, already inside the tab bar there, and
// worse again on Android three-button navigation. Same treatment as
// PRCelebration.js's top-inset fix: derive the offset from the real
// safe-area inset instead of a guessed constant.
const TAB_BAR_CONTENT_HEIGHT = 49;

const ToastContext = createContext({ show: () => {}, hide: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

// CP-10 stage 1: DEFAULTS was a module-scope const baking colors.success/
// error/warning/primary at import time (class 2, CP-10 plan section 1.4,
// explicitly called out as the Toast tint risk in the risk register #5).
// Built per-render from the live theme now, inside ToastProvider, so a fresh
// toast picks up the current tint even if the theme changed since boot.
function buildDefaults(c) {
  return {
    success: { icon: 'checkmark-circle', tint: c.success, duration: 2500 },
    error:   { icon: 'alert-circle',     tint: c.error,   duration: 4000 },
    warning: { icon: 'warning',          tint: c.warning, duration: 3500 },
    info:    { icon: 'information-circle', tint: c.primary, duration: 2500 },
    // Undo variant for destructive actions. Longer duration so the user
    // has time to read + react. Neutral icon, white text, looks distinct
    // from success/error to signal "you can take this back".
    undo:    { icon: 'arrow-undo',      tint: c.warning, duration: 8000 },
  };
}

export function ToastProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const insets = useSafeAreaInsets();
  const t = useTheme();
  // LOC-1016 (L1): a screen with docked bottom controls mounts a <ToastSlot /> directly above them (toastSlot.js);
  // while one is mounted and focused the toast is drawn there, laid out against those controls, and not in the
  // root layer below. Owners attach by token so each slot detaches only itself.
  const slotOwnersRef = useRef(new Set());
  const [hasSlot, setHasSlot] = useState(false);
  // LOC-1074 (M1): the toast aligns to the page margin (24, or 16 at 360 wide and under), not 8 dp wider each side.
  const { width: windowWidth } = useWindowDimensions();
  const sideMargin = t.redesign ? redesignTokens.space.pageSide(windowWidth) : spacing.lg;
  // The keyboard draws over the root layer (iOS, and Android edge-to-edge, where the window does not resize), so
  // a toast raised while typing would be hidden behind it: the root host rises above the keyboard while it is up.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard?.addListener?.(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKeyboardHeight(e?.endCoordinates?.height ?? 0));
    const hide = Keyboard?.addListener?.(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardHeight(0));
    return () => { show?.remove?.(); hide?.remove?.(); };
  }, []);
  // Android reports the keyboard without the navigation bar under it (React Native: ime inset minus the
  // system bars), and this host is measured from the screen bottom, so the bar is added back. iPhone includes it.
  const keyboardInset = Platform.OS === 'android' ? insets.bottom : 0;
  const attachSlot = useCallback((owner) => {
    slotOwnersRef.current.add(owner);
    setHasSlot(true);
    return () => {
      slotOwnersRef.current.delete(owner);
      setHasSlot(slotOwnersRef.current.size > 0);
    };
  }, []);
  // The height of a bar docked on the tab bar, while one is mounted (toastSlot.js).
  const [dockHeight, setDockHeight] = useState(0);
  const clearBottom = useCallback((height) => {
    setDockHeight(height);
    return () => setDockHeight(0);
  }, []);
  // Memoized on t.colors (itself stable across unrelated re-renders — see
  // useTheme.js) so `show`'s useCallback dep below stays stable too, and F7's
  // "one show() for the app's life" optimisation only breaks (deliberately)
  // on an actual theme change, not on every queue/current/reduceMotion tick.
  const DEFAULTS = useMemo(() => buildDefaults(t.colors), [t.colors]);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(reduceMotion ? 0 : 40)).current;
  const dismissTimer = useRef(null);
  // Belt-and-braces removal timer: guarantees a dismissed toast leaves the
  // screen even if the out-animation's completion callback never fires (see
  // dismiss()).
  const clearFallback = useRef(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo?.isScreenReaderEnabled?.()
      ?.then?.((enabled) => { if (mounted) setScreenReaderEnabled(!!enabled); })
      ?.catch?.(() => {});
    const subscription = AccessibilityInfo?.addEventListener?.('screenReaderChanged', (enabled) => {
      setScreenReaderEnabled(!!enabled);
    });
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  const show = useCallback((message, options = {}) => {
    if (!message) return;
    const variant = options.variant || 'success';
    const cfg = DEFAULTS[variant] || DEFAULTS.success;
    const next = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      message: String(message),
      variant,
      icon: options.icon || cfg.icon,
      tint: options.tint || cfg.tint,
      duration: options.duration || cfg.duration,
      // Optional action button. { label, onPress }, e.g. { label: 'Undo',
      // onPress: () => restoreWorkout(...) }. Tapping the action runs the
      // callback AND dismisses the toast. Use 'undo' variant for the
      // destructive-action pattern (8s window).
      action: options.action || null,
      // Optional SECOND action, shown before the main one (D229 addendum 13,
      // "Watch" beside Undo on the saved-video toast). { label, onPress }.
      // Tapping it runs the callback and dismisses the toast the ordinary
      // way, so an undo toast's pending commit (onTimeout) still happens:
      // a second action is a way onwards, never a second Undo.
      secondaryAction: options.secondaryAction || null,
      // Called when the toast dismisses WITHOUT the action being tapped.
      // For undo-style flows the caller registers the destructive commit
      // here (e.g. actually delete the row from SQLite + cloud).
      onTimeout: options.onTimeout || null,
      // Optional key so the caller can take this toast away again with
      // hide(key), for example an Undo toast whose change was committed by
      // something other than the toast running out (audit A6).
      key: options.key || null,
      // Say it aloud as it appears, for a message no screen announces itself (Undo and failures always are).
      announce: !!options.announce,
    };
    // Growth telemetry (2026-10-19): an error toast is a failure the person saw.
    if (variant === 'error') {
      try {
        // eslint-disable-next-line global-require
        require('../lib/telemetry/growth').errorShown('toast');
      } catch (_) { /* telemetry never blocks the toast */ }
    }
    setQueue(q => [...q, next]);
    // DEFAULTS only changes reference when the theme actually flips (see the
    // useMemo above); F7's "show is stable for the app's life" is now
    // "show is stable until the user changes their theme", which is the
    // intended, rare exception (CP-10).
  }, [DEFAULTS]);

  // Pump the queue: when current is null and queue has items, dequeue one.
  useEffect(() => {
    if (current || queue.length === 0) return;
    const [head, ...rest] = queue;
    setQueue(rest);
    setCurrent(head);
  }, [current, queue]);

  // Animate in + schedule dismiss whenever current changes.
  useEffect(() => {
    if (!current) return;
    // Reset starting state then animate in
    opacity.setValue(0);
    translateY.setValue(reduceMotion ? 0 : 40);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: reduceMotion ? 0 : motion.exit,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: reduceMotion ? 0 : motion.sheet,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    if (dismissTimer.current) clearTimeout(dismissTimer.current);
    // A toast that carries an action is held open for a screen reader until it is dismissed: a timer would close
    // it before the action could be reached (the undo toast's rule, D229 addendum 9 landing note (a), for every
    // toast with an action; LOC-1016: the personal-best toast's Share is the second one).
    const holdForScreenReader = screenReaderEnabled && !!current.action;
    if (!holdForScreenReader) {
      dismissTimer.current = setTimeout(() => dismiss(), current.duration);
    }
    // A fresh toast supersedes any pending fallback from the previous one.
    if (clearFallback.current) { clearTimeout(clearFallback.current); clearFallback.current = null; }
    return () => {
      if (dismissTimer.current) {
        clearTimeout(dismissTimer.current);
        dismissTimer.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, reduceMotion, screenReaderEnabled]);

  // Say an Undo or a failure out loud. The live region on the toast only speaks when an existing node changes, and each
  // toast is a new one, so TalkBack said nothing when a food was deleted. Other toasts are left alone: several screens
  // already announce their own success.
  useEffect(() => {
    if (!current || (current.variant !== 'undo' && current.variant !== 'error' && !current.announce)) return;
    const offer = current.action?.label ? `${current.action.label} is available.` : '';
    const said = /[.!?]$/.test(current.message) ? current.message : `${current.message}.`;
    AccessibilityInfo?.announceForAccessibility?.([said, offer].filter(Boolean).join(' '));
  }, [current]);

  function dismiss(opts = {}) {
    if (dismissTimer.current) {
      clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }
    // Fire onTimeout only if this dismiss is automatic (timer ran out
    // or user tapped the toast body). Action-tap dismissals skip it,
    // since the action already replaced the timeout behaviour.
    if (current?.onTimeout && !opts.skipTimeout) {
      try { current.onTimeout(); } catch (_) {}
    }
    // Clear by id so a late fallback can never wipe a newer toast.
    const dismissingId = current?.id;
    const finish = () => setCurrent((c) => (c && c.id === dismissingId ? null : c));
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: reduceMotion ? 0 : motion.state,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: reduceMotion ? 0 : 20,
        duration: reduceMotion ? 0 : motion.state,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(finish);
    // A native-driven animation whose completion callback never fires (e.g.
    // interrupted by a tab navigation) used to leave a dismissed toast pinned
    // on screen until tapped (founder QA 2026-06-16). Guarantee removal just
    // after the animation's nominal duration; finish() is id-guarded and
    // idempotent, so running it twice is harmless.
    if (clearFallback.current) clearTimeout(clearFallback.current);
    clearFallback.current = setTimeout(finish, reduceMotion ? 0 : 240);
  }

  // hide(key): remove a toast shown with { key }, queued or on screen, WITHOUT
  // running its onTimeout (the caller already did what onTimeout would do).
  // Refs keep it stable for the app's life, like `show`.
  const currentRef = useRef(null);
  currentRef.current = current;
  const dismissRef = useRef(null);
  dismissRef.current = dismiss;
  const hide = useCallback((key) => {
    if (!key) return;
    setQueue((q) => q.filter((t) => t.key !== key));
    if (currentRef.current?.key === key) dismissRef.current({ skipTimeout: true });
  }, []);

  // F7 (audit UI): a fresh `{ show }` object every provider render re-rendered
  // EVERY useToast consumer on each toast show/dismiss/animation tick. `show`
  // is stable (useCallback []), so this value never changes for the app's life.
  const contextValue = useMemo(() => ({ show, hide }), [show, hide]);
  const dismissLabel = current?.variant === 'undo'
    ? `Dismiss undo message and keep change: ${current.message}`
    : `Dismiss notification: ${current?.message ?? ''}`;
  const dismissHint = current?.variant === 'undo'
    ? 'Closes this notification and keeps the pending change.'
    : 'Closes this notification.';
  // LOC-742 Step 2 (kit Toast): the approved toast is one ink block with white
  // text and no variant colour or icon, because the design has no alarm colour
  // and the words carry the meaning (a failed save says so). Actions are white
  // semibold words. `variant` still sets the hold time and the screen reader's
  // announcement; only the dressing is neutral.
  const design = !!t.redesign;
  // Design round 3 (2026-12-20, X-003): in the dark appearance the ink block was cream, the same fill and radius as the
  // primary button, so a toast read as a second primary. Dark draws it as the raised surface with a hairline and light
  // words (elevation is the surface step plus outline); light keeps the ink block.
  const raisedToast = design && t.resolvedTheme !== 'light';
  const toastInk = raisedToast ? redesignTokens.color.ink : redesignTokens.color.onInk;
  const msg_ = designRole('sub', toastInk);
  const act_ = designRole('action', toastInk);

  // The toast itself, drawn in the root layer or in a screen's slot (hostStyle places it).
  const renderToast = (hostStyle) => (
        <Animated.View
          pointerEvents="box-none"
          style={[hostStyle, { opacity, transform: [{ translateY }] }]}
        >
          <View
            style={[
              styles.toast,
              // Founder report 2026-10-16 (the "Saved for..." toast after a
              // set video, read down the screen a few letters a line): the
              // toast shrank to fit its content while the message took only
              // what two action buttons left over. Two actions now sit on
              // their own row under a full-width message.
              current.secondaryAction ? styles.toastStacked : null,
              design
                ? { backgroundColor: raisedToast ? redesignTokens.color.raised : redesignTokens.color.ink, borderColor: raisedToast ? redesignTokens.color.line : redesignTokens.color.ink, borderWidth: raisedToast ? 1 : 0, borderLeftWidth: raisedToast ? 1 : 0, borderRadius: redesignTokens.round.button, paddingHorizontal: redesignTokens.space.lg, paddingVertical: redesignTokens.space.md }
                : {
                  backgroundColor: t.colors.surface2,
                  borderColor: t.colors.border,
                  ...t.shadow.lg,
                },
              design ? null : { borderLeftColor: current.tint },
            ]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Press
              label={dismissLabel}
              onPress={dismiss}
              accessibilityHint={dismissHint}
              style={current.secondaryAction ? styles.messageRowStacked : styles.messageRow}
            >
              {design ? null : <Icon name={current.icon} role="row" color={current.tint} />}
              <Text
                maxFontSizeMultiplier={design ? msg_.maxFontSizeMultiplier : undefined}
                style={design ? [msg_.style, styles.text] : [styles.text, { ...t.type.label, color: t.colors.textPrimary }]}
                // The redesign never cuts a message (item 61): every line is drawn.
                numberOfLines={design ? undefined : (current.secondaryAction ? 5 : 3)}
              >
                {current.message}
              </Text>
            </Press>
            <View style={current.secondaryAction ? styles.actionsRowStacked : styles.actionsRow}>
            {current.secondaryAction && (
              <Press
                label={current.secondaryAction.label}
                onPress={() => {
                  try { current.secondaryAction.onPress?.(); } catch (_) {}
                  // The ordinary dismiss: an undo toast's commit still runs.
                  dismiss();
                }}
                style={styles.actionTarget}
                accessibilityHint="Runs this action and closes this notification."
                testID="toast-secondary-action"
              >
                <Text
                  maxFontSizeMultiplier={design ? act_.maxFontSizeMultiplier : undefined}
                  style={design ? act_.style : { ...t.type.label, color: t.colors.textPrimary }}
                >
                  {current.secondaryAction.label}
                </Text>
              </Press>
            )}
            {current.action && (
              <Press
                label={current.action.a11y || current.action.label}
                onPress={() => {
                  try { current.action.onPress?.(); } catch (_) {}
                  // Action-tap dismisses without firing onTimeout, the
                  // action replaced the destructive commit.
                  dismiss({ skipTimeout: true });
                }}
                style={styles.actionTarget}
                accessibilityHint={current.variant === 'undo'
                  ? 'Restores the change and closes this notification.'
                  : 'Runs this action and closes this notification.'}
              >
                <Text
                  maxFontSizeMultiplier={design ? act_.maxFontSizeMultiplier : undefined}
                  style={design ? act_.style : { ...t.type.label, color: current.tint }}
                >
                  {current.action.label}
                </Text>
              </Press>
            )}
            </View>
          </View>
        </Animated.View>
  );

  // Rebuilt each render on purpose: the element closes over the live toast, theme and animated values, and its
  // only consumers are the mounted slots.
  const slotValue = {
    attach: attachSlot,
    clearBottom,
    element: current ? renderToast([styles.slotHost, { paddingHorizontal: sideMargin }]) : null,
  };

  return (
    <ToastContext.Provider value={contextValue}>
      <ToastSlotContext.Provider value={slotValue}>
        {children}
      </ToastSlotContext.Provider>
      {current && !hasSlot ? renderToast([
        styles.host,
        { paddingHorizontal: sideMargin },
        // D2: clear the real tab bar plus a small visible gap, rather
        // than the fixed `bottom: 80` that used to sit inside it.
        { bottom: (keyboardHeight > 0 ? keyboardHeight + keyboardInset : TAB_BAR_CONTENT_HEIGHT + insets.bottom + dockHeight) + spacing.sm },
      ]) : null}
    </ToastContext.Provider>
  );
}

// Layout-only (theme-invariant): backgroundColor / borderColor / the shadow
// / type role + text colour / fontSize now come from the live theme
// per-render above (CP-10 stage 1) so Toast follows a theme flip with no
// restart.
const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    // `bottom` is applied inline from the real tab bar height + safe-area
    // inset (see render), a fixed value here previously sat inside the tab
    // bar on notched iPhones and Android three-button nav (D2).
    alignItems: 'center',
    zIndex: 9999,
  },
  // In a screen's slot (LOC-1016): the same centred, padded row as the root host, minus its absolute pin, with
  // the gap above the controls the slot sits on.
  slotHost: {
    alignItems: 'center',
    paddingBottom: spacing.sm,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    // The old look's status accent: a 4 px left edge (no all-round border, F-008).
    borderRadius: radius.md,
    borderLeftWidth: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    // Full width up to 480, so the message never wraps a few letters a
    // line beside its actions.
    width: '100%',
    maxWidth: 480,
  },
  toastStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  messageRowStacked: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actionsRow: { flexDirection: 'row', alignItems: 'center' },
  actionsRowStacked: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' },
  text: {
    flex: 1,
  },
  // The tap target around a toast action's text: padding only, the label carries the look.
  actionTarget: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginLeft: spacing.xs,
  },
});
