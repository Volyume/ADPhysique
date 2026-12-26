import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Text from './Text';
import { colors, fontScaleCaps, fontSize, fontWeight, spacing, type, circle, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { plural } from '../lib/displayFormat';
import { PROGRESSION } from '../lib/structure/rulebook';

/**
 * BlockShapeCard (COMP-010), the shape of the training block as a row of
 * week dots with a jargon-free effort arc: Ease in -> Build -> Build ->
 * Push -> Push -> Recover (six-week block, read off the reps-in-reserve ladder). Makes periodisation visible and turns the recovery week
 * into a destination ("recovery week in N"), not a dip.
 *
 * Pure render. The effort phase per week follows the plan's ladder for the
 * six-week block (see PHASE_WORD) and is derived structurally (first week
 * eases in, last is recovery, the one before it is the peak/push, the rest
 * build) for the older five-week schedule. No RIR, no numbers on the dots; effort is the one word.
 *
 * Copy is house voice (no em dashes); the five effort words are
 * founder-approved in principle (Push chosen over Peak per the blueprint).
 *
 * D214 (plan 7.0 rule 3, "amber only on an action, at most one per screen,
 * never on a fact"; CS-19): the dots are ink. Past weeks filled in
 * `textMuted`, future weeks outlined, the current week ringed in
 * `textPrimary` (the DayDots "today" idiom), the recovery week a DASHED
 * outline so it differs by shape, not by an amber tint; the current week's
 * word is `textPrimary`. Where you are in the block is a fact.
 */
// T7 (elite coaching standards round one, 2026-12-20): the word comes from the
// plan's own reps-in-reserve ladder (structure/rulebook PROGRESSION.rirLadder,
// [3, 2, 2, 1, 1, 4]), never from the week index, so the card and the plan can
// not disagree again: 3 in reserve = Ease in, 2 = Build, 1 = Push, 4 = Recover.
// A block of any other length (the five-week schedule) keeps the structural
// reading, which has no ladder to follow.
const WORD_FOR_RIR = { 3: 'Ease in', 2: 'Build', 1: 'Push', 4: 'Recover' };
export const PHASE_WORD = (i, n, pushFrom = null) => {
  // "Keep building": the weeks the plan was made with keep their words, and every build week after them is a Push week.
  if (Number.isInteger(pushFrom) && pushFrom >= 2 && i < n - 1) {
    return i + 1 >= pushFrom ? 'Push' : PHASE_WORD(i, pushFrom + 1);
  }
  const ladder = PROGRESSION.rirLadder;
  if (n === ladder.length && WORD_FOR_RIR[ladder[i]]) return WORD_FOR_RIR[ladder[i]];
  if (i === 0) return 'Ease in';
  if (i === n - 1) return 'Recover';
  if (i === n - 2) return 'Push';
  return 'Build';
};

export default function BlockShapeCard({ weekIndex, plannedWeeks, isDeload = false, finished = false, compact = false, keepBuilding = null }) {
  // Round 5 (LQ-008): the week dots grow with the text up to 1.3 (14 dp becomes 18, the current 16 becomes 21).
  const { fontScale } = useWindowDimensions();
  const grow = Math.min(Math.max(Number(fontScale) || 1, 1), 1.3);
  const dotPx = Math.round(14 * grow);
  const currentPx = Math.round(16 * grow);
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const n = Number.isFinite(plannedWeeks) && plannedWeeks >= 2 ? Math.round(plannedWeeks) : null;
  if (!n) return null;

  // Current dot: the deload always lands on the recovery (last) dot.
  // A finished block (awaitingDecision) has no current dot at all: every
  // week including recovery is done, and claiming a live week here is the
  // dishonesty Stage 1 (blueprint-adaptive-mesocycle §3.5) removes.
  const current = finished ? n : (isDeload ? n - 1 : Math.min(Math.max((weekIndex || 1) - 1, 0), n - 1));
  const pushFrom = keepBuilding?.from ?? null;
  const word = PHASE_WORD(current, n, pushFrom);
  const weeksToRecovery = (n - 1) - current; // dots from here to the recovery dot

  let line;
  if (finished) {
    line = 'Block finished. Sets stay as light as a recovery week until you choose what comes next.';
  } else if (isDeload || current === n - 1) {
    line = 'Recovery week. Lighter on purpose: fewer sets and easier effort, so fatigue clears before the next block.';
  } else if (keepBuilding?.on && weeksToRecovery >= 2) {
    // The recovery week moves on with each week until the person takes it, so no week is named for it.
    line = `Week ${current + 1} of ${n} · ${word} · Building on`;
  } else if (current === n - 2) {
    // D214 addendum 9 (census K4, 6.14): the plan's own form, one line with the
    // week, the phase and what comes next. "Your hardest week of the block" is
    // gone: the phase word is structural (see PHASE_WORD), not read from the
    // plan's volumes, so nothing here may claim which week is hardest.
    line = `Week ${current + 1} of ${n} · Push · Recovery week next`;
  } else {
    // C5-P11-07 (D96): "recovery week in 5" carried no unit noun. The dot
    // row supplies the context, but the sentence alone did not say five
    // what. D214 addendum 9 (census K3, 6.14): the plan's form, "Week 2 of 6 ·
    // Build · recovery week in 4 weeks".
    line = `Week ${current + 1} of ${n} · ${word} · Recovery week in ${weeksToRecovery} ${plural(weeksToRecovery, 'week')}`;
  }

  return (
    <View style={[styles.card, compact && styles.cardCompact]} accessible accessibilityLabel={line}>
      <View style={styles.dotsRow}>
        {Array.from({ length: n }).map((_, i) => {
          const isRecovery = i === n - 1;
          const isCurrent = i === current;
          const isPast = i < current;
          return (
            <View key={i} style={styles.dotCol}>
              <View
                style={[
                  styles.dot, live.dot,
                  isRecovery && [styles.dotRecovery, live.dotRecovery],
                  isPast && [styles.dotPast, live.dotPast],
                  !isPast && !isCurrent && !isRecovery && [styles.dotFuture, live.dotFuture],
                  isCurrent && [styles.dotCurrent, live.dotCurrent],
                  grow > 1 && (isCurrent
                    ? { width: currentPx, height: currentPx, borderRadius: circle(currentPx) }
                    : { width: dotPx, height: dotPx, borderRadius: circle(dotPx) }),
                ]}
              />
              {!compact && (
                <Text style={[styles.dotLabel, live.dotLabel, isCurrent && [styles.dotLabelCurrent, live.dotLabelCurrent]]} numberOfLines={1} maxFontSizeMultiplier={fontScaleCaps.chrome}>
                  {PHASE_WORD(i, n, pushFrom)}
                </Text>
              )}
            </View>
          );
        })}
      </View>
      <Text style={[styles.line, live.line]}>{line}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  cardCompact: { gap: spacing.sm },
  dotsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dotCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
  dot: {
    width: 14, height: 14, borderRadius: circle(14),
    backgroundColor: colors.surface3, borderWidth: 1, borderColor: colors.border,
  },
  // Past weeks: quietly done. Future: outlined. Current: ringed in ink.
  // Recovery: a dashed outline, a destination that differs by shape.
  dotPast: { backgroundColor: colors.textMuted, borderColor: colors.textMuted },
  dotFuture: { backgroundColor: 'transparent', borderColor: colors.border },
  dotCurrent: {
    backgroundColor: colors.surface3, borderColor: colors.textPrimary, borderWidth: 1.5, borderStyle: 'solid',
    width: 16, height: 16, borderRadius: circle(16),
  },
  dotRecovery: { backgroundColor: 'transparent', borderColor: colors.textSecondary, borderStyle: 'dashed' },
  dotLabel: { fontSize: fontSize.micro, color: colors.textMuted },
  dotLabelCurrent: { color: colors.textPrimary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  line: { ...type.body, fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 19 },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles. card/
// cardCompact/dotsRow/dotCol have no colour tokens.
function buildLiveStyles(t) {
  return {
    dot: { backgroundColor: t.colors.surface3, borderColor: t.colors.border },
    dotPast: { backgroundColor: t.colors.textMuted, borderColor: t.colors.textMuted },
    dotFuture: { borderColor: t.colors.border },
    dotCurrent: { backgroundColor: t.colors.surface3, borderColor: t.colors.textPrimary },
    dotRecovery: { borderColor: t.colors.textSecondary },
    dotLabel: { fontSize: t.fontSize.micro, color: t.colors.textMuted },
    dotLabelCurrent: { color: t.colors.textPrimary },
    line: { ...t.type.body, fontSize: t.fontSize.sm, color: t.colors.textSecondary },
  };
}
