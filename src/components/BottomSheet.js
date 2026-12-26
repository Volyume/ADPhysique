/**
 * BottomSheet
 *
 * One sheet chrome for the app: scrim backdrop, slide-up panel, drag
 * handle, tap-outside + hardware-back dismiss, reduce-motion aware, and
 * a screen-reader-modal panel. Extracted from the hand-rolled sheets the
 * audit found duplicated 6 times (QuickAdd, FoodDetail, MacroBreakdown,
 * Feedback, WhatsNew, PeekMenu) so backdrop darkness and slide timing stop
 * drifting.
 *
 * D24 item 2 (design/UX leveling slate, 2026-07-10): now a thin wrapper over
 * @gorhom/bottom-sheet's BottomSheetModal instead of a hand-rolled RN
 * `Modal` + `Animated`. The public contract below (props, semantics) is
 * UNCHANGED from the pre-D24 component on purpose — every one of the 17
 * consumer files needs zero changes. What changes under the hood: real
 * gesture-driven swipe-to-dismiss, dynamic content sizing (no more manual
 * window-height maths beyond the outer cap), and a native-feeling backdrop.
 *
 * Controlled by `visible` + `onClose`, same as before: callers just flip
 * their own boolean, this component drives the library's imperative
 * present()/dismiss() from that prop. Two dismissal paths keep their
 * PRE-EXISTING synchronous timing (onClose fires at the moment of the tap,
 * before any close animation, exactly like the old Modal's onRequestClose):
 * backdrop tap and the Android hardware back button are both wired to call
 * `onClose` directly here, not through the library's animate-then-callback
 * onDismiss. The one genuinely NEW dismissal path — swiping the sheet down —
 * has no old synchronous contract to preserve (it did not exist before), so
 * it fires `onClose` via the library's onDismiss, after the close animation,
 * which is the normal/expected timing for a gesture dismiss.
 *
 * `dismissingFromPropRef` exists purely to stop that same onDismiss firing a
 * SECOND time when `visible` flips to false because the consumer already
 * called `onClose` themselves (the overwhelming majority of closes: a
 * "Done"/"Keep"/"Got it" button inside the sheet body calls the consumer's
 * own onClose directly, this component never sees that call, it only sees
 * `visible` become false afterwards and animates the panel out).
 *
 * D36c (TalkBack sheet isolation, 2026-07-10): the limitation noted above
 * (@gorhom/bottom-sheet's portal render skips Android's automatic
 * background-window isolation a raw RN Modal gives for free) is now fixed
 * app-wide. This component reports its own visible/mounted state to the
 * shared module-level open-sheet counter in `../lib/sheetA11yIsolation`;
 * RootNavigator wraps the app's screen container with that counter (via
 * `useAnySheetOpen`) and hides it from TalkBack/VoiceOver while any sheet is
 * open, restoring it the moment the count returns to zero. See
 * sheetA11yIsolation.js's header for the full design (why a module-level
 * counter, why not a boolean, why the wrapper never hides the sheet itself).
 */

import { useCallback, useEffect, useMemo, useRef, useState, createContext } from 'react';

