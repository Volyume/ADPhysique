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
 *   accessibilityLabel, the group's spoken name;
 *   style, the caller's margin around the row; chipStyle, the caller's extra style on each chip.
 */
import { View, StyleSheet } from 'react-native';
import Chip from './Chip';
import { redesignTokens } from '../styles/theme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';

const GAP = redesignTokens.space.sm;

/**
 * @param {{ options: Array<{ value: any, label: string, accessibilityLabel?: string, disabled?: boolean, testID?: string }>, value: any,
 *   onChange: (v: any) => void, multi?: boolean, columns?: number, accessibilityLabel?: string, style?: any,
 *   chipStyle?: any, testID?: string }} props
 */
export default function ChipRow({ options, value, onChange, multi = false, columns, accessibilityLabel, style, chipStyle, testID }) {
  const large = useStackAtLargeText();
  const n = options.length;
  // Large text: the most chips a line can hold before a label wraps mid-word or touches its edge.
  const largeMax = n <= 2 ? n : n === 3 ? 1 : n <= 5 ? 2 : 4;
  const asked = Math.min(columns || n, n);
  const perLine = Math.max(1, large ? Math.min(asked, largeMax) : asked);
  const lines = [];
  for (let i = 0; i < options.length; i += perLine) lines.push(options.slice(i, i + perLine));
  const isOn = (v) => (multi ? Array.isArray(value) && value.includes(v) : value === v);
  return (
    <View style={[styles.wrap, style]} accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={accessibilityLabel} testID={testID}>
      {lines.map((line, li) => (
        <View key={li} style={styles.line}>
          {line.map((opt) => (
            <Chip
              key={String(opt.value)}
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
          ))}
          {/* A short last line keeps every chip the width of the lines above it. */}
          {Array.from({ length: perLine - line.length }, (_, k) => <View key={`pad-${k}`} style={styles.spacer} />)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: GAP },
  line: { flexDirection: 'row', gap: GAP },
  chip: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: GAP },
  spacer: { flex: 1 },
  label: { textAlign: 'center' },
});
