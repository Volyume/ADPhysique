import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, StyleSheet, Pressable, Modal, AccessibilityInfo, findNodeHandle,
} from 'react-native';
import Text from './Text';
import Icon from './Icon';
import useAppStore from '../store/useAppStore';
import { colors, spacing, radius, type, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';
import { reportHelpOpened } from '../lib/telemetry/helpTopic';
import Press from './Press';

export default function InfoTooltip({ text, topic }) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const [visible, setVisible] = useState(false);
  // AX-01 (launch accessibility audit, 2026-07-12): refs for screen-reader
  // focus management. triggerRef holds the small info glyph so focus can
  // return to it on close; contentRef holds the explanation text so focus
  // moves INTO the dialog (and reads the explanation) on open.
  const triggerRef = useRef(null);
  const contentRef = useRef(null);

  // Best-effort SR focus move; guarded because findNodeHandle returns null
  // off a native host (e.g. under react-test-renderer) and both platforms
  // may no-op if a gesture already owns focus.
  const focusNode = useCallback((ref) => {
    try {
      const node = findNodeHandle(ref.current);
      if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
    } catch (_) { /* best-effort, never throw into render */ }
  }, []);

  const close = useCallback(() => {
    setVisible(false);
    // Restore focus to the trigger once the modal has torn down, so a screen
    // reader lands back where the user was instead of the top of the screen.
    setTimeout(() => focusNode(triggerRef), 50);
  }, [focusNode]);

  // On open, once the modal has mounted, pull screen-reader focus into the
  // dialog so the explanation is read rather than left behind the backdrop.
  useEffect(() => {
    if (!visible) return undefined;
    const id = setTimeout(() => focusNode(contentRef), 50);
    return () => clearTimeout(id);
  }, [visible, focusNode]);

  return (
    <>
      <Press
        ref={triggerRef}
        label="More information"
        onPress={() => { setVisible(true); reportHelpOpened(text, topic); }}
        // U-F-2/U-F-5 (M1): reach the ≥44px WCAG/iOS target via hitSlop so the
        // touch region grows invisibly (no layout reflow) around the small glyph.
        // LOC-861 (F-410, F-325): the glyph is drawn at the inline icon role and the touch area is
        // the 48 dp minimum: `Press` works the slop out from the drawn size, so the layout beside
        // each of the 41 call sites does not change. `size` is kept as a prop for those call
        // sites; it no longer changes the drawn glyph (one role size).
        visual={redesignTokens.iconRole.inline}
        style={styles.trigger}
      >
        <Icon name="information-circle-outline" role="inline" color={t.colors.textMuted} />
      </Press>
      <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={close}>
        {/* AX-01: the backdrop and the dialog are SIBLINGS inside this plain
            (non-accessible) layout container, never parent/child. An accessible
            parent wrapping the card would group/suppress its descendants on
            iOS VoiceOver, exposing only a single "Close, button" node and
            hiding the explanation. Keeping them siblings, plus
            accessibilityViewIsModal on the dialog, leaves the explanation and
            the Close control as independently reachable nodes. Mirrors the
            proven AppAlert.js semantics. */}
        <View style={styles.overlay}>
          <Pressable
            style={[styles.backdrop, live.backdrop]}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close explanation"
          />
          <View style={[styles.box, live.box]} accessibilityViewIsModal>
            <Press
              label="Close"
              onPress={close}
              style={styles.close}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" role="control" color={t.colors.textMuted} />
            </Press>
            <Text ref={contentRef} style={[styles.text, live.text]}>{text}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { justifyContent: 'center', alignItems: 'center' },
  // Non-interactive layout container: centres the dialog and hosts the
  // backdrop + dialog as siblings. Carries no scrim tint or accessibility
  // props itself (the backdrop below owns the tint and the dismiss control),
  // so it never becomes a grouping accessibility node.
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  // Full-screen dismiss control, a sibling BEHIND the dialog (earlier in the
  // tree = rendered under it). Tapping anywhere outside the card dismisses,
  // exactly as before; tapping the card itself is a no-op (the card is not a
  // responder and does not fall through to this backdrop).
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.scrim,
  },
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: 320,
  },
  // Real, visible 44x44 Close control inside the dialog (in addition to the
  // backdrop tap). Negative margins pull it into the card's top-right corner
  // so it hugs the corner without enlarging the card, while the touch target
  // stays a full 44x44 (plus hitSlop).
  close: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    marginTop: -spacing.sm,
    marginRight: -spacing.sm,
    marginBottom: spacing.xs,
  },
  text: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    backdrop: { backgroundColor: t.colors.scrim },
    box: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    text: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
