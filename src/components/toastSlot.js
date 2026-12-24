// Toast slot (LOC-1016, L1)
//
// The toast host is one absolute layer at the app root, pinned a fixed offset
// above the bottom of the window (Toast.js). That offset assumes the tab bar is
// the only thing at the bottom. A screen with its own docked bottom controls
// (the logger's rest bar and number bar, the workout summary's Done footer) is
// drawn under that layer, so a toast landed on top of the controls the person
// was about to press: the personal-best toast cut the rest countdown in half at
// 2.0x text and hid -15 s / +15 s / Skip at 412 wide.
//
// A screen with docked controls draws a <ToastSlot /> directly above them, and
// the toast is drawn there instead of in the root layer. The slot is laid out
// by the layout engine against the controls it sits on, so the toast's lower
// edge is the controls' upper edge at every text size and on every phone, with
// no measured height and no offset to keep in step. While the screen is not
// focused (it stays mounted under a pushed one) its slot is out of the way and
// the root layer draws the toast, as before.
//
//   <ToastSlot />            in the flow: put it as the LAST child of a plain
//                            flex column that holds the screen's scroll area (the
//                            scroll area is flex: 1) and sits directly above the
//                            docked controls. The slot takes the toast's own
//                            height out of the scroll area while the toast shows,
//                            so the toast never lies over a control that was in
//                            view (LOC-1083, M1: it used to overlay the foot of
//                            the scroll area and covered "Next exercise"; padding
//                            the content only let the button be scrolled out from
//                            under it, never seen beside it).
//   <ToastSlot inline />     in the flow of a column that is itself pinned to
//                            the bottom (the barcode scanner's links), above the
//                            controls that follow it.
//   navigation               the screen's navigation prop, for the focus rule.

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../styles/theme';

// null outside a ToastProvider: a slot then draws nothing.
export const ToastSlotContext = createContext(null);

// A bar that sits above the tab bar (the "return to workout" bar) says how tall
// it is, so the root layer's toast is drawn above it rather than over it.
export function useToastClearance(height) {
  const clearBottom = useContext(ToastSlotContext)?.clearBottom;
  useEffect(() => {
    if (!clearBottom || !height) return undefined;
    return clearBottom(height);
  }, [clearBottom, height]);
}

export function ToastSlot({ inline = false, navigation = null }) {
  const slot = useContext(ToastSlotContext);
  const owner = useRef({}).current;
  const [focused, setFocused] = useState(() => {
    try { return navigation?.isFocused ? !!navigation.isFocused() : true; } catch (_) { return true; }
  });

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') return undefined;
    const subs = [
      navigation.addListener('focus', () => setFocused(true)),
      navigation.addListener('blur', () => setFocused(false)),
    ];
    return () => subs.forEach((unsub) => { try { unsub?.(); } catch (_) { /* best-effort */ } });
  }, [navigation]);

  const attach = slot?.attach;
  useEffect(() => {
    if (!attach || !focused) return undefined;
    return attach(owner);
  }, [attach, owner, focused]);

  if (!slot || !focused || !slot.element) return null;
  return (
    <View pointerEvents="box-none" style={inline ? styles.inline : styles.flow} testID="toast-slot">
      {slot.element}
    </View>
  );
}

const styles = StyleSheet.create({
  flow: { alignSelf: 'stretch' },
  inline: { alignSelf: 'stretch', paddingBottom: spacing.sm },
});
