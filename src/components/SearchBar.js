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

import { ActivityIndicator, View, StyleSheet, useWindowDimensions } from 'react-native';
import TextInput from './TextInput';
import Icon, { textIconScale } from './Icon';
import Press from './Press';
import { colors, fontSize, spacing, type, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';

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
  // LOC-1117: Plan library and All sessions draw the kit's hairline field in their frames; every other search keeps
  // the boxed field (the Food search frame draws a boxed one), so the hairline is opt-in, not the redesign default.
  hairline = false,
  // LOC-882 D3 (R143): the Add food frame draws the field outlined on the page's own paper, not filled grey.
  outlined = false,
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t, hairline, outlined);
  const { fontScale } = useWindowDimensions();
  // LOC-882 (R143, review 18 Dec): at large text an empty field lets its placeholder wrap onto a second line, as the
  // approved Add food frame draws it, instead of cutting it mid-word. Typing is still one line: Return submits.
  const wrapPlaceholder = stackAtFontScale(fontScale) && !value;
  const handleClear = () => (onClear ? onClear() : onChangeText?.(''));
  const trailing = loading ? (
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
  ) : null;
  // LOC-1074 (H4 / M2): the glyph is drawn at the text's scale, so it grows with the words beside it.
  const glyph = <Icon name="search" role="inline" scale={textIconScale(fontScale)} color={t.colors.textMuted} />;
  return (
    <View style={[styles.bar, live.bar, wrapPlaceholder && styles.barWrap, style]}>
      {/* LOC-1074 (H4 / M2): the glyph, the field and the clear cross are ONE row at every text size, as the approved
          frames draw a leading icon. The field takes the room between them on one line (never a second line for the
          icon, never a wrapped placeholder); it is the field's text, not the bar, that has to fit. */}
      {glyph}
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
        multiline={wrapPlaceholder}
        submitBehavior="submit"
        numberOfLines={wrapPlaceholder ? undefined : 1}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel || placeholder}
        testID={testID}
      />
      {trailing}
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
  barWrap: { paddingVertical: spacing.xs },
  clear: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...type.body,
    flex: 1,
    minWidth: 0,
    // One line, left-aligned, cut with an ellipsis where it does not fit (LOC-1083, M7), never centred or wrapped.
    textAlign: 'left',
    // 16 keeps iOS from auto-zooming the field on focus.
    fontSize: Math.max(16, fontSize.md),
    color: colors.textPrimary,
    paddingVertical: 0,
  },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t, hairlineField, outlined) {
  // The approved field is a hairline (a rule under the value), not a boxed control (LOC-1117, R228; the kit Field), where the screen's frame draws one.
  const hairline = t.redesign && hairlineField ? {
    backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 0, paddingLeft: 0, borderColor: t.colors.borderSubtle,
  } : null;
  return {
    bar: { backgroundColor: t.redesign && outlined ? t.colors.background : t.colors.inputBg, borderColor: t.colors.border, ...(hairline || {}) },
    input: { ...t.type.body, fontSize: Math.max(16, t.fontSize.md), color: t.colors.textPrimary },
  };
}
