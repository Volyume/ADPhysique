// S7-7 (progress-tab audit second pass, 2026-09-25, register D200 item 7,
// report §8): the screen passes `scans={scoredScans}` -- the full scan
// history, not the timeline's OWN pose/date-range filter
// (ProgressPhotosScreen.js's `filterAndSort`). This is deliberate, not an
// oversight: comparability chains need the full history to resolve each
// scan's comparison predecessor and count comparable scans correctly
// (progressScanChain.js), so cutting the input to a date range would
// silently corrupt both the pairing and the running count this component
// and its evidence chain rely on. The date range is a timeline VIEW
// filter; this is a library-wide comparison surface. No behaviour change
// here.
import { useEffect, useMemo, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ScrollView,
} from 'react-native';
import Text from './Text';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, radius, fontWeight, motion } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import usePhotoComparisonSuppression from '../hooks/usePhotoComparisonSuppression';
import { formatProgressPhotoDay } from '../lib/progressPhotoDates';
import {
  buildProgressScanCompareModel,
  nextScanCompareSelection,
  normaliseScanCompareSelection,
  orderedScanEntries,
} from '../lib/progressScanCompareViewModel';
import { progressScanAssessmentForDisplay } from '../lib/progressScanDisplay';
import {
  buildScoreTierContract, confidenceChipLabel, resolveConfidenceTier, scanChangeWord, scanDeltaChangeSentence,
} from '../lib/progressScanResultsContract';
import { formatBodyWeight } from '../lib/units';
import useHideNumbers from '../hooks/useHideNumbers';
import { themedStyles } from '../hooks/useThemedStyles';

export { defaultScanPair, orderedScanEntries } from '../lib/progressScanCompareViewModel';

const POSE_LABEL = { front: 'Front', back: 'Back', side: 'Side' };

function finiteNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// s4 (owner answer 11 Dec 2026, F-105, F-108, F-110): a panel shows the
// shared change word, never the number or band, and there is no reveal. The
// confidence chip sits beside it. hideExact no longer has a number to hide
// here; it still withholds the set's weight (scanWeightLabel below).
export function scanRangeLabel(scan) {
  const assessment = progressScanAssessmentForDisplay(scan);
  if (buildScoreTierContract(scan).hasNumericScore) return scanChangeWord(scan);
  const reasons = new Set([
    ...(Array.isArray(scan?.abstentionReasons) ? scan.abstentionReasons : []),
    ...(Array.isArray(scan?.signals?.abstentionReasons) ? scan.signals.abstentionReasons : []),
  ]);
  if ([...reasons].some((reason) => /model_|source_unavailable|source_unusable/.test(String(reason)))) return 'Analysis unavailable';
  if (assessment?.scanConfidenceTier === 'not_enough') return 'Not enough confidence';
  return scan?.analysisStatus === 'measured' ? 'Measured only' : 'Not read';
}

// S7-4 (same audit pass): used to return a hard-coded `${kg} kg` regardless
// of the user's chosen body-weight unit. Signature kept EXACTLY as pinned
// (src/screens/__tests__/ProgressPhotosScreen.progressScan.guard.test.js,
// "scan-set weight is withheld under suppression or hideExact on every live
// rendering site") -- the unit preference is read at the point of
// formatting via useAppStore.getState() (a plain imperative read; this is a
// formatter function, not a hook, so it cannot subscribe itself) rather
// than as a new parameter. The component below still subscribes via the
// useAppStore hook (as ProgressPhotosScreen.js does for the same field), so
// the label re-renders correctly if the preference changes while this is
// open.
export function scanWeightLabel(scan, { hideExact = false } = {}) {
  if (hideExact) return null;
  const kg = finiteNumber(scan?.stats?.weightKg);
  if (kg == null) return null;
  return formatBodyWeight(kg, useAppStore.getState().bodyWeightUnits);
}

// Results-ui-and-copy-blueprint.md §1: a score never renders without its
// confidence tier, at equal visual weight (the integer is never more than one
// type step larger than the chip; summaryRange uses type.h3, so the chip here
// uses type.title, the adjacent step down). Only rendered alongside an actual
// numeric score, never for an unscored/measured-only/baseline panel (those
// already say so via scanRangeLabel and carry no tier to show).
function scanConfidenceChipText(scan) {
  if (!buildScoreTierContract(scan).hasNumericScore) return null;
  return confidenceChipLabel(resolveConfidenceTier(scan));
}

