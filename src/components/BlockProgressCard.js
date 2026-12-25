import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import { colors, fontScaleCaps, spacing, radius, type, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useGlyphScale from '../hooks/useGlyphScale';
import InfoTooltip from './InfoTooltip';
import PressableCard from './PressableCard';
import { NavRow } from './NavRow';
import SectionHeader from './SectionHeader';
import { plural } from '../lib/displayFormat';

/**
 * "This week's plan": planned vs actual weekly sets per muscle for the current
 * training block week. Used on the Consistency screen to show how the plan week
 * is tracking against the planned set count for each muscle in the active block.
 *
 * D214 (Consistency elevation, lane 4; plan
 * `docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 00-AUDIT-AND-PLAN.md` section 7.3 item 5, CS-7, CS-8, CS-9, CS-10):
 *   - the header names what the rows count and when: "Sets done so far this
 *     plan week", with "2 of 4 sessions done" beside it when a plan position
 *     exists, and an (i) saying a plan week starts on the day the block started
 *     (CS-8: this card counts the BLOCK week, the load and the grid count
 *     Monday weeks, and the screen never said so);
 *   - "5 of 12" in words, not "5/12";
 *   - the fill is ink (`textSecondary`) at every level: the yellow at 70 to 99%
 *     and the amber at 100% contradicted the heatmap one tap away (CS-10), and a
 *     plan row is a fact, never the thing to do;
 *   - the effort line ("This week's effort: 3 of 5") moved to the block card,
 *     where the week is, so "a recovery week" is named in one place only.
 *
 * Props:
 *   blockProgress     [{ muscle, label, actual, planned }]
 *   currentMesoWeek   { awaitingDecision } | null: a finished block says so
 *   planWeek          { done, required } | null: the plan week's completed and
 *                      required sessions (planWeek.js's own summary); null with
 *                      no readable plan, and the clause is left out
 *   onPress           optional. When provided the card renders through the
 *                      shared PressableCard primitive (accessibilityRole
 *                      "button", a hint that it opens the volume-by-muscle
 *                      heatmap) instead of a plain View.
 */
// The fewest muscle rows shown while the rest are folded away.
const MIN_ROWS = 6;

export default function BlockProgressCard({ blockProgress, currentMesoWeek, planWeek = null, onPress }) {
  // CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
  // theme (src/hooks/useTheme.js). See buildLiveStyles' header comment
  // (defined further down this file, after the frozen `styles` block).
  const t = useTheme();
  // LQ7-006 (2026-12-20): the volume bars grow with the text (6 dp at normal text, 12 at 2.0x).
  const barGrow = useGlyphScale();
  const barH = barGrow > 1 ? { height: Math.round(spacing.xs2 * barGrow) } : null;
  const live = buildLiveStyles(t);
  const stack = useStackAtLargeText();
  // Design round 6 (V6-004 / V5-011, 2026-12-20): the muscles with sets done lead, the rest sit behind a last row, so a
  // week with six muscles worked is six rows and not seventeen. At least MIN_ROWS show so an empty week is not blank.
  const [showAll, setShowAll] = useState(false);
  if (!blockProgress || blockProgress.length === 0) return null;

  const finishedText = currentMesoWeek?.awaitingDecision ? 'Block finished' : null;
  const required = Number.isFinite(planWeek?.required) && planWeek.required > 0 ? planWeek.required : null;
  const sessionsText = required != null && Number.isFinite(planWeek?.done)
    ? `${planWeek.done} of ${required} ${plural(required, 'workout')} done`
    : null;
  // Design audit r8 V-077: the heading is one short phrase; the sessions count is a muted line inside the panel.
  // A finished block has no plan week: its rows count Monday to now, the week the card above names.
  const finished = !!currentMesoWeek?.awaitingDecision;
  const headerText = finished ? 'Sets done so far this week' : 'Sets done so far this plan week';

  // Design pass 2026-12-19 (item 3): in the redesign this is the kit SectionHeader, whose info glyph sits right
  // after the last word even when the title wraps to a second line.
  const planWeekInfo = (
    <InfoTooltip
      size={12}
      text={finished ? 'Your block is finished, so these rows count the sets logged since Monday, against the recovery week sets for each muscle. A set counts once for the muscle it works most and half for each muscle that helps.' : 'Plan weeks run for seven days from the day your block started, so a plan week can begin on any day of the week. These rows count the sets logged during this plan week, against the sets planned for each muscle. A set counts once for the muscle it works most and half for each muscle that helps.'}
    />
  );
  const header = t.redesign ? (
    <SectionHeader title={headerText} info={planWeekInfo} />
  ) : (
    <View style={styles.header}>
      <Text style={[styles.title, live.title]}>{headerText}</Text>
      {/* CS-8: the plan week is the BLOCK's, not Monday to Sunday. */}
      {planWeekInfo}
    </View>
  );

  const withSets = blockProgress.filter((p) => p.actual > 0);
  const ordered = [...withSets, ...blockProgress.filter((p) => !(p.actual > 0))];
  const shownCount = Math.max(withSets.length, MIN_ROWS);
  const visibleRows = showAll || ordered.length <= shownCount ? ordered : ordered.slice(0, shownCount);
  const hiddenCount = ordered.length - visibleRows.length;

  // A panel whose last child is a NavRow takes no bottom inset of its own (the Lifts and Recovery panels' rule; spacing pass,
  // lead ruling 2026-12-23).
  const endsInRow = hiddenCount > 0 || showAll;

  // The pressable card is one stop for a screen reader, so its name carries the figures it draws.
  const spoken = [
    headerText, sessionsText, finishedText,
    ...visibleRows.map((p) => `${p.label}: ${p.actual} of ${p.planned} ${plural(p.planned, 'set')} so far`),
  ].filter(Boolean).map((part) => String(part).replace(/[.\s]+$/, '')).join('. ');

  const cardContent = (
    <>
      {sessionsText ? <Text style={[styles.finished, live.finished]} testID="block-progress-sessions">{sessionsText}</Text> : null}
      {finishedText ? <Text style={[styles.finished, live.finished]}>{finishedText}</Text> : null}
      {visibleRows.map(p => {
        const pct = p.planned > 0 ? Math.min(1, p.actual / p.planned) : 0;
        return (
          <View
            key={p.muscle}
            style={[styles.row, stack && styles.rowStacked]}
            accessibilityRole="text"
            accessibilityLabel={`${p.label}: ${p.actual} of ${p.planned} ${plural(p.planned, 'set')} so far`}
          >
            {stack ? (
              // Round 2 (M-015): at large text the muscle and its count share a line above the bar, both at the reading
              // size (they were held at the chrome cap, 13 beside 2x copy), the muscle free to wrap.
              <>
                <View style={styles.rowHead}>
                  <Text style={[styles.muscleStacked, live.muscle]}>{p.label}</Text>
                  <Text style={[styles.sets, live.sets, styles.setsStacked]}>{`${p.actual} of ${p.planned}`}</Text>
                </View>
                <View style={[styles.barBg, live.barBg, styles.barStacked, barH]}>
                  <View style={[styles.barFill, live.barFill, { width: `${Math.round(pct * 100)}%` }]} />
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.muscle, live.muscle]} numberOfLines={1} maxFontSizeMultiplier={fontScaleCaps.chrome}>{p.label}</Text>
                <View style={[styles.barBg, live.barBg, barH]}>
                  <View style={[styles.barFill, live.barFill, { width: `${Math.round(pct * 100)}%` }]} />
                </View>
                <Text style={[styles.sets, live.sets]} maxFontSizeMultiplier={fontScaleCaps.chrome}>{`${p.actual} of ${p.planned}`}</Text>
              </>
            )}
          </View>
        );
      })}
      {hiddenCount > 0 || showAll ? (
        // Usability round one (R1-7, X-013 on Recovery): the disclosure is the panel's last row, a NavRow with the chevron,
        // not a bare text link.
        <NavRow
          inPanel
          label={showAll ? 'Show fewer muscles' : 'Show all muscles'}
          onPress={() => setShowAll((v) => !v)}
          expanded={showAll}
          accessibilityLabel={showAll ? 'Show fewer muscles' : 'Show all muscles'}
        />
      ) : null}
    </>
  );

  // D214 addendum 6 (lane 4 review S5): the header and its (i) render OUTSIDE
  // the pressable card, since a child of an accessible control cannot be
  // reached by a screen reader (the D201 addendum 9 precedent); the control
  // is named by the header's own sentence.
  if (onPress) {
    return (
      <View style={styles.wrap}>
        {header}
        <PressableCard
          style={[styles.card, live.card, t.redesign && styles.panel, endsInRow && styles.endsInRow]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint="Opens weekly volume by muscle"
        >
          {cardContent}
        </PressableCard>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {header}
    <View style={[styles.card, live.card, t.redesign && styles.panel, endsInRow && styles.endsInRow]}>
      {cardContent}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: redesignTokens.space.headingGap },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  endsInRow: { paddingBottom: 0 },
  // Design pass round 2 (2026-12-19): the kit panel (Card): radius 12, no outline, so the text sits 16 in (it was
  // radius 16 with a 1 px outline, a 17 px inset).
  panel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge },
  // Audit #56: the (i) sits right after the words, as it does on "Your block".
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...type.label,
    flexShrink: 1,
    color: colors.textPrimary,
  },
  // Design round 3 (2026-12-20, X-028): nothing on this card is below the kit caption size (13); it was 11.
  finished: {
    ...type.bodySm,
    color: colors.textMuted,
  },
  // Design round 6 (V6-004): 13 type on a row at least 28 tall, so the rows read and are not a ruled table.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 28,
  },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.xs },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  muscleStacked: { flex: 1, minWidth: 0 },
  setsStacked: { width: undefined, flexShrink: 0 },
  barStacked: { flex: 0, alignSelf: 'stretch' },
  muscle: {
    width: 96,
    ...type.label,
    color: colors.textSecondary,
  },
  barBg: {
    flex: 1,
    height: spacing.xs2,
    borderRadius: radius.xs,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.xs,
    backgroundColor: colors.textSecondary,
  },
  sets: {
    width: 64,
    ...type.num('bodySm'),
    color: colors.textMuted,
    textAlign: 'right',
  },
});

// CP-10 stage 4 tail (theming, remaining components, 2026-07-10): live
// override for the frozen `styles` block above, same "frozen base + live
// override" pattern as WorkoutSummaryScreen.js's buildLiveStyles. header/row
// have no colour tokens of their own. The fill is ink at every level (D214,
// CS-10): no yellow, no amber.
function buildLiveStyles(t) {
  return {
    card: { backgroundColor: t.colors.surface, borderColor: t.colors.borderSubtle },
    title: { ...t.type.label, color: t.colors.textPrimary },
    finished: { ...t.type.bodySm, color: t.colors.textMuted },
    muscle: { ...t.type.label, color: t.colors.textSecondary },
    // Round 7 (LP6-001): light draws the empty track in the meter grey (1.62:1 on the panel), the pale fill was 1.12:1; dark is unchanged.
    barBg: { backgroundColor: redesignTokens.color.meterTrack ?? t.colors.surface2 },
    barFill: { backgroundColor: t.colors.textSecondary },
    sets: { ...t.type.num('bodySm'), color: t.colors.textMuted },
  };
}
