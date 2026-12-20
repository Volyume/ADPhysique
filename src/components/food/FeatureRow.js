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
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';
import { designRoleSize } from '../../styles/designRole';

const pv = redesignTokens;

export default function FeatureRow({ icon, title, sub, onPress, accessibilityLabel, divider = false }) {
  const t = useTheme();
  // Round 7 (2026-12-20, V7-010): the glyph sits on the title's FIRST line in every row, whatever the row holds beneath it: a
  // box as tall as that line, the glyph centred in it, the row aligned to the top (the chevron stays centred on the row).
  const { fontScale } = useWindowDimensions();
  const first = designRoleSize('label');
  const firstLine = Math.round(first.lineHeight * Math.min(Number(fontScale) || 1, first.cap || 1));
  return (
    <Press
      label={accessibilityLabel || (sub ? `${title}. ${sub}` : title)}
      onPress={onPress}
      style={[styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: redesignTokens.color.lineInPanel }]}
    >
      <View style={styles.inner}>
        <View style={[styles.glyph, { minHeight: firstLine }]}>
          <Icon name={icon} role="row" color={t.colors.textMuted} />
        </View>
        <View style={styles.copy}>
          <Type role="label">{title}</Type>
          {sub ? <Type role="detail" tone="muted" style={styles.sub}>{sub}</Type> : null}
        </View>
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
  inner: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: pv.space.md },
  glyph: { justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  sub: { marginTop: pv.space.xs / 2 },
});
