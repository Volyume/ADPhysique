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
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from './Type';
import Numeral from './Numeral';
import { redesignTokens } from '../styles/theme';

/** The text size at which the value moves under its label. */
export const STACK_AT_FONT_SCALE = 1.3;

/**
 * `accessibilityLabel` is optional: the default reads "label, value", and a row
 * whose value needs a fuller spoken form (a unit read as "a day on average")
 * passes its own.
 * @param {{ label: string, value: string|number, muted?: boolean, testID?: string, accessibilityLabel?: string }} props
 */
export default function LabelValueRow({ label, value, muted = false, testID, accessibilityLabel }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_AT_FONT_SCALE;
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={accessibilityLabel || `${label}, ${value}`}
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
