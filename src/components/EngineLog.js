/**
 * EngineLog
 *
 * The coaching-decision log from the retired Athlete Hub dashboard, now
 * shown on the Coach tab inside the Strategic journal. Lists recent engine
 * adaptations (set added/dropped, deload, exercise rotation) plus
 * rep-regression warnings detected from logged sets. Collapsible.
 *
 * Voice rules: CLAUDE.md. No em dashes.
 */
import { useState, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';

import { colors, fontSize, fontWeight, spacing, radius, type, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { MUSCLE_DISPLAY_NAMES, isTrendEligibleRow } from '../lib/algorithms';
import { exerciseNameFor } from '../lib/exercise/lookup';
import { getRecentAdaptationEvents, getCompletedWorkoutSets, getExerciseLookup } from '../lib/database';
import InfoTooltip from './InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';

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

export default function EngineLog({ userId }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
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

  return (
    <View style={[styles.card, live.card]}>
      {/* AY-5 (2026-07-09 design audit): expanded-state so the disclosure is
          screen-reader navigable (matches CollapsibleSection.js's convention). */}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Coaching log. ${repWarnings.length + adaptationHistory.length} recent coaching decisions`} accessibilityState={{ expanded: open }} style={styles.header} onPress={() => setOpen(v => !v)} activeOpacity={0.7}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconWrap, live.iconWrap]}>
            <Ionicons name="pulse" size={18} color={t.colors.primary} />
          </View>
          <View>
            <Text style={[styles.headerLabel, live.headerLabel]}>Coaching log</Text>
            <Text style={[styles.headerSub, live.headerSub]}>{repWarnings.length + adaptationHistory.length} recent coaching decisions</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {/* U-F-5: define what the log is, in plain English, on the header. */}
          <InfoTooltip text={GLOSSARY.engineLog} size={15} />
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={t.colors.textMuted} />
        </View>
      </TouchableOpacity>

      {open && (
        <View style={[styles.body, live.body]}>
          {repWarnings.map((w, i) => (
            <View key={w.id || `reg_${i}`} style={styles.row}>
              <Ionicons name="alert-circle-outline" size={14} color={t.colors.warning} />
              <View style={{ flex: 1 }}>
                <View style={styles.regTitleRow}>
                  <Text style={[styles.muscle, live.muscle, { color: t.colors.warning }]}>{w.exerciseName}: Rep regression</Text>
                  {/* U-F-5: define "rep regression" in lay terms (once is enough). */}
                  {i === 0 && <InfoTooltip text={GLOSSARY.repRegression} size={13} />}
                </View>
                {w.reason_text ? <Text style={[styles.reason, live.reason]} numberOfLines={3}>{w.reason_text}</Text> : null}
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
            const iconColor =
              event.decision === 'add_set' ? t.colors.primary :
              event.decision === 'drop_set' || event.decision === 'deload_trigger' ? t.colors.error :
              t.colors.textMuted;
            const muscleLabel = MUSCLE_DISPLAY_NAMES[event.muscle] || event.muscle || 'Unknown';
            const date = event.created_at
              ? new Date(event.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
              : '';
            return (
              <View key={event.id || i} style={styles.row}>
                <Ionicons name={icon} size={14} color={iconColor} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.muscle, live.muscle]}>
                    {muscleLabel}
                    {event.delta != null && event.delta !== 0 ? ` ${event.delta > 0 ? '+' : ''}${event.delta} set` : ''}
                  </Text>
                  {event.reason_text ? <Text style={[styles.reason, live.reason]} numberOfLines={2}>{event.reason_text}</Text> : null}
                </View>
                <Text style={[styles.date, live.date]}>{date}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.borderSubtle, padding: spacing.lg, gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  iconWrap: {
    width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.primaryBg,
    alignItems: 'center', justifyContent: 'center',
  },
  headerLabel: { fontSize: fontSize.md, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  headerSub: { ...type.caption, color: colors.textSecondary, marginTop: spacing.xxs },
  body: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  regTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  muscle: { fontSize: fontSize.sm, color: colors.textPrimary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },
  reason: { ...type.captionTight, color: colors.textSecondary, marginTop: spacing.xxs },
  date: { ...type.caption, color: colors.textMuted, marginTop: spacing.xxs },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BottomSheet.js's buildLiveStyles. header/headerLeft/row/headerRight/
// regTitleRow have no colour tokens.
function buildLiveStyles(t) {
  return {
    card: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    iconWrap: { backgroundColor: t.colors.primaryBg },
    headerLabel: { color: t.colors.textPrimary },
    headerSub: { ...t.type.caption, color: t.colors.textSecondary },
    body: { borderTopColor: t.colors.border },
    muscle: { color: t.colors.textPrimary },
    reason: { ...t.type.captionTight, color: t.colors.textSecondary },
    date: { ...t.type.caption, color: t.colors.textMuted },
  };
}
