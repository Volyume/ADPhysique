/**
 * Numeral: the single numeral lockup (LOC-861 piece 4, F-326).
 *
 * "72.5 kg x 8" is one lockup everywhere: the figure in tabular SemiBold
 * (`value`), its unit smaller and muted (`detail`), and anything after it
 * ("x 8") back in the figure's own style. The pieces sit on one baseline and
 * wrap as whole pieces, so a figure is never split from its unit and nothing is
 * clipped at 2.0x text. Hero figures are `DisplayFigure`; this is the inline
 * one for rows, sets and stat cells.
 *
 * It formats nothing: the caller passes the text the app's own formatter wrote
 * (`lib/displayFormat.js`), and a text that is not a figure with a unit draws
 * as plain `value` text. Record wording (RecordLine.js) is passed through
 * unchanged by never being given to this component.
 */
import { View, StyleSheet } from 'react-native';
import Type from './Type';
import { splitDisplayFigure } from '../lib/displayFormat';

/**
 * @param {{ children: string|number, tone?: 'ink'|'muted', compact?: boolean, style?: any, testID?: string }} props
 */
export default function Numeral({ children, tone = 'ink', compact = false, style, testID = 'numeral' }) {
  const text = String(children);
  const parts = splitDisplayFigure(text);
  const figureRole = compact ? 'valueSmall' : 'value';
  if (!parts) {
    return <Type role={figureRole} tone={tone} testID={testID} style={style}>{text}</Type>;
  }
  return (
    <View testID={testID} accessible accessibilityLabel={text} style={[styles.row, style]}>
      <Type role={figureRole} tone={tone}>{parts.figure}</Type>
      <Type role="detail" tone="muted">{parts.unit}</Type>
      {parts.rest ? <Type role={figureRole} tone={tone}>{parts.rest}</Type> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4 },
});
