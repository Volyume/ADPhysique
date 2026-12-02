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

import { Platform, StyleSheet, View } from 'react-native';
import Text from './Text';
import PressableCard from './PressableCard';
import Icon from './Icon';
import { selectedChoice } from '../styles/selected';
import { fontFamily } from '../styles/fontFamily';
import { spacing, fontScaleCaps, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';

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
  // Launch accessibility audit AX-05 (2026-07-12): this used to default to
  // 1.3 so a row of chips could not blow past its container, silently
  // reintroducing the app-wide 1.3x cap EP-14 removed everywhere else and
  // denying low-vision users their requested text size on 49 call sites. No
  // default now -- the label scales with the system like every other Text.
  // A caller with a genuinely fixed-geometry need may still pass its own
  // value; none currently do.
  // D104-1 (phase 2b): a chip is chrome, capped at the table's chrome value
  // unless a caller passes its own.
  maxFontSizeMultiplier = fontScaleCaps.chrome,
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
      {choice && selected ? (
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
          labelStyle,
          choice && { color: t.colors.textPrimary, fontFamily: selected ? fontFamily.semibold : t.type.label.fontFamily },
          !choice && selected && { color: t.colors.primary },
          selected && selectedLabelStyle,
        ]}
        numberOfLines={numberOfLines}
        maxFontSizeMultiplier={maxFontSizeMultiplier}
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
  label: {},
});
