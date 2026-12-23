import { View, StyleSheet } from 'react-native';
import Press from './Press';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, radius } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';
import { themedStyles } from '../hooks/useThemedStyles';

export default function ConsentCheckboxRow({
  checked,
  onPress,
  label,
  accessibilityLabel = label,
  disabled = false,
  variant = 'inline',
  size = 'sm',
  style,
  labelStyle,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  // Consent surface: style-token change only, no copy/logic touched.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  // Round 4 (Q-004, 2026-12-20): the box grows with the text (cap 1.5); the whole row stays the 48 dp press target.
  const glyph = useGlyphScale();
  const compact = size === 'sm';

  // Kit tick row (kit pass 2, finding 5): the box, then the label beside it, the whole row one 48 dp press. The row is
  // the kit's Press with a fixed row style, so the box and its words always sit side by side.
  return (
    <Press
      label={accessibilityLabel}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked, disabled }}
      style={[
        styles.row,
        variant === 'card' && styles.card,
        compact ? styles.rowSm : styles.rowMd,
        style,
        disabled && styles.disabled,
      ]}
    >
      <View style={[
        styles.checkbox,
        compact ? styles.checkboxSm : styles.checkboxMd,
        glyph > 1 && { width: Math.round((compact ? 22 : 24) * glyph), height: Math.round((compact ? 22 : 24) * glyph) },
        checked && styles.checkboxChecked,
      ]}>
        {checked ? (
          <Ionicons
            name="checkmark"
            size={Math.round((compact ? 13 : 18) * glyph)}
            color={t.colors.onPrimary}
          />
        ) : null}
      </View>
      <Text style={[
        styles.label,
        compact ? styles.labelSm : styles.labelMd,
        labelStyle,
      ]}>
        {label}
      </Text>
    </Press>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: touchTarget.minimum,
    },
    rowSm: {
      gap: spacing.sm,
    },
    rowMd: {
      gap: spacing.md,
    },
    card: {
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    disabled: { opacity: 0.55 },
    checkbox: {
      borderRadius: radius.sm,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxSm: {
      width: 22,
      height: 22,
      borderColor: t.resolvedTheme === 'light' ? t.colors.textPrimary : t.colors.borderLight,
      backgroundColor: t.colors.surface2,
    },
    checkboxMd: {
      width: 24,
      height: 24,
      borderColor: t.resolvedTheme === 'light' ? t.colors.textPrimary : t.colors.border,
    },
    checkboxChecked: { borderColor: t.colors.primary, backgroundColor: t.colors.primaryFill },
    label: { flex: 1, color: t.colors.textPrimary },
    labelSm: {
      ...t.type.label,
    },
    labelMd: {
      ...t.type.bodySm,
    },
  });
}


