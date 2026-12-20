/**
 * LabelValueRow: the label and value row that never cuts a word (LOC-861
 * piece 4, F-221).
 *
 * The register found label and value rows cutting words off ("Coachin...",
 * "45-Degree Hip..."), much worse at large text. Here the label wraps whole
 * words onto as many lines as it needs, the value keeps its own width, and the
 * value drops under the label only when the pair does not fit one row (LOC-1074,
 * `LabelValuePair`: by fit, not by a text-size switch). No `numberOfLines` anywhere: a row
 * grows, it does not truncate. A value that is a figure with a unit is drawn as
 * the numeral lockup, unless the row is `plain` (LOC-1018, DC2): then the value is
 * the row's own words in one size and one weight, with its unit set as written
 * ("+0.12 kg a week"), as the approved Decision frame draws "Your week".
 */
import { StyleSheet, View } from 'react-native';
import Type from './Type';
import Press from './Press';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';
import Numeral from './Numeral';
import { redesignTokens } from '../styles/theme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';

/**
 * The one label-and-value layout (LOC-1074, M3 / M5 / M6): a short label and its value are ONE row, the value at the
 * right edge, at every text size; only when the pair does not fit does the value wrap to a line under the label,
 * still right-aligned. The row wraps by fit (flexWrap), never by a text-size switch, so "Sessions 3 of 4" and "PRs 3"
 * stay on one row at 2.0x as the approved frames draw them and a long label still gets its whole width. The Decision's
 * "Your week" (through LabelValueRow) and the check-in's summary lines read this one, so the screens cannot differ.
 *
 * `stackAtLarge` (additive, design audit round 2, M-013 and M-016): at the large-text switch (useStackAtLargeText) the pair
 * is always two lines, the label and its value left-aligned under it, so a list of rows has one shape and not a mix of
 * inline and wrapped ones. Off by default: a row without it is exactly as before.
 *
 * @param {{ label: any, value: any, testID?: string, spoken?: string, style?: any, stackAtLarge?: boolean }} props
 *   `label` and `value` are the drawn nodes (text, or text with a tick): the layout owns where they sit, not how they look.
 */
export function LabelValuePair({ label, value, testID, spoken, style, stackAtLarge = false }) {
  const large = useStackAtLargeText();
  const stacked = stackAtLarge && large;
  return (
    <View testID={testID} accessible accessibilityLabel={spoken} style={[styles.row, stacked && styles.rowStacked, style]}>
      <View style={styles.label}>{label}</View>
      <View style={[styles.value, stacked && styles.valueStacked]}>{value}</View>
    </View>
  );
}

/**
 * `note` is read after the value by a screen reader and never drawn (a row's status word).
 * `accessibilityLabel` is optional: the default reads "label, value", and a row
 * whose value needs a fuller spoken form (a unit read as "a day on average")
 * passes its own.
 * @param {{ label: string, value: string|number, muted?: boolean, plain?: boolean, note?: string|null, testID?: string, accessibilityLabel?: string, stackAtLarge?: boolean }} props
 */
export default function LabelValueRow({ label, value, muted = false, plain = false, note = null, testID, accessibilityLabel, stackAtLarge = false }) {
  return (
    <LabelValuePair
      stackAtLarge={stackAtLarge}
      testID={testID}
      spoken={accessibilityLabel || (note ? `${label}, ${value}, ${note}` : `${label}, ${value}`)}
      label={<Type role="label" tone={muted ? 'muted' : 'ink'}>{label}</Type>}
      value={plain
        ? <Type role="label" tone={muted ? 'muted' : 'ink'} style={styles.plainValue}>{String(value)}</Type>
        : <Numeral compact tone={muted ? 'muted' : 'ink'}>{String(value)}</Numeral>}
    />
  );
}

/**
 * ValueLinkRow (round 7, LQ7-002, 2026-12-20): the one tappable label, value and chevron row (a date the person changes).
 * At normal text the label and value share a line with at least 12 between them (the value wraps under the label rather
 * than touching it); at large text the value sits under the label and the chevron stays on the right.
 * @param {{ label: string, value: string, onPress: Function, accessibilityLabel: string, style?: any, testID?: string }} props
 */
export function ValueLinkRow({ label, value, onPress, accessibilityLabel, style, testID }) {
  const t = useTheme();
  const large = useStackAtLargeText();
  return (
    <Press label={accessibilityLabel} onPress={onPress} testID={testID} style={[styles.linkRow, style]}>
      <View style={[styles.linkText, !large && styles.linkTextInline]}>
        <Type role="label">{label}</Type>
        <Type role="label" tone="muted" style={!large && styles.linkValueInline}>{value}</Type>
      </View>
      <Icon name="chevron" role="inline" color={t.colors.textSecondary} />
    </Press>
  );
}

const styles = StyleSheet.create({
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: redesignTokens.space.sm, minHeight: touchTarget.minimum, borderBottomWidth: StyleSheet.hairlineWidth },
  linkText: { flex: 1, minWidth: 0, rowGap: redesignTokens.space.xxs },
  linkTextInline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: redesignTokens.space.md },
  linkValueInline: { textAlign: 'right' },
  // flexWrap: the value goes under the label only when the two do not fit one line. `marginLeft: 'auto'` keeps the
  // value at the right edge whether it shares the label's line or sits alone on the next.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: redesignTokens.space.md, rowGap: redesignTokens.space.xs, paddingVertical: redesignTokens.space.sm },
  rowStacked: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', rowGap: 0 },
  valueStacked: { marginLeft: 0, alignItems: 'flex-start' },
  label: { flexShrink: 1, flexGrow: 1, minWidth: 0 },
  value: { flexShrink: 1, maxWidth: '100%', marginLeft: 'auto', alignItems: 'flex-end' },
  // Plain words in the row's one value size, with tabular digits so a column of figures keeps its edge (AC-3, P-107).
  plainValue: { textAlign: 'right', fontVariant: ['tabular-nums'] },
});
