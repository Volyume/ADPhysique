/**
 * LabelValueRow: the label and value row that never cuts a word (LOC-861
 * piece 4, F-221).
 *
 * The register found label and value rows cutting words off ("Coachin...",
 * "45-Degree Hip..."), much worse at large text. Here the label wraps whole
 * words onto as many lines as it needs, the value keeps its own width, and at
 * 1.3x text and over (the same switch the kit's RowLink uses) the value drops
 * under the label instead of squeezing it. No `numberOfLines` anywhere: a row
 * grows, it does not truncate. A value that is a figure with a unit is drawn as
 * the numeral lockup, unless the row is `plain` (LOC-1018, DC2): then the value is
 * the row's own words in one size and one weight, with its unit set as written
 * ("+0.12 kg a week"), as the approved Decision frame draws "Your week".
 */
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import Numeral from './Numeral';
import useStackAtLargeText, { STACK_AT_FONT_SCALE } from '../hooks/useStackAtLargeText';
import { redesignTokens } from '../styles/theme';

// The text size at which the value moves under its label is the shared one (hooks/useStackAtLargeText.js).
export { STACK_AT_FONT_SCALE };

/**
 * `note` is read after the value by a screen reader and never drawn (a row's status word).
 * `accessibilityLabel` is optional: the default reads "label, value", and a row
 * whose value needs a fuller spoken form (a unit read as "a day on average")
 * passes its own.
 * @param {{ label: string, value: string|number, muted?: boolean, plain?: boolean, note?: string|null, testID?: string, accessibilityLabel?: string }} props
 */
export default function LabelValueRow({ label, value, muted = false, plain = false, note = null, testID, accessibilityLabel }) {
  const stacked = useStackAtLargeText();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={accessibilityLabel || (note ? `${label}, ${value}, ${note}` : `${label}, ${value}`)}
      style={[styles.row, stacked && styles.stacked]}
    >
      <Type role="label" tone={muted ? 'muted' : 'ink'} style={styles.label}>{label}</Type>
      <View style={stacked ? styles.valueStacked : styles.value}>
        {plain
          ? <Type role="label" tone={muted ? 'muted' : 'ink'} style={styles.plainValue}>{String(value)}</Type>
          : <Numeral compact tone={muted ? 'muted' : 'ink'}>{String(value)}</Numeral>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: redesignTokens.space.md, paddingVertical: redesignTokens.space.sm },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: redesignTokens.space.xs },
  label: { flexShrink: 1, flexGrow: 1 },
  value: { flexShrink: 0, maxWidth: '60%', alignItems: 'flex-end' },
  valueStacked: { alignItems: 'flex-start' },
  // Plain words in the row's one value size, with tabular digits so a column of figures keeps its edge (AC-3, P-107).
  plainValue: { textAlign: 'right', fontVariant: ['tabular-nums'] },
});
