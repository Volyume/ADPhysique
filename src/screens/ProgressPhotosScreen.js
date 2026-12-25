import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, ScrollView, Linking, ActivityIndicator,
} from 'react-native';
import Text from '../components/Text';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { appAlert } from '../components/AppAlert';
import Button from '../components/Button';
import ButtonPair from '../components/ButtonPair';
import QuietEmpty from '../components/QuietEmpty';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import { SkeletonCard } from '../components/Skeleton';
import SegmentedControl from '../components/SegmentedControl';
import PressableCard from '../components/PressableCard';
import Icon from '../components/Icon';
import SectionHeader from '../components/SectionHeader';
import { NavRow, NavGroup } from '../components/NavRow';
import {
  Role, CalmNote, FieldList, HairlineRow,
} from '../components/progress/PageParts';
import { joinSep } from '../lib/displayFormat';
import { colors, spacing, radius, type, iconSize, motion, redesignTokens, panelSlice } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { useToast } from '../components/Toast';
import useAppStore from '../store/useAppStore';
import { logError } from '../lib/errorLog';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import {
  listProgressPhotos, saveProgressPhoto, deleteProgressPhoto, markPhotosOwner,
} from '../lib/progressPhotos';
import { getPhotoMetaMap, deletePhotoMeta, upsertPhotoMeta } from '../lib/progressPhotoMeta';
import {
  addProgressScanAsset,
  createProgressScanSession,
  detachProgressScanPhoto,
  deleteProgressScanSession,
  finishProgressScanSession,
  getProgressScanCalibrationJson,
  listProgressScanEntries,
} from '../lib/progressScanStore';
import { isProgressScanCalibrationExportAllowed } from '../lib/progressScanCalibrationAccess';
import { photoAgeVerdict, photoCaptureAllowed, photoScoringAllowed, photoAgeNote } from '../lib/progressPhotoEligibility';
import { getUserBodyProfile } from '../lib/database';
import {
  getProgressScanCapturePreferences,
} from '../lib/progressScanPreferences';
import {
  analyseProgressScanPhoto,
  assetFieldsFromVisionResult,
  retakeCopyForVisionResult,
} from '../lib/progressScanVision';
import {
  buildScanPhotoNameSet,
  cleanupRetakenScanPose,
  cleanupUnattachedSavedScanPhoto,
  deleteViewerProgressPhoto,
  deleteViewerProgressPhotoSet,
  findScanForPhotoName,
  buildCheckInCompletenessModel,
  buildProgressScanFinishPayload,
  enrichProgressPhotos,
  isFirstPoseCapture,
  localDayKeyForScanMatch,
  resolveScanForCheckIn,
  scanShareItemsFromEntries,
  shouldGateProgressScanStart,
  visibleCompletedScans,
  visibleScoredScans,
} from '../lib/progressPhotosController';
import {
  buildCheckInTimeline,
  filterAndSort,
} from '../lib/progressPhotoTimeline';
import {
  BASELINE_FIRST_POSE_SENTENCE,
  buildProgressStudioCaptureRoutes,
  buildScanCaptureSubtitle,
  firstPoseRetakeCopy,
} from '../lib/progressCaptureGuide';
import { formatProgressPhotoDay, formatProgressPhotoShortDay } from '../lib/progressPhotoDates';
import { formatBodyWeight } from '../lib/units';
import usePhotoComparisonSuppression from '../hooks/usePhotoComparisonSuppression';
import useReturnToTab from '../hooks/useReturnToTab';
import ProgressPhotoViewer from '../components/ProgressPhotoViewer';
import ProgressPhotoCompare from '../components/ProgressPhotoCompare';
import ProgressScanCompare from '../components/ProgressScanCompare';
import ProgressScanTrend from '../components/ProgressScanTrend';
import ProgressScanMeaningMoment from '../components/ProgressScanMeaningMoment';
import ProgressGhostCapture from '../components/ProgressGhostCapture';
import BeforeAfterShareSheet from '../components/BeforeAfterShareSheet';
import PhotoDetailsSheet from '../components/PhotoDetailsSheet';
import HintCaption from '../components/HintCaption';
import PhotoDateRangeSheet from '../components/PhotoDateRangeSheet';
import PhotoDatePicker from '../components/PhotoDatePicker';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import { progressScanAssessmentForDisplay } from '../lib/progressScanDisplay';
import {
  buildScanReceipt,
  buildScoreTierContract,
  isRecalibratedAssessment,
  photoFiguresOffLine,
  RECALIBRATION_NOTE_TEXT,
  scanChangeWord,
} from '../lib/progressScanResultsContract';
import {
  getProgressPhotoDisclosureAgreed,
  getProgressScanHideExactPreference,
  getSeenRecalibrationScanIds,
  markRecalibrationNoteSeen,
  setProgressPhotoDisclosureAgreed,
  setProgressScanHideExactPreference,
} from '../lib/progressScanPreferences';
import useHideNumbers from '../hooks/useHideNumbers';
import { shown } from '../lib/hideNumbers';

// expo-image-picker is a native module; lazy-require so the screen imports in
// the node test env (mirrors ShareCardScreen).
let ImagePicker;
try { ImagePicker = require('expo-image-picker'); } catch (_) { ImagePicker = null; }
let FileSystem;
let Sharing;
try { FileSystem = require('expo-file-system/legacy'); } catch (_) { FileSystem = null; }
try { Sharing = require('expo-sharing'); } catch (_) { Sharing = null; }

// Pose filter chips. 'all' shows every photo; the others narrow to a pose so
// like compares with like (spec §3.3). Function-neutral labels.
const pv = redesignTokens;

const POSES = [
  { key: 'all', label: 'All', a11y: 'Show all photo sets' },
  { key: 'front', label: 'Front', a11y: 'Show front photos' },
  { key: 'back', label: 'Back', a11y: 'Show back photos' },
  { key: 'side', label: 'Side', a11y: 'Show side photos' },
];
const POSE_LABEL = { front: 'Front', side: 'Side', back: 'Back' };
const SCORE_POSES = ['front', 'back'];
// The approved frame's tile order: front, side, back.
const PHOTO_LIBRARY_POSES_ORDER = ['front', 'side', 'back'];
const BASELINE_HINT_KEY = '@volyume_seen_scan_baseline_receipt';
const PROGRESS_SCAN_MIN_INTERVAL_MS = 7 * 86400000;
const PROGRESS_SCAN_LIBRARY_LIMIT = 100;
const PROGRESS_SCAN_IMAGE_QUALITY = 0.92;

// Timeline sort. Newest-first is the unchanged default; oldest-first lets
// someone read forwards from their first photo. Neutral temporal wording only,
// never "before/after" or any transformation framing (spec PART 2).
const SORTS = [
  { key: 'newest', label: 'Newest', a11y: 'Sort newest first' },
  { key: 'oldest', label: 'Oldest', a11y: 'Sort oldest first' },
];

export { buildCheckInTimeline, filterAndSort, scanShareItemsFromEntries };