function ScanSummary({ scan, label, hideExact }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const hideNumbers = useHideNumbers();
  const weight = scanWeightLabel(scan, { hideExact: hideExact || hideNumbers });
  const confidenceChip = scanConfidenceChipText(scan);
  const rangeText = scanRangeLabel(scan);
  return (
    <View style={styles.summaryPanel}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryDate}>{formatProgressPhotoDay(scan?.capturedAt)}</Text>
      <Text
        style={styles.summaryRange}
        accessibilityLabel={confidenceChip ? `${rangeText}, ${confidenceChip}` : undefined}
      >
        {rangeText}
      </Text>
      {confidenceChip ? <Text style={styles.summaryConfidence}>{confidenceChip}</Text> : null}
      <Text style={styles.summaryMeta}>
        {[scan?.qualityLabel || 'saved', weight, `${scan?.assets?.length || 0} photos`].filter(Boolean).join(' | ')}
      </Text>
    </View>
  );
}

function ScanAssetCell({ asset, dateLabel, reduceMotion }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  if (!asset) {
    return (
      <View style={[styles.photoCell, styles.photoMissing]}>
        <Text style={styles.photoMissingText}>Not taken</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: asset.uri }}
      style={styles.photoCell}
      contentFit="cover"
      recyclingKey={asset.photoName || String(asset.id)}
      transition={reduceMotion ? 0 : motion.state}
      accessible
      accessibilityLabel={`${POSE_LABEL[asset.pose] || 'Scan'} photo from ${dateLabel}`}
    />
  );
}

