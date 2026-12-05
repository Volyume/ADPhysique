/**
 * SearchBar
 *
 * The single search input: leading search glyph, text field, trailing
 * clear button. Replaces the hand-rolled search rows the audit found in 7
 * browse screens so they share one look, one clear affordance, and one
 * focus treatment.
 *
 * Controlled: pass `value` + `onChangeText`. `onClear` defaults to
 * onChangeText(''). Input font is >=16 so iOS doesn't zoom on focus.
 */

import { ActivityIndicator, View, StyleSheet } from 'react-native';
import TextInput from './TextInput';
import Icon from './Icon';
import Press from './Press';
import { colors, fontSize, spacing, type, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';

export default function SearchBar({
  value,
  onChangeText,
  onClear,
  placeholder = 'Search',
  autoFocus = false,
  style,
  testID,
  accessibilityLabel,
  loading = false,
  // Discovery blueprint section 4 (`docs/social-discovery-2026-09-06/
  // 70-DISCOVERY-BLUEPRINT.md`): the Find people screen's field hands the
  // query on to the search screen when the keyboard's Search key is
  // pressed. The bar already sets returnKeyType="search"; this is the
  // callback that key had nowhere to go before. Optional, so every
  // existing caller is byte-for-byte unchanged.
  onSubmitEditing,
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const handleClear = () => (onClear ? onClear() : onChangeText?.(''));
  return (
    <View style={[styles.bar, live.bar, style]}>
      <Icon name="search" role="inline" color={t.colors.textMuted} />
      <TextInput
        style={[styles.input, live.input]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel || placeholder}
        testID={testID}
      />
      {loading ? (
        <ActivityIndicator size="small" color={t.colors.textMuted} />
      ) : value ? (
        // LOC-865 (F-283): the clear cross is drawn small (the inline icon role) and
        // sits in a full 48 dp target of its own, so a thumb finds it. Press names it.
        <Press
          label="Clear search"
          onPress={handleClear}
          style={styles.clear}
        >
          <Icon name="close" role="inline" color={t.colors.textMuted} />
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The search field is an input, so it keeps the control outline (never a container edge).
  // sweep-allow container-border: a search input's outline, the control edge the design keeps
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.inputBg,
    borderRadius: redesignTokens.round.button,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    minHeight: touchTarget.minimum,
  },
  clear: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...type.body,
    flex: 1,
    // 16 keeps iOS from auto-zooming the field on focus.
    fontSize: Math.max(16, fontSize.md),
    color: colors.textPrimary,
    paddingVertical: 0,
  },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    bar: { backgroundColor: t.colors.inputBg, borderColor: t.colors.border },
    input: { ...t.type.body, fontSize: Math.max(16, t.fontSize.md), color: t.colors.textPrimary },
  };
}
