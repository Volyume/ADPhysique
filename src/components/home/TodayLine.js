import React from 'react';
import { View, StyleSheet } from 'react-native';
import Press from '../Press';
import Text from '../Text';
import DismissButton from '../DismissButton';
import Icon from '../Icon';
import {
  colors, spacing, radius, type, circle,
} from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { TodayAttentionRow, ATTENTION_ACTION } from './TodayDesign';

/**
 * TodayLine — Campaign 22 Phase 2, Stage 1. The single P1 idiom.
 *
 * HOME-TODAY-UX-SPEC.md §16 (container findings) + §17 (region R2): "single
 * quiet tinted row, no border-in-border, one accent". This replaces FIVE
 * banner idioms (coach decision, trial value, deload/recovery, nutrition
 * phase, activation) plus the bottom check-in nudge card and the always-on
 * RecoveryStateCard row with ONE presentation. Which fact occupies the row on
 * any given render is decided entirely upstream by
 * `src/lib/home/todayLineArbiter.js` (a pure resolver); this component knows
 * nothing about coaching, trials or recovery — it renders whatever single
 * `item` it is handed, or nothing.
 *
 * Presentation only, per the build brief: no data logic here.
 *
 * D231 (app layout rework, batch 1): an item with `wrap: true` is shown in full
 * (no two-line clamp). The three occupants that moved onto the line from
 * unclamped cards and rows set it, so a long limitation sentence or a large
 * system text size never cuts a question off. Every other item keeps the clamp.
 *
 * @param {{ item: { key: string, text: string, onPress: Function,
 *   onDismiss?: Function|null, accessibilityLabel?: string, wrap?: boolean } | null,
 *   testID?: string }} props
 */
function TodayLine({ item, testID }) {
  const t = useTheme();
  if (!item) return null;

  const { text, onPress, onDismiss, accessibilityLabel, wrap } = item;
  if (t.redesign) {
    // LOC-742 Step 4 (review items 46 and 50): the plain attention row, the
    // same pattern for every occupant: the words, the action word and a
    // chevron between two hairlines, no tinted fill and no underlined link.
    // The occupant, its tap and its dismissal are the arbiter's, unchanged.
    return (
      <TodayAttentionRow
        text={text}
        actionLabel={ATTENTION_ACTION[item.key] ?? 'Open'}
        onPress={onPress}
        onDismiss={onDismiss}
        accessibilityLabel={accessibilityLabel}
        wrap={wrap}
        testID={testID}
      />
    );
  }
  const live = {
    row: { backgroundColor: t.colors.primaryBg },
    accent: { backgroundColor: t.colors.primary },
    text: { ...t.type.bodySm, color: t.colors.textPrimary },
  };

  return (
    <Press
      label={accessibilityLabel || text}
      style={[styles.row, live.row]}
      onPress={onPress}
      testID={testID}
    >
      {/* The single accent: one dot, one colour. No per-occupant icon set —
          that would reintroduce the "five idioms" problem this component
          exists to close. */}
      <View style={[styles.accent, live.accent]} />
      <Text style={[styles.text, live.text]} numberOfLines={wrap ? undefined : 2}>{text}</Text>
      {onDismiss ? (
        <DismissButton
          onPress={onDismiss}
          label={`Dismiss: ${accessibilityLabel || text}`}
          testID={testID ? `${testID}-dismiss` : undefined}
        />
      ) : (
        <Icon name="chevron" role="inline" color={t.colors.primary} />
      )}
    </Press>
  );
}

export default React.memo(TodayLine);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xxs,
  },
  accent: {
    width: 6,
    height: 6,
    borderRadius: circle(6),
    backgroundColor: colors.primary,
  },
  text: { ...type.bodySm, flex: 1, color: colors.textPrimary },
});