// Any TextField rendered inside a sheet must use gorhom's own
// BottomSheetTextInput (library requirement): a plain TextInput inside a
// dynamically-sized sheet fights the keyboard for focus on Android and the
// keyboard dismisses after every keystroke (founder-reported, 2026-07-10).
// TextField consumes this context to pick the right input primitive.
export const InsideBottomSheetContext = createContext(false);
import { BackHandler, Keyboard, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  BottomSheetModal, BottomSheetView, BottomSheetScrollView, BottomSheetBackdrop, BottomSheetHandle,
} from '@gorhom/bottom-sheet';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// The house input, for its `State` (which field is being typed in).
import TextInput from './TextInput';
import useAppStore from '../store/useAppStore';
import { incrementOpenSheets, decrementOpenSheets } from '../lib/sheetA11yIsolation';
import { colors, spacing, radius, motion, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { useBodySide } from './Page';

// Zero-duration spring config: the library accepts a WithSpringConfig or
// WithTimingConfig for every internal animation (mount, snap, forceClose).
// A near-zero duration collapses them all to instant, matching the old
// component's reduce-motion branch (synchronous mount/unmount, no tween).
const REDUCE_MOTION_CONFIG = { duration: 0 };
// The phone's own "remove animations" setting. Read through a guard because the unit tests' stand-ins lack the hook.
const useSystemReducedMotion = typeof useReducedMotion === 'function' ? useReducedMotion : () => false;

// The library's own INITIAL modal status (BottomSheetModal/constants.ts,
// @gorhom/bottom-sheet 5.2.x), read through the ref's `status`: "the library
// has not started this sheet" (before its first frame, or after it unmounted
// and reset). A ref without `status` (the unit test mocks) reads as undefined
// and matches nothing.
const MODAL_STATUS_INITIAL = 0;

// How long after a reported close the sheet waits for the consumer to act on it
// before putting the sheet back (see handleDismiss).
const CLOSE_GRACE_MS = 120;

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
function noteOpenPosition(ref, position) {
  if (isNum(position) && (ref.current == null || position > ref.current)) ref.current = position;
}

/**
 * A sheet that has never been opened draws nothing and runs nothing. A closed one still cost its whole set of hooks,
 * animated values and library modal on every draw of the screen holding it, and the logger holds about twenty: that
 * work, measured on the emulator on 26 Dec 2026, was a good part of the seconds between Start and today's weights.
 * Once opened it stays mounted, so closing, reopening and their races behave as they always have.
 */
export default function BottomSheet(props) {
  const openedRef = useRef(false);
  if (props.visible) openedRef.current = true;
  return openedRef.current ? <OpenedBottomSheet {...props} /> : null;
}

function OpenedBottomSheet({
  visible,
  onClose,
  children,
  // Set false to hide the grab handle (e.g. a menu that fills to the edge).
  showHandle = true,
  // Lift the panel above the keyboard for sheets with text inputs.
  keyboardAvoiding = false,
  // Long sheets opt into an internal scroll area instead of overflowing.
  scroll = false,
  // Extra style merged onto the sheet panel background.
  sheetStyle,
  contentContainerStyle,
  // A pinned footer (large-text audit L-010): drawn under the scroll area, always on screen, so a sheet's main action
  // never sits below the fold at 200% text. Only with `scroll`; the scroll area keeps the footer's measured height free
  // at its foot and the footer is drawn over that space.
  footer,
  accessibilityLabel,
}) {
  const [footerHeight, setFooterHeight] = useState(0);
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  // The body's side gutter is the page token with the redesign on (the approved sheet pads 24), so the header a
  // sheet bleeds to this gutter and the rows under it share one edge (LOC-975, D12).
  const gutter = useBodySide();
  const appReduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const systemReduceMotion = useSystemReducedMotion();
  const reduceMotion = appReduceMotion || systemReduceMotion;
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const modalRef = useRef(null);

  // Same cap the old component used: min 360, else 92% of window height, so
  // a long sheet never runs edge-to-edge off the top of the screen.
  const maxDynamicContentSize = Math.max(360, Math.round((Number(windowHeight) || 760) * 0.92));
  // The library sizes the sheet from the length of the content, up to that cap. The body is the same height less the
  // handle: any shorter, and a long sheet cut its last lines above a blank strip.
  const numericScrollMaxHeight = Math.max(280, maxDynamicContentSize - spacing.xl);
  const bottomPadding = Math.max(spacing.xxl + spacing.md, insets.bottom + spacing.lg);

  // A footer sits at the foot of the sheet, which is where the keyboard comes up: the library lifts the sheet only as
  // far as the status bar, so a tall sheet's action went behind the keyboard. While it is up, the body is kept short
  // enough for the whole sheet, footer included, to fit above it.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const hasFooter = Boolean(footer);
  useEffect(() => {
    if (!hasFooter || !visible) return undefined;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e?.endCoordinates?.height ?? 0));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => { shown.remove(); hidden.remove(); setKeyboardHeight(0); };
  }, [hasFooter, visible]);
  const footerBodyMaxHeight = !hasFooter ? numericScrollMaxHeight : keyboardHeight > 0
    // spacing.xxl + spacing.md stands for the handle above the body.
    ? Math.max(160, Math.min(numericScrollMaxHeight, windowHeight - keyboardHeight - insets.top - spacing.xxl - spacing.md))
    : maxDynamicContentSize - spacing.xl;
  // The shorter body can leave the field being typed in below the fold (a note near the foot of a long sheet), so it
  // is brought up to sit just above the footer. Nothing moves when the field is already above that line.
  const bodyRef = useRef(null);
  useEffect(() => {
    if (!keyboardHeight) return undefined;
    const timer = setTimeout(() => {
      const field = TextInput.State?.currentlyFocusedInput?.();
      const content = bodyRef.current?.getInnerViewRef?.();
      if (!field?.measureLayout || !content) return;
      field.measureLayout(content, (x, y, width, height) => {
        const target = y + height + spacing.md - (footerBodyMaxHeight - footerHeight);
        if (target > 0) bodyRef.current?.scrollTo?.({ y: target, animated: false });
      }, () => {});
    }, CLOSE_GRACE_MS);
    return () => clearTimeout(timer);
  }, [keyboardHeight, footerBodyMaxHeight, footerHeight]);

  // Tracks the PREVIOUS `visible` value so present()/dismiss() are only
  // called on a genuine transition, never redundantly on first mount when
  // visible starts false (see the file header for why this matters — a
  // stale suppression flag would otherwise swallow a real later dismiss).
  const prevVisibleRef = useRef(visible);
  // Set just before this component itself calls dismiss() in reaction to
  // `visible` becoming false, so the resulting onDismiss knows the consumer
  // already knows the sheet is closing (see file header).
  // "The close in flight is one the consumer already knows about." Set when
  // this component dismisses because `visible` went false, and when a user
  // close (swipe, backdrop) is announced to the consumer the moment it starts
  // (handleAnimate). The onDismiss that ends that close then must not report
  // it a second time (and, if the consumer has reopened meanwhile, must put
  // the sheet back). It is NOT cleared by anything the library reports when
  // a close is cancelled by a reopen: the library says nothing then (no
  // onDismiss, and no onAnimate or onChange either, because the sheet's
  // index never changed). So a flag left over from a cancelled close is
  // normal, and every NEW close re-decides it in handleAnimate rather than
  // trusting it; otherwise it would swallow the next genuine close and
  // leave the consumer's `visible` true with nothing on screen, so the next
  // press of its button changes nothing (the dead "..." menu).
  const dismissingFromPropRef = useRef(false);
  // Whether THIS component believes the modal is currently presented (set on
  // present(), cleared when the library reports onDismiss). R2-16 (founder
  // device walk, build 2698): after a GESTURE dismiss the library has already
  // unmounted the modal and told us via onDismiss -> onClose; when the
  // consumer then flips `visible` false, the old code called dismiss() AGAIN
  // on the unmounted modal. gorhom v5's dismiss() falls through in that state
  // and strands its internal status at DISMISSING with no animation left to
  // resolve it - the NEXT present() mounts into that poisoned status and the
  // sheet jams a sliver above the bottom edge, then never opens again. Gate
  // the prop-driven dismiss() on actually being presented.
  const presentedRef = useRef(false);
  // Latest `visible` for callbacks the library may invoke with a stale
  // closure (onChange below).
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  // This presentation's close has already been reported to the consumer's
  // onClose (backdrop tap, hardware back, or the first moment of a swipe), so
  // the next report of the same close is dropped. Reset when it is opened.
  const closeReportedRef = useRef(false);
  const recheckTimerRef = useRef(null);
  // The lowest on-screen position (largest y) any open snap or keyboard-raised position of this presentation has
  // reached, from onAnimate and onChange; null until one is seen. A real close always moves below it.
  const lowestOpenRef = useRef(null);

  useEffect(() => {
    const was = prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (visible) {
      presentedRef.current = true;
      closeReportedRef.current = false;
      lowestOpenRef.current = null;
      modalRef.current?.present();
    } else if (was && presentedRef.current) {
      // The library has not started the sheet (present() is deferred a frame
      // and the sheet lays out before it animates in): there is nothing to
      // dismiss, and dismiss() here would strand its status at DISMISSING
      // with no animation to resolve it, so the sheet never renders again.
      // The sheet's first animation or settle reports back through
      // handleAnimate / handleChange, which close it then.
      if (modalRef.current?.status?.current === MODAL_STATUS_INITIAL) return;
      dismissingFromPropRef.current = true;
      modalRef.current?.dismiss();
    }
  }, [visible]);

  // D36c (TalkBack sheet isolation): mirrors this sheet's real open/closed
  // state into the shared module-level counter (../lib/sheetA11yIsolation),
  // kept as its OWN effect, independent from the present()/dismiss() sync
  // above, so a future change to either can never affect the other's
  // correctness. `countedRef` tracks whether THIS instance currently holds
  // an increment, so a fast reopen (visible true -> false -> true) can never
  // double-count, and the cleanup effect below can never leak a stale
  // increment on unmount-while-open.
  const countedRef = useRef(false);
  useEffect(() => {
    if (visible && !countedRef.current) {
      countedRef.current = true;
      incrementOpenSheets();
    } else if (!visible && countedRef.current) {
      countedRef.current = false;
      decrementOpenSheets();
    }
  }, [visible]);

  // Unmount-while-open: a plain cleanup-only effect (empty deps) so this
  // runs exactly once, on unmount, and reads `countedRef`'s value AT that
  // moment rather than depending on `visible` (which the effect above
  // already reacts to for every other transition).
  useEffect(() => () => {
    if (recheckTimerRef.current) clearTimeout(recheckTimerRef.current);
    if (countedRef.current) {
      countedRef.current = false;
      decrementOpenSheets();
    }
  }, []);

  // The ONE path where the library, not the consumer, is first to know the
  // sheet closed: the user dragged it down. Every other close reaches here
  // with dismissingFromPropRef already set (see above) and is a no-op.
  //
  // Reopen-after-fast-close bug (founder device report): on a real device
  // dismiss() drives an animated close that finishes some time AFTER this
  // function returns, not synchronously (only the reduce-motion/test-mock
  // path is instant). If the consumer flips `visible` back to true before
  // that animation settles -- e.g. tap "Dietary needs" to close, then tap
  // it again to reopen, both well within the close animation's duration --
  // the effect above already called present() for the reopen, but the
  // ORIGINAL dismiss's animation is still in flight underneath it. When
  // that stale animation finally completes, the library calls this same
  // onDismiss and unconditionally unmounts, silently stomping the sheet
  // that was just reopened: the sheet then looks like it refuses to open
  // again, with no error and no further onClose firing (the current
  // `visible` is already true, so there is nothing left to flip it back).
  // Re-presenting here when that happens (`visible` is true again by the
  // time this stale dismiss resolves) closes that race without touching
  // the synchronous-close contract every other call site already relies on.
  const handleDismiss = useCallback(() => {
    presentedRef.current = false;
    if (dismissingFromPropRef.current) {
      dismissingFromPropRef.current = false;
      // R2-15b (founder repro, build 2698: pick an intent -> the sheet
      // closes -> it RE-APPEARS over the live workout a couple of seconds
      // later). This reopen guard exists for the genuine fast-close-reopen
      // race (see bottomsheetReopenRace.test.js), but the library delivers
      // onDismiss when the close ANIMATION finishes - on a busy JS thread
      // (a workout screen mounting) that is seconds after the close, and
      // this callback can arrive as a STALE closure whose `visible` still
      // reads true. Reading through the ref pierces the stale closure: the
      // sheet only re-presents if the consumer WANTS it open right now.
      if (visibleRef.current) {
        if (closeReportedRef.current) {
          // The consumer was told this close (swipe, backdrop, back) and its
          // `visible` has not changed yet: either its state update has not
          // rendered (reduce motion ends the animation before it does) or it
          // is deferring or refusing the close. Re-presenting at once would
          // flash the sheet back for the first, so give it a moment; if it
          // still wants the sheet open then, the sheet comes back (its state
          // is the truth, and a refused close must not leave it open in
          // state and gone on screen, where its button does nothing).
          if (recheckTimerRef.current) clearTimeout(recheckTimerRef.current);
          recheckTimerRef.current = setTimeout(() => {
            recheckTimerRef.current = null;
            if (visibleRef.current && !presentedRef.current) {
              presentedRef.current = true;
              lowestOpenRef.current = null;
              modalRef.current?.present();
            }
          }, CLOSE_GRACE_MS);
        } else {
          presentedRef.current = true;
          lowestOpenRef.current = null;
          modalRef.current?.present();
        }
      }
      return;
    }
    onClose?.();
  }, [onClose]);

  // R2-15 (founder device walk, build 2698: the pre-workout intent sheet
  // re-appeared OVER the live session and would not respond to taps): a
  // dismiss() fired while the mount/present animation is still running can
  // LOSE that race - the mount spring supersedes the forceClose and the
  // sheet settles fully open while the consumer's `visible` is already
  // false. Taps inside it then no-op (the consumer's state is already
  // closed, so its onClose flips nothing) and only the pan gesture works.
  // onChange fires whenever the sheet settles at an index: settling OPEN
  // while the consumer wants it CLOSED means exactly that lost race, so
  // re-assert the consumer's state and dismiss again.
  const handleChange = useCallback((index, position) => {
    if (index >= 0) noteOpenPosition(lowestOpenRef, position);
    if (index >= 0 && !visibleRef.current && presentedRef.current) {
      dismissingFromPropRef.current = true;
      modalRef.current?.dismiss();
    }
  }, []);

  // A close that starts without this component asking for it: the user
  // dragged the sheet down, or the backdrop's own close() ran. Tell the
  // consumer NOW, not when the animation ends (the library reports onDismiss
  // after it, and on a busy JS thread that is seconds later): until then its
  // `visible` is still true and a press on the button that opens the sheet
  // changes nothing. The onDismiss that follows is then the second report
  // of the same close and must not call onClose again.
  const handleAnimate = useCallback((fromIndex, toIndex, fromPosition, toPosition) => {
    if (toIndex >= 0) {
      noteOpenPosition(lowestOpenRef, toPosition);
      // Opening for a consumer that has already closed (its dismiss arrived
      // before the sheet had started): close it again now rather than wait
      // for it to settle open.
      if (!visibleRef.current && presentedRef.current && !dismissingFromPropRef.current) {
        dismissingFromPropRef.current = true;
        modalRef.current?.dismiss();
      }
      return;
    }
    // The library reports -1 for any target that is not a snap point, which is a close but is also what a
    // keyboard move can look like, and a false close would shut every sheet with a text field. A real close
    // only ever moves DOWN to the closed position, the largest there is, so it must be below where it started and
    // below every open position seen. A miss falls back to onDismiss reporting the close. Callers that pass no
    // positions (the unit-test mocks) skip both checks.
    if (isNum(fromPosition) && isNum(toPosition) && !(toPosition > fromPosition)) return;
    if (isNum(toPosition) && lowestOpenRef.current != null && !(toPosition > lowestOpenRef.current)) return;
    // A new close. If the consumer still has the sheet open this one is the
    // user's (or the stack's), not ours: report it, and take the flag for it
    // whatever a cancelled earlier close left behind.
    dismissingFromPropRef.current = true;
    if (visibleRef.current && !closeReportedRef.current) {
      closeReportedRef.current = true;
      Keyboard.dismiss();
      onClose?.();
    }
  }, [onClose]);

  // Backdrop tap: call onClose directly, synchronously, the same instant as
  // the old Pressable's onPress — never wait for the library's own close
  // animation to complete first (that would delay any consumer side effect,
  // e.g. PostLapseSheet's one-time markLapseSheetShown, until after the
  // panel finishes sliding away).
  const handleBackdropPress = useCallback(() => {
    closeReportedRef.current = true;
    Keyboard.dismiss();
    onClose?.();
  }, [onClose]);

  const renderBackdrop = useCallback((props) => (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={1}
      pressBehavior="close"
      onPress={handleBackdropPress}
      accessibilityLabel="Close"
      style={[StyleSheet.absoluteFillObject, { backgroundColor: t.colors.scrim }]}
    />
  ), [handleBackdropPress, t.colors.scrim]);

  // Android hardware back button: the old RN `Modal`'s onRequestClose hooked
  // into this automatically. BottomSheetModal is a JS portal, not a native
  // Modal, so it has no such hook — wire it explicitly, same synchronous
  // onClose-before-animation timing as the backdrop above.
  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeReportedRef.current = true;
      Keyboard.dismiss();
      onClose?.();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const animationConfigs = useMemo(
    () => (reduceMotion ? REDUCE_MOTION_CONFIG : motion.springs.settle),
    [reduceMotion],
  );

  // The handle's own container carries the top gap when it's shown (see
  // `styles.handleWrap`, applied via `handleStyle` below). When the handle is
  // hidden that container still renders (just empty — see NoHandle's own
  // comment) but drops its style along with the drawn bar, so the content
  // needs its OWN top gap here to avoid content sitting flush under the
  // sheet's rounded top edge.
  const topPadding = showHandle ? 0 : spacing.sm;

  const Body = scroll ? BottomSheetScrollView : BottomSheetView;
  const bodyProps = scroll
    ? {
      style: [styles.scroll, { maxHeight: footerBodyMaxHeight }],
      contentContainerStyle: [
        styles.scrollContent,
        // With a footer the room for it is part of the scrolled content, so the one height the library takes from
        // this scroll view (it sizes the sheet from it, whatever the view around it measured) includes the footer.
        // Sized without it, the footer sat below the bottom of the screen.
        { paddingHorizontal: gutter, paddingTop: topPadding, paddingBottom: footer ? footerHeight + spacing.md : bottomPadding },
        contentContainerStyle,
      ],
      showsVerticalScrollIndicator: true,
      nestedScrollEnabled: true,
      keyboardShouldPersistTaps: 'handled',
    }
    : {
      // Capped like the sheet itself (less its handle), so a list inside the body shrinks and scrolls instead of
      // running off the bottom of the screen.
      style: [styles.body, { maxHeight: maxDynamicContentSize - spacing.xl, paddingHorizontal: gutter, paddingTop: topPadding, paddingBottom: bottomPadding }, contentContainerStyle],
    };

  return (
    <BottomSheetModal
      ref={modalRef}
      enableDynamicSizing
      maxDynamicContentSize={maxDynamicContentSize}
      enablePanDownToClose
      // Reduced motion is the zero-length config above, and the library is told never to apply the phone's setting
      // itself: left to it (or with the mount not animated) a sheet opens without ever reporting that it did, so the
      // close asked for by `visible` was skipped or lost and the sheet stayed on screen over the next one (Finish
      // workout with animations off, seen on the emulator 2026-12-24).
      animateOnMount
      overrideReduceMotion="never"
      animationConfigs={animationConfigs}
      onDismiss={handleDismiss}
      onChange={handleChange}
      onAnimate={handleAnimate}
      backdropComponent={renderBackdrop}
      backgroundComponent={QuietBackground}
      handleComponent={showHandle ? QuietHandle : NoHandle}
      handleIndicatorStyle={[styles.handleIndicator, live.handleIndicator]}
      handleStyle={styles.handleWrap}
      backgroundStyle={[styles.sheetBackground, live.sheetBackground, sheetStyle]}
      keyboardBehavior={keyboardAvoiding ? 'interactive' : 'extend'}
      // When the keyboard goes (Android Back closes it before it closes the sheet) the sheet returns to where it
      // opened. The library's default leaves it raised, with a blank panel under its last row.
      keyboardBlurBehavior={keyboardAvoiding ? 'restore' : 'none'}
      // Always 'adjustPan', which here means "the library lifts the sheet itself", the path an iPhone takes.
      // 'adjustResize' tells the library that Android shrinks the window for the keyboard and so it does nothing;
      // the app draws edge to edge (Android 15 enforces it, and KeyboardProvider at the app root opts in below
      // that), so the window never shrinks and the sheet stayed where it was with the keyboard over its fields
      // and its button (seen on the emulator pass, 2026-12-23, on "Create your account").
      android_keyboardInputMode="adjustPan"
      // A sheet lifted by the keyboard stops under the status bar, never behind the clock.
      topInset={insets.top}
      // The library makes the sheet and its grab bar "adjustable" controls by default, so a screen reader stopped on
      // "Bottom Sheet, slider" and "Bottom sheet handle, slider" before reaching anything in the sheet. Neither is one.
      accessible={false}
      accessibilityRole="none"
      accessibilityLabel={accessibilityLabel ?? null}
    >
      {scroll && footer ? (
        // A plain View: the library's BottomSheetView registers itself as what the sheet scrolls, over the scroll view
        // inside it, so a long body could not be scrolled by touch at all (seen on the emulator, 2026-12-24).
        <View>
          <Body ref={bodyRef} {...bodyProps}>
            <InsideBottomSheetContext.Provider value>
              {children}
            </InsideBottomSheetContext.Provider>
          </Body>
          <View
            testID="sheet-footer"
            onLayout={(e) => setFooterHeight(Math.round(e.nativeEvent.layout.height))}
            style={[styles.footer, {
              paddingLeft: gutter,
              paddingRight: gutter,
              paddingBottom: bottomPadding,
              paddingTop: spacing.sm,
              // Opaque: the body scrolls underneath it.
              backgroundColor: StyleSheet.flatten([live.sheetBackground, sheetStyle])?.backgroundColor,
            }]}
          >
            <InsideBottomSheetContext.Provider value>
              {footer}
            </InsideBottomSheetContext.Provider>
          </View>
        </View>
      ) : (
        <Body {...bodyProps}>
          <InsideBottomSheetContext.Provider value>
            {children}
          </InsideBottomSheetContext.Provider>
        </Body>
      )}
    </BottomSheetModal>
  );
}

