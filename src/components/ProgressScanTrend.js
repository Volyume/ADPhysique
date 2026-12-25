// ProgressScanTrend — progress-photos wave 3 (results-ui-and-copy-blueprint.md
// §4). The score-over-time view: comparable scans only, unconnected markers
// for non-comparable scans, confidence encoded by marker SHAPE (never colour
// alone), gaps visible with a tap-through reason, no smoothing/projection/
// goal line. No new chart library (CLAUDE.md dependency rule) and no
// score-over-time chart exists elsewhere to match, so this is a simple
// deterministic rows-and-markers layout built from theme tokens, matching the
// house pattern for progress-photo overlays (ProgressScanCompare: a
// SafeAreaView + ScrollView, not FlashList; the list here is bounded to the
// scan library cap, never long enough to need virtualisation).
//
// S7-7 (progress-tab audit second pass, 2026-09-25, register D200 item 7,
// report §8): the screen passes `scans={visibleScans}` -- the full scan
// history, not the timeline's OWN pose/date-range filter
// (ProgressPhotosScreen.js's `filterAndSort`). This is deliberate, not an
// oversight: comparability chains (buildTrendPoints -> progressScanChain's
// skip-ahead resolver) need the full history to resolve each point's
// predecessor correctly and to count comparable scans accurately, so cutting
// the input to a date range would silently corrupt both the connections and
// the running count. The date range is a timeline VIEW filter; this is a
// library-wide evidence surface. No behaviour change here.
import { useMemo, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ScrollView,
} from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, radius, iconSize } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { useBodySide } from './Page';
import usePhotoComparisonSuppression from '../hooks/usePhotoComparisonSuppression';
import { formatProgressPhotoDay } from '../lib/progressPhotoDates';
import ModalHeader from './ModalHeader';
import InfoTooltip from './InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import { touchTarget } from '../styles/layout';
import {
  buildTrendPoints,
  trendLadderLabel,
  TREND_EMPTY_STATE_TEXT,
} from '../lib/progressScanTrendViewModel';
import { themedStyles } from '../hooks/useThemedStyles';

function MarkerIcon({ shape }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  if (shape === 'solid') return <View style={[styles.marker, styles.markerSolid]} />;
  if (shape === 'hollow') return <View style={[styles.marker, styles.markerHollow]} />;
  return <View style={[styles.marker, styles.markerUnscored]} />;
}

function pointAccessibilityLabel(point, dateLabel) {
  const connection = point.isBaseline
    ? ' Your starting point.'
    : point.comparable ? '' : ' Not connected to the previous set.';
  return `${dateLabel}. ${point.changeWord}, ${point.chipLabel}.${connection}`;
}

