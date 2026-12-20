/**
 * NextInPlanCard -- the Recovery screen's top card (register D219 lane B4;
 * design 5.1 and 5.2 of docs/audit/plan-builder-science-2026-10-04/).
 *
 *   Next in your plan: Upper B
 *   Chest, back, biceps and triceps.
 *   Every muscle in it is estimated recovered by tomorrow morning.
 *
 *   Estimated recovered                       (said once, over the rows: LOC-866, F-432)
 *     Chest     by tomorrow morning
 *     Back      now
 *     Biceps    now
 *               Focus: you picked biceps to bring up.
 *     Triceps   by this evening
 *
 * It is always the plan's own next session (founder, 2026-10-04: "Next workout
 * should be planned as the plan builds it"): built by nextInPlan.js from the
 * programme position, the one authority Home reads, never from readiness, so no
 * surface recommends another session. Each muscle line is its own estimate,
 * rounded to a part of the day because every estimate carries a band of about
 * 25%; they are forecasts of readiness, never a statement that the person
 * trains then (there are no scheduled training days). Tapping a muscle opens
 * its detail: what the plan intends for it, this week's sets and where they sit
 * against the evidence bands, its own recovery clock, the estimate with its
 * range and the spacing of its sessions (muscleDetail.js), so a muscle the plan
 * raised reads inside its focus range with the reason and "biceps recover
 * quicker than back" is shown as two estimates.
 *
 * D204: it describes, it never tells anyone to train, rest or monitor
 * themselves. Facts are ink: no amber, warning, success or error colour. Pure
 * presentation: no I/O, never imports `../lib/database`.
 *
 * Props:
 *   card          nextInPlan.buildNextInPlanCard's result (never null here)
 *   nowMs         the loader's own "now", so every clause agrees
 *   weekByMuscle  muscleDetail.weekFigures' result, or null
 *   learnedSpeed  true when the recovery speed learned from the lifts is in
 *                 use (D210), so the detail's "Based on" names it (D223)
 *   sessionSplits buildMuscleSessionSplits' result, so the detail's sessions
 *                 name main and helper sets as the list's do (D223)
 */
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Card from './Card';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import CollapsibleSection from './CollapsibleSection';
import LabelValueRow from './LabelValueRow';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { MuscleDetail } from './MuscleRecoveryList';

const S = redesignTokens.space;

export default function NextInPlanCard({
  card, nowMs, weekByMuscle = null, learnedSpeed = false, sessionSplits = null,
}) {
  const t = useTheme();
  const stacked = useStackAtLargeText();
  const [openMuscle, setOpenMuscle] = useState(null);
  // Design round 4 (2026-12-20, X-013): the six muscle rows were 350 px under the answer; they sit behind one row.
  const [rowsOpen, setRowsOpen] = useState(false);
  if (!card) return null;

  return (
    <Card style={styles.card} testID="next-in-plan-card">
      <Type role="section" accessibilityRole="header">{card.title}</Type>
      {card.musclesLine ? <Type role="sub" tone="muted">{card.musclesLine}</Type> : null}
      {card.sessionLine ? <Type role="label">{card.sessionLine}</Type> : null}
      {card.muscles.length > 0 ? (
        <CollapsibleSection title="Muscle by muscle" first inPanel open={rowsOpen} onToggle={() => setRowsOpen((v) => !v)}>
          <View style={styles.lines}>
            {/* F-432: "estimated recovered" is said once, here; each row shows only its own figure. */}
            {card.rowsHeading ? <Type role="detail" tone="muted">{card.rowsHeading}</Type> : null}
            {card.muscles.map((line) => {
              const expanded = openMuscle === line.muscle;
              return (
                <View key={line.muscle}>
                  <Press
                    style={styles.line}
                    onPress={() => setOpenMuscle(expanded ? null : line.muscle)}
                    accessibilityState={{ expanded }}
                    label={line.a11y}
                    accessibilityHint={expanded ? 'Hides the detail behind this estimate' : 'Shows the detail behind this estimate'}
                  >
                    {/* LabelValueRow: the name and its figure share the line, and at large text the
                        figure drops under the name instead of overlapping it (F-221, F-432). */}
                    <View style={[styles.lineTop, stacked && styles.lineTopStacked]}>
                      <View style={styles.lineText}>
                        <LabelValueRow label={line.name} value={line.figure ?? line.text} />
                      </View>
                      <Icon name={expanded ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
                    </View>
                    {line.roleLine ? <Type role="detail" tone="muted">{line.roleLine}</Type> : null}
                  </Press>
                  {expanded ? (
                    <MuscleDetail
                      muscle={line.muscle}
                      entry={line.entry}
                      role={line.role}
                      week={weekByMuscle?.[line.muscle] ?? null}
                      nowMs={nowMs}
                      learnedSpeed={learnedSpeed}
                      splits={sessionSplits?.[line.muscle]}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        </CollapsibleSection>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: S.sm },
  lines: { gap: S.xs, marginTop: S.xs },
  line: { minHeight: 48, justifyContent: 'center', gap: S.xs },
  lineTop: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  lineTopStacked: { alignItems: 'flex-start' },
  lineText: { flex: 1, minWidth: 0 },
});