// A stable no-op so `showHandle={false}` hides the grab bar without handing
// the library a new function identity (and therefore a remount) every render.
// The library still renders the handle's layout container around whatever
// this returns (null, here), which is why `topPadding` above compensates on
// the content side rather than relying on `handleStyle` in this branch.
function NoHandle() { return null; }

// The panel's surface is paint only. The library's own marks itself an adjustable control called "Bottom Sheet".
function QuietBackground({ style, pointerEvents }) {
  return <View pointerEvents={pointerEvents} style={style} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden />;
}

// The drawn grab bar only: dragging it is not something a screen reader user does (Close is the backdrop and Back).
function QuietHandle(props) {
  return (
    <BottomSheetHandle
      {...props}
      accessible={false}
      accessibilityRole="none"
      accessibilityLabel={null}
      accessibilityHint={null}
    />
  );
}

const styles = StyleSheet.create({
  sheetBackground: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  handleWrap: {
    paddingTop: spacing.sm,
  },
  handleIndicator: {
    width: 36,
    height: 4,
    borderRadius: radius.hair,
    backgroundColor: colors.border,
  },
  // The side gutter is `useBodySide()`, applied inline where these are used (LOC-975, D12).
  body: {
    gap: spacing.md,
  },
  // Do not use flex: 1 here (see the pre-D24 note this replaces): the sheet
  // panel is content-sized, a flex child can collapse to a tiny strip on
  // Android. numericScrollMaxHeight gives long sheets a stable viewport.
  scroll: { alignSelf: 'stretch', flexShrink: 1 },
  scrollContent: {
    gap: spacing.md,
  },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles -- the
// component calls `const t = useTheme(); const live = buildLiveStyles(t);`
// and appends `live.KEY` after `styles.KEY` in each style array. Only
// mirrors the colour-bearing sub-properties of the matching frozen style,
// at identical rest values; handleWrap/body/scroll/scrollContent have no
// colour tokens at all, so there is nothing to unfreeze for them.
function buildLiveStyles(t) {
  if (t.redesign) {
    // LOC-742 Step 2 (kit Sheet): white paper, an 18 radius, no outline, and a
    // quiet grab bar; the scrim is the design's ink at a third.
    return {
      sheetBackground: {
        backgroundColor: t.colors.background,
        borderTopLeftRadius: redesignTokens.round.sheet,
        borderTopRightRadius: redesignTokens.round.sheet,
        borderTopWidth: 0,
        borderColor: 'transparent',
      },
      handleIndicator: { backgroundColor: redesignTokens.color.outlineQuiet },
    };
  }
  return {
    sheetBackground: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    handleIndicator: { backgroundColor: t.colors.border },
  };
}
