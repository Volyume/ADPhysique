/**
 * SmartWarmupCard: the one door to warm-up sets, directly above the set table until the exercise has a set or a
 * lined-up warm-up (owner, 24 Dec 2026: "it's not as tidy or obvious ... Make it look slick and a help"). It names the
 * steps before the tap, so the person sees what they will get; one tap lines them up as ordinary warm-up rows. After
 * that, and once a set is logged, warm-ups are a row of the More sheet.
 *
 * Presentation only: the steps are worked out in lib/smartWarmup.js and the screen owns the tap.
 *
 * Props: detail (the steps, or what is needed to work them out), exerciseName, onPress
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import useTheme from '../../../hooks/useTheme';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

export default function SmartWarmupCard({ detail, exerciseName, onPress }) {
  const t = useTheme();
  return (
    <Press
      style={[styles.card, { backgroundColor: t.colors.surface }]}
      onPress={onPress}
      testID="volyume-btn-add-warmups"
      label={`Smart warm-up before ${exerciseName || 'this exercise'}`}
      accessibilityHint={detail || undefined}
    >
      <Icon name="flame-outline" role="row" />
      <View style={styles.words}>
        <Type role="label">Smart warm-up</Type>
        {detail ? <Type role="detail" tone="muted">{detail}</Type> : null}
      </View>
      <Icon name="plus" role="row" />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    marginTop: pv.space.md,
    paddingVertical: pv.space.sm,
    paddingHorizontal: pv.space.lg,
    borderRadius: pv.round.panel,
  },
  words: { flex: 1, minWidth: 0 },
});
