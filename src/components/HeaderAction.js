/**
 * HeaderAction: a small generic pressable pill for a ScreenHeader's
 * `right` slot -- a glyph plus a captionStrong label, on `surface2` with
 * a hairline border, minHeight 44 (the platform touch-target floor).
 *
 * Founder order 2026-09-22/23: the Nutrition tab's "Trends" door moves
 * out of the day-tools chip row (which read as "ugly pills... only to
 * one side") and into the header's right slot as a labelled action, so
 * it reads as header chrome, not another feature competing with the log
 * underneath. Modelled on the layout of
 * `components/community/CommunityHeaderAction.js` (box sizing, radius,
 * label type), but generic: no Community badge/dot state, just an icon,
 * a label and an onPress the caller supplies. CommunityHeaderAction
 * itself is untouched.
 *
 * `ink` (D230 R2, optional): the glyph takes the `textSecondary` ink instead
 * of amber, for a screen whose one amber belongs to another action (the
 * Nutrition tab's scan button). Absent, the action is unchanged.
 */
import { Pressable, StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';

// LOC-861 (F-160): the full 48 dp target (it was 44), and under the redesign a
// rounded rectangle like every other button, not a pill (F-323).
const MIN_HEIGHT = touchTarget.minimum;
const GLYPH = 18;

// Design audit r8 P2 (ruling: header actions are plain, icon and word, no boxed outline, the same on every screen): the box
// is gone for good, in dark and light; the 48 dp touch target stays. `plain` is still accepted by callers and is now the only look.
// eslint-disable-next-line no-unused-vars
export default function HeaderAction({ icon, label, onPress, accessibilityLabel, ink = false, plain = true, disabled = false, accessibilityHint, flushEnd = false }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={spacing.md}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={disabled ? { disabled: true } : undefined}
      style={[styles.box, flushEnd && styles.flushEnd, disabled && styles.dimmed]}
    >
      <Ionicons name={icon} size={GLYPH} color={ink ? t.colors.textSecondary : t.colors.primary} />
      <Text style={[styles.label, { color: t.colors.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Design round 3 (2026-12-20, X-020): the one disabled treatment app-wide (half opacity), for a header "Save" that is not available yet.
  dimmed: { opacity: 0.5 },
  box: {
    minHeight: MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  // flushEnd: the action ends the header row, so its own side padding is taken back and the last glyph sits on the content
  // edge like a section heading's link. The touch box is unchanged.
  flushEnd: { marginRight: -spacing.xs },
  label: {
    ...type.label,
  },
});
