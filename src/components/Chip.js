/**
 * Chip
 *
 * A single selectable pill with one selected treatment (amber fill +
 * border), used for "pick one / pick some" choices. Replaces the per-screen
 * goal / phase / protein / day-hour chip styling the audit found drifting.
 *
 * Pass `selected` + `onPress`. `icon` is an optional leading Ionicons name.
 * `onLongPress` is optional (D230 R4: the diary's one-tap usual chips log on
 * tap and open the portion editor on a hold); absent, the chip is unchanged.
 */

import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Text from './Text';
import PressableCard from './PressableCard';
import Icon from './Icon';
import { selectedChoice } from '../styles/selected';
import { fontFamily } from '../styles/fontFamily';
import { spacing, fontScaleCaps, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';

export default function Chip({
  label,
  selected = false,
  onPress,
  onLongPress,
  icon,
  disabled = false,
  // 'button' for a plain toggle; pass 'radio' for single-select groups so
  // assistive tech announces the chosen-one-of-many semantics.
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityHint,
  style,
  labelStyle,
  selectedLabelStyle,
  numberOfLines,
  // Text-size cap. AX-05 (launch accessibility audit, 2026-07-12) removed the
  // old 1.3 default so low-vision users got their requested size. D104-1
  // (phase 2b) put a cap back by design (a chip is chrome), and LOC-1024
  // (F-310) moved it to the reading cap (2.0) so a chip label follows the
  // phone's text size to 200% on either path; a caller may still pass its own.
  // LOC-976 (D8): under the redesign the approved kit chip draws its label in
  // the `label` type role at the reading cap (fontScaleCaps.reading, 2.0);
  // left unset here so the live theme picks the default.
  maxFontSizeMultiplier,
  // One tick rule (design pass 2026-12-19): only a multi-select chip (checkbox or a plain toggle button)
  // carries the tick; a single-choice chip (radio or tab) is marked by the amber edge, the fill and the
  // semibold label alone. A caller may force either with an explicit boolean.
  showTick,
  testID,
}) {
  // CP-10 stage 1: live theme (src/hooks/useTheme.js) instead of the static
  // colors/type imports, so Chip re-renders correctly on a theme change.
  const t = useTheme();
  // D156 (quick full-body session, 2026-09-11; kept on lead ruling): a
  // multi-select chip group needs the same {checked} shape a single-select
  // radio chip already gets, not {selected} - 'checkbox' is exclusive/
  // binary state exactly like 'radio', just not mutually-exclusive across
  // the group. checkbox and radio both carry `checked`, the two RN roles
  // whose accessibility state is meant to say whether they are ticked, not
  // merely highlighted. No existing caller passes
  // accessibilityRole="checkbox" to Chip today (checked here 2026-09-11),
  // so this is additive: 'radio' and every other role keep their exact
  // prior accessibilityState.
  const accessibilityState = (accessibilityRole === 'radio' || accessibilityRole === 'checkbox')
    ? { checked: selected, disabled }
    : { selected, disabled };
  // LOC-861 (F-322, F-323): under the redesign a chip is a rounded rectangle
  // (the 10 button radius, not a pill) and "selected" is the one shared
  // grammar: SemiBold ink label, a tick that is not a colour, an ink edge
  // (`styles/selected.js`). The legacy look below stays as it was.
  const tickOn = showTick ?? (accessibilityRole !== 'radio' && accessibilityRole !== 'tab');
  const labelCap = maxFontSizeMultiplier ?? fontScaleCaps.reading;
  // Round 5 (Q-007): the legacy `label` role this chip reads is 13, against the 15 of the body copy beside it, so at 2.0x
  // a chip label was 26 beside 30 body text. From the large-text switch up the label takes the kit's own `label` size (15).
  // Normal text is unchanged.
  const { fontScale } = useWindowDimensions();
  const roleLabel = redesignTokens.text.label;
  const largeLabel = t.redesign && stackAtFontScale(fontScale) && roleLabel.fontSize > t.type.label.fontSize
    ? { fontSize: roleLabel.fontSize, lineHeight: roleLabel.lineHeight }
    : null;
  const choice = t.redesign ? selectedChoice(t, selected, { horizontal: spacing.md, vertical: spacing.sm }) : null;

  return (
    <PressableCard
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      style={[
        styles.chip,
        choice ? choice.box : { backgroundColor: t.colors.surface2, borderColor: t.colors.border, borderRadius: redesignTokens.round.button },
        !choice && selected && { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
        disabled && styles.chipDisabled,
        style,
      ]}
      testID={testID}
    >
      {choice && selected && tickOn ? (
        <View style={styles.icon}><Icon name="check" role="inline" color={t.colors.textPrimary} /></View>
      ) : icon ? (
        <View style={styles.icon}>
          <Icon name={icon} role="inline" color={!choice && selected ? t.colors.primary : t.colors.textMuted} />
        </View>
      ) : null}
      <Text
        style={[
          styles.label,
          { ...t.type.label, color: t.colors.textSecondary },
          largeLabel,
          labelStyle,
          choice && { color: t.colors.textPrimary, fontFamily: selected ? fontFamily.semibold : t.type.label.fontFamily },
          !choice && selected && { color: t.colors.primary },
          selected && selectedLabelStyle,
        ]}
        numberOfLines={numberOfLines}
        maxFontSizeMultiplier={labelCap}
      >
        {label}
      </Text>
    </PressableCard>
  );
}

// Layout-only (theme-invariant): backgroundColor / borderColor / the type
// role + text colour now come from the live theme per-render above (CP-10
// stage 1) so Chip follows a theme flip with no restart.
const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    // A long label wraps inside the chip rather than pushing it past the screen edge.
    maxWidth: '100%',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    // AX-05: base geometry (18px label line + 8dp vertical padding) was
    // ~36dp tall, under the 44dp minimum target size, before any large-text
    // growth. minHeight keeps the label vertically centred at default text
    // (unchanged look) and lets the chip grow taller instead of clipping
    // once Dynamic Type/system scaling pushes the label past this height.
    // Android's touch-target guidance is 48dp; iOS is 44dp.
    minHeight: Platform.select({ android: 48, default: 44 }),
  },
  chipDisabled: { opacity: 0.5 },
  icon: { marginRight: spacing.xs },
  label: { flexShrink: 1 },
});
