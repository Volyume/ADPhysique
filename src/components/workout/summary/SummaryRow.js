/**
 * SummaryRow: the hairline row of the approved summary (LOC-868, piece 11):
 * a label, an optional muted detail under it and a chevron, at least 48 dp
 * tall. The kit's RowLink without a leading glyph. A row with an `onPress` is
 * one button named by its label and detail; one without is plain text.
 *
 * The label and the detail wrap whole (no `numberOfLines`), so a long exercise
 * name restacks at the largest text size instead of clipping.
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { spacing } from '../../../styles/theme';
import { touchTarget } from '../../../styles/layout';

/**
 * @param {{ label: string, detail?: string, onPress?: Function, accessibilityLabel?: string, first?: boolean, leading?: any, trailing?: any, testID?: string }} props
 */
export default function SummaryRow({
  label, detail, onPress, accessibilityLabel, first = false, leading = null, trailing = null, testID,
}) {
  const t = useTheme();
  // From 1.3x text a trailing status restacks under the copy, so a long word in
  // the label is never squeezed by it (the same rule LabelValueRow follows).
  const stackAtLargeText = useStackAtLargeText();
  const stackTrailing = !!trailing && stackAtLargeText;
  const rule = first ? null : { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth * 2 };
  const body = (
    <>
      {leading}
      <View style={styles.copy}>
        <Type role="label">{label}</Type>
        {detail ? <Type role="detail" tone="muted">{detail}</Type> : null}
        {stackTrailing ? trailing : null}
      </View>
      {stackTrailing ? null : trailing}
      {onPress ? <Icon name="chevron" role="inline" color={t.colors.textMuted} /> : null}
    </>
  );
  if (!onPress) {
    return <View testID={testID} style={[styles.row, rule]}>{body}</View>;
  }
  return (
    <Press
      label={accessibilityLabel || (detail ? `${label}, ${detail}` : label)}
      onPress={onPress}
      testID={testID}
      style={[styles.row, rule]}
    >
      {body}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.md,
    minHeight: touchTarget.minimum + spacing.xs,
    paddingVertical: spacing.sm,
  },
  copy: { flex: 1, minWidth: 0, gap: spacing.xxs },
});
