/**
 * PhotoDetailsSheet — the calm "Photo details" step shown after an image is
 * obtained (camera, library, or the guided ghost capture) and before the photo
 * is finalised (progress-photos DATING upgrade).
 *
 * It collects two things and nothing else:
 *   - Date taken, via the real date picker, defaulting to TODAY and selectable
 *     into the PAST only (never the future). This is what lets someone add last
 *     week's photo today and have it index under last week, with last week's
 *     weigh-in snapshotted onto it.
 *   - Pose (front/side/back), optional, pre-filled when the shot came from the
 *     guided capture for a pose.
 *
 * It is a dumb collector: it owns no persistence. On confirm it hands back
 * `{ takenAt, pose }` and the caller performs the save + upsertPhotoMeta (which
 * snapshots the nearest weigh-in for the chosen date). The default path stays
 * fast: today is pre-selected, so a normal add is a single "Save" tap.
 *
 * Voice: plain and unhurried, no cadence, no streak, no numbers on a body.
 * Motion: opens without a fade under Reduce Motion.
 */
import { useEffect, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, Pressable, ScrollView,
} from 'react-native';
import Text from './Text';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from './Button';
import PhotoDatePicker from './PhotoDatePicker';
import useAppStore from '../store/useAppStore';
import { spacing, radius, iconSize, motion } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { formatProgressPhotoDay } from '../lib/progressPhotoDates';
import { themedStyles } from '../hooks/useThemedStyles';

const POSES = [
  { key: 'front', label: 'Front', icon: 'body-outline' },
  { key: 'side', label: 'Side', icon: 'swap-horizontal-outline' },
  { key: 'back', label: 'Back', icon: 'walk-outline' },
];

/**
 * @param {boolean}  props.visible        whether the sheet is shown
 * @param {number}   [props.initialDateMs] the date to seed (default: today)
 * @param {string}   [props.initialPose]   the pose to pre-fill (guided capture)
 * @param {string}   [props.previewUri]     optional image preview for picker/camera routes
 * @param {Function} props.onConfirm       called with `{ takenAt, pose }`
 * @param {Function} props.onCancel        called to dismiss without saving
 * @param {boolean}  [props.busy]          a save is running: show it, take no second tap
 */
