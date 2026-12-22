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

import { ActivityIndicator, Keyboard, View, StyleSheet, useWindowDimensions } from 'react-native';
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
  // LOC-1117 asked for a hairline field on Plan library and All sessions; retired under the redesign by the design
  // audit 2026-12-19 (#47, one search field). Accepted and ignored there.
  // eslint-disable-next-line no-unused-vars
  hairline = false,
  // LOC-882 D3 (R143): the Add food frame draws the field outlined on the page's own paper, not filled grey.
  outlined = false,
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t, outlined);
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
        // The Search key closes the keyboard on every search field (owner report from the phone, 22 Dec 2026: it used to
        // submit and stay, so a keyboard over the results could not be put away). Results are live as you type.
        submitBehavior="blurAndSubmit"
        numberOfLines={wrapPlaceholder ? undefined : 1}
        onSubmitEditing={(e) => { Keyboard.dismiss(); onSubmitEditing?.(e); }}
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
function buildLiveStyles(t, outlined) {
  // Design audit 2026-12-19 (#47): one search field. The hairline field (Plan library, All sessions) and the grey box
  // (Settings, Lifts, Find people) were two styles for one control; under the redesign every search is the outlined
  // box on the page's paper (the Add food frame, R143), the same face as every TextField. `hairline` is still
  // accepted, so its callers need no edit, and no longer changes the look.
  const paper = t.redesign || outlined;
  return {
    bar: { backgroundColor: paper ? t.colors.background : t.colors.inputBg, borderColor: t.colors.border },
    input: { ...t.type.body, fontSize: Math.max(16, t.fontSize.md), color: t.colors.textPrimary },
  };
}