export default function ProgressScanTrend({ scans = [], onClose }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  // The page token, so the rows and the header over them share one edge (LOC-975, D12).
  const side = useBodySide();
  const suppressed = usePhotoComparisonSuppression();
  const { points, comparableCount, totalCount } = useMemo(() => buildTrendPoints(scans), [scans]);
  const [expandedId, setExpandedId] = useState(null);
  const ladderLabel = trendLadderLabel(comparableCount, totalCount);

  // D1 sweep (DD3): routed through the shared ModalHeader (canon header
  // trio) instead of a hand-rolled fourth header shape. The tooltip + the
  // one-time meaning explainer now sit in a subheader row rendered directly
  // below the header, in every branch (suppressed/empty/populated), rather
  // than inside the chrome itself.
  function renderHeader() {
    return <ModalHeader title="Photo trend" onClose={onClose} />;
  }

  function renderSubheader() {
    return (
      <View style={[styles.subheaderRow, { paddingHorizontal: side }]}>
        <Text style={styles.subtitle}>
          Comparable photo sets only. Gaps are shown, never smoothed over.
        </Text>
        {/* O2: persistent explanation of the photo reading and what the
            marker shapes (filled/hollow/dashed) encode. */}
        <InfoTooltip text={GLOSSARY.volyumeScore} size={13} />
      </View>
    );
  }

  if (suppressed) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {renderHeader()}
        {renderSubheader()}
        <View style={styles.placeholder}>
          <Ionicons name="leaf-outline" size={32} color={t.colors.textMuted} />
          <Text style={styles.placeholderText}>Trend view is hidden for now.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (points.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {renderHeader()}
        {renderSubheader()}
        <View style={styles.placeholder}>
          <Ionicons name="trending-up-outline" size={32} color={t.colors.textMuted} />
          <Text style={styles.placeholderText}>{TREND_EMPTY_STATE_TEXT}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {renderHeader()}
      {renderSubheader()}
      {ladderLabel ? (
        <View style={[styles.ladderRow, { paddingHorizontal: side }]}>
          <Text style={styles.ladderText}>{ladderLabel}</Text>
        </View>
      ) : null}
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: side }]}>
        {points.map((point, index) => {
          const dateLabel = formatProgressPhotoDay(point.capturedAt);
          const expanded = expandedId === point.scanId;
          const showsGap = !point.isBaseline && !point.comparable;
          // s4 (F-107): the detail names the comparison, never a direction
          // ("drift") and never a size; the row itself carries the change word.
          const detailText = point.isBaseline
            ? 'Your starting point.'
            : point.comparable
              ? 'Comparable with the previous set.'
              : (point.gapReason || 'Not compared with the previous set.');
          return (
            <View key={point.scanId} style={styles.row}>
              {index > 0 ? (
                <View style={[styles.connector, showsGap && styles.connectorGap]} />
              ) : null}
              <TouchableOpacity
                style={styles.pointRow}
                onPress={() => setExpandedId(expanded ? null : point.scanId)}
                accessibilityRole="button"
                accessibilityLabel={pointAccessibilityLabel(point, dateLabel)}
                accessibilityState={{ expanded }}
              >
                <MarkerIcon shape={point.shape} />
                <View style={styles.pointCopy}>
                  <Text style={styles.pointDate}>{dateLabel}</Text>
                  <Text style={styles.pointValue} numberOfLines={1}>
                    {`${point.changeWord}. ${point.chipLabel}`}
                  </Text>
                </View>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={iconSize.sm}
                  color={t.colors.textMuted}
                />
              </TouchableOpacity>
              {expanded ? (
                <View style={styles.pointDetail}>
                  <Text style={styles.pointDetailText}>{detailText}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    subheaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xxs,
      paddingBottom: spacing.sm,
    },
    subtitle: { ...t.type.caption, lineHeight: 18, flex: 1, color: t.colors.textMuted },
    ladderRow: { marginBottom: spacing.sm },
    ladderText: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    content: { paddingBottom: spacing.xxl },
    placeholder: { alignItems: 'center', marginTop: spacing.xxxl, gap: spacing.sm, paddingHorizontal: spacing.xl },
    placeholderText: { ...t.type.bodyStrong, textAlign: 'center', color: t.colors.textPrimary },
    row: { gap: 0 },
    connector: { width: 2, height: spacing.md, marginLeft: 6 + spacing.lg, backgroundColor: t.colors.border },
    connectorGap: {
      backgroundColor: 'transparent',
      borderLeftWidth: 2,
      borderStyle: 'dashed',
      width: 0,
      borderLeftColor: t.colors.border,
    },
    pointRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: touchTarget.minimum,
      paddingVertical: spacing.xs,
    },
    marker: { width: 14, height: 14, borderRadius: 7 },
    markerSolid: { backgroundColor: t.colors.primary },
    markerHollow: { backgroundColor: 'transparent', borderWidth: 2, borderColor: t.colors.primary },
    markerUnscored: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: t.colors.border,
    },
    pointCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
    pointDate: { ...t.type.label, color: t.colors.textPrimary },
    pointValue: { ...t.type.bodySm, color: t.colors.textMuted },
    pointDetail: {
      marginLeft: 14 + spacing.md,
      marginBottom: spacing.sm,
      padding: spacing.sm,
      borderRadius: radius.sm,
      backgroundColor: t.colors.surface2,
    },
    pointDetailText: { ...t.type.bodySm, lineHeight: 20, color: t.colors.textSecondary },
  });
}


