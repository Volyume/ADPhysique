/**
 * JoinToInteractRow (blueprint section 6; SD-04)
 *
 * Reading Community never needs a profile. Reacting and commenting do:
 * `community_react` and `community_comment` both raise `no_profile`. A
 * reader without one used to be shown the composer and the Respect tap
 * and told "that did not send" after the fact, which is neither the
 * reason nor a route to the fix (product review 2026-09-06, item 16).
 *
 * One quiet row, in place of both, that goes to Join and comes back.
 *
 * Founder defect 2026-09-14, lead ruling CR-17: it used to be a `Card`,
 * so a quiet one-line prompt read as a boxed panel under a flat comment
 * list. It is now the approved hairline row (LOC-871): one `label` line,
 * chevron, a `borderSubtle` hairline across the row, no gutter of its own
 * (the page already pays it).
 */

import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import PressableCard from '../PressableCard';
import useTheme from '../../hooks/useTheme';
import { spacing, colors } from '../../styles/theme';

export const JOIN_TO_INTERACT_LINE = 'Create your Community profile to react and comment';

export default function JoinToInteractRow({ onPress, inBand = false }) {
  const t = useTheme();
  return (
    <PressableCard
      onPress={onPress}
      style={inBand ? undefined : styles.wrap}
      accessibilityLabel={JOIN_TO_INTERACT_LINE}
    >
      <View style={[styles.row, inBand && styles.inBand]}>
        <Type role="label" style={styles.line}>{JOIN_TO_INTERACT_LINE}</Type>
        <Icon name="chevron" role="inline" color={t.colors.textMuted} />
      </View>
      <View style={[styles.divider, { backgroundColor: t.colors.borderSubtle }]} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: spacing.md,
  },
  // D221 law V1: inside a band the row carries the gutter itself.
  inBand: { paddingHorizontal: spacing.lg },
  line: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle },
});
