/**
 * ProgressGhostCapture — the ghost-overlay capture guide (progress-photos B3).
 *
 * The headline differentiator (research/progress-photos/M1 §5, P2 AlignShot
 * spec): an in-app camera preview with a faint overlay of a chosen previous
 * same-pose photo, so each new shot lines up against the last one. Lining up at
 * CAPTURE is what makes every downstream comparison honest, and it quietly
 * removes the "is it me or the angle?" body-checking loop.
 *
 * What it shows:
 *   - a live camera preview (expo-camera CameraView),
 *   - a semi-transparent overlay of the reference photo at an adjustable
 *     opacity (~15-85%, AlignShot range; default a faint 30%),
 *   - a rule-of-thirds framing grid (toggleable),
 *   - a horizon level, ONLY when expo-sensors is already available (we never
 *     add a dependency for it; if it is missing the level is simply absent).
 *
 * Voice: neutral and self-paced ("Line up your last photo"). No cadence, no
 * streaks, no shame, no "before/after" framing. This is a calm alignment aid.
 *
 * Storage: capture writes through the existing device-local saveProgressPhoto
 * path (never uploaded), then records the pose on the photo's metadata row.
 *
 * Fallback: if the camera is unavailable or permission is declined we never
 * crash. We show a calm message and expose `onFallback` so the integrator can
 * reuse the existing image-picker path (we do not reimplement the picker here).
 *
 * Reduce Motion: there are no animated transitions on the overlay at all (the
 * opacity, grid and level are all direct, un-animated renders); the level's
 * live tilt is flattened when Reduce Motion is on so nothing appears to move.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Pressable,
  PanResponder,
  Platform,
  StyleSheet,
  useWindowDimensions,
  Linking,
} from 'react-native';
import Text from './Text';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import useAppStore from '../store/useAppStore';
import { saveProgressPhoto } from '../lib/progressPhotos';
import { upsertPhotoMeta } from '../lib/progressPhotoMeta';
import { logError } from '../lib/errorLog';
import {
  getProgressScanCapturePreferences,
  setProgressScanCameraFacingPreference,
  setProgressScanTimerPreference,
  PROGRESS_SCAN_DEFAULT_CAMERA_FACING,
  PROGRESS_SCAN_DEFAULT_TIMER_SECONDS,
} from '../lib/progressScanPreferences';
import { getPoseCaptureGuidance } from '../lib/progressCaptureGuide';
import { normaliseCapturedPhoto } from '../lib/progressPhotoOrientation';
import { useToast } from './Toast';
import {
  colors,
  spacing,
  radius,
  type,
  iconSize,
  hitSlop,
  withAlpha,
  motion,
} from '../styles/theme';
import useTheme from '../hooks/useTheme';

// expo-camera is a native module (config plugin). Lazy-require at module load
// like the image picker on the gallery screen, so a stale/rebuild-pending
// binary shows the calm fallback instead of a red screen. The permission hook
// falls back to a stable no-op so the hooks order is identical either way.
let ExpoCamera = null;
try {
  // eslint-disable-next-line global-require, import/no-unresolved
  ExpoCamera = require('expo-camera');
} catch (_) {
  ExpoCamera = null;
}
const CameraView = ExpoCamera?.CameraView || null;
function useNoCameraPermissions() {
  // Matches the [permission, requestPermission] shape; "no module" reads as an
  // unavailable camera, which routes to the fallback affordance.
  return [null, async () => null];
}
const useCameraPermissions = ExpoCamera?.useCameraPermissions || useNoCameraPermissions;

const OPACITY_MIN = 0.15;
const OPACITY_MAX = 0.85;
const OPACITY_DEFAULT = 0.3;
const OPACITY_STEP = 0.05;

const OPACITY_PRESETS = [
  { key: 'low', label: 'Low', value: 0.2 },
  { key: 'standard', label: 'Standard', value: OPACITY_DEFAULT },
  { key: 'strong', label: 'Strong', value: 0.6 },
];
const ANDROID_NAV_BAR_GUARD = 72;

function clampOpacity(v) {
  if (!Number.isFinite(v)) return OPACITY_DEFAULT;
  return Math.min(OPACITY_MAX, Math.max(OPACITY_MIN, v));
}

/**
 * Opacity control for the ghost overlay. A draggable track plus adjustable
 * accessibility actions (VoiceOver/TalkBack swipe up/down). Reports 0..1.
 */