export default function PhotoDetailsSheet({
  visible, initialDateMs, initialPose = null, previewUri = null, onConfirm, onCancel, busy = false,
}) {
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const [dateMs, setDateMs] = useState(Number.isFinite(initialDateMs) ? initialDateMs : Date.now());
  const [pose, setPose] = useState(initialPose ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Reset the drafts each time the sheet opens, so a fresh add always starts on
  // today with the seeded pose (and no stale picker state lingers).
  useEffect(() => {
    if (!visible) return;
    setDateMs(Number.isFinite(initialDateMs) ? initialDateMs : Date.now());
    setPose(initialPose ?? null);
    setPickerOpen(false);
  }, [visible, initialDateMs, initialPose]);

  if (!visible) return null;

  const cancel = busy ? () => {} : onCancel;

  const onSelectPose = (key) => {
    // Re-tapping the active pose clears it; otherwise set it.
    setPose((prev) => (prev === key ? null : key));
  };

  return (
    <Modal
      transparent
      visible
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={cancel}
    >
      <Pressable
        style={styles.backdrop}
        onPress={cancel}
        accessibilityRole="button"
        accessibilityLabel="Dismiss photo details"
      >
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.sheetTitle}>Photo details</Text>
            <Text style={styles.sheetIntro}>
              Add the date and pose so Progress Photos can keep this image in the right place.
            </Text>
            {previewUri ? (
              <View style={styles.previewWrap}>
                <Image
                  source={{ uri: previewUri }}
                  style={styles.previewImage}
                  contentFit="cover"
                  transition={reduceMotion ? 0 : motion.state}
                  accessibilityIgnoresInvertColors
                  accessibilityLabel="Selected progress photo preview"
                />
              </View>
            ) : null}
            <View style={styles.contextBox}>
              <Ionicons name="shield-checkmark-outline" size={iconSize.sm} color={t.colors.primary} />
              <Text style={styles.contextText}>
                Date and pose make future reviews fairer by grouping photos from the same day together.
              </Text>
            </View>

            <Text style={styles.helper}>When was this photo taken?</Text>
            <TouchableOpacity
              style={styles.dateField}
              onPress={() => setPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Change the date, currently ${formatProgressPhotoDay(dateMs)}`}
            >
              <Ionicons name="calendar-outline" size={iconSize.md} color={t.colors.primary} />
              <Text style={styles.dateText} numberOfLines={1} ellipsizeMode="tail">{formatProgressPhotoDay(dateMs)}</Text>
              <Ionicons name="chevron-down" size={iconSize.sm} color={t.colors.textMuted} />
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>Pose</Text>
            <View style={styles.poseSelector}>
              {POSES.map((p) => {
                const active = pose === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    onPress={() => onSelectPose(p.key)}
                    style={[styles.poseOption, active && styles.poseOptionActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Set pose to ${p.label}`}
                  >
                    <Ionicons
                      name={p.icon}
                      size={iconSize.sm}
                      color={active ? t.colors.primary : t.colors.textMuted}
                    />
                    <Text style={[styles.poseOptionText, active && styles.poseOptionTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <Button
              title="Cancel"
              variant="tertiary"
              size="sm"
              fullWidth={false}
              style={styles.actionButton}
              onPress={cancel}
              disabled={busy}
              accessibilityLabel="Cancel adding the photo"
            />
            <Button
              title="Save photo"
              size="sm"
              fullWidth={false}
              style={styles.actionButton}
              onPress={busy ? undefined : () => onConfirm?.({ takenAt: dateMs, pose })}
              loading={busy}
              accessibilityLabel="Save the progress photo"
            />
          </View>
        </View>
      </Pressable>

      <PhotoDatePicker
        visible={pickerOpen}
        valueMs={dateMs}
        maxMs={Date.now()}
        onChange={setDateMs}
        onClose={() => setPickerOpen(false)}
      />
    </Modal>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: t.colors.scrim,
    },
    sheet: {
      width: '100%',
      maxWidth: 420,
      borderRadius: radius.lg,
      borderWidth: 1,
      padding: spacing.xl,
      maxHeight: '90%',
      backgroundColor: t.colors.surfaceElevated ?? t.colors.surface,
      borderColor: t.colors.border,
    },
    sheetScroll: { flexShrink: 1, minHeight: 0 },
    sheetScrollBody: { paddingBottom: spacing.xs },
    sheetTitle: { ...t.type.bodyStrong, marginBottom: spacing.md, color: t.colors.textPrimary },
    sheetIntro: { ...t.type.bodySm, marginBottom: spacing.lg, color: t.colors.textSecondary },
    previewWrap: {
      width: '100%',
      aspectRatio: 3 / 4,
      maxHeight: 260,
      borderRadius: radius.md,
      overflow: 'hidden',
      borderWidth: 1,
      marginBottom: spacing.lg,
      backgroundColor: t.colors.surface2,
      borderColor: t.colors.border,
    },
    previewImage: { width: '100%', height: '100%' },
    contextBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.lg,
      backgroundColor: t.colors.primaryBg,
    },
    contextText: { ...t.type.bodySm, flex: 1, color: t.colors.textPrimary },
    helper: { ...t.type.bodySm, marginBottom: spacing.sm, color: t.colors.textMuted },
    dateField: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      backgroundColor: t.colors.surface2,
      borderColor: t.colors.border,
    },
    dateText: { ...t.type.bodyStrong, flex: 1, color: t.colors.textPrimary },
    sectionLabel: { ...t.type.label, marginTop: spacing.lg, marginBottom: spacing.sm, color: t.colors.textMuted },
    poseSelector: { flexDirection: 'row', gap: spacing.sm },
    poseOption: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.xs,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface2,
    },
    poseOptionActive: { backgroundColor: t.colors.primaryBg, borderColor: t.colors.primary },
    poseOptionText: { ...t.type.label, color: t.colors.textSecondary },
    poseOptionTextActive: { color: t.colors.primary },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: spacing.sm,
      marginTop: spacing.xl,
    },
    actionButton: {
      flexGrow: 1,
      minWidth: 136,
    },
  });
}


