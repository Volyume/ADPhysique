/**
 * ChipRow: the one row of choice chips (design audit 2026-12-19, batch 1).
 *
 * The audit found four selector faces for "pick one of a few": the Profile's separated Male/Female boxes, the
 * joined 2 px segment under them (ft + in / cm, and Units and Display), wrapped chips that left one alone on a
 * second line (Meal builder's "Mixed", Reminders' days 4-up then 3-up, the check-in's five ratings) and square
 * tiles (session length). This is the one: equal-width chips that share the row with the kit's 8 px gap, each the
 * house Chip (the thin selected edge, 48 dp to touch; a radio row shows no tick, a multi row keeps it: one tick rule, design pass 2026-12-19), a label that wraps whole inside its chip rather
 * than pushing a chip onto a line of its own. A row that cannot fit on one line (`columns`) breaks into rows of
 * equal chips, so no chip is ever left alone and every chip keeps one width.
 *
 * Props:
 *   options, [{ value, label, accessibilityLabel?, disabled?, testID? }];
 *   value, the chosen option's value (or an array of values with `multi`);
 *   onChange(value), called with the pressed option's value;
 *   multi, the chips are checkboxes, not radios;
 *   columns, the most chips on one line (default: all of them). At large text (useStackAtLargeText) the row breaks
 *   earlier whatever the caller asked: 3 chips stack one to a line, 4 or 5 go two to a line, 6 or more four to a line,
 *   so no label is cut or run into its neighbour at 200% (large-text audit L-003, L-005, L-006, L-008, L-009, L-022, L-023);
 *   When `columns` is given and the text is large, the row also guarantees (design audit round 2, M-001): at most 2 columns,
 *   and 1 column when any label would not sit on one line in a 2-column chip (estimated from the measured row width, the
 *   text scale and the label length). Chips grow in height and a label wraps inside its chip as the last resort, so a
 *   label never overflows or overlaps its neighbour;
 *   fillLast, additive (design audit r13 R8): a short last line shares its row between its own chips instead of
 *   padding to the width of the lines above, so a grid of an odd count ends on one full-width chip, never a lone half;
 *   accessibilityLabel, the group's spoken name;
 *   style, the caller's margin around the row; chipStyle, the caller's extra style on each chip.
 */
import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Chip from './Chip';
import { redesignTokens } from '../styles/theme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useTheme from '../hooks/useTheme';

const GAP = redesignTokens.space.sm;

/**
 * @param {{ options: Array<{ value: any, label: string, accessibilityLabel?: string, disabled?: boolean, testID?: string }>, value: any,
 *   onChange: (v: any) => void, multi?: boolean, columns?: number, fillLast?: boolean, accessibilityLabel?: string, style?: any,
 *   chipStyle?: any, testID?: string }} props
 */
export default function ChipRow({ options, value, onChange, multi = false, columns, accessibilityLabel, style, chipStyle, testID }) {
  const large = useStackAtLargeText();
  const t = useTheme();
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(0);
  const n = options.length;
  // Large text: the most chips a line can hold before a label wraps mid-word or touches its edge.
  const largeMax = n <= 2 ? n : n === 3 ? 1 : n <= 5 ? 2 : 4;
  // Design round 3 (2026-12-20, X-011, X-035): four or more chips with a long word ("3 months", "Very high") do not
  // fit one line below 400 wide without the label wrapping, so a narrow phone takes two to a line (an odd count ends
  // on one full-width chip, never a lone half).
  const narrowWrap = !columns && !large && n >= 4 && windowWidth < 400 && options.some((o) => String(o.label).length >= 8);
  const asked = Math.min(columns || (narrowWrap ? 2 : n), n);
  // Design round 4 (2026-12-20, X-039, X-040, Z-001): an odd count never ends on a full-width orphan. Every cell keeps
  // the width of the lines above; the short last line is left-aligned with empty cells on the right. `fillLast` is kept
  // as a prop for callers but no longer widens a chip.
  const fillLastEff = false;
  let perLine = Math.max(1, large ? Math.min(asked, largeMax) : asked);
  if (large && columns && perLine > 1) perLine = 2; // Explicit columns at large text: two at most.
  if (large && perLine > 1) {
    // Round 5 (LQ-009): chips in one row share one line count. When any label would not sit on one line in a chip of this
    // row, the row takes fewer columns (two, then one), so no chip wraps to two lines beside a one-line neighbour.
    const avail = rowWidth || Math.max(0, windowWidth - 4 * redesignTokens.space.lg);
    const size = Math.max(t.type?.label?.fontSize || 13, redesignTokens.text.label.fontSize) * Math.min(Number(fontScale) || 1, 2);
    const needs = (label) => String(label).length * size * 0.6;
    const inner = (p) => (avail - GAP * (p - 1)) / p - 2 * GAP - 4 - (multi ? 24 : 0);
    while (perLine > 1 && options.some((o) => needs(o.label) > inner(perLine))) perLine = perLine > 2 ? Math.ceil(perLine / 2) : 1;
  }
  const lines = [];
  for (let i = 0; i < options.length; i += perLine) lines.push(options.slice(i, i + perLine));
  const isOn = (v) => (multi ? Array.isArray(value) && value.includes(v) : value === v);
  return (
    <View style={[styles.wrap, style]} accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={accessibilityLabel} testID={testID} onLayout={large ? (e) => setRowWidth(e.nativeEvent.layout.width) : undefined}>
      {lines.map((line, li) => (
        <View key={li} style={styles.line}>
          {line.map((opt) => (
            <View key={String(opt.value)} style={styles.cell}>
            <Chip
              label={opt.label}
              selected={isOn(opt.value)}
              disabled={opt.disabled}
              onPress={() => onChange(opt.value)}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityLabel={opt.accessibilityLabel || opt.label}
              testID={opt.testID}
              style={[styles.chip, chipStyle]}
              labelStyle={styles.label}
            />
            </View>
          ))}
          {/* A short last line keeps every chip the width of the lines above it. */}
          {fillLastEff ? null : Array.from({ length: perLine - line.length }, (_, k) => <View key={`pad-${k}`} style={styles.spacer} />)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: GAP },
  line: { flexDirection: 'row', gap: GAP },
  // flexGrow, not flex (spacing pass, lead ruling 2026-12-23): a zero flex basis made the row measure as the chip's
  // padding alone above a flex list (Lifts), and the list painted over the chips' lower half.
  chip: { flexGrow: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: GAP },
  // Design round 4 (2026-12-20): a chip sits in a cell with no padding of its own, so a cell and an empty cell are exactly one width
  // (a chip's own padding and edge counted against its flex share and made a short last line a few points wider).
  cell: { flex: 1, minWidth: 0 },
  spacer: { flex: 1, minWidth: 0 },
  label: { textAlign: 'center' },
});
