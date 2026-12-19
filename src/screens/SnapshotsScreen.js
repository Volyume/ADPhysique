// COMP-009: restore an automatic snapshot.
//
// Lists the rolling set of pre-migration / pre-account-switch DB snapshots and
// offers a two-tap, explicitly-destructive restore: confirm → close the DB
// handle → copy the snapshot back over the live file → ask the user to relaunch
// (writing over an open SQLite file risks corruption, hence the close + manual
// relaunch, mirroring the existing JSON restore). Same plain destructive tone as
// handleRestoreBackup: it replaces all current data and cannot be undone.

import { useState, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { appAlert } from '../components/AppAlert';
import { SettingsPage, SettingRow, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import { colors, spacing, type } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { SkeletonRow } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import { listSnapshots, restoreSnapshot } from '../lib/dbSnapshot';
import { closeDatabase } from '../lib/database';
import { logError } from '../lib/errorLog';

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function SnapshotsScreen() {
  const [snapshots, setSnapshots] = useState(null); // null = loading
  const [loadError, setLoadError] = useState(false);
  const loadRequestRef = useRef(0);
  // CP-10 stage 3: live theme (src/hooks/useTheme.js). `live` is the shared
  // settingsStyles override (SettingsPrimitives.js); `liveText` covers this
  // screen's own colour/type-bearing style keys the same way.
  const t = useTheme();
  const live = useSettingsStyles();
  const liveText = {
    footer: { ...t.type.bodySm, color: t.colors.textMuted },
  };

  const load = useCallback(() => {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;

    setLoadError(false);
    setSnapshots(null);
    listSnapshots()
      .then((items) => {
        if (isCurrentRequest()) {
          setLoadError(false);
          setSnapshots(items);
        }
      })
      .catch((e) => {
        logError('SnapshotsScreen.load', e);
        if (isCurrentRequest()) {
          setLoadError(true);
          setSnapshots([]);
        }
      });
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function handleRestore(snap) {
    appAlert(
      'Restore this snapshot?',
      `This replaces ALL current data (workouts, routines, plans, body metrics and settings) with the snapshot "${snap.label}". This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
          onPress: async () => {
            try {
              // Close the live handle before overwriting the file, then ask for
              // a relaunch so every screen reloads from the restored database.
              await closeDatabase();
              await restoreSnapshot(snap.uri);
              appAlert(
                'Snapshot restored',
                'Please fully close and reopen Volyume so every screen reloads from the restored data.',
              );
            } catch (e) {
              // C2 (pre-release sweep 2026-07-27, LANE C): the raw native
              // FileSystem error string used to be shown mid-way through this
              // destructive "replaces ALL current data" restore. logError
              // keeps the real diagnostic; the alert matches
              // SettingsDataScreen's calm generic copy for the equivalent
              // JSON-backup failure ("Could not read that backup file.").
              logError('SnapshotsScreen.restore', e);
              // Finding 5: a snapshot refused BEFORE anything was overwritten
              // is a different situation from a restore that failed part-way,
              // and telling the user to "try again" on the first one sends
              // them round a loop that cannot succeed. Say which happened, and
              // say plainly that their current data is still there.
              if (e?.code === 'SNAPSHOT_UNUSABLE') {
                appAlert(
                  "That snapshot can't be read",
                  'Nothing has changed. Your current data is exactly as it was. '
                  + 'Try an older snapshot, or keep using the app as normal.',
                );
              } else {
                appAlert('Restore failed', 'Could not restore that snapshot. Please try again.');
              }
            }
          },
        },
      ],
    );
  }

  return (
    <SettingsPage title="Restore a snapshot">
      <View style={[styles.section, live.section]}>
        {snapshots === null ? (
          <>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </>
        ) : loadError ? (
          <>
            {/* Round 2 (Snapshots): the kit empty state sits in the panel at the top, not a floating paragraph. */}
            <View style={localStyles.empty}>
              <EmptyState
                icon="warning-outline"
                title="Could not load snapshots"
                text="They could not be read from this device. Try again before restoring a backup."
                compact
              />
            </View>
            <SettingRow
              icon="refresh-outline"
              label="Try again"
              sub="Reload device snapshots"
              onPress={load}
            />
          </>
        ) : snapshots.length === 0 ? (
          <View style={localStyles.empty}>
            <EmptyState
              icon="time-outline"
              title="No snapshots yet"
              text="Volyume saves an automatic safety copy before any update that changes how your data is stored, so one will appear here after the next update of that kind."
              compact
            />
          </View>
        ) : (
          snapshots.map(snap => (
            <SettingRow
              key={snap.uri}
              icon="time-outline"
              label={snap.label}
              sub={formatSize(snap.sizeBytes)}
              onPress={() => handleRestore(snap)}
            />
          ))
        )}
        {/* The note explains the panel above it, so it sits inside the panel as its caption. */}
        <Text style={[localStyles.footer, liveText.footer]}>
          Snapshots are automatic safety copies of your data, made before an app
          update and kept on this phone only. Volyume keeps the most recent few.
        </Text>
      </View>
    </SettingsPage>
  );
}

const localStyles = StyleSheet.create({
  empty: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  footer: { ...type.bodySm, color: colors.textMuted, padding: spacing.lg },
});
