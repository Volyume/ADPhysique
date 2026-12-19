/**
 * FeatureRow: the diary's "feature door" row, in the approved layout (LOC-865
 * piece 8; the approved Diary's `RowLink` with a leading glyph, `Diary.js` at
 * tag loc742-samples): a plain muted glyph, a title, a one-line detail and a
 * chevron, at least 48 dp tall, the text reflowing whole at large type.
 *
 * It had an icon tile of its own and a border and radius of its own; the
 * approved rows are bare. The caller (DiaryScreen) holds a short list of these
 * in ONE grey panel, so a door is never a card inside a card. `divider` draws
 * the hairline between two rows of that list.
 *
 * Founder order 2026-09-22/23 stands: the doors are full-width rows, never
 * chips; D230 R2: no accent of its own (ink glyph).
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

export default function FeatureRow({ icon, title, sub, onPress, accessibilityLabel, divider = false }) {
  const t = useTheme();
  return (
    <Press
      label={accessibilityLabel || (sub ? `${title}. ${sub}` : title)}
      onPress={onPress}
      style={[styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: redesignTokens.color.lineInPanel }]}
    >
      <Icon name={icon} role="row" color={t.colors.textMuted} />
      <View style={styles.copy}>
        <Type role="label">{title}</Type>
        {sub ? <Type role="detail" tone="muted" style={styles.sub}>{sub}</Type> : null}
      </View>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </Press>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'stretch',
    minHeight: pv.hit.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    paddingVertical: pv.space.sm,
  },
  copy: { flex: 1, minWidth: 0 },
  sub: { marginTop: pv.space.xs / 2 },
});