function OpacitySlider({ value, onChange }) {
  // CP-10 theming tail (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const widthRef = useRef(0);

  const setFromX = useCallback((x) => {
    const w = widthRef.current;
    if (!w) return;
    const ratio = Math.min(1, Math.max(0, x / w));
    onChange(clampOpacity(OPACITY_MIN + ratio * (OPACITY_MAX - OPACITY_MIN)));
  }, [onChange]);

  const responder = useRef(
    PanResponder?.create
      ? PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => setFromX(e.nativeEvent.locationX),
        onPanResponderMove: (e) => setFromX(e.nativeEvent.locationX),
      })
      : { panHandlers: {} },
  ).current;

  const step = useCallback((dir) => {
    onChange(clampOpacity(value + dir * OPACITY_STEP));
  }, [value, onChange]);

  const pct = Math.round(clampOpacity(value) * 100);
  const fillRatio = (clampOpacity(value) - OPACITY_MIN) / (OPACITY_MAX - OPACITY_MIN);

  return (
    <View style={styles.sliderRow}>
      <Ionicons name="contrast-outline" size={iconSize.sm} color={t.colors.textSecondary} />
      <View
        style={styles.sliderTrack}
        onLayout={(e) => { widthRef.current = e.nativeEvent.layout.width; }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Overlay strength"
        accessibilityValue={{ min: Math.round(OPACITY_MIN * 100), max: Math.round(OPACITY_MAX * 100), now: pct }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') step(1);
          else if (e.nativeEvent.actionName === 'decrement') step(-1);
        }}
        {...responder.panHandlers}
      >
        <View style={[styles.sliderFill, live.sliderFill, { width: `${Math.round(fillRatio * 100)}%` }]} />
        <View style={[styles.sliderThumb, live.sliderThumb, { left: `${Math.round(fillRatio * 100)}%` }]} />
      </View>
      <Text style={[styles.sliderPct, live.sliderPct]} accessibilityElementsHidden>{pct}%</Text>
    </View>
  );
}

