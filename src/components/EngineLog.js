/**
 * EngineLog
 *
 * The coaching-decision log from the retired Athlete Hub dashboard, now
 * shown on the Coach tab inside the Strategic journal. Lists recent engine
 * adaptations (set added/dropped, deload, exercise rotation) plus
 * rep-regression warnings detected from logged sets. Collapsible.
 *
 * LOC-866 (piece 9): drawn from the shared parts (grey panel, Press, Type roles, Icon roles) like the Past
 * decisions screen that holds it; the rep-regression line is ink, never a warning colour (the words carry it).
 *
 * Voice rules: CLAUDE.md. No em dashes.
 */
import { useState, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import { MUSCLE_DISPLAY_NAMES, isTrendEligibleRow } from '../lib/algorithms';
import { exerciseNameFor } from '../lib/exercise/lookup';
import { getRecentAdaptationEvents, getCompletedWorkoutSets, getExerciseLookup } from '../lib/database';
import InfoTooltip from './InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import { plural } from '../lib/displayFormat';

// Detects exercises with 2+ consecutive weeks of declining average reps
// (a >= 2 rep drop each week), a sign the load may be too high.
//
// D218 (founder order 2026-10-03, audit F-15): the average reads only sets
// whose reps ARE a rep count: a trend-eligible row (isTrendEligibleRow: no
// warm-up, myo-reps or rest-pause row, whose reps are the SUM of the efforts,
// and no explosive or circuit row, the EL-7 trend rule) of an exercise that
// is not a duration or distance type (their "reps" are seconds and metres).
// Any of those could create or hide a regression before. The warning's name
// is the shared lookup rule (the row's name, else a set's own snapshot, else
// "Exercise"), never "Unknown exercise".
function detectRepRegressions(sets, exerciseMap) {
  const now = Date.now();
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const byExerciseWeek = {};
  for (const set of sets) {
    if (!isTrendEligibleRow(set)) continue;
    const ts = set.createdAt ?? set.created_at ?? 0;
    const weeksAgo = Math.floor((now - ts) / WEEK_MS);
    if (weeksAgo > 2) continue;
    const exId = set.exerciseId ?? set.exercise_id;
    if (!exId) continue;
    const row = exerciseMap?.[exId];
    const exType = row?.exerciseType ?? row?.exercise_type ?? 'weight_reps';
    if (exType === 'duration' || exType === 'distance') continue;
    if (!byExerciseWeek[exId]) byExerciseWeek[exId] = {};
    if (!byExerciseWeek[exId][weeksAgo]) byExerciseWeek[exId][weeksAgo] = [];
    byExerciseWeek[exId][weeksAgo].push(set);
  }
  const warnings = [];
  for (const [exId, weeks] of Object.entries(byExerciseWeek)) {
    const w0 = weeks[0] ?? [];
    const w1 = weeks[1] ?? [];
    const w2 = weeks[2] ?? [];
    if (w0.length < 2 || w1.length < 2 || w2.length < 2) continue;
    const avg = arr => arr.reduce((s, x) => s + (x.actualReps ?? x.actual_reps ?? 0), 0) / arr.length;
    const r0 = avg(w0); const r1 = avg(w1); const r2 = avg(w2);
    if (r1 - r0 >= 2 && r2 - r1 >= 2) {
      warnings.push({
        id: `reg_${exId}`,
        exerciseName: exerciseNameFor(exerciseMap, w0[0]),
        reason_text: `Avg reps: ${Math.round(r2 * 10) / 10} -> ${Math.round(r1 * 10) / 10} -> ${Math.round(r0 * 10) / 10} over 3 weeks, a sign the load may be too high.`,
      });
    }
  }
  return warnings;
}

const S = redesignTokens.space;

export default function EngineLog({ userId }) {
  const t = useTheme();
  const [adaptationHistory, setAdaptationHistory] = useState([]);
  const [repWarnings, setRepWarnings] = useState([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const events = await getRecentAdaptationEvents(userId, 4);
      setAdaptationHistory((events || []).slice(0, 12));
    } catch (_) {}
    try {
      // D218 (audit F-15): the shared exercise lookup (unfiltered,
      // survivor-aware); its ids, retired ones included, answer with a row.
      const [sets, lookup] = await Promise.all([
        getCompletedWorkoutSets(userId),
        getExerciseLookup(),
      ]);
      const exMap = Object.fromEntries(lookup?.byId ?? []);
      setRepWarnings(detectRepRegressions(sets || [], exMap));
    } catch (_) {}
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (adaptationHistory.length === 0 && repWarnings.length === 0) return null;

  const count = repWarnings.length + adaptationHistory.length;
  const rule = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel };

  return (
    <Card padding="md" style={styles.card}>
      {/* AY-5 (2026-07-09 design audit): expanded-state so the disclosure is
          screen-reader navigable (matches CollapsibleSection.js's convention). */}
      <View style={styles.header}>
        <Press
          label={`Coaching log, ${count} recent coaching decisions`}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          style={styles.headerMain}
          onPress={() => setOpen(v => !v)}
        >
          <View style={styles.headerCopy}>
            <Type role="label">Coaching log</Type>
            <Type role="detail" tone="muted">{`${count} recent coaching decisions`}</Type>
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
        </Press>
        {/* U-F-5: define what the log is, in plain English, on the header. */}
        <InfoTooltip text={GLOSSARY.engineLog} size={15} />
      </View>

      {open && (
        <View style={styles.body}>
          {repWarnings.map((w, i) => (
            <View key={w.id || `reg_${i}`} style={[styles.row, rule]}>
              <Icon name="alert-circle-outline" role="inline" color={t.colors.textMuted} />
              <View style={styles.rowCopy}>
                <View style={styles.regTitleRow}>
                  <Type role="label">{`${w.exerciseName}: Rep regression`}</Type>
                  {/* U-F-5: define "rep regression" in lay terms (once is enough). */}
                  {i === 0 && <InfoTooltip text={GLOSSARY.repRegression} size={13} />}
                </View>
                {w.reason_text ? <Type role="detail" tone="muted" style={styles.reason}>{w.reason_text}</Type> : null}
              </View>
            </View>
          ))}
          {adaptationHistory.map((event, i) => {
            const icon =
              event.decision === 'add_set' ? 'trending-up' :
              event.decision === 'drop_set' ? 'trending-down' :
              event.decision === 'deload_trigger' ? 'warning-outline' :
              event.decision === 'rotate_exercise' ? 'swap-horizontal' :
              'remove-outline';
            const muscleLabel = MUSCLE_DISPLAY_NAMES[event.muscle] || event.muscle || 'Unknown';
            const date = event.created_at
              ? new Date(event.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
              : '';
            return (
              <View key={event.id || i} style={[styles.row, (i > 0 || repWarnings.length > 0) && rule]}>
                <Icon name={icon} role="inline" color={t.colors.textMuted} />
                <View style={styles.rowCopy}>
                  <Type role="label">
                    {muscleLabel}
                    {event.delta != null && event.delta !== 0 ? ` ${event.delta > 0 ? '+' : ''}${event.delta} ${plural(Math.abs(event.delta), 'set')}` : ''}
                  </Type>
                  {event.reason_text ? <Type role="detail" tone="muted" style={styles.reason}>{event.reason_text}</Type> : null}
                </View>
                <Type role="detail" tone="muted">{date}</Type>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: S.sm },
  header: { flexDirection: 'row', alignItems: 'center', columnGap: S.sm },
  headerMain: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: S.sm, minHeight: 48 },
  headerCopy: { flex: 1, minWidth: 0 },
  body: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.sm, paddingVertical: S.sm },
  rowCopy: { flex: 1, minWidth: 0 },
  regTitleRow: { flexDirection: 'row', alignItems: 'center', columnGap: S.xs },
  reason: { marginTop: S.xs },
});
