import { useState, useCallback, useEffect, useRef } from 'react';
import { appAlert } from '../components/AppAlert';
import { View } from 'react-native';
import Switch from '../components/Switch';
import { useFocusEffect } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../store/useAppStore';
import { useToast } from '../components/Toast';
import * as haptics from '../lib/haptics';
import { logError } from '../lib/errorLog';
import { getSupabaseClient } from '../lib/supabase';
import { clearWorkoutHistory, getWorkoutById } from '../lib/database';
import { exportEverythingCsv } from '../lib/fullExport';
import { exportCoachReportPdf } from '../lib/coachReport';
import { exportBackup, importBackup } from '../lib/dataBackup';
import { countDeviceOnlyVideos, clearHistoryVideoNote } from '../lib/deviceOnlyMedia';
import { getStatus as getSyncStatus, syncAll, deleteUserPref, setUserPref } from '../lib/sync';
import { getQueueStats, retryFailedOps, drainSyncQueue } from '../lib/syncQueue';
import { formatLastSynced } from '../lib/syncStatusLabel';
import { withAlpha, alpha } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useIsOffline from '../hooks/useIsOffline';
import { SettingsPage, SettingRow, SectionHeader, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import ChipRow from '../components/ChipRow';
import PanelFootnote from '../components/PanelFootnote';
import SettingsChoice from '../components/SettingsChoice';
import ImportHistorySheet from '../components/food/ImportHistorySheet';
import { getSendBodyWeight, setSendBodyWeight } from '../lib/askForFeedback/bodyWeightPref';
import useSafetyState from '../hooks/useSafetyState';
import { withholdsFiguresWiderChain } from '../lib/safetyState';
import {
  getClipsStorage, getKeepDays, setKeepDays, sweepExpiredClips, deleteAllClipsForUser, countExpiredClips, countClipsForWorkout,
} from '../lib/clips/store';
import {
  CLIP_STRINGS, KEEP_OPTIONS, DEFAULT_KEEP_DAYS, keepLabel, storageLine, settingsKeepSub,
  removeNowTitle, removeNowBody,
} from '../lib/clips/rules';
import { plural } from '../lib/displayFormat';

// L05-SL1 (design audit 2026-07-09): the global "skip the name step" flag
// ScanLabelScreen.js sets when a label scan's "Skip name" is tapped
// (SKIP_NAME_KEY there). Hardcoded here rather than importing that screen's
// module, matching the existing '@volyume_*' key convention (see the
// "Session readiness check" toggle in SettingsCoachingScreen.js) - keep this
// in sync with ScanLabelScreen.js's SKIP_NAME_KEY if it ever changes.
const SCAN_SKIP_NAME_KEY = '@volyume_scan_skip_name';

// Your data: cloud sync, import from other apps, backup/restore, CSV export,
// and clear-history. Backup/restore and clear-history are destructive, so
// each carries its own confirmation.
export default function SettingsDataScreen({ navigation, route }) {
  const toast = useToast();
  const { user, tier } = useAppStore(useShallow(s => ({ user: s.user, tier: s.tier })));
  // CP-10 stage 3: live theme (src/hooks/useTheme.js), so the switch track/
  // thumb colours and the shared chrome follow a theme change.
  const t = useTheme();
  const live = useSettingsStyles();

  // Cloud sync status line (A2-006). Quiet, read from the runner snapshot;
  // syncingNow tracks the manual "tap to sync" so the row shows progress.
  const [syncSnapshot, setSyncSnapshot] = useState(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const offline = useIsOffline();
  const [syncReadFailed, setSyncReadFailed] = useState(false);
  const [refreshingFood, setRefreshingFood] = useState(false);
  const [buildingReport, setBuildingReport] = useState(false);
  // Item 8 (D141): busy state for the "Try again" action on ops that gave
  // up after MAX_RETRIES.
  const [retryingFailed, setRetryingFailed] = useState(false);
  // UX audit C2: Back up, Restore, Export and Clear history each say they are
  // busy and take no second tap. One at a time: while one runs, all four lose
  // their tap and arrow. The ref is the guard (state lags a render).
  const [busyData, setBusyData] = useState(null); // 'backup' | 'restore' | 'export' | 'clear' | null
  const busyDataRef = useRef(null);
  function startBusy(key) {
    if (busyDataRef.current) return false;
    busyDataRef.current = key;
    setBusyData(key);
    return true;
  }
  function endBusy() {
    busyDataRef.current = null;
    setBusyData(null);
  }
  // L05-SL1: mirrors the persisted flag so the row reflects the real state,
  // not just an intent. Defaults false (asks for a name) until read on focus.
  const [scanSkipName, setScanSkipName] = useState(false);
  // D229 addendum 15: the workout videos on this phone (count and size) and
  // how long they are kept. Read on focus; the sweep runs after a change so
  // a shorter window takes effect at once.
  const [videos, setVideos] = useState(null); // { count, bytes } | null
  const [keepDays, setKeepDaysState] = useState(null);
  const [deletingVideos, setDeletingVideos] = useState(false);
  // D230 R21: the food-history import. `importPlan` is the read-and-planned
  // file, shown in a summary sheet before anything is written.
  const [importing, setImporting] = useState(false);
  const [importPlan, setImportPlan] = useState(null);
  // Tracker sync: the row reads "On" while a tracker is connected.
  const [trackerOn, setTrackerOn] = useState(false);

  const refreshVideos = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [storage, days] = await Promise.all([getClipsStorage(user.id), getKeepDays()]);
      setVideos(storage);
      setKeepDaysState(days);
    } catch (e) {
      logError('SettingsData.videos', e);
    }
  }, [user?.id]);

  // Saves the window, then sweeps at once so it takes effect now. The chips
  // show the new choice only once it is saved.
  async function saveKeepDays(days) {
    try {
      await setKeepDays(days);
      setKeepDaysState(days);
      await sweepExpiredClips(user?.id, { force: true });
      await refreshVideos();
    } catch (e) {
      logError('SettingsData.keepDays', e);
      toast.show(CLIP_STRINGS.keepFailed, { variant: 'error' });
    }
  }

  // A shorter window removes older videos the moment it is saved, so the
  // person is told how many first and can say no. A longer window, or never,
  // removes nothing and needs no question.
  async function chooseKeepDays(days) {
    if (days === keepDays) return;
    haptics.selection();
    const shorter = days !== 0 && (keepDays == null || keepDays === 0 || days < keepDays);
    if (shorter) {
      const count = await countExpiredClips(user?.id, { keepDays: days });
      if (count > 0) {
        appAlert(removeNowTitle(count), removeNowBody(count, days), [
          { text: CLIP_STRINGS.removeNowCancel, style: 'cancel' },
          { text: CLIP_STRINGS.removeNowConfirm, style: 'destructive', onPress: () => { saveKeepDays(days); } },
        ]);
        return;
      }
    }
    await saveKeepDays(days);
  }

  function handleDeleteAllVideos() {
    if (deletingVideos || !videos?.count) return;
    appAlert(CLIP_STRINGS.deleteAllConfirmTitle, CLIP_STRINGS.deleteAllConfirmBody, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: CLIP_STRINGS.settingsDeleteAllLabel,
        style: 'destructive',
        onPress: async () => {
          if (!user?.id) return;
          setDeletingVideos(true);
          try {
            await deleteAllClipsForUser(user.id);
            toast.show(CLIP_STRINGS.deleteAllDone, { variant: 'success' });
          } catch (e) {
            logError('SettingsData.deleteAllVideos', e);
            toast.show(CLIP_STRINGS.deleteAllFailed, { variant: 'error' });
          } finally {
            setDeletingVideos(false);
            refreshVideos();
          }
        },
      },
    ]);
  }

  // Item 8 (D141): the runner's getStatus() snapshot only ever carried
  // queue_depth (the live retry queue). Extending this one path - rather
  // than adding a second fetch elsewhere - so the failed count (ops parked
  // at MAX_RETRIES, syncQueue.getQueueStats) rides the same snapshot object
  // formatLastSynced already reads.
  const refreshSyncSnapshot = useCallback(async () => {
    try {
      const [status, stats] = await Promise.all([
        getSyncStatus(),
        getQueueStats(user?.id),
      ]);
      // stats.ok === false means the failed count is UNKNOWN, not zero (see
      // getQueueStats) - keep whatever the row last showed rather than
      // flashing it back to zero on a transient read failure.
      setSyncSnapshot(prev => ({
        ...status,
        failed: stats?.ok !== false ? (stats?.failed ?? 0) : (prev?.failed ?? 0),
      }));
    } catch (_) {
      getSyncStatus().then(setSyncSnapshot).catch(() => setSyncReadFailed(true));
    }
  }, [user?.id]);

  // "Send to AI": whether body weight goes in the message. This phone only, off unless turned on.
  const [sendBodyWeight, setSendBodyWeightState] = useState(false);
  // Not drawn while figures are withheld, the same rule that closes "Send to AI" on the summary.
  const figuresWithheld = withholdsFiguresWiderChain(useSafetyState(user?.id));
  function toggleSendBodyWeight(value) {
    haptics.selection();
    setSendBodyWeightState(value);
    setSendBodyWeight(value);
  }

  useFocusEffect(
    useCallback(() => {
      refreshSyncSnapshot();
      getSendBodyWeight().then(setSendBodyWeightState);
      refreshVideos();
      AsyncStorage.getItem(SCAN_SKIP_NAME_KEY)
        .then(v => setScanSkipName(v === 'true')).catch(() => {});
      (async () => {
        // eslint-disable-next-line global-require
        const { getTrackerSyncState } = require('../lib/food/trackerSync');
        const tracker = await getTrackerSyncState(user?.id);
        setTrackerOn(tracker.connected || tracker.elsewhere);
      })().catch(() => {}); // best effort: the row just shows no value
    }, [refreshSyncSnapshot, refreshVideos, user?.id]),
  );

  // L05-SL1: the settings-side control for the flag ScanLabelScreen's "Skip
  // name" sets. Off clears it (removeItem, not setItem 'false' - the reader
  // there treats anything other than the literal 'true' as "not skipping"),
  // so the next label scan asks for a name again. On sets it the same way
  // "Skip name" does, so this is a genuine two-way toggle, not reset-only.
  async function toggleScanSkipName(value) {
    haptics.selection();
    setScanSkipName(value);
    try {
      // C14 job 2: off clears the key, and a local-only clear is undone by
      // the next pull (the cloud still holds 'true'), so the toggle turns
      // itself back on. deleteUserPref tombstones the cloud copy too.
      if (value) await setUserPref(user?.id, SCAN_SKIP_NAME_KEY, 'true');
      else await deleteUserPref(user?.id, SCAN_SKIP_NAME_KEY);
    } catch (_) { /* the scan screen re-reads the flag fresh each mount */ }
  }

  // Manual cloud resync. The production-readiness lock allows a
  // manual resync from Settings; this routes through the same syncAll runner
  // as the automatic triggers, so its in-memory lock dedupes against any
  // background round already in flight.
  async function handleSyncNow() {
    if (syncingNow) return;
    haptics.selection();
    // With no network the round only times out, so answer at once.
    if (offline) {
      toast.show('Could not sync. It retries automatically.', { variant: 'warning' });
      return;
    }
    setSyncingNow(true);
    try {
      let supabaseUserId = null;
      try {
        const sb = getSupabaseClient();
        const { data: { session: s } = {} } = await sb.auth.getSession();
        supabaseUserId = s?.user?.id ?? null;
        // The round pushes tables in bulk; queued deletes only go up in the drain.
        if (supabaseUserId) await drainSyncQueue(sb, supabaseUserId);
      } catch (_) { /* offline / no session: push local, pull skips */ }
      const round = await syncAll({ userId: supabaseUserId, localUserId: user?.id ?? null, triggeredBy: 'manual' });
      await refreshSyncSnapshot();
      const stats = await getQueueStats(user?.id);
      // UX audit C1: "backed up and safe" only when the read succeeded and
      // nothing is waiting or failed. The words are the status row's own
      // (lib/syncStatusLabel.js).
      const failed = stats?.failed ?? 0;
      const pending = stats?.pending ?? 0;
      if (!stats || stats.ok === false) {
        toast.show('Could not check sync just now.', { variant: 'warning' });
      } else if (failed > 0) {
        toast.show(
          `${failed} ${plural(failed, 'change')} could not be saved online. ${failed === 1 ? 'It is' : 'They are'} safe on this phone.`,
          { variant: 'warning' },
        );
      } else if (round?.status === 'skipped' && round?.reason === 'already_running') {
        // Changes still waiting are expected while that other round is under way.
        toast.show('Already syncing. This will finish on its own.', { variant: 'info' });
      } else if (pending > 0) {
        toast.show(`${pending} ${plural(pending, 'change')} still waiting to be saved online.`, { variant: 'info' });
      } else if (!supabaseUserId || round?.status === 'skipped') {
        toast.show('Could not check sync just now.', { variant: 'warning' });
      } else if (round?.errored_count > 0) {
        // An empty queue is not proof: most rows are pushed in bulk, so a round that failed (no signal)
        // leaves nothing queued and must not read as safe.
        toast.show('Could not sync. It retries automatically.', { variant: 'warning' });
      } else {
        toast.show('Everything is backed up and safe.', { variant: 'success' });
      }
    } catch (e) {
      logError('SettingsScreen.syncNow', e);
      refreshSyncSnapshot();
      toast.show("Could not sync. It retries automatically.", { variant: 'error' });
    } finally {
      setSyncingNow(false);
    }
  }

  // Item 8 (D141): un-park ops that hit MAX_RETRIES and flush them straight
  // away rather than waiting for the next foreground/periodic trigger.
  async function handleRetryFailedOps() {
    if (!user?.id || retryingFailed) return;
    haptics.selection();
    setRetryingFailed(true);
    try {
      const result = await retryFailedOps(user.id);
      if (!result?.ok) {
        toast.show("Could not sync those changes. Please try again.", { variant: 'error' });
        return;
      }
      // The reset only makes the ops eligible for the drain again; push one
      // now (best-effort - offline just leaves them queued for the next
      // live trigger, which is already how every other queued op recovers).
      try {
        const sb = getSupabaseClient();
        const { data: { session: s } = {} } = await sb.auth.getSession();
        if (s?.user?.id) {
          await syncAll({ userId: s.user.id, localUserId: user.id, triggeredBy: 'manual' });
        }
      } catch (_) { /* offline: retried ops stay queued for the next live trigger */ }
      await refreshSyncSnapshot();
      toast.show(
        result.reset > 0 ? 'Trying again now.' : "Everything's already up to date.",
        { variant: 'success' },
      );
    } catch (e) {
      logError('SettingsDataScreen.retryFailedOps', e, { userId: user.id });
      toast.show("Could not sync those changes. Please try again.", { variant: 'error' });
    } finally {
      setRetryingFailed(false);
    }
  }

  // Manual "refresh food library" (food audit D-4). The bundled snapshot + the
  // 6-hourly delta pull can leave data stale within the window; force a pull now.
  async function handleRefreshFoodLibrary() {
    if (refreshingFood) return;
    haptics.selection();
    setRefreshingFood(true);
    try {
      // eslint-disable-next-line global-require
      const { pullFoodLibraryDelta } = require('../lib/food/libraryDelta');
      const res = await pullFoodLibraryDelta({ force: true });
      if (res?.ok) {
        toast.show(
          (res.pulledRows ?? 0) > 0 ? `Food library updated (${res.pulledRows} items).` : 'Food library is up to date.',
          { variant: 'success' },
        );
      } else {
        toast.show("Could not refresh the food library. Please try again later.", { variant: 'error' });
      }
    } catch (e) {
      logError('SettingsScreen.refreshFoodLibrary', e);
      toast.show("Could not refresh the food library. Please try again later.", { variant: 'error' });
    } finally {
      setRefreshingFood(false);
    }
  }

  // F-005: one file with workouts, food and weight (src/lib/fullExport.js).
  async function exportData() {
    if (!user?.id || !startBusy('export')) return;
    try {
      const res = await exportEverythingCsv(user.id);
      if (res.total === 0) {
        appAlert('Nothing to export', 'Log a workout, a meal or your weight first, then export your data here.');
        return;
      }
      if (!res.shared) {
        toast.show(`Exported ${res.total} rows`, { variant: 'success' });
      }
    } catch (e) {
      logError('SettingsScreen.exportData', e, { userId: user?.id });
      toast.show('Could not export your data. Please try again.', { variant: 'error' });
    } finally {
      endBusy();
    }
  }

  // B5: the coach handover report. Everything sensitive about it (the
  // ED-neutral variant, fail-closed wellbeing reads, what each variant may
  // contain) lives and is tested in src/lib/coachReport.js; this handler is
  // only the busy state and the calm failure paths.
  async function exportCoachReport() {
    if (!user?.id || buildingReport) return;
    setBuildingReport(true);
    try {
      const res = await exportCoachReportPdf({ userId: user.id });
      if (res?.empty) {
        appAlert('Nothing to report yet', 'Log some training first, then export the report here.');
        return;
      }
      if (res?.unavailable) {
        toast.show('The report is not available on this device.', { variant: 'error', duration: 5000 });
        return;
      }
      if (!res?.shared) {
        // PDF built but the share sheet could not open (no share targets).
        toast.show('Report created, but sharing is not available on this device.', { variant: 'warning', duration: 5000 });
        return;
      }
      haptics.selection();
    } catch (e) {
      logError('SettingsScreen.exportCoachReport', e);
      toast.show('Could not build the report. Please try again.', { variant: 'error' });
    } finally {
      setBuildingReport(false);
    }
  }

  async function handleFullBackup() {
    if (!user?.id || !startBusy('backup')) return;
    try {
      const { bytes } = await exportBackup(user.id);
      appAlert(
        'Backup created',
        `Your backup was saved to the folder you chose. It holds your workouts, food logs and body measurements (${(bytes / 1024).toFixed(0)} KB of app data), your progress photos and scan scores, and your workout videos. The photos and videos are saved as ordinary files, so keep the folder somewhere private. To use it on a new phone, copy the whole folder across, then use "Restore from backup" there.`,
      );
    } catch (e) {
      // Choosing no folder is the person's own choice, not a fault: say so
      // calmly and do not log it as an error.
      if (e?.code === 'cancelled') {
        appAlert('Backup cancelled', 'Nothing was saved.');
        return;
      }
      logError('SettingsScreen.handleFullBackup', e);
      appAlert('Backup failed', 'Could not create a backup. Please try again.');
    } finally {
      endBusy();
    }
  }

  function handleRestoreBackup() {
    appAlert(
      'Restore from backup?',
      'This replaces everything in the app: workouts, routines, plans, food logs, body measurements, scan scores and settings. What is on this phone is replaced with the contents of the backup you choose, and this cannot be undone. First you choose the backup data file. If the backup includes photos and videos, you then choose the backup folder they were saved in. Photos and videos already on this phone are kept, never overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose backup',
          style: 'destructive',
          onPress: async () => {
            if (!user?.id || !startBusy('restore')) return;
            try {
              const res = await importBackup(user.id);
              if (res?.cancelled) return;
              const total = Object.values(res.counts || {}).reduce((a, b) => a + b, 0);
              const missedPhotos = Number(res.media?.photos?.failed) || 0;
              const missedVideos = Number(res.media?.videos?.failed) || 0;
              const droppedScans = Number(res.missingFiles?.progress_scan_assets) || 0;
              let mediaNote = '';
              if (missedPhotos > 0 || missedVideos > 0) {
                const parts = [];
                if (missedPhotos > 0) parts.push(`${missedPhotos} ${missedPhotos === 1 ? 'photo' : 'photos'}`);
                if (missedVideos > 0) parts.push(`${missedVideos} ${missedVideos === 1 ? 'video' : 'videos'}`);
                mediaNote = ` ${parts.join(' and ')} in the backup could not be restored. Keep your backup folder.`;
                if (droppedScans > 0) {
                  mediaNote += ` ${droppedScans} ${droppedScans === 1 ? 'scan score' : 'scan scores'} that belonged to missing photos could not be restored either.`;
                }
              }
              appAlert(
                'Restore complete',
                `${total} records restored.${mediaNote} Please fully close and reopen Volyume so every screen reloads from the restored data.`,
              );
            } catch (e) {
              if (e?.code !== 'wrong_folder') logError('SettingsScreen.handleRestoreBackup', e);
              if (e?.code === 'wrong_folder') {
                appAlert('Wrong folder', 'That is not the folder this backup was saved in. Nothing was changed. Choose the backup again and pick the folder you saved it to.');
                return;
              }
              if (e?.code === 'media_failed') {
                appAlert('Restore failed', 'The photos and videos in that backup could not be restored. Anything already added to this phone was kept. Please try again.');
                return;
              }
              appAlert('Restore failed', 'Could not read that backup file.');
            } finally {
              endBusy();
            }
          },
        },
      ],
    );
  }

  // The workout in progress, or null. One that cannot be read counts as in
  // progress, so clearing never destroys it.
  async function openWorkoutId() {
    const id = useAppStore.getState().activeWorkout?.id;
    if (!id) return null;
    try {
      const row = await getWorkoutById(id);
      return row && !row.isCompleted ? id : null;
    } catch (_) { return id; }
  }

  async function handleClearHistory() {
    // Clearing the history also deletes every workout video on this phone, and
    // videos are never in the cloud, so the count is read first and the
    // confirmation says so (P0-1, the same helper as sign-out).
    // The count is a read, so a second tap during it must not queue a second confirm.
    if (!startBusy('clear-check')) return;
    let videoNote;
    let openId;
    try {
      openId = await openWorkoutId();
      const counted = await countDeviceOnlyVideos(user?.id);
      // The videos of a workout that stays are not deleted.
      if (openId && !counted.unknown) counted.videos -= await countClipsForWorkout(user?.id, openId).catch(() => 0);
      videoNote = clearHistoryVideoNote(counted);
    } finally {
      endBusy();
    }
    appAlert(
      'Clear workout history?',
      'This permanently deletes all your logged workouts and sets. Your personal records will also be cleared as they are calculated from your history.'
        + (openId ? ' Your workout in progress is kept.' : '')
        + (videoNote ? ` ${videoNote}` : '')
        + ' This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear everything',
          style: 'destructive',
          onPress: async () => {
            if (!user?.id || !startBusy('clear')) return;
            try {
              const keepWorkoutId = await openWorkoutId();
              if (keepWorkoutId) await clearWorkoutHistory(user.id, { keepWorkoutId });
              else {
                await clearWorkoutHistory(user.id);
                // Nothing is in progress, so a bar still on screen belongs to a workout that is gone.
                const store = useAppStore.getState();
                if (store.activeWorkout) store.endWorkout();
              }
              toast.show('Workout history cleared', { variant: 'success' });
            } catch (e) {
              logError('SettingsScreen.handleClearHistory', e, { userId: user.id });
              appAlert('Could not clear history', 'Please try again.');
            } finally {
              endBusy();
            }
          },
        },
      ],
    );
  }

  // D230 R21: pick a MyFitnessPal or Cronometer file, read and plan it, then
  // show the review sheet. Nothing is written here; the sheet's Import does
  // that. A cancelled pick does nothing at all.
  async function handleImportFood() {
    if (importing || !user?.id) return;
    setImporting(true);
    let stage = 'pick';
    try {
      // Lazy: the picker and the food database load only when this is used.
      // eslint-disable-next-line global-require
      const flow = require('../lib/food/importHistoryFlow');
      const picked = await flow.pickHistoryFile();
      if (picked.cancelled) return;
      stage = 'plan';
      const result = await flow.planFromText(user.id, picked.text);
      if (result.error) { appAlert('Import food history', result.error); return; }
      setImportPlan(result.plan);
    } catch (e) {
      // Wave 4 review, item 10b: a zip is the person's choice of file, not a
      // fault, so it gets the same calm alert as a file that is neither
      // export, and no error log.
      if (e?.code === 'zip' && e?.sentence) { appAlert('Import food history', e.sentence); return; }
      logError('ImportHistory.read', e, { stage, code: e?.code ?? null });
      toast.show(e?.sentence || 'That file could not be read. Try exporting it again.', { variant: 'error' });
    } finally {
      setImporting(false);
    }
  }

  // Tracker sync's "Import food history" row arrives here to open the picker.
  const importRequested = route?.params?.importFood;
  useEffect(() => {
    if (!importRequested) return;
    navigation.setParams({ importFood: undefined });
    handleImportFood();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importRequested]);

  return (
    <SettingsPage title="Your data">
      <SectionHeader title="Sync" />
      <View style={[styles.section, live.section]}>
        {/* D255: "Not saved online yet." is a claim, so it waits for the status to be read. */}
        <SettingRow
          icon="cloud-outline"
          label={syncingNow ? 'Syncing...' : 'Cloud sync'}
          sub={syncingNow ? 'Checking for changes.'
            : syncSnapshot ? formatLastSynced(syncSnapshot)
              : syncReadFailed ? 'Could not check sync just now.' : 'Checking...'}
          onPress={syncingNow ? null : handleSyncNow}
          showArrow={!syncingNow}
        />
        {(syncSnapshot?.failed ?? 0) > 0 ? (
          <SettingRow
            icon="alert-circle-outline"
            label={retryingFailed ? 'Trying again...' : 'Try again'}
            sub={`${syncSnapshot.failed} ${plural(syncSnapshot.failed, 'change')} could not sync`}
            onPress={retryingFailed ? null : handleRetryFailedOps}
            showArrow={!retryingFailed}
          />
        ) : null}
      </View>
      <SectionHeader title="Food library" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="nutrition-outline"
          label={refreshingFood ? 'Refreshing...' : 'Refresh food library'}
          sub="Pull the latest food data now"
          onPress={refreshingFood ? null : handleRefreshFoodLibrary}
          showArrow={!refreshingFood}
        />
        {tier === 'pro' ? (
          <SettingRow
            icon="text-outline"
            label="Skip name on label scans"
            sub={scanSkipName
              ? 'Scanning a label goes straight to the nutrition panel, with no name step.'
              : 'Scanning a label asks for a name first.'}
            showArrow={false}
            rightElement={
              <Switch
                value={scanSkipName}
                onValueChange={toggleScanSkipName}
                trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
                thumbColor={scanSkipName ? t.colors.primary : t.colors.textMuted}
              />
            }
          />
        ) : null}
      </View>
      <SectionHeader title="Import" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="swap-horizontal-outline"
          label="Import from another app"
          sub="Bring workouts over from Hevy or Strong"
          onPress={() => navigation.navigate('Import')}
        />
        <SettingRow
          icon="sync-outline"
          label="Tracker sync"
          sub="MyFitnessPal or Cronometer, kept up to date for you"
          value={trackerOn ? 'On' : undefined}
          onPress={() => navigation.navigate('TrackerSync')}
        />
        <SettingRow
          icon="restaurant-outline"
          label={importing ? 'Reading the file...' : 'Import food history'}
          // Wave 4 review, item 10b: MyFitnessPal emails a zip, which the
          // picker cannot open, so the row says what to do first. Cronometer's
          // servings export is a plain CSV.
          sub="From MyFitnessPal or Cronometer"
          onPress={importing ? null : handleImportFood}
          showArrow={!importing}
        />
        {/* Design round 6 (V6-013): the Import row is two lines; the unzip step it carried is the panel's footnote.
            Round 8 (V7-009): inside the panel, the last muted line under a hairline. */}
        <PanelFootnote text="Unzip MyFitnessPal files first. Cronometer's servings export is a plain CSV." />
      </View>
      <SectionHeader title="Backup" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="save-outline"
          label={busyData === 'backup' ? 'Backing up...' : 'Back up your data to a file'}
          sub="Your data, progress photos, scan scores and workout videos, saved to a folder you choose"
          onPress={busyData ? null : handleFullBackup}
          showArrow={!busyData}
        />
        <SettingRow
          icon="cloud-upload-outline"
          label={busyData === 'restore' ? 'Restoring...' : 'Restore from backup'}
          sub="Choose a Volyume backup to replace the data on this phone"
          onPress={busyData ? null : handleRestoreBackup}
          showArrow={!busyData}
        />
        <SettingRow
          icon="time-outline"
          label="Restore an earlier copy of your data"
          sub="Automatic safety copies from before each app update"
          onPress={() => navigation.navigate('Snapshots')}
        />
        {/* Design round 4 (2026-12-20, Z-021): the note about backups is a footnote of the Backup panel, not a five-line row among its settings.
            Round 8 (V7-009): the panel's last line under a hairline. */}
        <PanelFootnote
          text="Export your workout sets, back up your data with your photos and videos to a folder you choose, or restore an earlier copy any time. Photo image files stay on this device unless you share or export them yourself."
        />
      </View>
      <SectionHeader title="Export" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="download-outline"
          label={busyData === 'export' ? 'Exporting...' : 'Export everything (CSV)'}
          sub="Workouts, food and weight in one file, with measurements and your other records"
          onPress={busyData ? null : exportData}
          showArrow={!busyData}
        />
        <SettingRow
          icon="document-text-outline"
          label={buildingReport ? 'Preparing the report...' : 'Coach handover report'}
          sub="Your training, trends, targets, coaching decisions and recorded injuries in one document, for a coach or GP"
          onPress={buildingReport ? null : exportCoachReport}
          showArrow={!buildingReport}
        />
        {figuresWithheld ? null : (
          <SettingRow
            icon="sparkles-outline"
            label="Include body weight in Send to AI"
            sub="Off unless you turn it on. It is never put in a web address."
            showArrow={false}
            rightElement={
              <Switch
                value={sendBodyWeight}
                onValueChange={toggleSendBodyWeight}
                trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
                thumbColor={sendBodyWeight ? t.colors.primary : t.colors.textMuted}
              />
            }
          />
        )}
      </View>

      {/* D229 addendum 15 (the founder: videos must not fill the phone):
          how many workout videos this phone holds and their size, how long
          they are kept (default 7 days; a kept video and a PR set's video
          stay), and one way to remove them all. */}
      <SectionHeader title="Workout videos" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="videocam-outline"
          label={CLIP_STRINGS.settingsVideosLabel}
          sub={videos ? storageLine(videos.count, videos.bytes) : CLIP_STRINGS.settingsWorkingOut}
          showArrow={false}
          accessibilityLabel={`${CLIP_STRINGS.settingsVideosLabel}, ${videos ? storageLine(videos.count, videos.bytes) : 'working it out'}`}
        />
        {/* Round 8 (V8-005, 2026-12-20): the keep choices are the kit ChipRow (outlined chips, the house selected edge), two to a line
            like every other chip group, not a filled segment of its own. */}
        <SettingsChoice label={CLIP_STRINGS.settingsKeepLabel} sub={settingsKeepSub(keepDays ?? DEFAULT_KEEP_DAYS)}>
          <ChipRow
            columns={2}
            accessibilityLabel={CLIP_STRINGS.settingsKeepLabel}
            options={KEEP_OPTIONS.map((days) => ({
              value: days, label: keepLabel(days), accessibilityLabel: keepLabel(days), testID: `settings-keep-${days}`,
            }))}
            value={keepDays}
            onChange={chooseKeepDays}
          />
        </SettingsChoice>
      </View>

      {/* L04-9 (design audit 2026-07-09): isolated below the routine sync/
          export/backup rows, matching SettingsAccountScreen's "Account
          access" pattern, so a destructive tap is never next to a routine
          action. */}
      <SectionHeader title="Deleting data" />
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="trash-outline"
          label={busyData === 'clear' ? 'Clearing history...' : 'Clear workout history'}
          sub="Deletes logged workouts and the PRs calculated from them"
          destructive
          onPress={busyData ? null : handleClearHistory}
          showArrow={!busyData}
        />
        {/* Design round 3 (2026-12-20, X-033): a destructive row that has nothing to destroy is not drawn (it read as live with a
            "no videos" sub line). It shows while the count is unknown, while deleting, and whenever there is a video. */}
        {videos?.count === 0 && !deletingVideos ? null : (
          <SettingRow
            icon="trash-outline"
            label={deletingVideos ? CLIP_STRINGS.settingsDeletingLabel : CLIP_STRINGS.settingsDeleteAllLabel}
            sub={CLIP_STRINGS.settingsDeleteAllSub}
            destructive
            showArrow={!deletingVideos && !!videos?.count}
            onPress={deletingVideos || !videos?.count ? null : handleDeleteAllVideos}
          />
        )}
      </View>
      {/* D230 R21: the review, the write and the summary of a food-history
          import. Mounted only once a file has been read and planned. */}
      {importPlan ? (
        <ImportHistorySheet
          visible={!!importPlan}
          userId={user?.id}
          plan={importPlan}
          onClose={() => setImportPlan(null)}
        />
      ) : null}
    </SettingsPage>
  );
}
