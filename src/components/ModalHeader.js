import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, hitSlop } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';

function CloseButton({ onClose, style, iconColor }) {
  return (
    <TouchableOpacity
      style={style}
      onPress={onClose}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel="Close"
    >
      <Ionicons name="close" size={24} color={iconColor} />
    </TouchableOpacity>
  );
}

export default function ModalHeader({ title, onClose, closePosition = 'right', rightAccessory = null }) {
  // CP-10 stage 1: live theme instead of the static colors/type imports —
  // one of the three sanctioned screen chrome shapes (docs/rules/
  // styling.md), so this covers modal chrome for every screen at once.
  const t = useTheme();
  // LOC-742 Step 11 (S2): the redesign never shrinks a button label, so a text
  // action in the slot ("Save") at the largest text size is wider than the
  // fixed 48 dp slot and ran past the page edge. With the flag on the slot is a
  // floor, not a width; the icon slots keep their 48 dp.
  const sideStyle = t.redesign ? [styles.side, styles.sideGrows] : styles.side;
  const closeButton = <CloseButton onClose={onClose} style={styles.side} iconColor={t.colors.textPrimary} />;
  const rightSlot = rightAccessory ? <View style={sideStyle}>{rightAccessory}</View> : <View style={styles.side} />;

  return (
    <View style={[styles.header, { borderBottomColor: t.colors.borderSubtle }]}>
      {closePosition === 'left' ? closeButton : <View style={styles.side} />}
      <Text style={[styles.title, { ...t.type.title, color: t.colors.textPrimary }]} numberOfLines={2}>
        {title}
      </Text>
      {closePosition === 'left' ? rightSlot : closeButton}
    </View>
  );
}

// Layout-only (theme-invariant): border colour / text colour / type role now
// come from the live theme per-render above (CP-10 stage 1) so ModalHeader
// follows a theme flip with no restart.
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: {
    width: touchTarget.minimum,
    minHeight: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Flag on only: the slot grows to its content, 48 dp minimum.
  sideGrows: { width: undefined, minWidth: touchTarget.minimum },
  title: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.sm,
  },
});
