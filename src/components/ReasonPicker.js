/**
 * ReasonPicker, COMP-025-A shared reason rows
 *
 * Presentational, controlled list of the single-select churn reasons + the
 * conditional free-text field. Used by both the pre-store-handoff sheet
 * (CancelReasonSheet) and the post-lapse sheet (PostLapseSheet) so the rows,
 * radios and free-text behaviour stay identical.
 *
 * Controlled via props: the parent owns `reason` + `text` and the change
 * handlers, so it can wire capture + button-enable state however it needs.
 */

import { View, StyleSheet, Pressable } from 'react-native';
import Text from './Text';
import { spacing, fontWeight, radius, circle, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { selection as hapticSelection } from '../lib/haptics';
import { CANCEL_REASONS, FREE_TEXT_REASONS, FREE_TEXT_PROMPT } from '../lib/cancelReason';
import TextField from './TextField';
import { touchTarget } from '../styles/layout';
import { themedStyles } from '../hooks/useThemedStyles';

export default function ReasonPicker({ reason, text, onSelectReason, onChangeText }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const showFreeText = reason != null && FREE_TEXT_REASONS.has(reason);

  function select(key) {
    onSelectReason?.(key);
    try { hapticSelection(); } catch (_) {}
  }

  return (
    <>
      <View style={styles.rows}>
        {CANCEL_REASONS.map((r) => {
          const selected = reason === r.key;
          return (
            <Pressable
              key={r.key}
              onPress={() => select(r.key)}
              style={({ pressed }) => [
                styles.row,
                selected && styles.rowSelected,
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={r.label}
            >
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
              <Text style={[styles.rowText, selected && styles.rowTextSelected]}>
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {showFreeText ? (
        <TextField
          placeholder={FREE_TEXT_PROMPT[reason]}
          placeholderTextColor={t.colors.textMuted}
          value={text}
          onChangeText={onChangeText}
          maxLength={120}
          multiline
          accessibilityLabel={FREE_TEXT_PROMPT[reason]}
          containerStyle={styles.inputContainer}
          fieldStyle={styles.inputField}
          inputStyle={styles.inputText}
        />
      ) : null}
    </>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    rows: {
      gap: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touchTarget.minimum,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      backgroundColor: t.colors.surface2,
      borderColor: t.colors.border,
    },
    rowSelected: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    radio: {
      width: 20,
      height: 20,
      borderRadius: circle(20),
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderColor: t.colors.textMuted,
    },
    radioSelected: { borderColor: t.colors.primary },
    radioDot: { width: 10, height: 10, borderRadius: circle(10), backgroundColor: t.colors.primaryFill },
    rowText: {
      flex: 1,
      fontSize: t.fontSize.md,
      fontFamily: fontFamily.medium,
      fontWeight: fontWeight.medium,
      color: t.colors.textSecondary,
    },
    rowTextSelected: { fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: t.colors.textPrimary },
    inputContainer: {
      gap: 0,
    },
    inputField: {
      minHeight: 56,
      alignItems: 'flex-start',
    },
    inputText: {
      fontSize: t.fontSize.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      minHeight: 56,
      textAlignVertical: 'top',
    },
  });
}