export default function ProgressGhostCapture({
  referencePhoto = null,
  pose = null,
  onCaptured,
  onClose,
  onFallback,
  title,
  subtitle,
  banner = null,
}) {
  const toast = useToast();
  const userId = useAppStore((s) => s.user?.id);
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const { height: viewportHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // CP-10 theming tail (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);

  const cameraRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [opacity, setOpacity] = useState(OPACITY_DEFAULT);
  const [showGrid, setShowGrid] = useState(true);
  // Seed from the launch capture defaults (front camera + 5s timer) so a new
  // user opens straight into the self-facing preview with no back-camera flash
  // before the stored preference resolves in the effect below. An explicit
  // stored choice still overrides these once loaded.
  const [facing, setFacing] = useState(PROGRESS_SCAN_DEFAULT_CAMERA_FACING);
  const [timerSeconds, setTimerSeconds] = useState(PROGRESS_SCAN_DEFAULT_TIMER_SECONDS);
  const [countdown, setCountdown] = useState(null);
  const [capturing, setCapturing] = useState(false);
  const [pendingCaptureUri, setPendingCaptureUri] = useState(null);
  const [savingCapture, setSavingCapture] = useState(false);
  const [tilt, setTilt] = useState(null); // degrees; null => no level sensor
  // Latest accelerometer roll, read at the shutter by the orientation
  // normaliser (2026-07-13) - a ref so the capture callback never closes
  // over a stale value.
  const rollRef = useRef(null);

  const cameraAvailable = !!CameraView;
  const granted = !!permission?.granted;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const prefs = await getProgressScanCapturePreferences();
        if (!alive) return;
        setFacing(prefs.cameraFacing);
        setTimerSeconds(prefs.timerSeconds);
      } catch (_) { /* keep defaults */ }
    })();
    return () => { alive = false; };
  }, []);

  // Ask once when we have a permission object that is not yet granted and the
  // OS still lets us ask. Denied-for-good routes to the fallback below.
  useEffect(() => {
    if (!cameraAvailable) return;
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission().catch(() => {});
    }
  }, [cameraAvailable, permission, requestPermission]);

  // Horizon level via expo-sensors IF it is already installed. We never add a
  // dependency for this: a failed require simply leaves `tilt` null and the
  // level is not rendered. Same lazy, web-guarded pattern as the shake handler.
  useEffect(() => {
    if (!granted) return undefined;
    if (Platform.OS === 'web') return undefined;
    let Accelerometer;
    try {
      // eslint-disable-next-line global-require, import/no-unresolved
      Accelerometer = require('expo-sensors').Accelerometer;
    } catch (_) {
      return undefined;
    }
    if (!Accelerometer?.addListener) return undefined;
    Accelerometer.setUpdateInterval(120);
    const sub = Accelerometer.addListener(({ x, y }) => {
      // Roll relative to portrait upright: 0 deg when the phone is level.
      const roll = Math.atan2(x, y) * (180 / Math.PI);
      // SENSOR SAMPLES ARE NOT ALWAYS NUMBERS (adversarial audit 2026-08-26,
      // finding 15). A device can hand back a transient NaN, and a payload
      // without x/y gives atan2(undefined, undefined), which is also NaN.
      //
      // Every guard downstream is `tilt != null`, and NaN is not null, so a
      // single bad sample used to reach them all: the level indicator's
      // transform became rotate: "NaNdeg", and `Math.abs(NaN) <= 1.5` is false
      // so the "aligned" state could never be reached again. Because nothing
      // reset it, one bad reading broke the level for the rest of the capture
      // session. The same shape as every other finding in this audit: a
      // null-check used as a validity check, failing open on the one value
      // that satisfies no comparison.
      //
      // Dropping the sample and keeping the last good reading is the right
      // behaviour for a level: it is a continuous physical quantity, so the
      // previous value is a better answer than nothing, and a real change
      // arrives within ~120ms anyway.
      if (!Number.isFinite(roll)) return;
      setTilt(roll);
      // Shutter-time lean for the orientation normaliser (2026-07-13): the
      // capture callback reads this ref, not the state, so it can never see
      // a stale closure value.
      rollRef.current = roll;
    });
    return () => { try { sub?.remove?.(); } catch (_) { /* noop */ } };
  }, [granted]);

  const capture = useCallback(async () => {
    if (capturing) return;
    const cam = cameraRef.current;
    if (!cam?.takePictureAsync) return;
    setCapturing(true);
    try {
      // exif: true so the platform's own orientation declaration (when it
      // makes one) drives the normaliser below.
      const pic = await cam.takePictureAsync({ quality: 0.92, exif: true });
      if (!pic?.uri) return;
      // Founder defect (2026-07-13): a propped/flat phone confuses the
      // platform's portrait-vs-landscape guess, so the camera wrote sideways
      // frames; the scorer then saw a rotated body (camera_tilted abstention)
      // and the library thumbnail rendered sideways. Straighten to the
      // portrait-locked preview HERE - before the approval preview, the save,
      // and the score - so every consumer reads the same upright file. A
      // genuinely sideways SUBJECT in a correct frame is untouched
      // (requiredUprightRotation never rotates portrait pixels) and stays a
      // retake prompt via the body-tilt gate. Fail-open on any tool failure.
      const norm = await normaliseCapturedPhoto({
        uri: pic.uri,
        width: pic.width ?? null,
        height: pic.height ?? null,
        exifOrientation: pic.exif?.Orientation ?? null,
        rollSign: rollRef.current != null ? (Math.sign(rollRef.current) || null) : null,
      });
      setPendingCaptureUri(norm.uri);
    } catch (e) {
      logError('ProgressGhostCapture.capture', e, { pose });
      toast.show('Could not take that photo. Please try again.', { variant: 'error' });
    } finally {
      setCapturing(false);
    }
  }, [capturing, pose, toast]);

  const confirmCapturedPhoto = useCallback(async () => {
    if (!pendingCaptureUri || savingCapture) return;
    setSavingCapture(true);
    try {
      const saved = await saveProgressPhoto(pendingCaptureUri, undefined, userId);
      if (!saved?.name) return;
      await upsertPhotoMeta(userId, saved.name, { pose });
      setPendingCaptureUri(null);
      onCaptured?.(saved.name, { ...saved, previewApproved: true });
    } catch (e) {
      logError('ProgressGhostCapture.confirmCapture', e, { pose });
      toast.show('Could not save that photo. Please try again.', { variant: 'error' });
    } finally {
      setSavingCapture(false);
    }
  }, [pendingCaptureUri, savingCapture, userId, pose, onCaptured, toast]);

  const retakeCapturedPhoto = useCallback(() => {
    if (savingCapture) return;
    setPendingCaptureUri(null);
  }, [savingCapture]);

  const startCapture = useCallback(() => {
    if (capturing || countdown != null) return;
    if (timerSeconds > 0) {
      setCountdown(timerSeconds);
      return;
    }
    capture();
  }, [capture, capturing, countdown, timerSeconds]);

  useEffect(() => {
    if (countdown == null) return undefined;
    if (countdown <= 0) {
      setCountdown(null);
      capture();
      return undefined;
    }
    const id = setTimeout(() => setCountdown((n) => (n == null ? null : n - 1)), 1000);
    return () => clearTimeout(id);
  }, [capture, countdown]);

  const chooseTimer = useCallback((seconds) => {
    const next = [0, 5, 10].includes(seconds) ? seconds : 0;
    setTimerSeconds(next);
    setProgressScanTimerPreference(next);
  }, []);

  const flipCamera = useCallback(() => {
    setFacing((f) => {
      const next = f === 'back' ? 'front' : 'back';
      setProgressScanCameraFacingPreference(next);
      return next;
    });
  }, []);

  // ── Fallback surface: no camera module or permission declined ─────────────
  if (!cameraAvailable || (permission && !permission.granted && !permission.canAskAgain)) {
    const noModule = !cameraAvailable;
    return (
      <View style={[styles.fallback, live.fallback]} accessibilityRole="summary">
        <Ionicons name="camera-outline" size={iconSize.xl} color={t.colors.textSecondary} />
        <Text style={[styles.fallbackTitle, live.fallbackTitle]}>
          {noModule ? 'Camera not ready on this device' : 'Camera access is off'}
        </Text>
        <Text style={[styles.fallbackBody, live.fallbackBody]}>
          {noModule
            ? 'The camera is not available on this device right now. You can still add a photo from your library.'
            : 'You can turn camera access on in Settings whenever you like, or add a photo from your library instead.'}
        </Text>
        {onFallback ? (
          <Pressable
            style={[styles.fallbackBtn, live.fallbackBtn]}
            onPress={() => onFallback()}
            accessibilityRole="button"
            accessibilityLabel="Add a photo from your library"
          >
            <Text style={[styles.fallbackBtnLabel, live.fallbackBtnLabel]}>Use your photo library</Text>
          </Pressable>
        ) : null}
        {/* C5-P27-03 (D96): the copy above says camera access can be turned
            on in Settings and this screen had no way to get there, exactly
            the gap Campaign 3's F8 was raised to close. Same tap-through the
            sibling camera surfaces already ship (ScanBarcodeScreen,
            ScanLabelScreen). Only on the permanently-denied branch: with no
            camera module there is nothing a Settings trip could fix. */}
        {!noModule ? (
          <Pressable
            style={[styles.fallbackClose, styles.doorRow]}
            onPress={() => Linking.openSettings()}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel="Open Settings"
          >
            <Text style={[styles.fallbackCloseLabel, live.fallbackCloseLabel]}>Open Settings</Text>
            <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textSecondary} />
          </Pressable>
        ) : null}
        <Pressable
          style={styles.fallbackClose}
          onPress={() => onClose?.()}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={[styles.fallbackCloseLabel, live.fallbackCloseLabel]}>Not now</Text>
        </Pressable>
      </View>
    );
  }

  // Permission object not resolved yet: a calm, quiet placeholder (no spinner
  // motion needed) rather than a flash of the camera.
  if (!granted) {
    return (
      <View style={[styles.loading, live.loading]} accessibilityRole="summary">
        <Ionicons name="camera-outline" size={iconSize.xl} color={t.colors.textSecondary} />
        <Text style={[styles.fallbackTitle, live.fallbackTitle]}>Waiting for camera permission</Text>
        <Text style={[styles.fallbackBody, live.fallbackBody]}>
          If the permission prompt does not appear, you can still add a photo from your library.
        </Text>
        {onFallback ? (
          <Pressable
            style={[styles.fallbackBtn, live.fallbackBtn]}
            onPress={() => onFallback()}
            accessibilityRole="button"
            accessibilityLabel="Add a photo from your library"
          >
            <Text style={[styles.fallbackBtnLabel, live.fallbackBtnLabel]}>Use your photo library</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={styles.fallbackClose}
          onPress={() => onClose?.()}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={[styles.fallbackCloseLabel, live.fallbackCloseLabel]}>Not now</Text>
        </Pressable>
      </View>
    );
  }

  const hasReference = !!referencePhoto?.uri;
  const compactOverlay = Number.isFinite(viewportHeight) && viewportHeight < 900;
  const bottomInset = Number(insets?.bottom) || 0;
  const safeBottomInset = Math.max(bottomInset, Platform.OS === 'android' ? ANDROID_NAV_BAR_GUARD : 0);
  const controlsInsetStyle = {
    paddingBottom: Math.max(
      compactOverlay ? spacing.lg : spacing.xxl,
      safeBottomInset + (compactOverlay ? spacing.md : spacing.lg),
    ),
  };
  const topInsetStyle = {
    paddingTop: Math.max(
      compactOverlay ? spacing.lg : spacing.xxl,
      (Number(insets?.top) || 0) + (compactOverlay ? spacing.sm : spacing.md),
    ),
  };
  const guidance = getPoseCaptureGuidance(pose);
  const modeLabel = title ? 'Photo set' : 'Progress photo';
  const captureInstruction = subtitle || guidance.line;
  // On-screen advice for the self-facing default (founder 2026-07-12): tell the
  // user the front camera and timer are on so they know to prop the phone and
  // step back into full-body framing. Reflects the live facing/timer state, so
  // it updates if they flip the camera or change the timer, and hides once they
  // choose the rear camera (they have then opted into a helper/mirror setup).
  const selfieAdvice = facing === 'front'
    ? (timerSeconds > 0
      ? `Front camera and a ${timerSeconds}-second timer are on, so you can prop your phone, step back into frame, and let it count you in.`
      : 'Front camera is on. Prop your phone and step back so your whole body fits the frame.')
    : null;
  // Level colouring: "aligned" when within ~1.5 deg of level. The tilt itself
  // is live sensor data, not a transition; Reduce Motion flattens the visual so
  // nothing rotates on screen.
  const level = tilt != null && Math.abs(tilt) <= 1.5;
  const levelTransform = reduceMotion || tilt == null ? [] : [{ rotate: `${-tilt}deg` }];

  if (pendingCaptureUri) {
    return (
      <View style={styles.root}>
        <Image
          source={{ uri: pendingCaptureUri }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          transition={reduceMotion ? 0 : motion.state}
          accessibilityIgnoresInvertColors
          accessibilityLabel="Photo preview"
        />
        <View style={[styles.previewTopBar, live.previewTopBar, { paddingTop: Math.max(spacing.lg, (Number(insets?.top) || 0) + spacing.sm) }]}>
          <View style={[styles.previewCopy, live.previewCopy]}>
            <Text style={[styles.modeChip, live.modeChip]}>Photo preview</Text>
            <Text style={[styles.title, live.title]}>Check this photo</Text>
            <Text style={[styles.subtitle, live.subtitle]}>
              Use it if your whole body is visible, the photo is sharp, and the camera looks upright.
            </Text>
          </View>
        </View>
        <View style={[styles.previewActions, live.previewActions, { paddingBottom: Math.max(spacing.xl, safeBottomInset + spacing.md) }]}>
          <Pressable
            style={[styles.previewButton, styles.previewSecondary, live.previewSecondary]}
            onPress={retakeCapturedPhoto}
            disabled={savingCapture}
            accessibilityRole="button"
            accessibilityLabel="Retake photo"
            accessibilityState={{ disabled: savingCapture }}
          >
            <Text style={[styles.previewSecondaryText, live.previewSecondaryText]}>Retake</Text>
          </Pressable>
          <Pressable
            style={[styles.previewButton, styles.previewPrimary, live.previewPrimary]}
            onPress={confirmCapturedPhoto}
            disabled={savingCapture}
            accessibilityRole="button"
            accessibilityLabel="Use photo"
            accessibilityState={{ disabled: savingCapture }}
          >
            <Text style={[styles.previewPrimaryText, live.previewPrimaryText]}>{savingCapture ? 'Saving' : 'Use photo'}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, live.root]}>
      {/* Founder root cause (2026-07-13 night, "why is it cropped that super
          thin?"): expo-camera crops every STILL to the PREVIEW's aspect
          (CameraPhotoCapture.swift AVMakeRect against previewSize). With a
          full-screen preview that meant a 19.5:9 sliver of the 4:3 sensor --
          about 40% of the frame thrown away, quality and framing with it.
          The preview now IS the sensor's 3:4 shape, centred: nothing is
          cropped, and what the user frames is exactly what is saved and
          scored, identically on both platforms. */}
      <View style={styles.previewFrame} pointerEvents="box-none">
      <CameraView
        ref={cameraRef}
        style={styles.preview}
        facing={facing}
        // Founder defect (2026-07-13, "it flips photos the wrong way"): the
        // front-camera live preview is mirrored (like a mirror) but the
        // captured file was not, so the save looked left-right flipped
        // against what the user framed and approved. mirror on front facing
        // makes the saved output match the preview — what you saw is what is
        // saved and scored (the score's ratio signals are mirror-invariant).
        // Matches the iOS Camera app's default behaviour.
        mirror={facing === 'front'}
        // Founder cross-device root cause (2026-07-13, telemetry-verified):
        // expo-camera's iOS DEFAULT pictureSize is "High", which is Apple's
        // 1080p VIDEO session preset -- stills were captured through the
        // video pipeline: cropped field of view, video-grade noise, soft
        // detail. The segmentation mask fragmented (26-30 components vs
        // Android's 5-9) and measurements distorted, scoring the same body
        // 68 vs 91 in identical conditions. "Photo" selects the full-sensor
        // photo pipeline. iOS-only: Android expects a resolution string from
        // its own available-sizes list, not this preset name.
        pictureSize={Platform.OS === 'ios' ? 'Photo' : undefined}
        accessibilityLabel={hasReference
          ? 'Camera preview aligned against your saved photo'
          : 'Camera preview'}
      >
        {/* Ghost overlay of the previous same-pose photo. */}
        {hasReference ? (
          <Image
            source={{ uri: referencePhoto.uri }}
            style={[StyleSheet.absoluteFill, { opacity: clampOpacity(opacity) }]}
            contentFit="cover"
            transition={reduceMotion ? 0 : motion.state}
            accessibilityIgnoresInvertColors
            accessible={false}
          />
        ) : null}

        {/* Rule-of-thirds framing grid. */}
        {showGrid ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
            <View style={[styles.gridV, live.gridV, { left: '33.33%' }]} />
            <View style={[styles.gridV, live.gridV, { left: '66.66%' }]} />
            <View style={[styles.gridH, live.gridH, { top: '33.33%' }]} />
            <View style={[styles.gridH, live.gridH, { top: '66.66%' }]} />
          </View>
        ) : null}

        {/* Horizon level (only when a sensor is present). */}
        {tilt != null ? (
          <View style={styles.levelWrap} pointerEvents="none" accessible={false}>
            <View
              style={[
                styles.levelLine,
                { transform: levelTransform, backgroundColor: level ? t.colors.success : withAlpha(t.colors.textPrimary, 0.7) },
              ]}
            />
          </View>
        ) : null}

        {countdown != null ? (
          <View style={[styles.countdownWrap, compactOverlay && styles.countdownWrapCompact]} pointerEvents="none" accessible={false}>
            <Text style={[styles.countdownText, live.countdownText]}>{countdown}</Text>
            {!compactOverlay ? <Text style={[styles.countdownHint, live.countdownHint]}>Step into the frame</Text> : null}
          </View>
        ) : null}
      </CameraView>
      </View>

      {/* Top bar: framing copy + close. */}
      <View style={[styles.topBar, compactOverlay && styles.topBarCompact, topInsetStyle]} pointerEvents="box-none">
        <View style={styles.topColumn} pointerEvents="box-none">
          <View style={[styles.topCopy, live.topCopy, compactOverlay && styles.topCopyCompact]} pointerEvents="none">
            <Text style={[styles.modeChip, live.modeChip]}>{modeLabel}</Text>
            <Text style={[styles.title, live.title]} numberOfLines={1}>
              {title || guidance.title}
            </Text>
            <Text style={[styles.subtitle, live.subtitle, compactOverlay && styles.subtitleCompact]} numberOfLines={compactOverlay ? 1 : 2}>
              {captureInstruction}
            </Text>
          </View>
          {/* F-099 (owner answer 11 Dec 2026): what was just saved, said inline in the camera in place of the old
              "Front saved" and "Back saved" alerts, with the one choice the step can need (finish without the side). */}
          {banner?.text ? (
            <View style={[styles.topCopy, live.topCopy, styles.savedBanner]} testID="capture-saved-banner">
              <Text style={[styles.subtitle, live.subtitle]} accessibilityLiveRegion="polite">{banner.text}</Text>
              {banner.actionLabel && banner.onAction ? (
                <Pressable
                  onPress={banner.onAction}
                  hitSlop={hitSlop}
                  accessibilityRole="button"
                  accessibilityLabel={banner.actionLabel}
                  style={[styles.savedBannerAction, styles.doorRow]}
                  testID="capture-saved-banner-action"
                >
                  <Text style={[styles.title, live.title]}>{banner.actionLabel}</Text>
                  <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textPrimary} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        <Pressable
          style={[styles.iconBtn, live.iconBtn]}
          onPress={() => onClose?.()}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
        >
          <Ionicons name="close" size={iconSize.lg} color={t.colors.textPrimary} />
        </Pressable>
      </View>

      {/* Controls: opacity, grid toggle, flip, capture. */}
      <View style={[styles.controls, compactOverlay && styles.controlsCompact, controlsInsetStyle]} pointerEvents="box-none">
        {hasReference ? (
          <View style={[styles.overlayControls, compactOverlay && styles.overlayControlsCompact]}>
            <OpacitySlider value={opacity} onChange={setOpacity} />
            {!compactOverlay ? (
            <View style={styles.opacityPresetRow} accessibilityLabel="Overlay strength presets">
              {OPACITY_PRESETS.map((preset) => {
                const active = Math.abs(clampOpacity(opacity) - preset.value) < 0.025;
                return (
                  <Pressable
                    key={preset.key}
                    style={[styles.opacityPreset, live.opacityPreset, active && [styles.opacityPresetActive, live.opacityPresetActive]]}
                    onPress={() => setOpacity(preset.value)}
                    hitSlop={hitSlop}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${preset.label} overlay strength`}
                    accessibilityHint="Changes how strongly the previous photo appears over the camera preview"
                  >
                    <Text style={[styles.opacityPresetText, live.opacityPresetText, active && [styles.opacityPresetTextActive, live.opacityPresetTextActive]]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            ) : null}
          </View>
        ) : null}

        {selfieAdvice ? (
          <Text style={[styles.selfieAdvice, live.selfieAdvice]} accessibilityLiveRegion="polite">
            {selfieAdvice}
          </Text>
        ) : null}

        <View style={[styles.timerRow, live.timerRow]}>
          {[0, 5, 10].map((seconds) => (
            <Pressable
              key={seconds}
              style={[styles.timerChip, timerSeconds === seconds && [styles.timerChipActive, live.timerChipActive]]}
              onPress={() => chooseTimer(seconds)}
              hitSlop={hitSlop}
              accessibilityRole="button"
              accessibilityState={{ selected: timerSeconds === seconds }}
              accessibilityLabel={seconds === 0 ? 'Timer off' : `${seconds} second timer`}
              accessibilityHint="Sets a delay before the photo is taken"
            >
              <Text style={[styles.timerChipText, live.timerChipText, timerSeconds === seconds && [styles.timerChipTextActive, live.timerChipTextActive]]}>
                {seconds === 0 ? 'Off' : `${seconds}s`}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.controlRow} pointerEvents="box-none">
          <Pressable
            style={[styles.pillBtn, live.pillBtn]}
            onPress={() => setShowGrid((g) => !g)}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityState={{ selected: showGrid }}
            accessibilityLabel={showGrid ? 'Hide framing grid' : 'Show framing grid'}
            accessibilityHint="Turns the camera framing grid on or off"
          >
            <Ionicons name="grid-outline" size={iconSize.md} color={showGrid ? t.colors.primary : t.colors.textSecondary} />
          </Pressable>

          <Pressable
            style={[styles.captureBtn, live.captureBtn]}
            onPress={startCapture}
            disabled={capturing || countdown != null}
            accessibilityRole="button"
            accessibilityLabel={timerSeconds > 0 ? `Start ${timerSeconds} second timer` : 'Take photo'}
            accessibilityHint="Saves a private progress photo on this device"
            accessibilityState={{ disabled: capturing || countdown != null }}
          >
            <View style={[styles.captureInner, live.captureInner]} />
          </Pressable>

          <Pressable
            style={[styles.pillBtn, live.pillBtn]}
            onPress={flipCamera}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel="Flip camera"
            accessibilityHint="Switches between the front and rear camera"
          >
            <Ionicons name="camera-reverse-outline" size={iconSize.md} color={t.colors.textSecondary} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.camera,
  },
  // The preview box IS the sensor's portrait 3:4 shape, centred with black
  // bars: stills are cropped to the preview's aspect, so a full-screen
  // preview silently threw away ~40% of every frame (founder root cause,
  // 2026-07-13 night). WYSIWYG: framed = saved = scored, both platforms.
  previewFrame: {
    flex: 1,
    justifyContent: 'center',
  },
  preview: {
    width: '100%',
    aspectRatio: 3 / 4,
  },

  // Grid lines (rule of thirds).
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: withAlpha(colors.textPrimary, 0.35),
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: withAlpha(colors.textPrimary, 0.35),
  },

  // Horizon level.
  levelWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelLine: {
    width: 80,
    height: 2,
    borderRadius: radius.hair,
  },
  countdownWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '38%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  countdownWrapCompact: {
    top: '44%',
  },
  countdownText: {
    ...type.display,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  countdownHint: {
    ...type.bodySm,
    color: withAlpha(colors.textPrimary, 0.9),
    backgroundColor: withAlpha(colors.background, 0.5),
    borderRadius: radius.full,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },

  // Top bar.
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.lg,
    paddingTop: spacing.xxl,
    gap: spacing.md,
    zIndex: 4,
  },
  topBarCompact: {
    padding: spacing.md,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  topCopy: {
    flex: 1,
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: withAlpha(colors.background, 0.62),
    borderWidth: 1,
    borderColor: withAlpha(colors.textPrimary, 0.16),
  },
  topColumn: { flex: 1, gap: spacing.sm },
  savedBanner: { flex: 0 },
  savedBannerAction: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  topCopyCompact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  title: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  modeChip: {
    ...type.label,
    color: withAlpha(colors.textPrimary, 0.82),
  },
  subtitle: {
    ...type.bodySm,
    color: withAlpha(colors.textPrimary, 0.85),
    lineHeight: 20,
  },
  subtitleCompact: {
    ...type.caption,
    lineHeight: 17,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(colors.background, 0.5),
  },
  // Bottom controls.
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    zIndex: 3,
  },
  controlsCompact: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  overlayControls: {
    gap: spacing.sm,
  },
  overlayControlsCompact: {
    gap: spacing.xs,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  sliderTrack: {
    flex: 1,
    height: 28,
    justifyContent: 'center',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: radius.hair,
    backgroundColor: withAlpha(colors.primary, 0.9),
  },
  sliderThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: radius.full,
    backgroundColor: colors.textPrimary,
  },
  sliderPct: {
    ...type.caption,
    color: withAlpha(colors.textPrimary, 0.85),
    width: 36,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  opacityPresetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  opacityPreset: {
    minHeight: 36,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: withAlpha(colors.background, 0.46),
    borderWidth: 1,
    borderColor: withAlpha(colors.textPrimary, 0.16),
  },
  opacityPresetActive: {
    backgroundColor: colors.primaryFill,
    borderColor: colors.primary,
  },
  opacityPresetText: {
    ...type.label,
    color: withAlpha(colors.textPrimary, 0.86),
  },
  opacityPresetTextActive: {
    color: colors.onPrimary,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  selfieAdvice: {
    ...type.caption,
    color: withAlpha(colors.textPrimary, 0.92),
    textAlign: 'center',
    alignSelf: 'center',
    maxWidth: 360,
    backgroundColor: withAlpha(colors.background, 0.55),
    borderRadius: radius.md,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    lineHeight: 18,
  },
  timerRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: withAlpha(colors.background, 0.5),
  },
  timerChip: {
    minWidth: 48,
    minHeight: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  timerChipActive: {
    backgroundColor: colors.primaryFill,
  },
  timerChipText: {
    ...type.label,
    color: colors.textSecondary,
  },
  timerChipTextActive: {
    color: colors.onPrimary,
  },
  pillBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: withAlpha(colors.background, 0.5),
  },
  captureBtn: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.textPrimary,
    backgroundColor: withAlpha(colors.textPrimary, 0.15),
  },
  captureInner: {
    width: 54,
    height: 54,
    borderRadius: radius.full,
    backgroundColor: colors.textPrimary,
  },
  previewTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: withAlpha(colors.camera, 0.36),
  },
  previewCopy: {
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: withAlpha(colors.background, 0.72),
    borderWidth: 1,
    borderColor: withAlpha(colors.textPrimary, 0.16),
  },
  previewActions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: withAlpha(colors.camera, 0.48),
  },
  previewButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  previewPrimary: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewSecondary: {
    backgroundColor: withAlpha(colors.background, 0.72),
    borderWidth: 1,
    borderColor: withAlpha(colors.textPrimary, 0.16),
  },
  previewPrimaryText: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  previewSecondaryText: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },

  // Fallback + loading surfaces.
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  fallbackTitle: {
    ...type.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  fallbackBody: {
    ...type.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fallbackBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fallbackBtnLabel: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  // Lane T (2026-12-20): a word that goes somewhere carries its forward chevron.
  doorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  fallbackClose: {
    marginTop: spacing.xs,
    padding: spacing.sm,
  },
  fallbackCloseLabel: {
    ...type.body,
    color: colors.textSecondary,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
});

// CP-10 theming tail (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. controls/controlsCompact/
// overlayControls/overlayControlsCompact/sliderRow/sliderTrack/topBar/
// topBarCompact/topCopyCompact/subtitleCompact/countdownWrap/
// countdownWrapCompact/opacityPresetRow/controlRow/timerChip/fallbackClose
// have no colour tokens.
function buildLiveStyles(t) {
  return {
    root: { backgroundColor: t.colors.camera },
    gridV: { backgroundColor: withAlpha(t.colors.textPrimary, 0.35) },
    gridH: { backgroundColor: withAlpha(t.colors.textPrimary, 0.35) },
    countdownText: { color: t.colors.textPrimary },
    countdownHint: { color: withAlpha(t.colors.textPrimary, 0.9), backgroundColor: withAlpha(t.colors.background, 0.5) },
    topCopy: { backgroundColor: withAlpha(t.colors.background, 0.62), borderColor: withAlpha(t.colors.textPrimary, 0.16) },
    title: { color: t.colors.textPrimary },
    modeChip: { color: withAlpha(t.colors.textPrimary, 0.82) },
    subtitle: { color: withAlpha(t.colors.textPrimary, 0.85) },
    iconBtn: { backgroundColor: withAlpha(t.colors.background, 0.5) },
    sliderFill: { backgroundColor: withAlpha(t.colors.primary, 0.9) },
    sliderThumb: { backgroundColor: t.colors.textPrimary },
    sliderPct: { color: withAlpha(t.colors.textPrimary, 0.85) },
    opacityPreset: { backgroundColor: withAlpha(t.colors.background, 0.46), borderColor: withAlpha(t.colors.textPrimary, 0.16) },
    opacityPresetActive: { backgroundColor: t.colors.primaryFill, borderColor: t.colors.primary },
    opacityPresetText: { color: withAlpha(t.colors.textPrimary, 0.86) },
    opacityPresetTextActive: { color: t.colors.onPrimary },
    selfieAdvice: { color: withAlpha(t.colors.textPrimary, 0.92), backgroundColor: withAlpha(t.colors.background, 0.55) },
    timerRow: { backgroundColor: withAlpha(t.colors.background, 0.5) },
    timerChipActive: { backgroundColor: t.colors.primaryFill },
    timerChipText: { color: t.colors.textSecondary },
    timerChipTextActive: { color: t.colors.onPrimary },
    pillBtn: { backgroundColor: withAlpha(t.colors.background, 0.5) },
    captureBtn: { borderColor: t.colors.textPrimary, backgroundColor: withAlpha(t.colors.textPrimary, 0.15) },
    captureInner: { backgroundColor: t.colors.textPrimary },
    previewTopBar: { backgroundColor: withAlpha(t.colors.camera, 0.36) },
    previewCopy: { backgroundColor: withAlpha(t.colors.background, 0.72), borderColor: withAlpha(t.colors.textPrimary, 0.16) },
    previewActions: { backgroundColor: withAlpha(t.colors.camera, 0.48) },
    previewPrimary: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    previewSecondary: { backgroundColor: withAlpha(t.colors.background, 0.72), borderColor: withAlpha(t.colors.textPrimary, 0.16) },
    previewPrimaryText: { color: t.colors.textPrimary },
    previewSecondaryText: { color: t.colors.textPrimary },
    fallback: { backgroundColor: t.colors.background },
    fallbackTitle: { color: t.colors.textPrimary },
    fallbackBody: { color: t.colors.textSecondary },
    fallbackBtn: { backgroundColor: t.colors.surface2, borderColor: t.colors.border },
    fallbackBtnLabel: { color: t.colors.textPrimary },
    fallbackCloseLabel: { color: t.colors.textSecondary },
    loading: { backgroundColor: t.colors.background },
  };
}
