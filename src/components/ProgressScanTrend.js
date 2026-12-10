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
import { colors, spacing, radius, type, iconSize } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { useBodySide } from './Page';
import usePhotoSuppression from '../hooks/usePhotoSuppression';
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

function MarkerIcon({ shape }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  if (shape === 'solid') return <View style={[styles.marker, styles.markerSolid, live.markerSolid]} />;
  if (shape === 'hollow') return <View style={[styles.marker, styles.markerHollow, live.markerHollow]} />;
  return <View style={[styles.marker, styles.markerUnscored, live.markerUnscored]} />;
}

function pointAccessibilityLabel(point, dateLabel) {
  if (point.scoreText) {
    const connection = point.isBaseline
      ? ' Your starting point.'
      : point.comparable ? '' : ' Not connected to the previous set.';
    return `${dateLabel}. Volyume Score ${point.scoreText}, ${point.chipLabel}.${connection}`;
  }
  return `${dateLabel}. ${point.chipLabel}. No score available.`;
}

export default function ProgressScanTrend({ scans = [], onClose }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  // The page token, so the rows and the header over them share one edge (LOC-975, D12).
  const side = useBodySide();
  const suppressed = usePhotoSuppression();
  const { points, comparableCount, totalCount } = useMemo(() => buildTrendPoints(scans), [scans]);
  const [expandedId, setExpandedId] = useState(null);
  const ladderLabel = trendLadderLabel(comparableCount, totalCount);

  // D1 sweep (DD3): routed through the shared ModalHeader (canon header
  // trio) instead of a hand-rolled fourth header shape. The tooltip + the
  // one-time meaning explainer now sit in a subheader row rendered directly
  // below the header, in every branch (suppressed/empty/populated), rather
  // than inside the chrome itself.
  function renderHeader() {
    return <ModalHeader title="Score trend" onClose={onClose} />;
  }

  function renderSubheader() {
    return (
      <View style={[styles.subheaderRow, { paddingHorizontal: side }]}>
        <Text style={[styles.subtitle, live.subtitle]}>
          Comparable photo sets only. Gaps are shown, never smoothed over.
        </Text>
        {/* O2: persistent explanation of the score itself and what the
            marker shapes (filled/hollow/dashed) encode -- the one-time
            meaning moment never comes back once dismissed. */}
        <InfoTooltip text={GLOSSARY.volyumeScore} size={13} />
      </View>
    );
  }

  if (suppressed) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {renderHeader()}
        {renderSubheader()}
        <View style={styles.placeholder}>
          <Ionicons name="leaf-outline" size={32} color={t.colors.textMuted} />
          <Text style={[styles.placeholderText, live.placeholderText]}>Trend view is hidden for now.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (points.length === 0) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        {renderHeader()}
        {renderSubheader()}
        <View style={styles.placeholder}>
          <Ionicons name="trending-up-outline" size={32} color={t.colors.textMuted} />
          <Text style={[styles.placeholderText, live.placeholderText]}>{TREND_EMPTY_STATE_TEXT}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {renderHeader()}
      {renderSubheader()}
      {ladderLabel ? (
        <View style={[styles.ladderRow, { paddingHorizontal: side }]}>
          <Text style={[styles.ladderText, live.ladderText]}>{ladderLabel}</Text>
        </View>
      ) : null}
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: side }]}>
        {points.map((point, index) => {
          const dateLabel = formatProgressPhotoDay(point.capturedAt);
          const expanded = expandedId === point.scanId;
          const showsGap = !point.isBaseline && !point.comparable;
          // S7-9 (same audit pass): the comparable branch used to ignore
          // the point's own computed progressSignalLabel (e.g. "Leaner"),
          // falling straight to the generic sentence even when the engine
          // had already named the direction.
          const detailText = point.isBaseline
            ? 'Your starting point.'
            : point.comparable
              ? (point.progressSignalLabel || 'Comparable with the previous set.')
              : (point.gapReason || 'Not compared with the previous set.');
          return (
            <View key={point.scanId} style={styles.row}>
              {index > 0 ? (
                <View style={[styles.connector, live.connector, showsGap && [styles.connectorGap, live.connectorGap]]} />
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
                  <Text style={[styles.pointDate, live.pointDate]}>{dateLabel}</Text>
                  <Text style={[styles.pointValue, live.pointValue]} numberOfLines={1}>
                    {point.scoreText || point.chipLabel}
                  </Text>
                </View>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={iconSize.sm}
                  color={t.colors.textMuted}
                />
              </TouchableOpacity>
              {expanded ? (
                <View style={[styles.pointDetail, live.pointDetail]}>
                  <Text style={[styles.pointDetailText, live.pointDetailText]}>{detailText}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  subheaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingBottom: spacing.sm,
  },
  subtitle: { ...type.caption, color: colors.textMuted, lineHeight: 18, flex: 1 },
  ladderRow: { marginBottom: spacing.sm },
  ladderText: { ...type.bodyStrong, color: colors.textPrimary },
  content: { paddingBottom: spacing.xxl },
  placeholder: { alignItems: 'center', marginTop: spacing.xxxl, gap: spacing.sm, paddingHorizontal: spacing.xl },
  placeholderText: { ...type.bodyStrong, color: colors.textPrimary, textAlign: 'center' },
  row: { gap: 0 },
  connector: { width: 2, height: spacing.md, marginLeft: 6 + spacing.lg, backgroundColor: colors.border },
  connectorGap: { backgroundColor: 'transparent', borderLeftWidth: 2, borderLeftColor: colors.border, borderStyle: 'dashed', width: 0 },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.minimum,
    paddingVertical: spacing.xs,
  },
  marker: { width: 14, height: 14, borderRadius: 7 },
  markerSolid: { backgroundColor: colors.primary },
  markerHollow: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.primary },
  markerUnscored: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  pointCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
  pointDate: { ...type.label, color: colors.textPrimary },
  pointValue: { ...type.bodySm, color: colors.textMuted },
  pointDetail: {
    marginLeft: 14 + spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface2,
  },
  pointDetailText: { ...type.bodySm, color: colors.textSecondary, lineHeight: 20 },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. subheaderRow/ladderRow/
// content/placeholder/row/pointRow/marker/pointCopy have no colour tokens.
// The header chrome itself is the shared ModalHeader component now (D1
// sweep, DD3), not a local style pair.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    subtitle: { color: t.colors.textMuted },
    ladderText: { color: t.colors.textPrimary },
    placeholderText: { color: t.colors.textPrimary },
    connector: { backgroundColor: t.colors.border },
    connectorGap: { borderLeftColor: t.colors.border },
    markerSolid: { backgroundColor: t.colors.primary },
    markerHollow: { borderColor: t.colors.primary },
    markerUnscored: { borderColor: t.colors.border },
    pointDate: { color: t.colors.textPrimary },
    pointValue: { color: t.colors.textMuted },
    pointDetail: { backgroundColor: t.colors.surface2 },
    pointDetailText: { color: t.colors.textSecondary },
  };
}
