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
 * the numeral lockup.
 */
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import Numeral from './Numeral';
import useStackAtLargeText, { STACK_AT_FONT_SCALE } from '../hooks/useStackAtLargeText';
import { redesignTokens } from '../styles/theme';

// The text size at which the value moves under its label is the shared one (hooks/useStackAtLargeText.js).
export { STACK_AT_FONT_SCALE };

/**
 * @param {{ label: string, value: string|number, muted?: boolean, testID?: string }} props
 */
export default function LabelValueRow({ label, value, muted = false, testID }) {
  const stacked = useStackAtLargeText();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${label}, ${value}`}
      style={[styles.row, stacked && styles.stacked]}
    >
      <Type role="label" tone={muted ? 'muted' : 'ink'} style={styles.label}>{label}</Type>
      <View style={stacked ? styles.valueStacked : styles.value}>
        <Numeral compact tone={muted ? 'muted' : 'ink'}>{String(value)}</Numeral>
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
});