export default function ProgressScanCompare({ scans = [], onClose, hideExact = false }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const suppressed = usePhotoComparisonSuppression();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  // S7-4: subscribed here (as ProgressPhotosScreen.js subscribes for the
  // same field) purely so the tree re-renders if the unit preference
  // changes while this stays open; scanWeightLabel itself reads the
  // current value imperatively at format time.
  useAppStore((s) => s.bodyWeightUnits);
  const entries = useMemo(() => orderedScanEntries(scans), [scans]);
  const [selected, setSelected] = useState([]);
  useEffect(() => {
    setSelected((prev) => normaliseScanCompareSelection(prev, entries));
  }, [entries]);

  function toggleSelect(id) {
    setSelected((prev) => nextScanCompareSelection(prev, id));
  }

  const { earlier, later, rows, delta } = useMemo(
    () => buildProgressScanCompareModel(entries, selected),
    [entries, selected],
  );
  // s4 (F-107, F-108): built from the comparison's codes; its own sentences
  // carry point deltas, weight changes and "drift".
  const deltaText = scanDeltaChangeSentence(delta);
  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text style={styles.title}>Compare photo sets</Text>
        <Text style={styles.subtitle}>Compare two photo sets by change, confidence and matched poses.</Text>
      </View>
      <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close photo-set comparison">
        <Ionicons name="close" size={26} color={t.colors.textPrimary} />
      </TouchableOpacity>
    </View>
  );

  if (suppressed) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {renderHeader()}
        <View style={styles.placeholder}>
          <Ionicons name="leaf-outline" size={32} color={t.colors.textMuted} />
          <Text style={styles.placeholderText}>Photo comparison is hidden for now.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {renderHeader()}

      <ScrollView contentContainerStyle={styles.content}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {entries.map((scan) => {
            const active = selected.includes(scan.id);
            return (
              <TouchableOpacity
                key={scan.id}
                onPress={() => toggleSelect(scan.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Photo set from ${formatProgressPhotoDay(scan.capturedAt)}${active ? ', chosen' : ''}`}
                style={[styles.scanChip, active && styles.scanChipActive]}
              >
                <Text style={[styles.scanChipDate, active && styles.scanChipDateActive]}>{formatProgressPhotoDay(scan.capturedAt)}</Text>
                <Text style={[styles.scanChipRange, active && styles.scanChipRangeActive]}>{scanRangeLabel(scan)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {!(earlier && later) ? (
          <View style={styles.placeholder}>
            <Ionicons name="scan-outline" size={32} color={t.colors.textMuted} />
            <Text style={styles.placeholderText}>Two photo sets with a reading are needed.</Text>
          </View>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <ScanSummary
                scan={earlier}
                label="Earlier"
                hideExact={hideExact}
              />
              <ScanSummary
                scan={later}
                label="Later"
                hideExact={hideExact}
              />
            </View>

            {deltaText ? (
              <View style={styles.deltaBox}>
                <Text style={styles.deltaLabel}>Why this looks different</Text>
                <Text style={styles.deltaText}>{deltaText}</Text>
              </View>
            ) : null}

            {rows.map((row) => {
              const earlierDate = formatProgressPhotoDay(earlier.capturedAt);
              const laterDate = formatProgressPhotoDay(later.capturedAt);
              return (
                <View key={row.pose} style={styles.poseBlock}>
                  <Text style={styles.poseTitle}>{POSE_LABEL[row.pose] || row.pose}</Text>
                  <View style={styles.photoPair}>
                    <View style={styles.photoSide}>
                      <ScanAssetCell asset={row.earlier} dateLabel={earlierDate} reduceMotion={reduceMotion} />
                      <Text style={styles.photoLabel}>Earlier</Text>
                    </View>
                    <View style={styles.photoSide}>
                      <ScanAssetCell asset={row.later} dateLabel={laterDate} reduceMotion={reduceMotion} />
                      <Text style={styles.photoLabel}>Later</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      gap: spacing.md,
      paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    },
    title: { ...t.type.h3, color: t.colors.textPrimary },
    headerCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
    subtitle: { ...t.type.caption, lineHeight: 18, color: t.colors.textMuted },
    content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
    strip: { gap: spacing.sm, paddingRight: spacing.lg },
    scanChip: {
      minWidth: 122,
      maxWidth: 184,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.sm,
      gap: spacing.xxs,
      backgroundColor: t.colors.surface2,
    },
    scanChipActive: { backgroundColor: t.colors.primaryFill },
    scanChipDate: { ...t.type.caption, color: t.colors.textMuted },
    scanChipDateActive: { color: t.colors.onPrimary },
    scanChipRange: { ...t.type.bodyStrong, lineHeight: 20, color: t.colors.textPrimary },
    scanChipRangeActive: { color: t.colors.onPrimary },
    summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    summaryPanel: {
      flex: 1,
      minWidth: 142,
      borderRadius: radius.lg,
      borderWidth: 1,
      padding: spacing.md,
      gap: spacing.xxs,
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    summaryLabel: { ...t.type.caption, fontWeight: fontWeight.semibold, color: t.colors.textMuted },
    summaryDate: { ...t.type.bodyStrong, lineHeight: 20, color: t.colors.textPrimary },
    summaryRange: { ...t.type.h3, lineHeight: 25, color: t.colors.primary },
    summaryConfidence: { ...t.type.title, color: t.colors.textSecondary },
    summaryMeta: { ...t.type.caption, lineHeight: 18, color: t.colors.textMuted },
    deltaBox: { borderRadius: radius.md, padding: spacing.md, gap: spacing.xs, backgroundColor: t.colors.primaryBg },
    deltaLabel: { ...t.type.caption, fontWeight: fontWeight.semibold, color: t.colors.primary },
    deltaText: { ...t.type.bodySm, color: t.colors.textSecondary },
    poseBlock: { gap: spacing.sm },
    poseTitle: { ...t.type.label, color: t.colors.textMuted },
    photoPair: { flexDirection: 'row', gap: spacing.sm },
    photoSide: { flex: 1, gap: spacing.xs },
    photoCell: { width: '100%', aspectRatio: 0.74, borderRadius: radius.md, backgroundColor: t.colors.surface },
    photoMissing: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.colors.border },
    photoMissingText: { ...t.type.caption, color: t.colors.textMuted },
    photoLabel: { ...t.type.caption, textAlign: 'center', color: t.colors.textMuted },
    placeholder: { alignItems: 'center', marginTop: spacing.xxxl, gap: spacing.sm },
    placeholderText: { ...t.type.bodyStrong, textAlign: 'center', color: t.colors.textPrimary },
  });
}