export default function ProgressPhotosScreen({ navigation, route }) {
  // Opened across tabs (the workout summary and others): Back returns to that tab.
  useReturnToTab(navigation, route);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  // CP-10 batch G lane 1 (2026-07-11): live theme (src/hooks/useTheme.js).
  // Memoised: this screen renders a FlashList timeline. renderCheckInCard/
  // renderStudioHeader/renderTimelineEmpty are nested closures (not sibling
  // components), so this single hook call covers every render path below --
  // no per-closure useTheme() needed. Colours only: every ED-safety
  // suppression gate (photoSuppressed, calm, the fail-closed reads below)
  // and every scan/photo write path are untouched.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // WAVE-D-FINDINGS.md UNIT_DEFECT (:1263): the check-in card's own weight
  // readout hard-coded 'kg' regardless of the user's chosen body-weight
  // unit, unlike the already-correct sibling BeforeAfterShareSheet.js:148.
  const bodyWeightUnits = useAppStore((s) => s.bodyWeightUnits);
  const userId = useAppStore((s) => s.user?.id);
  const user = useAppStore((s) => s.user);
  const userSex = useAppStore((s) => s.userProfile?.sex ?? null);

  // Shared ED-safety gate (spec §3.2, PART 2). Fail-closed calm-OR-open-ED read
  // that withholds the NEW high-risk surfaces (comparison entry, the share
  // card). Additive to, and never a replacement for, the screen's own raw
  // wellbeing read below (which the wellbeingFailClosed guard pins byte-exact).
  const photoSuppressed = usePhotoComparisonSuppression(userId);

  // Owner marker: stamp whose photos these are, so a photos-ownership check
  // can later refuse the gallery to a DIFFERENT account on the same device.
  // Best-effort and idempotent.
  useEffect(() => {
    if (userId) markPhotosOwner(userId);
  }, [userId]);

  const [photos, setPhotos] = useState([]);
  const [metaMap, setMetaMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [calm, setCalm] = useState(false);
  // F-102: only a calm mode the person switched on is named as the reason the figures are off; a failed read also
  // withholds (`calm` above), but is never described as calmer mode.
  const [calmModeOn, setCalmModeOn] = useState(false);
  const suppressed = photoSuppressed || calm;
  const hideNumbers = useHideNumbers();
  // s3 / F-101, F-102 (owner answer 11 Dec 2026): photos are for adults only
  // (an unknown date of birth fails closed), and a set is analysed and scored
  // only for an adult outside calm mode, an open flag or a failed read. The
  // ref lets the async capture and finish paths re-check at the moment they
  // would analyse, so a mode switched on mid-set still stops the score.
  // The date of birth lives on the body profile (the store copy as a
  // fallback). Until it has been read the verdict is 'pending': capture stays
  // closed but no age note is drawn, so an adult never sees it flash.
  const storeDateOfBirth = useAppStore((s) => s.userProfile?.dateOfBirth ?? null);
  const [bodyDateOfBirth, setBodyDateOfBirth] = useState(undefined);
  useEffect(() => {
    let alive = true;
    if (!userId) { setBodyDateOfBirth(null); return undefined; }
    getUserBodyProfile(userId)
      .then((p) => { if (alive) setBodyDateOfBirth(p?.dateOfBirth ?? null); })
      .catch(() => { if (alive) setBodyDateOfBirth(null); }); // fails closed via 'unknown'
    return () => { alive = false; };
  }, [userId]);
  const ageVerdict = useMemo(
    () => (bodyDateOfBirth === undefined ? 'pending' : photoAgeVerdict(bodyDateOfBirth ?? storeDateOfBirth)),
    [bodyDateOfBirth, storeDateOfBirth],
  );
  const captureAllowed = photoCaptureAllowed(ageVerdict);
  const scoringAllowed = photoScoringAllowed({ ageVerdict, suppressed });
  const scoringAllowedRef = useRef(scoringAllowed);
  scoringAllowedRef.current = scoringAllowed;
  const [poseFilter, setPoseFilter] = useState('all');
  // Timeline navigation (neutral, spec PART 2): a newest/oldest sort and an
  // optional date-range filter. Both compose with the pose filter; both are
  // pure viewing of the user's own photos and never touch the suppression,
  // compare/share, or weight rules.
  const [sortOrder, setSortOrder] = useState('newest');
  // Round 7 (LQ6-001, 2026-12-20): at large text the sort takes the full row, like the pose chips above it, so a label never outgrows its chip.
  const largeText = useStackAtLargeText();
  const [rangeFrom, setRangeFrom] = useState(null);
  const [rangeTo, setRangeTo] = useState(null);
  const [rangeOpen, setRangeOpen] = useState(false);

  // Overlay surfaces (all device-local; rendered as Modals over the timeline).
  const [viewerName, setViewerName] = useState(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  // Measured rect of the tapped thumbnail (window coords) for the grid ->
  // viewer hero morph (D31). Null falls the viewer back to its instant/fade
  // open; Reduce Motion also flattens it inside ProgressPhotoViewer.
  const [viewerOrigin, setViewerOrigin] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareInitialName, setCompareInitialName] = useState(null);
  const [scanCompareOpen, setScanCompareOpen] = useState(false);
  // F-261: one hide-exact rule. This screen reads the same device preference
  // the Coach screen reads, and starts hidden so a pending read never shows
  // a number.
  const [hideExactScans, setHideExactScans] = useState(true);
  const [trendOpen, setTrendOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // The recalibration note renders at most once per scan (device-local,
  // progressScanPreferences.js).
  const [seenRecalibrationIds, setSeenRecalibrationIds] = useState([]);
  // p9 / F-100 (owner answer 11 Dec 2026): the photo feature's own disclosure
  // and agreement, shown BEFORE the first capture. Null until the stored
  // answer is read; capture stays closed until it is true. `disclosureMode`
  // is 'agree' when Add opened it, 'read' when it is opened to re-read.
  const [photoDisclosureAgreed, setPhotoDisclosureAgreed] = useState(null);
  const [disclosureMode, setDisclosureMode] = useState(null);
  // F-099: the inline banner the camera shows after a pose is saved, in place
  // of the old "Front saved" and "Back saved" alerts.
  const [captureBanner, setCaptureBanner] = useState(null);
  // Founder walk (2026-07-13): the baseline "Your starting set is saved..."
  // receipt bloated the day block (date + photos + score). It now renders as
  // one dismissible HintCaption line instead of the receipt block, once ever
  // (null until the persisted flag resolves, so it never flashes). Scored
  // receipts (score + Why?) are unchanged.
  const [baselineHintDismissed, setBaselineHintDismissed] = useState(null);
  useEffect(() => {
    AsyncStorage.getItem(BASELINE_HINT_KEY)
      .then((v) => setBaselineHintDismissed(v === 'true'))
      .catch(() => setBaselineHintDismissed(false));
  }, []);
  const dismissBaselineHint = useCallback(() => {
    setBaselineHintDismissed(true);
    AsyncStorage.setItem(BASELINE_HINT_KEY, 'true').catch(() => {});
  }, []);
  const [captureRouteOpen, setCaptureRouteOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureReference, setCaptureReference] = useState(null);
  const [capturePose, setCapturePose] = useState(null);
  const [scanFlow, setScanFlow] = useState(null);
  const [scans, setScans] = useState([]);
  const [scanDateOpen, setScanDateOpen] = useState(false);
  const [scanDatePickerOpen, setScanDatePickerOpen] = useState(false);
  const [scanDateMs, setScanDateMs] = useState(Date.now());
  const [scanReview, setScanReview] = useState(null);

  // The "Photo details" step (date + pose) shown after an image is obtained and
  // BEFORE it is finalised. A picked camera/library image carries `pendingUri`
  // (saved on confirm); a guided capture is already saved so it carries
  // `pendingName` instead (confirm only refines its date + pose). `pendingDate`
  // is captured once when the sheet opens so the draft never resets mid-edit.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pendingUri, setPendingUri] = useState(null);
  const [pendingName, setPendingName] = useState(null);
  const [pendingPose, setPendingPose] = useState(null);
  const [pendingDate, setPendingDate] = useState(null);
  // The ghost-overlay reference the viewer's "set as reference" remembers; the
  // next guided capture seeds against it.
  const [referenceName, setReferenceName] = useState(null);
  const refreshRequestRef = useRef(0);
  const captureRouteActionRef = useRef(false);
  const progressScanOpeningRef = useRef(false);
  const scanSaveInFlightRef = useRef(new Set());
  // finishScan re-entrancy guard (progress-photos wave 2): reached from both
  // "Finish without side" and the final continueScanAfterPose pose, so a
  // rapid double-tap on either must produce exactly one session mutation.
  const finishScanInFlightRef = useRef(new Set());

  const refresh = useCallback(async () => {
    const requestId = refreshRequestRef.current + 1;
    refreshRequestRef.current = requestId;
    const isCurrentRefresh = () => refreshRequestRef.current === requestId;
    setLoading(true);
    try {
      // Fail CLOSED: read the raw wellbeing flag rather than getWellbeingMode()
      // (which swallows a storage read error down to 'unspecified'). A genuine
      // read failure must be treated as calm/suppressed.
      const [rows, scanRows, mode] = await Promise.all([
        listProgressPhotos(userId),
        userId ? listProgressScanEntries(userId, PROGRESS_SCAN_LIBRARY_LIMIT).catch(() => []) : Promise.resolve([]),
        AsyncStorage.getItem(WELLBEING_KEY).then(v => v || 'unspecified').catch(() => 'read_failed'),
      ]);
      // Load the per-photo metadata (taken_at, pose) for the dated, pose-typed
      // timeline. Missing rows resolve to filename-derived defaults, so this
      // never requires a row to exist.
      let map = null;
      try {
        map = await getPhotoMetaMap(rows.map((r) => r.name), userId);
      } catch (e) {
        if (isCurrentRefresh()) logError('ProgressPhotos.loadMeta', e, { count: rows.length });
      }
      if (!isCurrentRefresh()) return;
      setPhotos(rows);
      setScans(scanRows || []);
      setCalm(isCalm(mode) || mode === 'read_failed');
      setCalmModeOn(isCalm(mode));
      setLoadError(false);
      if (map) setMetaMap(map);
      // A dangling reference must never point at a photo that no longer exists.
      setReferenceName((prev) => (prev && rows.some((r) => r.name === prev) ? prev : null));
    } catch (e) {
      if (isCurrentRefresh()) {
        setLoadError(true);
        logError('ProgressPhotos.refresh', e, { userId });
      }
    }
    finally { if (isCurrentRefresh()) setLoading(false); }
  }, [userId]);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // Wave 3 one-time-render state: read once on mount, device-local, never
  // blocks the rest of the screen (both reads are best-effort; a failure
  // resolves to the safe "not yet seen" default from progressScanPreferences).
  useEffect(() => {
    let alive = true;
    (async () => {
      const [ids, disclosureAgreed, hideExact] = await Promise.all([
        getSeenRecalibrationScanIds(),
        getProgressPhotoDisclosureAgreed(),
        getProgressScanHideExactPreference(),
      ]);
      if (!alive) return;
      setHideExactScans(hideExact !== false);
      setSeenRecalibrationIds(ids);
      setPhotoDisclosureAgreed(disclosureAgreed === true);
    })();
    return () => { alive = false; };
  }, []);

  async function pickFrom(source) {
    setScanFlow(null);
    setCapturePose(null);
    if (!ImagePicker) { toast.show("Photo library is not available on this phone.", { variant: 'warning' }); return; }
    setBusy(true);
    try {
      const opts = { mediaTypes: ImagePicker.MediaTypeOptions?.Images ?? 'Images', quality: 0.7 };
      let perm; let result;
      if (source === 'camera') {
        perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm?.granted) {
          // Refused for good: only the phone's settings can change it (as the scan screens offer).
          if (perm?.canAskAgain === false) {
            appAlert('Camera access needed', 'Camera permission is needed to take a photo. Turn it on in Settings.', [
              { text: 'Not now', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]);
            return;
          }
          toast.show('Camera permission is needed to take a photo.', { variant: 'warning' });
          return;
        }
        result = await ImagePicker.launchCameraAsync(opts);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(opts);
      }
      if (result?.canceled) return;
      const uri = result?.assets?.[0]?.uri;
      if (!uri) return;
      // Don't finalise yet: collect the date (and pose) first, then save on
      // confirm so the weigh-in snapshot lands on the chosen day.
      openDetailsForNew(uri);
    } catch (_) {
      toast.show('Could not add the photo. Try again.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function pickScanPoseFromLibrary(flow = scanFlow, pose = capturePose) {
    if (!flow?.scanId || !pose) {
      pickFrom('library');
      return;
    }
    if (!ImagePicker) {
      await abandonLapsedScanFlow(flow);
      toast.show("Photo library is not available on this phone.", { variant: 'warning' });
      return;
    }
    setBusy(true);
    let savedPhoto = null;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions?.Images ?? 'Images',
        quality: PROGRESS_SCAN_IMAGE_QUALITY,
      });
      if (result?.canceled) {
        if (pose === 'back') { askToDiscardSet(() => pickScanPoseFromLibrary(flow, pose), () => abandonLapsedScanFlow(flow)); return; }
        // F-099: the side photo is optional, so cancelling it finishes the set.
        if (pose === 'side') {
          setScanFlow(null);
          await finishScan(flow.scanId);
          return;
        }
        await abandonLapsedScanFlow(flow);
        return;
      }
      const uri = result?.assets?.[0]?.uri;
      if (!uri) {
        await abandonLapsedScanFlow(flow);
        return;
      }
      const uid = useAppStore.getState().user?.id ?? userId;
      const saved = await saveProgressPhoto(uri, undefined, uid);
      savedPhoto = saved;
      if (!saved?.name || !saved?.uri) throw new Error('progress_scan_library_save_failed');
      const scanTakenAt = Number.isFinite(flow?.capturedAt) ? flow.capturedAt : (saved.ts ?? Date.now());
      try {
        await upsertPhotoMeta(uid, saved.name, { takenAt: scanTakenAt, pose }, { throwOnError: true });
      } catch (e) {
        await cleanupUnattachedSavedScanPhoto({
          userId: uid,
          name: saved.name,
          saved,
          deleteProgressPhoto,
          deletePhotoMeta,
        });
        throw e;
      }
      setBusy(false);
      setScanReview({
        name: saved.name,
        saved,
        flow,
        pose,
      });
    } catch (e) {
      logError('ProgressPhotos.scanLibraryPose', e, { userId, pose });
      if (flow?.scanId) await abandonLapsedScanFlow(flow, savedPhoto?.name, savedPhoto);
      toast.show('Could not add that photo. Please try again.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  // A picked image needs the details step before it is saved (save happens on
  // confirm, dated to the chosen day). Snapshot today as the default date once,
  // so the draft never resets while the sheet is open.
  function openDetailsForNew(uri) {
    setPendingUri(uri);
    setPendingName(null);
    setPendingPose(null);
    setPendingDate(Date.now());
    setDetailsOpen(true);
  }

  // A guided capture has already saved the file (with its pose + today's
  // weigh-in). The details step only refines its date and pose; confirm writes
  // through upsertPhotoMeta, which re-snapshots the weigh-in if the date moved.
  function openDetailsForCaptured(name, pose) {
    setPendingUri(null);
    setPendingName(name);
    setPendingPose(pose ?? null);
    setPendingDate(Date.now());
    setDetailsOpen(true);
  }

  function resetPending() {
    setDetailsOpen(false);
    setPendingUri(null);
    setPendingName(null);
    setPendingPose(null);
    setPendingDate(null);
  }

  async function onDetailsConfirm({ takenAt, pose }) {
    const uid = useAppStore.getState().user?.id;
    setBusy(true);
    let savedPhoto = null;
    const savedFromPendingUri = !!pendingUri;
    // Read BEFORE this save lands, so a photo cannot count itself as its own
    // history (progress-photos wave 2, founder gate F3 baseline framing).
    const isFirstPose = isFirstPoseCapture(enriched, pose);
    try {
      let name = pendingName;
      if (pendingUri) {
        savedPhoto = await saveProgressPhoto(pendingUri, undefined, uid);
        name = savedPhoto?.name || null;
      }
      if (name) {
        // Creates the metadata row and snapshots the weigh-in nearest takenAt
        // (or re-snapshots for a captured photo whose date the user moved).
        // onDetailsConfirm is reached from exactly two routes: the quick
        // camera/library pick (openDetailsForNew -> pendingUri) and a guided
        // single capture (openDetailsForCaptured -> pendingName only, either
        // the non-scan ghost-overlay route or a scan session that broke
        // before it had a valid flow/pose/uri and fell back to a plain
        // single). Neither route can ever produce a scored scan asset (those
        // are written directly by createProgressScanSession/
        // addProgressScanAsset/finishProgressScanSession, never through this
        // sheet), so the permanent unscored fence (founder gate F2, tag
        // route; widened to guided singles per founder decision 2026-07-09)
        // applies unconditionally here: once true it can never be cleared by
        // a later edit.
        await upsertPhotoMeta(uid, name, {
          takenAt,
          pose,
          unscored: true,
        }, { throwOnError: true });
      }
      resetPending();
      await refresh();
      if (isFirstPose) {
        toast.show(`Saved. ${BASELINE_FIRST_POSE_SENTENCE}`, { variant: 'success' });
      }
    } catch (e) {
      if (savedFromPendingUri && savedPhoto?.uri) {
        await cleanupUnattachedSavedScanPhoto({
          userId: uid,
          name: savedPhoto.name,
          saved: savedPhoto,
          deleteProgressPhoto,
          deletePhotoMeta,
        });
      }
      logError('ProgressPhotos.addDetails', e, {});
      toast.show('Could not save those photo details. Please try again.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  function onDetailsCancel() {
    // A picked image was never saved, so cancel simply discards it. A guided
    // capture is already on disk with sensible defaults, so refresh keeps it.
    resetPending();
    refresh();
  }

  // Enrich each photo with its effective taken_at (meta, else the filename ts)
  // and pose. A missing meta map resolves to the same values as before.
  const enriched = useMemo(() => enrichProgressPhotos(photos, metaMap), [photos, metaMap]);

  // The current scope: pose filter, then date-range filter, then sort. Defaults
  // (all poses, no range, newest-first) reproduce the previous behaviour exactly.
  const filtered = useMemo(
    () => filterAndSort(enriched, {
      poseFilter, sortOrder, rangeFrom, rangeTo,
    }),
    [enriched, poseFilter, sortOrder, rangeFrom, rangeTo],
  );

  const timeline = useMemo(() => buildCheckInTimeline(filtered), [filtered]);
  const allCheckIns = useMemo(
    () => buildCheckInTimeline(filterAndSort(enriched, { sortOrder: 'newest' }))
      .filter((item) => item.type === 'checkin'),
    [enriched],
  );
  // Earlier sets: the filtered timeline without the latest set (the Latest set block carries it, whatever the filter),
  // and without a month heading left with no set under it.
  const earlierTimeline = useMemo(() => {
    const latestKey = allCheckIns[0]?.key;
    const out = [];
    for (const item of timeline) {
      if (item.type === 'checkin' && item.key === latestKey) continue;
      if (item.type === 'header' && out.length && out[out.length - 1].type === 'header') out.pop();
      out.push(item);
    }
    if (out.length && out[out.length - 1].type === 'header') out.pop();
    return out;
  }, [timeline, allCheckIns]);
  const checkInByPhotoName = useMemo(() => {
    const map = new Map();
    for (const item of allCheckIns) {
      for (const photo of item.photos || []) {
        if (photo?.name) map.set(photo.name, item);
      }
    }
    return map;
  }, [allCheckIns]);
  const latestPartialCapture = useMemo(() => {
    const latest = allCheckIns[0] || null;
    if (!latest) return null;
    const completeness = buildCheckInCompletenessModel(latest);
    if (completeness.complete || !completeness.nextPose) return null;
    return {
      checkIn: latest,
      label: latest.label,
      nextPose: completeness.nextPose,
      nextPoseLabel: completeness.nextPoseLabel,
    };
  }, [allCheckIns]);
  // buildProgressStudioCaptureRoutes's readOnly option is a lib API outside
  // this screen's lane; Volyume is fully free, so it is always false.
  const captureRoutes = useMemo(() => buildProgressStudioCaptureRoutes({
    latestPartial: latestPartialCapture,
    canScan: !!userId,
    readOnly: false,
    // F-102: no scored set can be started unless scoring is allowed; the
    // plain photo routes stay.
    includeScan: scoringAllowed,
  }), [latestPartialCapture, userId, scoringAllowed]);

  const hasRange = Number.isFinite(rangeFrom) || Number.isFinite(rangeTo);
  // Plain label for the date-range pill; "to" reads calmer than a dash and
  // sidesteps the em-dash lint entirely.
  const rangeLabel = hasRange
    ? `${Number.isFinite(rangeFrom) ? formatProgressPhotoShortDay(rangeFrom) : 'Any'} to ${Number.isFinite(rangeTo) ? formatProgressPhotoShortDay(rangeTo) : 'Any'}`
    : 'Any dates';

  function openGhostCapture() {
    setScanFlow(null);
    // Seed the overlay against the remembered reference when set, else the
    // latest photo of the pose in view (or the latest overall). Carry that
    // pose onto the new photo's meta row.
    let ref = referenceName ? enriched.find((p) => p.name === referenceName) : null;
    let seedPose = ref ? ref.pose : (poseFilter !== 'all' ? poseFilter : null);
    if (!ref) {
      const pool = seedPose ? enriched.filter((p) => p.pose === seedPose) : enriched;
      ref = [...(pool.length ? pool : enriched)].sort((a, b) => b.takenAt - a.takenAt)[0] || null;
    }
    setCaptureReference(ref ? {
      uri: ref.uri,
      label: formatProgressPhotoDay(ref.takenAt),
      poseLabel: ref.pose ? POSE_LABEL[ref.pose] : 'Photo',
    } : null);
    setCapturePose(seedPose ?? null);
    setCaptureOpen(true);
  }

  function openScanImportDateStep() {
    if (scanDateOpen || scanDatePickerOpen || scanFlow || progressScanOpeningRef.current) return;
    setScanDateMs(Date.now());
    setScanDatePickerOpen(false);
    setScanDateOpen(true);
  }

  function closeScanImportDateStep() {
    setScanDateOpen(false);
    setScanDatePickerOpen(false);
  }

  async function confirmScanImportDate() {
    const capturedAt = scanDateMs;
    closeScanImportDateStep();
    await openProgressScan('library', { capturedAt });
  }

  async function openProgressScan(mode = 'guided', opts = {}) {
    if (!userId) return;
    if (!scoringAllowedRef.current) return; // F-101, F-102: never start a scored set
    const capturedAt = Number.isFinite(opts.capturedAt) ? opts.capturedAt : Date.now();
    const cadence = shouldGateProgressScanStart(scans, capturedAt, PROGRESS_SCAN_MIN_INTERVAL_MS);
    if (cadence.gated && !opts.skipCadence) {
      appAlert('Best about a week apart', 'Volyume spots change best when photo sets are about a week apart. You can still save photos today, and retake sooner if you are fixing photo quality, but the reading may be less useful.', [
        { text: 'Save photos anyway', onPress: () => openProgressScan(mode, { ...opts, skipCadence: true }) },
        { text: 'OK', style: 'cancel' },
      ]);
      return;
    }
    if (progressScanOpeningRef.current) return;
    progressScanOpeningRef.current = true;
    try {
      const capturePrefs = await getProgressScanCapturePreferences();
      const session = await createProgressScanSession(userId, { ...capturePrefs, capturedAt });
      if (!session?.id) throw new Error('No scan session');
      const flow = { scanId: session.id, pose: 'front', mode, capturedAt };
      setScanFlow(flow);
      setCaptureReference(null);
      setCapturePose('front');
      if (mode === 'library') {
        await pickScanPoseFromLibrary(flow, 'front');
      } else {
        setCaptureOpen(true);
      }
    } catch (e) {
      logError('ProgressPhotos.startScan', e, { userId });
      toast.show('Could not start that photo set. Please try again.', { variant: 'error' });
    } finally {
      progressScanOpeningRef.current = false;
    }
  }

  async function abandonLapsedScanFlow(flow, name = null, saved = null) {
    const uid = useAppStore.getState().user?.id ?? userId;
    setCaptureOpen(false);
    setCapturePose(null);
    setScanFlow(null);
    await cleanupUnattachedSavedScanPhoto({
      userId: uid,
      name,
      saved,
      deleteProgressPhoto,
      deletePhotoMeta,
    });
    if (uid && flow?.scanId) await deleteProgressScanSession(uid, flow.scanId, { deleteFiles: true }).catch(() => false);
    await refresh();
  }

  async function finishScan(scanId) {
    if (!userId || !scanId) return;
    // Re-entrancy guard: a second invocation for the same scanId while one is
    // already in flight (rapid double-tap on "Finish without side" or the
    // side-photo continue path) is a no-op, not a second mutation.
    if (finishScanInFlightRef.current.has(scanId)) return;
    finishScanInFlightRef.current.add(scanId);
    setBusy(true);
    try {
      let finished = false;
      try {
        // F-102: never finish (analyse and store a score) once scoring is
        // closed; the draft goes, the photos already saved stay as photos.
        if (!scoringAllowedRef.current) {
          await deleteProgressScanSession(userId, scanId, { deleteFiles: false }).catch(() => false);
          setScanFlow(null);
          return;
        }
        const profile = useAppStore.getState().userProfile || {};
        const bodyProfile = await getUserBodyProfile(userId).catch(() => null);
        await finishProgressScanSession(userId, scanId, buildProgressScanFinishPayload(profile, bodyProfile, userSex));
        finished = true;
      } catch (e) {
        logError('ProgressPhotos.finishScan', e, { userId, scanId });
        toast.show('The photo set was saved, but the photo reading could not be made.', { variant: 'warning' });
      }
      try {
        setScans(await listProgressScanEntries(userId, PROGRESS_SCAN_LIBRARY_LIMIT));
      } catch (e) {
        logError('ProgressPhotos.finishScan.refreshScans', e, { userId, scanId, finished });
      }
      try {
        await refresh();
      } catch (e) {
        logError('ProgressPhotos.finishScan.refreshPhotos', e, { userId, scanId, finished });
      }
    } finally {
      finishScanInFlightRef.current.delete(scanId);
      setBusy(false);
    }
  }

  // F-099 (owner answer 11 Dec 2026): after a pose is approved the flow moves
  // straight on to the next pose. The camera reopens on it with an inline
  // banner saying what was saved; nothing blocks with an alert. From the
  // library the next picker opens at once, and cancelling the optional side
  // photo finishes the set with front and back.
  async function continueScanAfterPose(flow, pose, isFirstPose = false) {
    const fromLibrary = flow?.mode === 'library';
    if (pose === 'front') {
      const nextFlow = { ...flow, pose: 'back' };
      setScanFlow(nextFlow);
      setCapturePose('back');
      const text = isFirstPose
        ? `Front saved. Turn around for the back photo. ${BASELINE_FIRST_POSE_SENTENCE}`
        : 'Front saved. Turn around for the back photo.';
      if (fromLibrary) {
        toast.show(text, { variant: 'success' });
        pickScanPoseFromLibrary(nextFlow, 'back');
      } else {
        setCaptureBanner({ text });
        setCaptureOpen(true);
      }
      return;
    }
    if (pose === 'back') {
      const nextFlow = { ...flow, pose: 'side' };
      setScanFlow(nextFlow);
      setCapturePose('side');
      const text = isFirstPose
        ? `Back saved. Add the side photo, or finish without it. ${BASELINE_FIRST_POSE_SENTENCE}`
        : 'Back saved. Add the side photo, or finish without it.';
      if (fromLibrary) {
        toast.show(text, { variant: 'success' });
        pickScanPoseFromLibrary(nextFlow, 'side');
      } else {
        setCaptureBanner({
          text,
          actionLabel: 'Finish without side',
          onAction: () => finishWithoutSide(nextFlow),
        });
        setCaptureOpen(true);
      }
      return;
    }
    if (isFirstPose) toast.show(`Saved. ${BASELINE_FIRST_POSE_SENTENCE}`, { variant: 'success' });
    setScanFlow(null);
    await finishScan(flow.scanId);
  }

  // The side photo is optional: leaving at the side pose keeps the front and
  // back already saved and finishes the set with them.
  function finishWithoutSide(flow) {
    setCaptureOpen(false);
    setCaptureBanner(null);
    setScanFlow(null);
    finishScan(flow.scanId);
  }

  // Discarding deletes a photo already taken, so it is always asked.
  function askToDiscardSet(keepGoing, discard) {
    appAlert('Discard this set?', 'The photos you have taken for it will be deleted.', [
      { text: 'Keep going', style: 'cancel', onPress: keepGoing },
      { text: 'Discard', style: 'destructive', onPress: discard },
    ]);
  }

  // Closing the camera mid-set: at the optional side pose the set finishes
  // with what it has; at the back pose the front is already saved, so it asks
  // before discarding; with nothing saved the draft is discarded.
  function closeCapture() {
    setCaptureOpen(false);
    if (scanFlow && capturePose === 'back') {
      const flow = scanFlow;
      askToDiscardSet(
        () => setCaptureOpen(true),
        () => { setCaptureBanner(null); discardScanDraft(flow); },
      );
      return;
    }
    setCaptureBanner(null);
    if (!scanFlow) return;
    if (capturePose === 'side') finishWithoutSide(scanFlow);
    else discardScanDraft(scanFlow);
  }

  async function saveScanAssetAndContinue(flow, pose, name, saved, vision, isFirstPose = false) {
    const saveKey = [flow?.scanId, pose, name].filter(Boolean).join(':');
    if (saveKey && scanSaveInFlightRef.current.has(saveKey)) return;
    if (saveKey) scanSaveInFlightRef.current.add(saveKey);
    let committed = false;
    try {
      const assetFields = assetFieldsFromVisionResult(vision);
      const inserted = await addProgressScanAsset(userId, flow.scanId, {
        pose,
        photoName: name,
        uri: saved.uri,
        takenAt: flow?.mode === 'library' && Number.isFinite(flow?.capturedAt) ? flow.capturedAt : (saved.ts ?? Date.now()),
        ...assetFields,
      });
      if (!inserted) {
        await cleanupUnattachedSavedScanPhoto({
          userId,
          name,
          saved,
          deleteProgressPhoto,
          deletePhotoMeta,
        });
        throw new Error('progress_scan_asset_save_failed');
      }
      committed = true;
      await continueScanAfterPose(flow, pose, isFirstPose);
    } finally {
      if (saveKey && !committed) scanSaveInFlightRef.current.delete(saveKey);
    }
  }

  async function retakeScanPose(flow, pose, name, saved) {
    try {
      await cleanupRetakenScanPose({
        userId,
        name,
        saved,
        deleteProgressPhoto,
        deletePhotoMeta,
      });
      const nextFlow = { ...flow, pose };
      setScanFlow(nextFlow);
      setCapturePose(pose);
      if (flow?.mode === 'library') await pickScanPoseFromLibrary(nextFlow, pose);
      else setCaptureOpen(true);
    } catch (e) {
      logError('ProgressPhotos.scanRetakeDelete', e, { userId, pose });
      toast.show('Could not remove that photo. Please try again.', { variant: 'error' });
    }
  }

  async function approveScanReview() {
    const review = scanReview;
    if (!review) return;
    setScanReview(null);
    await onScanCaptured(
      review.name,
      { ...review.saved, previewApproved: true },
      review.flow,
      review.pose,
    );
  }

  async function retakeScanReview() {
    const review = scanReview;
    if (!review) return;
    setScanReview(null);
    await retakeScanPose(review.flow, review.pose, review.name, review.saved);
  }

  async function discardScanDraft(flow = scanFlow) {
    const scanId = flow?.scanId;
    setCapturePose(null);
    if (!userId || !scanId) {
      setScanFlow(null);
      return;
    }
    try {
      const deleted = await deleteProgressScanSession(userId, scanId, { deleteFiles: true });
      if (!deleted) throw new Error('progress_scan_discard_failed');
      setScanFlow(null);
      setScans(await listProgressScanEntries(userId, PROGRESS_SCAN_LIBRARY_LIMIT));
      await refresh();
    } catch (e) {
      logError('ProgressPhotos.discardScan', e, { userId, scanId });
      setScanFlow(flow);
      toast.show('Could not remove that draft photo set. Please try again.', { variant: 'error' });
    }
  }

  async function onScanCaptured(name, saved, flowOverride = null, poseOverride = null) {
    const flow = flowOverride || scanFlow;
    const pose = poseOverride || capturePose;
    setCaptureOpen(false);
    setCaptureBanner(null);
    if (!flow?.scanId || !pose || !saved?.uri) {
      openDetailsForCaptured(name, pose);
      return;
    }
    if (!saved?.previewApproved) {
      setScanReview({
        name,
        saved,
        flow,
        pose,
      });
      return;
    }
    // Read BEFORE this pose's asset is saved, so the photo in flight cannot
    // count itself (progress-photos wave 2, founder gate F3 baseline framing;
    // the firmer retake nudge only applies here, where analysis actually runs).
    const isFirstPose = isFirstPoseCapture(enriched, pose);
    // F-102: calm mode, a flag or a failed read arrived mid-set. The photo is
    // kept as a plain progress photo; the scan draft is dropped (its files
    // kept) so nothing is analysed or stored as a score.
    if (!scoringAllowedRef.current) {
      setScanFlow(null);
      await deleteProgressScanSession(userId, flow.scanId, { deleteFiles: false }).catch(() => false);
      openDetailsForCaptured(name, pose);
      return;
    }
    try {
      setBusy(true);
      const vision = await analyseProgressScanPhoto({ uri: saved.uri, pose });
      const retakeCopy = retakeCopyForVisionResult(vision);
      if (retakeCopy) {
        appAlert('Retake this photo?', isFirstPose ? firstPoseRetakeCopy(retakeCopy) : retakeCopy, [
          { text: 'Retake', onPress: () => retakeScanPose(flow, pose, name, saved) },
          {
            text: 'Save without a reading',
            onPress: () => {
              setBusy(true);
              saveScanAssetAndContinue(flow, pose, name, saved, vision, isFirstPose).catch((e) => {
                logError('ProgressPhotos.scanSaveAfterRetakePrompt', e, { userId, pose });
                toast.show('Could not save that photo. Please try again.', { variant: 'error' });
              }).finally(() => {
                setBusy(false);
              });
            },
          },
        ], { cancelable: false });
        return;
      }
      if (saved?.previewApproved) {
        await saveScanAssetAndContinue(flow, pose, name, saved, vision, isFirstPose);
        return;
      }
    } catch (e) {
      logError('ProgressPhotos.scanCaptured', e, { userId, pose });
      toast.show('Could not save that photo. Please try again.', { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  function onAdd() {
    if (!captureAllowed) return; // F-101: adults only
    // p9 / F-100: the photo disclosure is agreed before the first capture.
    // Until the stored answer is read (null) nothing opens.
    if (photoDisclosureAgreed == null) return;
    if (!photoDisclosureAgreed) { setDisclosureMode('agree'); return; }
    setCaptureRouteOpen(true);
  }

  function openViewer(name, originRect) {
    setViewerOrigin(originRect || null);
    setViewerName(name);
    setViewerOpen(true);
  }

  function openCheckInPoseCapture(item, pose) {
    if (!item?.cover?.uri || !pose) return;
    // p9 / F-100: adding a missing pose is a capture too, so it asks first.
    if (photoDisclosureAgreed !== true) {
      if (photoDisclosureAgreed === false && captureAllowed) setDisclosureMode('agree');
      return;
    }
    setScanFlow(null);
    setCaptureReference({
      uri: item.cover.uri,
      label: item.label || formatProgressPhotoDay(item.takenAt),
      poseLabel: item.cover.pose ? POSE_LABEL[item.cover.pose] : 'Current photo set',
    });
    setCapturePose(pose);
    setCaptureOpen(true);
  }

  async function onCaptureRoutePress(route) {
    if (!route || route.disabled || captureRouteActionRef.current) return;
    captureRouteActionRef.current = true;
    setCaptureRouteOpen(false);
    try {
      if (route.key === 'complete_latest') {
        openCheckInPoseCapture(latestPartialCapture?.checkIn, latestPartialCapture?.nextPose);
        return;
      }
      if (route.key === 'scan') {
        await openProgressScan('guided');
        return;
      }
      if (route.key === 'scan_library') {
        openScanImportDateStep();
        return;
      }
      if (route.key === 'guided') {
        openGhostCapture();
        return;
      }
      if (route.key === 'camera') {
        await pickFrom('camera');
        return;
      }
      if (route.key === 'library') {
        await pickFrom('library');
      }
    } finally {
      captureRouteActionRef.current = false;
    }
  }

  const visibleScans = useMemo(
    () => visibleCompletedScans(scans),
    [scans],
  );

  // Real delete wiring: remove the file AND its metadata row, then refresh.
  const onViewerDelete = useCallback(async (name) => {
    const uid = useAppStore.getState().user?.id ?? userId;
    const owningScan = findScanForPhotoName(visibleScans, name);
    let deletingSet = false;
    try {
      if (owningScan?.id) {
        deletingSet = true;
        const deleted = await deleteProgressScanSession(uid, owningScan.id, { deleteFiles: true });
        if (!deleted) throw new Error('progress_scan_delete_failed');
        const setNames = new Set((owningScan.assets || []).map((asset) => asset?.photoName).filter(Boolean));
        setReferenceName((prev) => (setNames.has(prev) ? null : prev));
        setViewerOpen(false);
        setViewerName(null);
        await refresh();
        return;
      }
      const checkIn = checkInByPhotoName.get(name);
      const setNames = (checkIn?.photos || []).map((photo) => photo?.name).filter(Boolean);
      if (setNames.length > 1) {
        deletingSet = true;
        await deleteViewerProgressPhotoSet({
          userId: uid,
          names: setNames,
          photos,
          detachProgressScanPhoto,
          deletePhotoMeta,
          deleteProgressPhoto,
        });
        setReferenceName((prev) => (setNames.includes(prev) ? null : prev));
      } else {
        await deleteViewerProgressPhoto({
          userId: uid,
          name,
          photos,
          detachProgressScanPhoto,
          deletePhotoMeta,
          deleteProgressPhoto,
        });
        setReferenceName((prev) => (prev === name ? null : prev));
      }
    } catch (e) {
      logError('ProgressPhotos.delete', e, { name });
      toast.show(deletingSet
        ? 'Could not delete that photo set. Please try again.'
        : 'Could not delete that photo. Please try again.', { variant: 'error' });
      return;
    }
    setViewerOpen(false);
    await refresh();
  }, [checkInByPhotoName, photos, refresh, toast, userId, visibleScans]);

  const viewerDeleteModeForPhoto = useCallback(
    (name) => {
      if (findScanForPhotoName(visibleScans, name)) return 'scan-set';
      const checkIn = checkInByPhotoName.get(name);
      return (checkIn?.photos || []).length > 1 ? 'photo-set' : 'photo';
    },
    [checkInByPhotoName, visibleScans],
  );

  function openCompare(initialName = null) {
    setCompareInitialName(initialName || null);
    setCompareOpen(true);
  }
  function openScanCompare() { setScanCompareOpen(true); }
  function openTrend() { setTrendOpen(true); }
  function openShare() { setShareOpen(true); }

  // F-261 (owner answer 11 Dec 2026): the hide-exact preference's control.
  // The same device preference the Coach screen reads; this screen's cells,
  // the set weight and the compare panel all follow it.
  function toggleHideExactScans() {
    const next = !hideExactScans;
    setHideExactScans(next);
    setProgressScanHideExactPreference(next).catch(() => {}); // device preference, best effort
  }

  // NEW high-risk surfaces are withheld under the shared suppression gate
  // (fail-closed): the comparison entry and the share card. Viewing the dated
  // timeline and delete stay available. Share is additionally Pro-gated.
  const scanPhotoNames = useMemo(() => buildScanPhotoNameSet(visibleScans), [visibleScans]);
  const scanByPhotoName = useMemo(() => {
    const map = new Map();
    for (const scan of visibleScans || []) {
      for (const asset of scan?.assets || []) {
        if (asset?.photoName && !map.has(asset.photoName)) map.set(asset.photoName, scan);
      }
    }
    return map;
  }, [visibleScans]);
  const scanShareItems = scanShareItemsFromEntries(visibleScans);
  const scoredScans = useMemo(() => visibleScoredScans(visibleScans), [visibleScans]);
  // Chronological order for the Why? receipt's setup-drift lines (results-ui-
  // and-copy-blueprint.md §2): the engine's own scanSetupStability compares a
  // scan against the ONE immediately before it, never a more distant one.
  const scansAscending = useMemo(
    () => [...(visibleScans || [])].sort(
      (a, b) => (Number(a?.capturedAt) || 0) - (Number(b?.capturedAt) || 0),
    ),
    [visibleScans],
  );
  function previousScanFor(scan) {
    const idx = scansAscending.findIndex((s) => s.id === scan?.id);
    return idx > 0 ? scansAscending[idx - 1] : null;
  }
  const viewerPhotos = scanPhotoNames.has(viewerName) ? enriched : filtered;
  const canCompareScans = !loading && scoredScans.length >= 2 && !suppressed;
  const canCompare = !loading && photos.length >= 2 && !suppressed;
  const canShare = !loading && (scanShareItems.length >= 2 || photos.length >= 2) && !suppressed;
  const showShareAction = canShare;
  // Trend entry (results-ui-and-copy-blueprint.md §4): withheld under
  // suppression like every other score surface (fail-closed double guard,
  // matching the Compare entry above); the component self-suppresses too.
  const canShowTrend = !loading && visibleScans.length > 0 && !suppressed;

  // p9 / F-100: the disclosure is answered before the first capture. Agree
  // stores the answer and carries on to the capture choice; Not now closes it
  // and nothing is captured. Opened to re-read, it only closes.
  function agreePhotoDisclosure() {
    const carryOn = disclosureMode === 'agree';
    setPhotoDisclosureAgreed(true);
    setDisclosureMode(null);
    setProgressPhotoDisclosureAgreed().catch(() => {}); // fails soft: asked again next time
    if (carryOn) setCaptureRouteOpen(true);
  }
  function closePhotoDisclosure() { setDisclosureMode(null); }

  // Recalibration note (results-ui-and-copy-blueprint.md §1): renders for the
  // whole of this first encounter (this mount/session), then is persisted as
  // seen so a FUTURE mount never renders it again for that scan id. Marking
  // seen deliberately does not update `seenRecalibrationIds` mid-session: the
  // note must stay put for the remainder of the session the user first saw
  // it in, not vanish a frame after appearing.
  useEffect(() => {
    const unseenMigratedIds = (visibleScans || [])
      .filter((scan) => isRecalibratedAssessment(progressScanAssessmentForDisplay(scan))
        && !seenRecalibrationIds.includes(scan.id))
      .map((scan) => scan.id);
    if (unseenMigratedIds.length === 0) return;
    (async () => {
      for (const id of unseenMigratedIds) await markRecalibrationNoteSeen(id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleScans]);
  const latestScan = useMemo(() => {
    if (!Array.isArray(visibleScans) || visibleScans.length === 0) return null;
    return [...visibleScans].sort((a, b) => (Number(b.capturedAt) || Number(b.captured_at) || 0) - (Number(a.capturedAt) || Number(a.captured_at) || 0))[0] || null;
  }, [visibleScans]);
  const scansByDateKey = useMemo(() => {
    const map = new Map();
    for (const scan of visibleScans || []) {
      const key = localDayKeyForScanMatch(scan?.capturedAt ?? scan?.captured_at);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(scan);
      map.set(key, list);
    }
    for (const [key, list] of map.entries()) {
      map.set(key, [...list].sort((a, b) => (
        (Number(b?.capturedAt ?? b?.captured_at) || 0) - (Number(a?.capturedAt ?? a?.captured_at) || 0)
      )));
    }
    return map;
  }, [visibleScans]);
  // The set-matching logic itself lives in progressPhotosController.js
  // (resolveScanForCheckIn) so the quick-add fence is unit-testable in
  // isolation; this stays a thin wire-up so every existing call site here is
  // untouched.
  function scanForCheckIn(item) {
    return resolveScanForCheckIn(item, scanByPhotoName, scansByDateKey);
  }
  const canExportCalibration = isProgressScanCalibrationExportAllowed(user);
  const exportLatestScanCalibration = useCallback(async () => {
    if (!canExportCalibration) return;
    if (!userId || !latestScan?.id) {
      toast.show('No completed scan to export yet.', { variant: 'info' });
      return;
    }
    if (!FileSystem?.cacheDirectory || !FileSystem?.writeAsStringAsync) {
      toast.show('Scan signal export is not available on this build.', { variant: 'warning' });
      return;
    }
    try {
      let json = await getProgressScanCalibrationJson(userId, latestScan.id, { sex: userSex ?? undefined });
      if (!json) throw new Error('progress_scan_calibration_export_empty');
      // D83: attach the in-memory model input + mask from the most recent
      // analysis run (founder-gated export only, user-initiated share). Lets
      // a cross-device divergence be diagnosed from the exact on-device
      // pipeline data. Empty if the app restarted since the scan.
      try {
        // eslint-disable-next-line global-require
        const { getLastVisionDebug } = require('../lib/progressScanVision');
        const visionDebug = getLastVisionDebug();
        if (visionDebug && Object.keys(visionDebug).length > 0) {
          const parsed = JSON.parse(json);
          if (Array.isArray(parsed) && parsed[0]) {
            parsed[0].visionDebug = visionDebug;
            json = JSON.stringify(parsed, null, 2);
          }
        }
      } catch (_) { /* export still valid without the debug block */ }
      const capturedAt = Number(latestScan.capturedAt ?? latestScan.captured_at) || Date.now();
      const stamp = new Date(capturedAt).toISOString().replace(/[-:]/g, '').replace(/\..+$/, '');
      const fileUri = `${FileSystem.cacheDirectory}volyume_progress_scan_signals_${stamp}.json`;
      await FileSystem.writeAsStringAsync(fileUri, json, {
        encoding: FileSystem.EncodingType?.UTF8 ?? 'utf8',
      });
      if (Sharing?.isAvailableAsync && await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: 'Export Volyume scan signals',
          UTI: 'public.json',
        });
        toast.show('Scan signals exported.', { variant: 'success' });
      } else {
        toast.show('Scan signal file created in app cache.', { variant: 'info' });
      }
    } catch (e) {
      logError('ProgressPhotos.exportScanCalibration', e, { userId, scanId: latestScan?.id });
      toast.show('Could not export scan signals. Please try again.', { variant: 'error' });
    }
  }, [canExportCalibration, latestScan, toast, userId, userSex]);
  // s4 (owner answer 11 Dec 2026, F-105 to F-108, F-110): a set's cells are
  // the change word and, unless hide-exact is on, the confidence tier. No
  // number, no band, no direction, no size, and nothing to reveal: the shared
  // contract hands none of them out. F-261: hide-exact is read here, so the
  // cells follow the same preference the Coach screen and Compare follow.
  function libraryScanSummary(scan) {
    if (!scan) return null;
    const tierContract = buildScoreTierContract(scan, { suppressed });
    const cells = [
      { label: 'Change', value: scanChangeWord(scan), accessibilityLabel: `Change, ${scanChangeWord(scan)}. ${tierContract.accessibilityLabel}` },
    ];
    if (!hideExactScans) {
      // One word under the "Confidence" label; the spoken label still carries the whole chip wording.
      cells.push({ label: 'Confidence', value: tierContract.tierWord, accessibilityLabel: tierContract.chipLabel });
    }
    return cells;
  }
  // One photo set, as both the Latest set block and an Earlier sets row read it: the same facts, the same gates.
  function setModel(item) {
    const dateLabel = item.label || formatProgressPhotoDay(item.takenAt);
    const missingPoses = SCORE_POSES.filter((pose) => !item.poses.includes(pose));
    const nextMissingPose = missingPoses[0] || null;
    const hasSide = item.poses.includes('side');
    // WAVE-D-FINDINGS.md UNIT_DEFECT (:1263): the weight caption reads the person's own unit. It is a bodyweight
    // display (usePhotoSuppression's own scope), so it is withheld under calm mode or an open ED flag like every
    // other bodyweight figure on this tab.
    // F-261: an exact bodyweight figure follows the hide-exact preference too.
    const weightText = (!suppressed && !hideExactScans && Number.isFinite(item.weightKg))
      ? formatBodyWeight(item.weightKg, bodyWeightUnits)
      : null;
    const scanForDay = scanForCheckIn(item);
    const scanSummary = libraryScanSummary(scanForDay);
    // Receipts (results-ui-and-copy-blueprint.md §2/§9): one calm sentence built from the engine's own reason and
    // setup-finding codes. Withheld entirely under suppression, same as every other score-adjacent surface.
    const receipt = (!suppressed && scanForDay)
      ? buildScanReceipt(scanForDay, { previousScan: previousScanFor(scanForDay) })
      : null;
    const showRecalibrationNote = !suppressed && !!scanForDay
      && isRecalibratedAssessment(progressScanAssessmentForDisplay(scanForDay))
      && !seenRecalibrationIds.includes(scanForDay.id);
    // Check-in value line (integration-plan.md §8): only on the most recent scan's set, only when it is genuinely
    // check-in-eligible (the receipt's 'scored' outcome), and fail-closed under suppression (the receipt is null then).
    const isLatestScan = !!scanForDay && !!latestScan && scanForDay.id === latestScan.id;
    const showCheckInValueLine = isLatestScan && receipt?.outcome === 'scored';
    return {
      item, dateLabel, missingPoses, nextMissingPose, hasSide, weightText: shown(hideNumbers, weightText), scanForDay, scanSummary, receipt,
      showRecalibrationNote, showCheckInValueLine,
    };
  }

  // Under the shared withhold the figures are not drawn, and one line says why (F-102, owner answer 11 Dec 2026):
  // calm mode names itself; an open flag or a failed read gets the plain "for now" line, which names nothing more.
  // Calm mode wins when both apply, since it is the reason the person chose themselves.
  function hiddenFiguresLine() {
    return <Role testID="photo-figures-hidden" role="detail" muted>{photoFiguresOffLine({ calm: calmModeOn })}</Role>;
  }

  // The receipt sentence, the one-ever baseline hint, the recalibration note and the check-in value line.
  function renderReceipt(m) {
    const { receipt } = m;
    if (!receipt) return null;
    if (receipt.outcome === 'baseline') {
      return (
        <>
          {baselineHintDismissed === false ? (
            <HintCaption text={receipt.sentence} onDismiss={dismissBaselineHint} />
          ) : null}
          {/* The one-ever recalibration note is independent of the baseline caption swap and must survive it. */}
          {m.showRecalibrationNote ? <Role role="detail" muted>{RECALIBRATION_NOTE_TEXT}</Role> : null}
        </>
      );
    }
    return (
      <>
        {receipt.sentence ? <Role role="body" muted>{receipt.sentence}</Role> : null}
        {m.showRecalibrationNote ? <Role role="detail" muted>{RECALIBRATION_NOTE_TEXT}</Role> : null}
        {m.showCheckInValueLine ? (
          <Role role="detail" muted>If you check in this week, your coach can use this as context.</Role>
        ) : null}
      </>
    );
  }

  // What a set is still missing, said once, with the one action that completes it.
  function renderMissing(m) {
    const { item, missingPoses, nextMissingPose, hasSide } = m;
    return (
      <>
        {missingPoses.length > 0 ? (
          <Role role="detail" muted>
            Add the {missingPoses.map((pose) => POSE_LABEL[pose].toLowerCase()).join(' and ')} {missingPoses.length === 1 ? 'photo' : 'photos'} to complete this date.
          </Role>
        ) : !hasSide ? (
          <Role role="detail" muted>Add a side photo for a complete set.</Role>
        ) : null}
        {nextMissingPose ? (
          <Button
            title={`Add ${POSE_LABEL[nextMissingPose].toLowerCase()} photo`}
            icon="camera-outline"
            variant="secondary"
            accessibilityLabel={`Add a ${POSE_LABEL[nextMissingPose]} photo for this date`}
            onPress={() => openCheckInPoseCapture(item, nextMissingPose)}
          />
        ) : null}
      </>
    );
  }

  // One tile of the latest set: a photo opens the viewer (growing from the tile). A photo with no pose saved is still a
  // tile, labelled "Photo", so none of a set's photos is ever out of reach.
  function renderPhotoTile(m, photo, label) {
    return (
      <View key={photo.name} style={styles.tileCell}>
        <PressableCard
          style={[styles.tile, { backgroundColor: t.colors.surface }]}
          onPressWithLayout={(rect) => openViewer(photo.name, rect)}
          accessibilityRole="button"
          accessibilityLabel={`${label} photo from ${m.dateLabel}. Tap to open.`}
        >
          <Image
            source={{ uri: photo.uri }}
            style={styles.tileImage}
            contentFit="cover"
            // The list reuses views; keying on the photo's own filename stops a recycled cell crossfading from a stranger's frame.
            recyclingKey={photo.name}
            transition={reduceMotion ? 0 : motion.state}
          />
        </PressableCard>
        <Role role="detail" muted>{label}</Role>
      </View>
    );
  }

  // A pose the set does not hold yet: the tile is the way to add it.
  function renderAddTile(m, pose) {
    return (
      <View key={pose} style={styles.tileCell}>
        <PressableCard
          style={[styles.tile, { backgroundColor: t.colors.surface }]}
          onPress={() => openCheckInPoseCapture(m.item, pose)}
          accessibilityRole="button"
          accessibilityLabel={`Add a ${POSE_LABEL[pose]} photo for this date`}
        >
          <Icon name="camera-outline" role="control" color={t.colors.textMuted} />
        </PressableCard>
        <Role role="detail" muted>{POSE_LABEL[pose]}</Role>
      </View>
    );
  }

  function renderPoseTiles(m) {
    const { item } = m;
    // Usability round two (X10-016): the pose columns are equal flex cells of a row of three, so they fill the content width
    // exactly (a 31% width with two 8 dp gaps ended 8 to 10 dp short of the edge). A fourth tile (an untagged photo) starts
    // a new row of three, its short last row left-aligned on the same column width.
    const cells = [
      ...PHOTO_LIBRARY_POSES_ORDER.map((pose) => {
        const photo = item.photos.find((p) => p.pose === pose);
        return photo ? renderPhotoTile(m, photo, POSE_LABEL[pose]) : renderAddTile(m, pose);
      }),
      ...item.photos.filter((p) => !p.pose).map((photo) => renderPhotoTile(m, photo, 'Photo')),
    ];
    const rows = [];
    for (let i = 0; i < cells.length; i += 3) rows.push(cells.slice(i, i + 3));
    return (
      <View style={styles.tiles}>
        {rows.map((row, ri) => (
          // eslint-disable-next-line react/no-array-index-key -- rows of a fixed-size chunking
          <View key={ri} style={styles.tilesRow}>
            {row}
            {Array.from({ length: 3 - row.length }, (_, k) => <View key={`pad-${k}`} style={styles.tileCell} />)}
          </View>
        ))}
      </View>
    );
  }

  // The approved frame's top block: the latest set with its tiles, its figures, Compare and Share.
  function renderLatestSet(item) {
    const m = setModel(item);
    const fields = m.scanSummary && !suppressed
      ? m.scanSummary.map((part) => ({
        label: part.label,
        value: part.value,
        accessibilityLabel: part.accessibilityLabel,
      }))
      : null;
    const compareLabel = canCompareScans || canCompare;
    return (
      <View style={styles.section}>
        <SectionHeader
          title={joinSep('Latest set', m.dateLabel)}
          linkLabel={canShowTrend ? 'View trend' : null}
          linkHint="Opens your photo trend"
          onLinkPress={openTrend}
          // O2 and F-100: the persistent "how this works" explanation beside the figures it explains; it repeats the
          // before-your-first-photos text, so that text can be read again at any time.
          info={<InfoTooltip text={GLOSSARY.volyumeScore} size={13} />}
        />
        {/* The set's own content: what a suite reads for one set, apart from the heading's (i) text. */}
        <View style={styles.section} testID={`set-${item.key}`}>
          {renderPoseTiles(m)}
          {m.weightText ? <Role role="detail" muted>{m.weightText}</Role> : null}
          {m.scanSummary && suppressed ? hiddenFiguresLine() : null}
          {fields ? <FieldList fields={fields} /> : null}
          {renderReceipt(m)}
          {item.note ? <Role role="body" muted>{item.note}</Role> : null}
          {renderMissing(m)}
          {compareLabel || showShareAction ? (() => {
            const compareButton = (
              <Button
                title="Compare"
                icon="git-compare-outline"
                onPress={canCompareScans ? openScanCompare : openCompare}
                accessibilityLabel="Compare two photo sets"
              />
            );
            const shareButton = (
              <Button
                title="Share"
                variant="secondary"
                fullWidth={false}
                onPress={openShare}
                accessibilityLabel={scanShareItems.length >= 2 ? 'Share comparison' : 'Share photos'}
              />
            );
            // Both: the shared pair (side by side, stacked at large text, LOC-977 N3). One alone keeps its own cell.
            // Design audit 2026-12-19 (#51): equal halves, so Share ends on the gutter as Compare and every block do.
            if (compareLabel && showShareAction) return <ButtonPair equal primary={compareButton} secondary={shareButton} />;
            return (
              <View style={styles.buttons}>
                {compareLabel ? <View style={styles.buttonGrow}>{compareButton}</View> : <View style={styles.shareCell}>{shareButton}</View>}
              </View>
            );
          })() : null}
        </View>
      </View>
    );
  }

  // An Earlier sets row: the date, what the set holds, its figures in one line, and a tap to open it. The action a set
  // can still need (add a missing photo) sits under the row, never inside the tap.
  function renderEarlierSet(item, index) {
    const m = setModel(item);
    const cells = m.scanSummary && !suppressed ? m.scanSummary : null;
    const held = item.poses.map((pose) => POSE_LABEL[pose]).filter(Boolean);
    const figures = cells ? joinSep(cells.map((part) => `${part.label} ${part.value}`)) : null;
    return (
      <View key={item.key} testID={`set-${item.key}`}>
        <HairlineRow
          first={index === 0}
          label={m.dateLabel}
          detail={joinSep(held.join(', '), m.weightText)}
          detail2={figures}
          onPressWithLayout={(rect) => openViewer((item.cover || item.photos[0]).name, rect)}
          accessibilityLabel={`Photos from ${m.dateLabel}. Tap to open.`}
        >
          {m.scanSummary && suppressed ? hiddenFiguresLine() : null}
          {renderReceipt(m)}
          {item.note ? <Role role="detail" muted>{item.note}</Role> : null}
        </HairlineRow>
        {renderMissing(m)}
      </View>
    );
  }

  // The privacy line. A long press on it is the founder-gated scan-signal export (canExportCalibration), as it was on the hero.
  function renderPrivacyLine() {
    return (
      <PressableCard
        style={styles.privacy}
        onLongPress={canExportCalibration ? exportLatestScanCalibration : undefined}
        delayLongPress={700}
        accessibilityRole="text"
        accessibilityLabel="Progress photos privacy note"
      >
        <Icon name="shield-checkmark-outline" role="inline" color={t.colors.textMuted} />
        <Role role="detail" muted>Private on this device</Role>
      </PressableCard>
    );
  }

  // F-261 and F-100: the photo readings' own two controls. Show or hide the exact figures (the set weight and the
  // confidence tier; the Coach screen follows the same choice), and re-read the before-your-first-photos text.
  // The figures control is not drawn while they are off for calm mode or a flag; there is nothing to show then.
  function renderPhotoReadingControls() {
    if (loading || !captureAllowed) return null;
    // Design round 5 (V5-006, 2026-12-20): with photos saved, "Add a new set" is the last row of this panel, not a third button under Compare and Share.
    const addRow = photos.length > 0;
    // Design audit 2026-12-19 (#53): the two controls are rows in one panel, as every other door, not bare icon text.
    return (
      <NavGroup>
        {!suppressed && photos.length > 0 ? (
          <NavRow
            first
            icon={hideExactScans ? 'eye-outline' : 'eye-off-outline'}
            label={hideExactScans ? 'Show weight and confidence' : 'Hide weight and confidence'}
            onPress={toggleHideExactScans}
            accessibilityLabel={hideExactScans ? 'Show weight and confidence on your photo sets' : 'Hide weight and confidence on your photo sets'}
          />
        ) : null}
        <NavRow
          first={suppressed || photos.length === 0}
          icon="information-circle-outline"
          label="About photo readings"
          onPress={() => setDisclosureMode('read')}
          accessibilityLabel="About photo readings"
        />
        {addRow ? (
          <NavRow
            icon="camera-outline"
            label="Add a new set"
            onPress={onAdd}
            accessibilityLabel="Add a new set"
          />
        ) : null}
      </NavGroup>
    );
  }

  // The Earlier sets controls: which pose, which order, which dates. Pure viewing of the person's own photos.
  function renderLibraryControls() {
    return (
      <View style={styles.controls}>
        <SegmentedControl
          options={POSES.map((p) => ({ value: p.key, label: p.label, accessibilityLabel: p.a11y }))}
          value={poseFilter}
          onChange={setPoseFilter}
          accessibilityLabel="Photo library view"
        />
        {/* Design round 5 (V5-006, 2026-12-20): the sort is the same chip width as the pose chips above it, left-aligned (half the row, two chips). */}
        <View style={styles.sortRow}>
          <View style={styles.sortHalf}>
            <SegmentedControl
              options={SORTS.map((o) => ({ value: o.key, label: o.label, accessibilityLabel: o.a11y }))}
              value={sortOrder}
              onChange={setSortOrder}
              accessibilityLabel="Photo library sort order"
            />
          </View>
          {largeText ? null : <View style={styles.sortHalf} />}
        </View>
        {/* Design audit 2026-12-19 (#53): the date filter is a row in a panel (its current range under it), with
            Clear as the row's own compact action while a range is set. */}
        <NavGroup>
          <NavRow
            first
            icon="calendar-outline"
            label="Dates"
            sub={rangeLabel}
            onPress={() => setRangeOpen(true)}
            accessibilityLabel={hasRange ? `Filter by date, currently ${rangeLabel}. Tap to change.` : 'Filter by date'}
            action={hasRange ? 'Clear' : undefined}
            onAction={() => { setRangeFrom(null); setRangeTo(null); }}
          />
        </NavGroup>
      </View>
    );
  }

  function renderStudioHeader() {
    const latest = allCheckIns[0] || null;
    const showControls = !loading && photos.length > 0
      && (earlierTimeline.length > 0 || hasRange || poseFilter !== 'all');
    return (
      <View style={styles.page}>
        {loadError && photos.length > 0 ? (
          <View style={styles.section}>
            <CalmNote title="Could not refresh photos">Your saved photos are still here. Try again to refresh the library and latest set.</CalmNote>
            <View style={styles.sectionAction}>
              <Button
                title="Try again"
                size="sm"
                variant="secondary"
                fullWidth={false}
                onPress={refresh}
                accessibilityLabel="Try loading progress photos again"
              />
            </View>
          </View>
        ) : null}

        {!loading && latest ? renderLatestSet(latest) : null}

        <View style={styles.section}>
          {!captureAllowed ? (
            // F-101: in place of capture, one calm line saying why.
            photoAgeNote(ageVerdict) ? <Role role="body" muted testID="photo-age-note">{photoAgeNote(ageVerdict)}</Role> : null
          ) : !loading && photos.length === 0 ? (
            <>
              <Role role="body" muted style={styles.emptyCopy}>Front, back and side photos once a week show change the scale cannot.</Role>
              {/* sweep-allow competing-primary: this is the empty library's one primary; Compare, the Latest set's primary, is drawn only once a set exists, so never both */}
              <Button title="Add your first set" icon="camera-outline" onPress={onAdd} accessibilityLabel="Add your first set of photos" />
            </>
          ) : null}
          {renderPrivacyLine()}
          {renderPhotoReadingControls()}
        </View>

        {showControls ? (
          <View style={styles.section}>
            <SectionHeader title="Earlier sets" />
            {renderLibraryControls()}
          </View>
        ) : null}
      </View>
    );
  }

  function renderTimelineEmpty() {
    if (loading) {
      // Content-shaped first load (docs/rules/styling.md "Skeleton vs spinner"): the list renders sets, so the
      // placeholder mirrors that shape instead of a bare spinner (audit item 9).
      return (
        <View style={styles.loadingSkeletonList}>
          <SkeletonCard height={132} />
          <SkeletonCard height={132} />
          <SkeletonCard height={132} />
        </View>
      );
    }
    if (loadError && photos.length === 0) {
      return (
        <QuietEmpty
          icon="warning-outline"
          title="Could not load progress photos"
          text="Try again. Volyume has not deleted or changed your photo library."
          actionLabel="Try again"
          onAction={refresh}
          actionAccessibilityLabel="Try loading progress photos again"
        />
      );
    }
    // Design audit r8 V-074: with no photos the page already says it all (the intro line, "Add your first set", the
    // private note and the readings row), so the second "No saved photos yet" block that repeated the intro is gone.
    if (photos.length === 0) return null;
    // One set and no filter: the Latest set block is the whole library, so there is nothing to say under it.
    if (poseFilter === 'all' && !hasRange) return null;
    return (
      <QuietEmpty
        icon="images-outline"
        text={poseFilter !== 'all' && hasRange
          ? 'No photos match this pose and date range.'
          : hasRange
            ? 'No photos in this date range.'
            : 'No photos with this pose yet.'}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      {/* Standard pushed-screen scaffold (BackHeader), matching the
          rest of the app. The write actions live in the hero so capture and
          scoring are not duplicated in the header. */}
      <PageHeader>
        <BackHeader
          title="Progress photos"
          onBack={() => navigation.goBack()}
        />
      </PageHeader>

      <FlashList
        style={styles.timelineList}
        data={loading || photos.length === 0 || earlierTimeline.length === 0 ? [] : earlierTimeline}
        extraData={{
          loading,
          photosCount: photos.length,
          timelineCount: earlierTimeline.length,
          poseFilter,
          rangeFrom,
          rangeTo,
          sortOrder,
          suppressed,
        }}
        keyExtractor={(item) => item.key}
        getItemType={(item) => item.type}
        contentContainerStyle={[styles.grid, { paddingHorizontal: t.screenPadding }]}
        ListHeaderComponent={renderStudioHeader()}
        ListEmptyComponent={renderTimelineEmpty}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const at = earlierTimeline.indexOf(item);
          if (item.type === 'header') {
            // The month label is the heading of its panel: 12 dp above the panel, a section gap after the one before.
            return <Role role="detail" muted style={[styles.monthHeader, at > 0 && styles.monthHeaderAfter]}>{item.label}</Role>;
          }
          // Design pass round 3 (2026-12-19): a month's sets are the rows of ONE panel under its label (they sat bare
          // on the page). Each row is a slice of that panel: the first rounds its top, the last its bottom.
          const first = earlierTimeline[at - 1]?.type === 'header' || at === 0;
          const next = earlierTimeline[at + 1];
          const last = !next || next.type === 'header';
          return (
            <View style={[styles.setPanel, { backgroundColor: t.colors.surface }, first && styles.setPanelFirst, last && styles.setPanelLast]}>
              {renderEarlierSet(item, first ? 0 : 1)}
            </View>
          );
        }}
      />

      {/* Full-size viewer (pose/date/note, weight gated by suppression). Own
          Modal; only mounted while open. */}
      {viewerOpen ? (
        <ProgressPhotoViewer
          photos={viewerPhotos}
          initialName={viewerName}
          originRect={viewerOrigin}
          onClose={() => setViewerOpen(false)}
          onDelete={onViewerDelete}
          deleteModeForPhoto={viewerDeleteModeForPhoto}
          onCompareFrom={(name) => { setViewerOpen(false); openCompare(name); }}
          onSetReference={(name) => setReferenceName(name)}
          hideWeight={false}
        />
      ) : null}

      {/* Photo-set comparison. This is the scan-specific over-time view:
          dated entries, the change word and confidence, and
          pose-matched photos. It self-suppresses through usePhotoSuppression
          too. */}
      <Modal
        visible={scanCompareOpen}
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setScanCompareOpen(false)}
      >
        <ProgressScanCompare
          scans={scoredScans}
          hideExact={hideExactScans}
          onClose={() => setScanCompareOpen(false)}
        />
      </Modal>

      {/* Photo trend (results-ui-and-copy-blueprint.md §4): comparable scans
          only, gaps shown honestly. Self-suppresses; the entry above is ALSO
          gated, the same double guard as Compare. */}
      <Modal
        visible={trendOpen}
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setTrendOpen(false)}
      >
        <ProgressScanTrend
          scans={visibleScans}
          onClose={() => setTrendOpen(false)}
        />
      </Modal>

      {/* p9 / F-100: the photo disclosure and agreement, before the first
          capture (Add opens it until agreed), and re-readable at any time. */}
      <Modal
        visible={disclosureMode != null}
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={closePhotoDisclosure}
      >
        <ProgressScanMeaningMoment
          mode={disclosureMode === 'agree' ? 'agree' : 'read'}
          onAgree={agreePhotoDisclosure}
          onClose={closePhotoDisclosure}
        />
      </Modal>

      {/* Comparison. Self-contained selection + three modes; self-suppresses
          under calm/ED. The entry above is ALSO gated, a deliberate double
          guard. */}
      <Modal
        visible={compareOpen}
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => { setCompareOpen(false); setCompareInitialName(null); }}
      >
        <ProgressPhotoCompare
          photos={photos}
          initialName={compareInitialName}
          onClose={() => { setCompareOpen(false); setCompareInitialName(null); }}
        />
      </Modal>

      <Modal
        visible={scanDateOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={closeScanImportDateStep}
      >
        <TouchableOpacity
          style={[styles.scanDateBackdrop, live.scanDateBackdrop]}
          activeOpacity={1}
          onPress={closeScanImportDateStep}
          accessibilityRole="button"
          accessibilityLabel="Close photo set date"
        >
          <View style={[styles.scanDateSheet, live.scanDateSheet]} onStartShouldSetResponder={() => true}>
            <ScrollView
              contentContainerStyle={styles.scanDateContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.scanDateTitle, live.scanDateTitle]}>Date for this photo set</Text>
              <Text style={[styles.scanDateIntro, live.scanDateIntro]}>
                Pick the day these photos were taken. Volyume uses that date for the library entry and the weight shown with the set.
              </Text>
              <TouchableOpacity
                style={[styles.scanDateField, live.scanDateField]}
                onPress={() => setScanDatePickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Change photo set date, currently ${formatProgressPhotoDay(scanDateMs)}`}
              >
                <Ionicons name="calendar-outline" size={iconSize.md} color={t.colors.primary} />
                <Text style={[styles.scanDateValue, live.scanDateValue]} numberOfLines={1} ellipsizeMode="tail">{formatProgressPhotoDay(scanDateMs)}</Text>
                <Ionicons name="chevron-down" size={iconSize.sm} color={t.colors.textMuted} />
              </TouchableOpacity>
              <View style={styles.scanDateActions}>
                <Button
                  title="Cancel"
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  onPress={closeScanImportDateStep}
                  accessibilityLabel="Cancel imported photo set"
                />
                <Button
                  title="Import photos"
                  size="sm"
                  fullWidth={false}
                  onPress={confirmScanImportDate}
                  accessibilityLabel="Import photos for this photo set"
                />
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
        <PhotoDatePicker
          visible={scanDatePickerOpen}
          valueMs={scanDateMs}
          maxMs={Date.now()}
          onChange={setScanDateMs}
          onClose={() => setScanDatePickerOpen(false)}
        />
      </Modal>

      <Modal
        visible={captureRouteOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={() => setCaptureRouteOpen(false)}
      >
        {captureRouteOpen ? (
          <View style={[styles.captureRouteOverlay, live.captureRouteOverlay]}>
            <TouchableOpacity
              style={styles.captureRouteBackdrop}
              activeOpacity={1}
              onPress={() => setCaptureRouteOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close photo set options"
            />
            <SafeAreaView edges={['bottom']} style={styles.captureRouteSafe}>
              <View style={[styles.captureRouteSheet, live.captureRouteSheet]}>
                <View style={styles.captureRouteHeader}>
                  <Text style={[styles.captureRouteTitle, live.captureRouteTitle]}>
                    {latestPartialCapture ? 'Add missing angle' : 'Add photos'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setCaptureRouteOpen(false)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Close photo set options"
                  >
                    <Ionicons name="close" size={24} color={t.colors.textPrimary} />
                  </TouchableOpacity>
                </View>
                <Text style={[styles.captureRouteIntro, live.captureRouteIntro]}>
                  {latestPartialCapture
                    ? `Your latest set is missing the ${latestPartialCapture.nextPoseLabel.toLowerCase()} photo. Add it there, or start a separate set if these photos are from another day.`
                    : 'Add a new set from the camera or your photo library. Use front, back and side photos. Keep the lighting, distance and photo quality the same each time, as differences make changes harder to assess.'}
                </Text>
                <ScrollView
                  style={styles.captureRouteScroll}
                  contentContainerStyle={[
                    styles.captureRouteList,
                    { paddingBottom: Math.max(spacing.xl, insets.bottom + spacing.lg) },
                  ]}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {captureRoutes.map((route) => (
                    <TouchableOpacity
                      key={route.key}
                      style={[styles.captureRouteCard, live.captureRouteCard, route.disabled && styles.captureRouteCardDisabled]}
                      onPress={() => onCaptureRoutePress(route)}
                      disabled={route.disabled}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !!route.disabled }}
                      accessibilityLabel={route.actionLabel}
                    >
                      <View style={[styles.captureRouteIcon, live.captureRouteIcon]}>
                        <Ionicons name={route.icon} size={20} color={route.disabled ? t.colors.textMuted : t.colors.primary} />
                      </View>
                      <View style={styles.captureRouteCopy}>
                        <View style={styles.captureRouteTopLine}>
                          <Text style={[styles.captureRouteEyebrow, live.captureRouteEyebrow]}>{route.eyebrow}</Text>
                          {route.recommended ? (
                            <Role role="detail" muted>{route.recommendationLabel || 'Recommended'}</Role>
                          ) : null}
                        </View>
                        <Text style={[styles.captureRouteName, live.captureRouteName]}>{route.title}</Text>
                        <Text style={[styles.captureRouteBody, live.captureRouteBody]}>{route.disabled ? route.disabledReason : route.body}</Text>
                        {route.steps?.length ? (
                          <View style={[styles.captureRouteSteps, live.captureRouteSteps]}>
                            {route.steps.map((step) => (
                              <View key={step} style={styles.captureRouteStep}>
                                <View style={[styles.captureRouteStepDot, live.captureRouteStepDot]} />
                                <Text style={[styles.captureRouteStepText, live.captureRouteStepText]}>{step}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                      <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </SafeAreaView>
          </View>
        ) : null}
      </Modal>

      {/* Guided (ghost-overlay) capture. Falls back to the existing library
          path when the camera is unavailable or declined. */}
      <Modal
        visible={captureOpen}
        animationType={reduceMotion ? 'none' : 'slide'}
        statusBarTranslucent={false}
        navigationBarTranslucent={false}
        onRequestClose={closeCapture}
      >
        <ProgressGhostCapture
          banner={scanFlow ? captureBanner : null}
          referencePhoto={captureReference}
          pose={capturePose}
          title={scanFlow ? (POSE_LABEL[capturePose] || 'Progress photo') : undefined}
          subtitle={scanFlow ? buildScanCaptureSubtitle(capturePose) : undefined}
          onCaptured={(name, saved) => {
            if (scanFlow) onScanCaptured(name, saved);
            else { setCaptureOpen(false); openDetailsForCaptured(name, capturePose); }
          }}
          onClose={closeCapture}
          onFallback={() => { setCaptureOpen(false); if (scanFlow) pickScanPoseFromLibrary(scanFlow, capturePose); else pickFrom('library'); }}
        />
      </Modal>

      {/* Before/after share card. Self-gates Pro + suppression; the entry above
          is gated too. */}
      <Modal
        visible={shareOpen}
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={() => setShareOpen(false)}
      >
        <BeforeAfterShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          photos={scanShareItems.length >= 2 ? scanShareItems : photos}
          hideScanRange={false}
        />
      </Modal>

      <Modal
        visible={!!scanReview}
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={retakeScanReview}
      >
        <SafeAreaView style={[styles.scanReviewSafe, live.scanReviewSafe]}>
          <View style={[styles.scanReviewHeader, live.scanReviewHeader]}>
            <View style={styles.scanReviewTitleBlock}>
              <Text style={[styles.scanReviewEyebrow, live.scanReviewEyebrow]}>Photo review</Text>
              <Text style={[styles.scanReviewTitle, live.scanReviewTitle]}>
                Check {POSE_LABEL[scanReview?.pose]?.toLowerCase() || 'this'} photo
              </Text>
            </View>
          </View>
          <ScrollView
            style={styles.scanReviewScroll}
            contentContainerStyle={[
              styles.scanReviewContent,
              { paddingBottom: spacing.lg },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.scanReviewImageWrap, live.scanReviewImageWrap]}>
              {scanReview?.saved?.uri ? (
                <Image
                  source={{ uri: scanReview.saved.uri }}
                  style={styles.scanReviewImage}
                  contentFit="contain"
                  transition={reduceMotion ? 0 : motion.state}
                  accessibilityIgnoresInvertColors
                  accessibilityLabel={`${POSE_LABEL[scanReview?.pose] || 'Progress'} photo preview`}
                />
              ) : null}
            </View>
          </ScrollView>
          <View style={[styles.scanReviewFooter, live.scanReviewFooter, { paddingBottom: Math.max(spacing.lg, insets.bottom + spacing.md) }]}>
            <Text style={[styles.scanReviewCopy, live.scanReviewCopy]}>
              Use it if your whole body is visible, the photo is sharp, and the picture is upright.
            </Text>
            <ButtonPair
              equal
              primary={<Button title="Retake" variant="secondary" onPress={retakeScanReview} />}
              secondary={<Button title="Use photo" onPress={approveScanReview} />}
            />
          </View>
        </SafeAreaView>
      </Modal>

      {/* Photo details (date + pose) shown after an image is obtained and before
          it is finalised. Its own Modal; only mounted while open. */}
      <PhotoDetailsSheet
        visible={detailsOpen}
        initialDateMs={pendingDate}
        initialPose={pendingPose}
        previewUri={pendingUri}
        onConfirm={onDetailsConfirm}
        busy={busy}
        onCancel={onDetailsCancel}
      />

      {/* Date-range filter for the timeline. Neutral navigation only; its own
          Modal, only mounted while open. */}
      <PhotoDateRangeSheet
        visible={rangeOpen}
        fromMs={rangeFrom}
        toMs={rangeTo}
        onApply={({ fromMs, toMs }) => { setRangeFrom(fromMs); setRangeTo(toMs); setRangeOpen(false); }}
        onCancel={() => setRangeOpen(false)}
      />

      {/* A photo being analysed or saved: said on screen, and nothing under
          it takes a second tap meanwhile. */}
      {busy ? (
        <View
          style={[styles.busyOverlay, live.busyOverlay]}
          testID="progress-photos-busy"
          accessibilityViewIsModal
          accessibilityRole="progressbar"
          accessibilityLabel="Working on your photo"
          accessibilityLiveRegion="polite"
          accessible
        >
          <ActivityIndicator color={t.colors.primary} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sortRow: { flexDirection: 'row', gap: spacing.sm },
  sortHalf: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.background },
  scanReviewSafe: { flex: 1, backgroundColor: colors.background },
  scanReviewHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  scanReviewTitleBlock: { gap: spacing.xxs },
  scanReviewEyebrow: { ...type.caption, color: colors.primary },
  scanReviewTitle: { ...type.title, color: colors.textPrimary },
  scanReviewScroll: { flex: 1 },
  scanReviewContent: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
  },
  scanReviewImageWrap: {
    marginHorizontal: spacing.lg,
    marginVertical: spacing.md,
    minHeight: 220,
    maxHeight: 460,
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    backgroundColor: colors.camera,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanReviewImage: { width: '100%', height: '100%' },
  scanReviewFooter: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  scanReviewCopy: { ...type.bodySm, color: colors.textSecondary, lineHeight: 20 },
  timelineList: { flex: 1 },
  grid: { paddingBottom: spacing.xxl },
  loadingSkeletonList: { gap: spacing.md, paddingTop: spacing.md },
  // Sets sit on the page in hairline rows, in no box: a block's heading, then its content, a step apart.
  page: { gap: pv.space.xl, paddingBottom: pv.space.lg },
  section: { gap: pv.space.sm },
  sectionAction: { alignSelf: 'flex-start' },
  tiles: { rowGap: pv.space.sm },
  tilesRow: { flexDirection: 'row', columnGap: pv.space.sm },
  tileCell: { flex: 1, minWidth: 0, gap: pv.space.xs },
  tile: { aspectRatio: 0.75, borderRadius: pv.round.panel, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tileImage: { width: '100%', height: '100%' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: pv.space.sm, rowGap: pv.space.sm },
  buttonGrow: { flexGrow: 1, flexBasis: 160 },
  shareCell: { minWidth: 100, flexShrink: 0 },
  privacy: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.xs, alignSelf: 'flex-start', minHeight: pv.hit.min },
  // The copy sits off its button by the panel inset, not the section gap (spacing pass, lead ruling 2026-12-23).
  emptyCopy: { marginBottom: pv.space.xs },
  controls: { gap: pv.space.sm },
  dates: { flexDirection: 'row', flexWrap: 'wrap', columnGap: pv.space.sm },
  monthHeader: { marginTop: pv.space.sm, marginBottom: pv.space.headingGap },
  monthHeaderAfter: { marginTop: pv.space.sectionGap },
  // One slice of a month's panel: the panel's 16 dp sides; the first and last slices carry its corners and its
  // vertical inset (the rows draw their own in-panel hairlines between them).
  setPanel: { ...panelSlice.side, paddingHorizontal: pv.space.lg },
  setPanelFirst: { ...panelSlice.first, borderTopLeftRadius: pv.round.panel, borderTopRightRadius: pv.round.panel, paddingTop: pv.space.xs },
  setPanelLast: { ...panelSlice.last, borderBottomLeftRadius: pv.round.panel, borderBottomRightRadius: pv.round.panel, paddingBottom: pv.space.xs },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  captureRouteOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.scrim,
  },
  captureRouteBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  // The height cap lives HERE, not on the sheet: this is the direct child of
  // the flex:1 overlay, so the percentage actually resolves. On the sheet
  // (whose parent is auto-height) Yoga could not resolve '76%', the sheet
  // grew past the screen and the top of the option list was cut off
  // (founder device report 2026-07-13).
  captureRouteSafe: {
    justifyContent: 'flex-end',
    paddingBottom: spacing.lg,
    maxHeight: '76%',
  },
  captureRouteSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    flexShrink: 1,
    minHeight: 0,
  },
  captureRouteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  captureRouteTitle: { ...type.title, color: colors.textPrimary, flex: 1 },
  captureRouteIntro: { ...type.bodySm, color: colors.textMuted, lineHeight: 20 },
  captureRouteScroll: { flexShrink: 1, minHeight: 0 },
  captureRouteList: { gap: spacing.sm, paddingBottom: spacing.xl },
  captureRouteCard: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.sm,
  },
  captureRouteCardDisabled: { opacity: 0.55 },
  captureRouteIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
  },
  captureRouteCopy: { flex: 1, minWidth: 0, gap: spacing.xxs },
  captureRouteTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  captureRouteEyebrow: {
    ...type.caption,
    color: colors.primary,
  },
  captureRouteName: { ...type.label, color: colors.textPrimary },
  captureRouteBody: { ...type.captionTight, color: colors.textSecondary },
  captureRouteSteps: {
    gap: spacing.xxs,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  captureRouteStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  captureRouteStepDot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.primaryFill,
    marginTop: 7,
    flexShrink: 0,
  },
  captureRouteStepText: { ...type.caption, color: colors.textSecondary, lineHeight: 18, flex: 1 },
  scanDateBackdrop: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  scanDateSheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: colors.surfaceElevated ?? colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  scanDateContent: { gap: spacing.md },
  scanDateTitle: { ...type.bodyStrong, color: colors.textPrimary },
  scanDateIntro: { ...type.bodySm, color: colors.textSecondary, lineHeight: 20 },
  scanDateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  scanDateValue: { ...type.bodyStrong, color: colors.textPrimary, flex: 1 },
  scanDateActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },


});

// CP-10 batch G lane 1 (2026-07-11): the frozen `styles` block above stays
// byte-identical. This mirrors ONLY the colour/type-bearing sub-properties
// of the matching frozen style, at identical rest values, so the screen
// carries no static island under a live theme toggle. Pure layout keys
// (flex/padding/gap/margin/borderRadius/borderWidth/width/height, no token)
// and fontWeight (not part of useTheme()'s shape) are correctly omitted.
// Every ED-safety suppression gate (photoSuppressed/calm, fail-closed on a
// read error), the scan-scoring pipeline and every write path are
// untouched -- colours only.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    scanReviewSafe: { backgroundColor: t.colors.background },
    scanReviewHeader: { paddingHorizontal: t.screenPadding, borderBottomColor: t.colors.border },
    scanReviewEyebrow: { ...t.type.caption, color: t.colors.primary },
    scanReviewTitle: { ...t.type.title, color: t.colors.textPrimary },
    scanReviewImageWrap: { marginHorizontal: t.screenPadding, backgroundColor: t.colors.camera },
    scanReviewFooter: { paddingHorizontal: t.screenPadding, borderTopColor: t.colors.border, backgroundColor: t.colors.background },
    scanReviewCopy: { ...t.type.bodySm, color: t.colors.textSecondary },
    busyOverlay: { backgroundColor: t.colors.scrim },
    captureRouteOverlay: { backgroundColor: t.colors.scrim },
    captureRouteSheet: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    captureRouteTitle: { ...t.type.title, color: t.colors.textPrimary },
    captureRouteIntro: { ...t.type.bodySm, color: t.colors.textMuted },
    captureRouteCard: { borderColor: t.colors.borderSubtle, backgroundColor: t.colors.surface },
    captureRouteIcon: { backgroundColor: t.colors.primaryBg },
    captureRouteEyebrow: { ...t.type.caption, color: t.colors.primary },
    captureRouteName: { ...t.type.label, color: t.colors.textPrimary },
    captureRouteBody: { ...t.type.captionTight, color: t.colors.textSecondary },
    captureRouteSteps: { borderTopColor: t.colors.border },
    captureRouteStepDot: { backgroundColor: t.colors.primaryFill },
    captureRouteStepText: { ...t.type.caption, color: t.colors.textSecondary },
    scanDateBackdrop: { backgroundColor: t.colors.scrim },
    scanDateSheet: { backgroundColor: t.colors.surfaceElevated ?? t.colors.surface, borderColor: t.colors.border },
    scanDateTitle: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    scanDateIntro: { ...t.type.bodySm, color: t.colors.textSecondary },
    scanDateField: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    scanDateValue: { ...t.type.bodyStrong, color: t.colors.textPrimary },


  };
}

