/**
 * PlanWeekCard — "Your plan week", the first object on the Progress root and
 * on Consistency (register D214 addendum 1, Q5 = A; plan
 * `docs/audit/progress-recovery-consistency-audit-2026-10-01/00-AUDIT-AND-PLAN.md`
 * sections 7.1 item 2 and 7.3 item 2).
 *
 * One card, rendered from ONE view-model (`buildPlanWeekSummary`,
 * `src/lib/progress/planWeek.js`), so the two screens print the same count,
 * the same next session and the same seven cells:
 *
 *   2 of 4  sessions
 *   in week 2 of your plan · Upper A is next
 *   ● ○ ● ◎ ○ ○ ○
 *   M T W T F S S
 *
 * The count is the PLAN week (completed over required for the week the
 * programme is on), named as such so it is never read as Monday to Sunday;
 * the seven cells are the Monday-anchored calendar week, drawn through the
 * live Community `DayDots` in its ink tone (a trained day in `textSecondary`,
 * today ringed in `textPrimary`, no amber: a fact, never the thing to do),
 * with the weekday initials under them so the row reads as a week at a
 * glance. Without a plan the card reads "2 sessions so far this week" (the
 * week is still open, D214 addendum 9, P13) and keeps the cells. No streak, no
 * "days left", no instruction (D166, D204).
 *
 * Accessibility: the card is one group whose label is the view-model's own
 * sentence; the dots carry DayDots' spoken "Trained so far this week: Mon, Wed"
 * inside it.
 *
 * `children` (the lead's landing fix for lane 3, plan 7.1 item 2 "one
 * Card"): the Progress root renders this week's volume line and bar inside
 * the same card, under a hairline, so the week is one object as the mockup
 * draws it. The children and the seven cells sit OUTSIDE the accessible
 * group (the group is the inner summary view: the count and the subline),
 * so the cells' own spoken days and the children's controls stay reachable
 * by a screen reader; Consistency passes no children and the card is
 * unchanged there.
 *
 * `embedded` (D231, app layout rework, batch 2): Train draws the same week
 * INSIDE its active plan card, so there is no Card shell of its own (a card in a
 * card), and the subline drops the "in week N of your plan" half the plan card's
 * own "Week N of M" line already says, keeping only what is new: the next session
 * ("Upper A is next") or "Every session done". The count, the words and the seven
 * cells are the view-model's, untouched.
 *
 * Live theme (`useTheme`): the frozen block holds layout only.
 */
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Card from './Card';
import DayDots from './community/DayDots';
import { SegmentBar, StatusMark } from './WorkoutMarks';
import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';

/**
 * @param {{ summary: import('../lib/progress/planWeek').PlanWeekSummary, testID?: string }} props
 */
export default function PlanWeekCard({ summary, testID = 'plan-week-card', children = null, embedded = false }) {
  const t = useTheme();
  if (!summary) return null;
  const Shell = embedded ? View : Card;
  const subline = embedded ? embeddedSubline(summary) : summary.subline;
  return (
    <Shell testID={testID}>
      <View accessible accessibilityLabel={summary.accessibilityLabel} testID="plan-week-summary">
      <View style={styles.headline} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[t.type.h2, { color: t.colors.textPrimary }]} testID="plan-week-number">
          {summary.headlineNumber}
        </Text>
        <Text style={[t.type.bodyStrong, { color: t.colors.textPrimary }]} testID="plan-week-words">
          {summary.headlineWords}
        </Text>
      </View>
      {t.redesign && summary.hasPlan && summary.required > 0 ? (
        // LOC-742 Step 5 (review item 9): the approved week bar, one segment per
        // required session (done charcoal, the next one amber), from the same
        // view-model counts the headline prints.
        <SegmentBar total={summary.required} done={summary.done} current={!summary.weekComplete} />
      ) : null}
      {subline ? (
        <View style={t.redesign && summary.hasPlan ? styles.nextRow : null}>
          {t.redesign && summary.hasPlan ? (
            // The approved markers: an amber filled circle with a play symbol for the
            // next session, a filled charcoal tick when every session is done. The
            // words beside the mark say the same, so amber is never the only carrier.
            <StatusMark state={summary.weekComplete ? 'done' : 'next'} size={24} />
          ) : null}
          <Text
            style={[t.type.bodySm, styles.subline, t.redesign && summary.hasPlan && styles.nextText, { color: t.colors.textSecondary }]}
            testID="plan-week-subline"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {subline}
          </Text>
        </View>
      ) : null}
      </View>
      {/* The cells are a SIBLING of the summary group, so DayDots' own spoken
          "Trained so far this week: Mon, Wed" stays reachable (an accessible ancestor would
          swallow it, D214 addendum 6, lane 3 review 1); VoiceOver reads the
          sentence, then the days. */}
      <View style={styles.cells}>
        <DayDots days={summary.trainedDays} todayKey={summary.todayKey} tone="ink" size="cell" initials />
      </View>
      {children ? (
        <View style={[styles.under, { borderTopColor: t.colors.borderSubtle }]} testID="plan-week-under">
          {children}
        </View>
      ) : null}
    </Shell>
  );
}

// The embedded subline: only what the plan card's own block line does not say.
function embeddedSubline(summary) {
  if (!summary.hasPlan) return null;
  const lead = summary.weekComplete ? 'Every workout done' : (summary.nextName ? `${summary.nextName} is next` : null);
  return [lead, summary.accountNote].filter(Boolean).join(' · ') || null;
}

const styles = StyleSheet.create({
  headline: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  subline: { marginTop: spacing.xxs },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  nextText: { flex: 1, marginTop: 0 },
  cells: { marginTop: spacing.md },
  under: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1 },
});
