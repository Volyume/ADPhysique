/**
 * SetLockup (P1-07, L7): the one drawn form of a set, "72.5 kg × 8".
 *
 * The figure is tabular SemiBold in the caller's size, the unit sits smaller
 * beside it in textSecondary, and the × carries thin spaces, so a column of
 * sets lines up. Weight and unit never part; the thin spaces round the × are
 * the only places a set may break, so in a narrow tile or at the largest text
 * size the reps drop to the next line instead of the set overflowing. It
 * draws the same characters kgByReps() writes (both come from setParts in
 * format.js), so a screen reader, a test and a share-card string read what the
 * eye sees.
 *
 * `style` is the text style the string used before (colour, size, alignment);
 * the lockup adds the tabular SemiBold face to the figure, and sizes the unit
 * from the figure's own size (unitFontSize: always smaller than the figure,
 * 11 -> 10, 13 -> 11, 16 -> 14, 24 -> 20). Every caller passes the style the
 * figure is drawn in, including one nested in a parent Text, so the size is
 * known; only a caller that passes none gets the unit role's fixed size. The text keeps the reading size cap (2.0), not the numeral cap,
 * so a set scales as far as it did before. Pass `accessibilityLabel` where the
 * surrounding row speaks the set differently.
 */

import { StyleSheet } from 'react-native';
import Text from './Text';
import { setParts } from '../lib/format';
import { unitFontSize } from '../styles/theme';
import useTheme from '../hooks/useTheme';

export default function SetLockup({
  weight,
  reps,
  units,
  showUnit,
  compact,
  noLoad,
  assisted,
  style,
  numberOfLines,
  maxFontSizeMultiplier,
  accessibilityLabel,
}) {
  const t = useTheme();
  const parts = setParts(weight, reps, { units, showUnit, compact, noLoad, assisted });
  if (!parts.text) return null;
  // The face and weight come from the numeral role, so no local weight is written here.
  const { fontFamily, fontWeight } = t.type.numLg;
  const figureFace = { fontFamily, fontWeight, fontVariant: ['tabular-nums'] };
  const figureSize = Number(StyleSheet.flatten(style)?.fontSize);
  const unitFace = {
    fontFamily: t.type.unit.fontFamily,
    fontSize: Number.isFinite(figureSize) && figureSize > 0 ? unitFontSize(figureSize) : t.type.unit.fontSize,
    color: t.colors.textSecondary,
  };
  return (
    <Text
      style={[style, figureFace]}
      numberOfLines={numberOfLines}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      accessibilityLabel={accessibilityLabel}
    >
      {parts.figure}
      {parts.unit ? <Text style={unitFace} maxFontSizeMultiplier={maxFontSizeMultiplier}>{' '}{parts.unit}</Text> : null}
      {parts.times}
      {parts.reps}
    </Text>
  );
}
