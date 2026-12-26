/**
 * Stepper
 *
 * A numeric +/- control with one consistent look, extracted from the
 * SetEntry pattern so the other numeric inputs (set counts, reminder hours,
 * recipe servings) stop reinventing their own minus/plus buttons.
 *
 * Controlled: pass `value` (number) + `onChange(next)`. Clamps to
 * [min, max] and steps by `step`. The centre shows the value (and optional
 * `unit`); pass `formatValue` to override the display.
 *
 * Optional extras (D230 R14, the diary's water row): `onDecreaseLongPress`
 * and `onIncreaseLongPress` give each button a hold action (a bigger step),
 * and `onValuePress` makes the centre value a control of its own (the water
 * row opens its target picker there), spoken as `valuePressLabel` and also
 * offered to a screen reader as the adjustable's activate action, since the
 * adjustable container hides its children from TalkBack. Absent (every
 * other caller), the control renders exactly as before.
 *
 * `centre` (D230 R8, the add sheet's amount): a node rendered in place of
 * the value, for a caller whose centre is a typed field. The row then stops
 * being one adjustable (an adjustable hides its children from a screen
 * reader, which would hide the field): the two buttons keep their own
 * labels and the field is reached as itself. Absent, nothing changes.
 *
 * `holdToRepeat`: holding a button keeps stepping until it is let go (as the rest timer's buttons do), so a far value
 * is one press, not eight. Absent, a hold does what it did.
 */

import { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import PressableCard from './PressableCard';
import { colors, spacing, radius, type, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';
import { touchTarget } from '../styles/layout';

// F-028 (LOC-870): the compact buttons are drawn at the 48 dp touch minimum
// themselves (AX-15 had drawn them 30x34 and made up the difference with an 8 dp
// hit slop that the row's own padding had to make room for). Nothing here relies
// on hit slop any more: the box IS the target, so the row needs no padding and a
// caller's `hitSlop` (four call sites still pass one) is harmless.

export default function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  formatValue,
  label = 'value',
  decreaseLabel,
  increaseLabel,
  valueLabel,
  size = 'md',
  hitSlop,
  style,
  onDecreaseLongPress,
  onIncreaseLongPress,
  onValuePress,
  valuePressLabel,
  centre = null,
  // The builder's typed sets and reps: a narrow row gives the value (or its field) its own width.
  centreStyle,
  holdToRepeat = false,
  // LOC-882 D5 (R262): the approved water control draws its two buttons outlined on the page's paper, not grey-filled.
  outlined = false,
}) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  // Round 4 (Q-005): the plus and minus grow with the text (cap 2.0, round 5); the 48 dp button is the hit area and stays,
  // and from the large-text step it grows by 16 dp per whole text step so the glyph is not a speck in a big box.
  const glyph = useGlyphScale();
  const boxPx = glyph > 1 ? { width: touchTarget.minimum + Math.round((glyph - 1) * 16), height: touchTarget.minimum + Math.round((glyph - 1) * 16) } : null;
  const live = buildLiveStyles(t, outlined);
  const clamp = (n) => Math.max(min, Math.min(max, n));
  const dec = () => onChange?.(clamp(value - step));
  const inc = () => onChange?.(clamp(value + step));
  // Read at each beat, so a hold steps from the value on screen and not from the one it started at.
  const liveRef = useRef({ value, onChange, clamp });
  liveRef.current = { value, onChange, clamp };
  const holdRef = useRef(null);
  const stopHold = () => { if (holdRef.current) { clearInterval(holdRef.current); holdRef.current = null; } };
  const startHold = (by) => () => {
    stopHold();
    holdRef.current = setInterval(() => {
      const live = liveRef.current;
      const next = live.clamp(live.value + by);
      if (next === live.value) { stopHold(); return; }
      live.onChange?.(next);
    }, 160);
  };
  useEffect(() => stopHold, []);
  const atMin = value <= min;
  const atMax = value >= max;
  const display = formatValue ? formatValue(value) : `${value}${unit ? ` ${unit}` : ''}`;
  const SIZES = buildSizes(t.fontSize);
  const sizeStyle = SIZES[size] || SIZES.md;
  const isCompact = size === 'compact';
  const effectiveHitSlop = hitSlop;

  const handleAccessibilityAction = (event) => {
    if (event.nativeEvent.actionName === 'increment') {
      if (!atMax) inc();
    } else if (event.nativeEvent.actionName === 'decrement') {
      if (!atMin) dec();
    } else if (event.nativeEvent.actionName === 'activate' && onValuePress) {
      onValuePress();
    }
  };
  const accessibilityActions = onValuePress
    ? [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: valuePressLabel }]
    : [{ name: 'increment' }, { name: 'decrement' }];
  const valueText = (
    <Text
      style={[
        styles.value,
        live.value,
        {
          minWidth: sizeStyle.valueMinWidth,
          fontSize: sizeStyle.fontSize,
        },
      ]}
      accessibilityLabel={valueLabel || `${label} ${display}`}
      // A pressable value fills the space between the buttons and may wrap
      // at the largest text sizes rather than clip its own figure.
      numberOfLines={onValuePress ? 2 : 1}
    >
      {display}
    </Text>
  );

  return (
    <View
      // With a `centre` node the row is not one adjustable: its children (the
      // two buttons and the caller's field) are each reached as themselves.
      accessible={!centre}
      accessibilityRole={centre ? undefined : 'adjustable'}
      accessibilityLabel={centre ? undefined : label}
      accessibilityValue={centre ? undefined : { text: String(display) }}
      accessibilityActions={centre ? undefined : accessibilityActions}
      onAccessibilityAction={centre ? undefined : handleAccessibilityAction}
      style={[styles.row, { gap: sizeStyle.gap }, isCompact && [styles.rowCompact, live.rowCompact], style]}
    >
      <PressableCard
        onPress={dec}
        onLongPress={holdToRepeat ? startHold(-step) : onDecreaseLongPress}
        onPressOut={holdToRepeat ? stopHold : undefined}
        disabled={atMin}
        hitSlop={effectiveHitSlop}
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel || `Decrease ${label}`}
        accessibilityState={{ disabled: atMin }}
        style={[styles.btn, live.btn, isCompact && styles.btnCompact, boxPx, atMin && styles.btnDisabled]}
      >
        <Ionicons
          name="remove"
          size={Math.round(sizeStyle.icon * glyph)}
          color={atMin ? t.colors.textMuted : t.colors.textPrimary}
        />
      </PressableCard>
      {centre ? (
        <View style={[styles.centreSlot, centreStyle]}>{centre}</View>
      ) : onValuePress ? (
        <PressableCard
          onPress={onValuePress}
          accessibilityRole="button"
          accessibilityLabel={valuePressLabel}
          style={[styles.valuePress, centreStyle]}
        >
          {valueText}
        </PressableCard>
      ) : valueText}
      <PressableCard
        onPress={inc}
        onLongPress={holdToRepeat ? startHold(step) : onIncreaseLongPress}
        onPressOut={holdToRepeat ? stopHold : undefined}
        disabled={atMax}
        hitSlop={effectiveHitSlop}
        accessibilityRole="button"
        accessibilityLabel={increaseLabel || `Increase ${label}`}
        accessibilityState={{ disabled: atMax }}
        style={[styles.btn, live.btn, isCompact && styles.btnCompact, boxPx, atMax && styles.btnDisabled]}
      >
        <Ionicons
          name="add"
          size={Math.round(sizeStyle.icon * glyph)}
          color={atMax ? t.colors.textMuted : t.colors.textPrimary}
        />
      </PressableCard>
    </View>
  );
}

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): SIZES was
// a module-scope const baking fontSize.* at import time (class 2, CP-10 plan
// section 1.4) -- frozen until an app restart, so Larger text would not
// resize an already-mounted Stepper. Same fix as Button.js/TextField.js's
// own buildSizes: built per-render from the live theme's fontSize table
// inside the component, above. No frozen twin kept: this map was
// file-private and untested.
function buildSizes(fs) {
  return {
    md: { icon: 20, valueMinWidth: 56, fontSize: fs.lg, gap: spacing.md },
    compact: { icon: 16, valueMinWidth: 32, fontSize: fs.sm, gap: 0 },
  };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  // F-028: a borderless `surface` fill (no outline, no padding); the two 48 dp
  // buttons sit flush inside it.
  rowCompact: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  // sweep-allow container-border: a standalone (md) +/- button is a control, and its 3:1 outline is what marks it as one
  btn: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Compact: the same 48 x 48 box, but no outline and no fill of its own (the row draws the surface).
  btnCompact: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
  },
  // Disabled keeps its glyph legible: the box softens a little and the glyph reads muted, so a stepper at its
  // limit is a dimmed minus or plus, never an empty square (operability review fault 6).
  btnDisabled: { opacity: 0.7 },
  // `centre` only: the caller's node fills the space between the buttons.
  centreSlot: { flex: 1, minWidth: touchTarget.minimum * 2, justifyContent: 'center' },
  // onValuePress only: the value is a full-height control between the two
  // buttons.
  valuePress: {
    flex: 1,
    minHeight: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    ...type.numBody,
    textAlign: 'center',
    color: colors.textPrimary,
  },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles. btnCompact/
// btnDisabled/row have no colour tokens, so there is nothing to unfreeze for
// them.
function buildLiveStyles(t, outlined) {
  return {
    // Round 4 (P-003, 2026-12-20): in LIGHT the compact row's fill is the panel's own grey, so it drew as bare glyphs. Light
    // gives it the control look (white fill, 1 px control outline, 3:1). Dark is unchanged.
    rowCompact: t.redesign && t.resolvedTheme === 'light'
      ? { backgroundColor: redesignTokens.color.paper, borderWidth: 1, borderColor: redesignTokens.color.outline }
      : { backgroundColor: t.colors.surface },
    btn: { backgroundColor: outlined ? t.colors.background : t.colors.surface2, borderColor: t.colors.border },
    value: { ...t.type.numBody, color: t.colors.textPrimary },
  };
}
