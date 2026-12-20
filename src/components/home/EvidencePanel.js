/**
 * EvidencePanel — Campaign 26 (founder device order 2026-08-17).
 *
 * The restored since-check-in evidence pane: the CoachDailyBrief runway's
 * chrome (quiet surface card, caption title, countdown line, tick rows)
 * carrying the view-model from src/lib/home/evidencePanel.js - which is
 * where every content decision lives (this component renders whatever it
 * is handed and knows nothing about coaching-readiness maths, matching
 * TodayLine's split). The morning weight, once logged, renders as one of
 * these quiet rows rather than its own bordered card with a green pill.
 *
 * One tap target: the whole pane opens the You tab's readiness surface,
 * where the full ledger and trend detail already live.
 */
import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from '../Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, radius, type, redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import PressableCard from '../PressableCard';
import { DesignText } from './TodayDesign';

function EvidencePanel({ panel, onPress, testID }) {
  const t = useTheme();
  if (!panel) return null;
  const label = [
    panel.title,
    panel.countdown,
    ...panel.rows.map((r) => r.label),
  ].filter(Boolean).join('. ');
  if (t.redesign) {
    // Required here, on the redesigned path only, so the legacy pane does not
    // load react-native-svg (the approved status mark lives with the rings).
    const { StatusMark } = require('../Indicators'); // eslint-disable-line global-require
    // LOC-742 Step 4: the same view-model on the grey panel, read row by row.
    // The pane is still ONE tap target to the same readiness surface, and the
    // neutral variant (calm mode, an open flag, a failed read, a positive
    // screening score) is still the countdown alone: nothing here adds a
    // count, a weight or a prompt the resolver withheld (S15).
    return (
      <PressableCard
        style={styles.designPanel}
        onPress={onPress}
        accessibilityLabel={label}
        testID={testID}
      >
        <View style={styles.designHeader}>
          <View style={styles.designHeaderCopy}>
            {panel.title ? <DesignText role="label">{panel.title}</DesignText> : null}
            {panel.countdown ? <DesignText role="sub" muted>{panel.countdown}</DesignText> : null}
          </View>
          <Ionicons name="chevron-forward" size={17} color={redesignTokens.color.muted} />
        </View>
        {panel.rows.map((row) => (
          <View key={row.key} style={styles.designRow}>
            <View style={styles.designMark}>
              {row.marker === 'neutral'
                ? <Ionicons name="ellipse" size={8} color={redesignTokens.color.muted} />
                : <StatusMark state={row.done ? 'done' : 'todo'} size={18} />}
            </View>
            <DesignText role="detail" muted={!row.done && row.marker !== 'neutral'} style={styles.designRowText}>{row.label}</DesignText>
          </View>
        ))}
      </PressableCard>
    );
  }
  const live = buildLiveStyles(t);

  return (
    <TouchableOpacity
      style={[styles.wrap, live.wrap]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      {/* Founder order 2026-08-17: no coach-voiced title. When a real
          check-in exists the pane titles itself "Since your check-in";
          otherwise the countdown IS the header line. */}
      {panel.title ? (
        <>
          <View style={styles.headerRow}>
            <Text style={[styles.title, live.title]}>{panel.title}</Text>
            <Ionicons name="chevron-forward" size={14} color={t.colors.textMuted} />
          </View>
          {panel.countdown ? (
            <Text style={[styles.countdown, live.countdown]}>{panel.countdown}</Text>
          ) : null}
        </>
      ) : (
        <View style={styles.headerRow}>
          <Text style={[styles.countdown, live.countdown]}>{panel.countdown}</Text>
          <Ionicons name="chevron-forward" size={14} color={t.colors.textMuted} />
        </View>
      )}
      {panel.rows.map((row) => (
        <View key={row.key} style={styles.row}>
          {/* Item 12: a tick only for a good outcome; "logged" is a quiet dot. */}
          <Ionicons
            name={row.marker === 'neutral' ? 'ellipse' : row.done ? 'checkmark-circle' : 'ellipse-outline'}
            size={row.marker === 'neutral' ? 8 : 14}
            color={row.done ? t.colors.success : t.colors.textMuted}
            style={row.marker === 'neutral' ? styles.neutralDot : undefined}
          />
          <Text style={[styles.rowText, live.rowText, (row.done || row.marker === 'neutral') && [styles.rowTextDone, live.rowTextDone]]}>
            {row.label}
          </Text>
        </View>
      ))}
    </TouchableOpacity>
  );
}

export default React.memo(EvidencePanel);

const styles = StyleSheet.create({
  designPanel: {
    backgroundColor: redesignTokens.color.surface,
    borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  designHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  designHeaderCopy: { flex: 1, minWidth: 0 },
  designRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  designMark: { width: 18, alignItems: 'center' },
  designRowText: { flex: 1, minWidth: 0 },
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { ...type.caption, color: colors.textMuted },
  countdown: { ...type.bodySm, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  neutralDot: { width: 14, textAlign: 'center' },
  rowText: { ...type.bodySm, color: colors.textSecondary, flex: 1, minWidth: 0 },
  rowTextDone: { color: colors.textPrimary },
});

// Live-theme twins for the colour/type-bearing keys only, at identical rest
// values (the CP-10 convention CoachDailyBrief used).
function buildLiveStyles(t) {
  return {
    wrap: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    title: { ...t.type.caption, color: t.colors.textMuted },
    countdown: { ...t.type.bodySm, color: t.colors.textSecondary },
    rowText: { ...t.type.bodySm, color: t.colors.textSecondary },
    rowTextDone: { color: t.colors.textPrimary },
  };
}
