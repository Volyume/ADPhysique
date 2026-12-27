/**
 * ScanBarcodeScreen (Move #1.5 phase 2, vision-camera build).
 *
 * Live camera barcode scan -> waterfall lookup -> route to detail
 * sheet (hit) or ScanLabel with the barcode prefilled (miss). Uses
 * react-native-vision-camera,
 * the same library family MFP and Cronometer use. Better detection
 * quality + integrated torch + future-proofs the MLKit OCR path as
 * a frame processor.
 *
 * Behaviour:
 *   - Permission denied: shows a settings deep-link, nothing else
 *     fires.
 *   - First successful scan locks scanning, runs resolveBarcode,
 *     then navigates. The lock prevents a second scan from firing
 *     while the user is mid-navigation.
 *   - Re-arms on focus (so back-swipe from a hit/miss landing
 *     resumes scanning without an app restart).
 *   - Pauses the camera while the app is backgrounded or the screen
 *     is unfocused. Saves battery and avoids holding the camera
 *     resource captive when the user navigates away.
 *   - Aiming: the multi-lens camera where the phone has one, started a
 *     little zoomed in so it is held where it can focus; pinch zooms, a tap
 *     focuses. A code is read anywhere in view (no scan region), and a retail
 *     read whose check digit is wrong is ignored (lib/food/scanRead.js).
 *   - Torch toggle in the header (haptics.selection() on toggle, item 16
 *     / D26).
 *
 * Item 16 / D26 (2026-07-10, MLKit code-scanner): `codeScanner` above is
 * already vision-camera's built-in MLKit-backed detector, not a
 * placeholder. app.json's react-native-vision-camera plugin sets
 * `enableCodeScanner: true`, which (per
 * node_modules/react-native-vision-camera's expo-plugin/
 * withAndroidMLKitVisionModel.ts) sets the Android Gradle property
 * `VisionCamera_enableCodeScanner=true` and bundles the full Google
 * ML Kit barcode-scanning dependency; `useCodeScanner` below runs on
 * that native MLKit pipeline on Android (Apple's Vision framework on
 * iOS). There is no separate "dedicated frame processor" to add: a
 * custom vision-camera frame-processor plugin would be a strictly
 * slower, more battery-hungry duplicate of the native path already
 * wired here. Item 16's real (small) delta was the torch haptic above;
 * see ScanBarcodeScreen.test.js's "item 16 / D26" describe block for
 * what's pinned.
 *
 * D230 R15 and R18 (food level-up 2026-10-16): one title, "Scan barcode", on
 * every state of the screen (the permission and no-camera states used to be
 * titled "Scan"); the lookup failure is a full sentence; a failed permission
 * request logs its cause.
 *
 * Voice rules from CLAUDE.md: short sentences, no AI tells, no
 * encouragement.
 */
import { todayLocalKey } from '../lib/dayKey';
import { useState, useCallback, useRef, useEffect } from 'react';
import { trackNow } from '../lib/telemetry/growth';
import {
  View, StyleSheet, ActivityIndicator,
  Linking, AppState, Platform,
} from 'react-native';
import Type from '../components/Type';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera, useCameraDevice, useCodeScanner,
} from 'react-native-vision-camera';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { planReady as hapticScanSuccess, selection as hapticSelection } from '../lib/haptics';
import { radius, redesignTokens, fontScaleCaps } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import { usePageSide } from '../components/Page';
import useTheme from '../hooks/useTheme';
import { resolveBarcode } from '../lib/food/waterfall';
import {
  pickRead, canonicalBarcode, chooseScanDevice, startZoom, clampZoom,
} from '../lib/food/scanRead';
import { logError, logInfo } from '../lib/errorLog';
import { audit } from '../lib/observability';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import ModalHeader from '../components/ModalHeader';
import Button from '../components/Button';
import CameraActions from '../components/food/CameraActions';
import BottomSheet from '../components/BottomSheet';
import TextField from '../components/TextField';
import useAppStore from '../store/useAppStore';
import { LOOKUP_DISCLOSURE } from '../lib/food/lookupDisclosure';
import { useShallow } from 'zustand/react/shallow';

// L05-SB2 (2026-07-09 design audit): a barcode that's damaged or too
// curved for the camera to read still has a printed number underneath
// it. Digits-only, 8-14 long covers EAN-8/EAN-13/UPC-A/UPC-E/GS1-128
// without accepting obvious junk. Exported for the colocated test.
export function isValidManualBarcode(value) {
  return /^\d{8,14}$/.test(String(value ?? '').trim());
}

// Supported barcode types: the common supermarket formats. Code-128
// is included for some UK weighed-deli labels. QR / DataMatrix
// excluded: food products almost never use them and adding them
// slows the detector.
//
// Item 16 / D26 (2026-07-10) considered narrowing this to the strict
// retail set (ean-13/ean-8/upc-a/upc-e) since that's all the waterfall
// needs. Left unchanged deliberately: code-128 is a marketed, documented
// capability (marketing/FACT-BASE.md, marketing/parts/2-nutrition.md,
// CURRENT-STATE-DOSSIER.md all list "Code-128" support for weighed-deli
// labels), not an accidental leftover. Dropping it would be a silent
// feature removal against a founder-facing marketing claim -- flagged in
// the item 16 report instead of changed here.
const CODE_TYPES = ['ean-13', 'ean-8', 'upc-a', 'upc-e', 'code-128'];

// Lets the phone change lens by itself (close-up on the ultra-wide, far on the telephoto).
const LENS_FILTER = { physicalDevices: ['ultra-wide-angle-camera', 'wide-angle-camera', 'telephoto-camera'] };
// After a failed lookup the same code is still in view: wait before trying it again.
const RETRY_PAUSE_MS = 3000;
// Further than this and a touch is a drag, not a tap to focus.
const TAP_SLOP = 12;

const fingerGap = ([a, b]) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

// F2-4: set once the first scan on this device has been made (the full disclosure then folds to one line + Details).
export const DISCLOSURE_SEEN_KEY = '@volyume_scan_disclosure_seen';

export default function ScanBarcodeScreen({ navigation, route }) {
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const userId = user?.id;
  const toast = useToast();
  const t = useTheme();
  const side = usePageSide();

  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();

  const [permission, setPermission] = useState(Camera.getCameraPermissionStatus());
  const [resolving, setResolving] = useState(false);
  const [torch, setTorch] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [focused, setFocused] = useState(true);
  const scanLock = useRef(false);
  const scanEndedRef = useRef(false);
  const askedRef = useRef(false);
  const defaultDevice = useCameraDevice('back');
  const lensDevice = useCameraDevice('back', LENS_FILTER);
  // Any camera error drops back to the plain default camera, so the extras can never stop it opening.
  const [plainCamera, setPlainCamera] = useState(false);
  const device = plainCamera ? defaultDevice : chooseScanDevice(lensDevice, defaultDevice);
  const initialZoom = plainCamera ? undefined : startZoom(device);
  const [pinchZoom, setPinchZoom] = useState(null);
  const zoom = initialZoom === undefined ? undefined : clampZoom(pinchZoom ?? initialZoom, device);
  const cameraRef = useRef(null);
  const touchRef = useRef(null);
  const failedRef = useRef({ value: null, at: 0 });

  const onCameraError = useCallback((e) => {
    logError('ScanBarcode.camera', e);
    setPlainCamera(true);
  }, []);

  // Pinch is handled here because the native gesture restarts from 1x, which jumps away from the starting zoom.
  const onTouchStart = useCallback((e) => {
    const { locationX, locationY, pageX, pageY } = e.nativeEvent;
    touchRef.current = { x: locationX, y: locationY, pageX, pageY, pinch: null, moved: false };
  }, []);

  const onTouchMove = useCallback((e) => {
    const touch = touchRef.current;
    if (!touch) return;
    const { touches = [], pageX, pageY } = e.nativeEvent;
    if (touches.length >= 2) {
      touch.moved = true;
      const gap = fingerGap(touches);
      if (!touch.pinch) touch.pinch = { gap, zoom };
      else if (zoom !== undefined && touch.pinch.gap > 0) setPinchZoom(clampZoom(touch.pinch.zoom * (gap / touch.pinch.gap), device));
    } else {
      touch.pinch = null;
      if (Math.hypot(pageX - touch.pageX, pageY - touch.pageY) > TAP_SLOP) touch.moved = true;
    }
  }, [zoom, device]);

  const focusAt = useCallback(async (point) => {
    try {
      await cameraRef.current?.focus(point);
    } catch (e) {
      // A newer tap cancelling the one before is normal, not a fault.
      if (e?.code !== 'capture/focus-canceled') logError('ScanBarcode.focus', e);
    }
  }, []);

  const onTouchEnd = useCallback(() => {
    const touch = touchRef.current;
    touchRef.current = null;
    if (!touch || touch.moved || !device?.supportsFocus) return;
    focusAt({ x: touch.x, y: touch.y });
  }, [device, focusAt]);

  // Growth telemetry: one food_scan_result per scan attempt. Never blocks the scan.
  const emitScan = useCallback((outcome) => {
    try {
      scanEndedRef.current = true;
      trackNow('food_scan_result', { method: 'barcode', outcome });
    } catch (_) { /* telemetry never blocks the scan */ }
  }, []);

  // Closing the scanner before any result is a cancelled scan.
  const closeScan = useCallback(() => {
    if (!scanEndedRef.current) emitScan('cancelled');
    navigation.goBack();
  }, [navigation, emitScan]);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    scanEndedRef.current = false;
    scanLock.current = false;
    setResolving(false);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      setAppActive(s === 'active');
      // Back from Settings with the camera now allowed: start without leaving the screen.
      if (s === 'active') setPermission(Camera.getCameraPermissionStatus());
    });
    return () => sub.remove();
  }, []);

  const requestPermission = useCallback(async () => {
    const next = await Camera.requestCameraPermission();
    setPermission(next);
  }, []);

  // L05-SB1 (2026-07-09 design audit): matches ScanLabelScreen's escape hatch
  // so declining the camera permission (or having no camera device) never
  // traps the user — they can still add the food by hand.
  const gotoManual = useCallback(() => {
    navigation.replace('AddCustomFood', { mealSlot, entryDate, from: 'scan_manual' });
  }, [navigation, mealSlot, entryDate]);

  // F2 (discoverability audit 2026-08-10): the label scanner (ScanLabel,
  // RootNavigator.js:395) was previously reachable only after a barcode
  // lookup miss. A food with no barcode at all (loose, bakery, imported,
  // own-label) had no route there at all, even though ProGate.js:32 sells
  // label scanning as a named Pro benefit. This quiet link, beside the
  // existing manual-entry one, gives it a direct route.
  const gotoLabelScan = useCallback(() => {
    navigation.replace('ScanLabel', { mealSlot, entryDate });
  }, [navigation, mealSlot, entryDate]);

  // First arrival: attempt the native OS permission dialog. We fire for
  // ANY non-granted status, not just 'not-determined', because on
  // Android a prior 'denied' is still re-askable, and some OS /
  // vision-camera versions report a never-asked permission as 'denied'
  // rather than 'not-determined' (Android 16 does this). Gating only on
  // 'not-determined' meant those users were dumped straight to the
  // Settings screen with no prompt. requestCameraPermission shows the
  // dialog when the OS still allows it, and is a harmless no-op (returns
  // the same status, no dialog) once the permission is permanently
  // denied, at which point the Settings fallback below takes over.
  // Guarded by a ref so it runs at most once per mount.
  useEffect(() => {
    if (permission !== 'granted' && !askedRef.current) {
      askedRef.current = true;
      requestPermission().catch((e) => {
        logError('ScanBarcode.requestPermission', e);
      });
    }
  }, [permission, requestPermission]);

  // Usability round one (F2-4, N-008, 2026-12-20): the full lookup disclosure (F-258) is on the camera until the first
  // scan on this device has happened; after that the camera carries one line and a "Details" control that opens the full
  // text in a sheet (the same sentence, word for word). `disclosureSeen` is null until the stored flag has been read; a
  // failed read counts as not seen, so the full text is the fallback. The manual-entry sheet keeps the full text always.
  const [disclosureSeen, setDisclosureSeen] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DISCLOSURE_SEEN_KEY)
      .then((v) => { if (active) setDisclosureSeen(v === 'true'); })
      .catch((e) => { logError('ScanBarcode.disclosureSeen', e); if (active) setDisclosureSeen(false); });
    return () => { active = false; };
  }, []);
  const markDisclosureSeen = useCallback(() => {
    AsyncStorage.setItem(DISCLOSURE_SEEN_KEY, 'true').catch((e) => { logError('ScanBarcode.disclosureSeenWrite', e); });
  }, []);

  // Shared lookup + routing path for a resolved barcode value, whichever
  // way it arrived (camera detection or the L05-SB2 manual-entry sheet).
  // Both callers must go through resolveBarcode exactly once, so a typed
  // EAN gets the same waterfall, hit/miss routing and error handling as a
  // camera read.
  const lookupAndRoute = useCallback(async (value, codeType) => {
    scanLock.current = true;
    setResolving(true);
    markDisclosureSeen(); // the first scan has now shown the full disclosure
    audit('food.barcode.scan', { codeType: codeType ?? 'manual' });
    logInfo('ScanBarcode.detect', `data=${value} type=${codeType ?? 'manual'}`);
    // Single success note (planReady's signature, reused so the vocabulary's
    // reduce-motion gate covers the scan lock-on).
    hapticScanSuccess();
    try {
      const food = await resolveBarcode(value, userId);
      if (food) {
        audit('food.barcode.resolved', { source: food.source ?? 'unknown' });
        logInfo('ScanBarcode.hit', `data=${value} food_ref=${food.food_ref}`);
        emitScan('found');
        navigation.replace('FoodSearch', {
          mealSlot, entryDate, scannedFood: food,
        });
      } else {
        logInfo('ScanBarcode.miss', `data=${value}`);
        emitScan('not_found');
        navigation.replace('ScanLabel', {
          mealSlot, entryDate, prefillBarcode: value,
        });
      }
    } catch (e) {
      logError('ScanBarcode.resolveThrew', e, { data: value, message: e?.message });
      emitScan('error');
      // ST-2: a thrown lookup means the waterfall couldn't answer at all
      // (a genuine "not found" already resolves to `food === null` above
      // and routes to ScanLabel with the barcode prefilled, no exception
      // involved). Tell the user this is a reachability problem, not a
      // miss, and distinguish "you're offline" from a live-but-failing
      // lookup so re-scanning into the void doesn't look like doing
      // nothing. Mirrors ScanLabelScreen's NetInfo check.
      let offline = false;
      try {
        const state = await NetInfo.fetch();
        offline = state?.isConnected === false || state?.isInternetReachable === false;
      } catch (_) {
        // Connectivity check itself failed: fall back to the generic
        // reachability message rather than guessing offline.
      }
      toast.show(
        offline
          ? "You're offline. Check your connection and try again."
          : 'The food library could not be reached. Try again in a moment.',
        {
          variant: 'error',
          duration: 8000,
          // The way on without a connection; the code is kept so the food is found next time.
          action: {
            label: 'Type it in',
            onPress: () => {
              // The message can outlive the scanner.
              if (navigation.isFocused?.() === false) return;
              navigation.replace('AddCustomFood', { mealSlot, entryDate, prefillBarcode: value, from: 'scan_manual' });
            },
          },
        }
      );
      failedRef.current = { value, at: Date.now() };
      scanLock.current = false;
      setResolving(false);
    }
  }, [navigation, userId, mealSlot, entryDate, toast, emitScan, markDisclosureSeen]);

  const onCodeScanned = useCallback((codes) => {
    if (scanLock.current) return;
    const read = pickRead(codes);
    if (!read) return;
    const value = canonicalBarcode(read.value, read.type);
    const failed = failedRef.current;
    if (value === failed.value && Date.now() - failed.at < RETRY_PAUSE_MS) return;
    lookupAndRoute(value, read.type ?? 'unknown');
  }, [lookupAndRoute]);

  const codeScanner = useCodeScanner({
    codeTypes: CODE_TYPES,
    onCodeScanned,
  });

  // L05-SB2: inline "enter barcode number" affordance for a barcode the
  // camera can't read (damaged, curved, poor lighting). Opens a small
  // numeric sheet whose submit feeds lookupAndRoute exactly as a camera
  // detection would.
  const [manualOpen, setManualOpen] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const [manualError, setManualError] = useState('');

  const openManual = useCallback(() => {
    setManualValue('');
    setManualError('');
    setManualOpen(true);
  }, []);

  const closeManual = useCallback(() => {
    setManualOpen(false);
  }, []);

  const onManualChange = useCallback((text) => {
    setManualValue(text.replace(/[^0-9]/g, ''));
    setManualError('');
  }, []);

  const submitManual = useCallback(() => {
    if (scanLock.current) return;
    if (!isValidManualBarcode(manualValue)) {
      setManualError('Enter the number under the barcode, 8 to 14 digits.');
      return;
    }
    setManualOpen(false);
    lookupAndRoute(canonicalBarcode(manualValue), 'manual');
  }, [manualValue, lookupAndRoute]);

  if (permission === 'not-determined') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]}>
        <View style={styles.center}>
          <ActivityIndicator color={t.colors.textMuted} />
        </View>
      </SafeAreaView>
    );
  }

  if (permission !== 'granted') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
        <ModalHeader title="Scan barcode" onClose={closeScan} />
        <View style={[styles.permissionWrap, { paddingHorizontal: side }]}>
          <Icon name="camera" role="feature" color={t.colors.textMuted} />
          <Type role="section" style={styles.permissionTitle}>Camera access needed</Type>
          <Type role="body" tone="muted" style={styles.permissionBody}>
            Volyume uses the camera to scan barcodes. Turn it on in Settings.
          </Type>
          {/* One main action: Settings once the camera has been refused, the request before that. */}
          <Button
            title={permission === 'denied' ? 'Open Settings' : 'Allow camera'}
            onPress={permission === 'denied' ? () => Linking.openSettings() : requestPermission}
            accessibilityLabel={permission === 'denied' ? 'Open Settings' : 'Allow camera'}
          />
          <Button title="Type it in instead" variant="secondary" onPress={gotoManual} accessibilityLabel="Type it in instead" />
        </View>
      </SafeAreaView>
    );
  }

  if (!device) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
        <ModalHeader title="Scan barcode" onClose={closeScan} />
        <View style={[styles.permissionWrap, { paddingHorizontal: side }]}>
          <Icon name="alert-circle-outline" role="feature" color={t.colors.textMuted} />
          <Type role="section" style={styles.permissionTitle}>No camera available</Type>
          <Button title="Type it in instead" variant="secondary" onPress={gotoManual} accessibilityLabel="Type it in instead" />
        </View>
      </SafeAreaView>
    );
  }

  // Stays live while looking up, so a failed lookup can scan again at once (scanLock blocks a second read).
  const isActive = focused && appActive && !manualOpen && !detailsOpen;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <ModalHeader title="Scan barcode" onClose={closeScan} />

      <View style={[styles.cameraWrap, { backgroundColor: t.colors.camera, marginHorizontal: side }]}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFillObject}
          device={device}
          isActive={isActive}
          codeScanner={codeScanner}
          torch={torch && device.hasTorch !== false ? 'on' : 'off'}
          onError={onCameraError}
          // Where the zoom range is unknown, the native pinch stays as it was.
          {...(zoom === undefined ? { enableZoomGesture: true } : { zoom })}
          // iOS only: on Android this is a photo "night mode" extension that does nothing for reading codes.
          {...(!plainCamera && Platform.OS === 'ios' && device.supportsLowLightBoost ? { lowLightBoost: true } : null)}
        />
        <View
          testID="scan-touch"
          // Out of the way when the native pinch is in charge, or it would swallow the fingers.
          pointerEvents={zoom === undefined ? 'none' : 'auto'}
          style={StyleSheet.absoluteFillObject}
          onStartShouldSetResponder={() => true}
          onResponderGrant={onTouchStart}
          onResponderMove={onTouchMove}
          onResponderRelease={onTouchEnd}
        />
        <View style={styles.torchWrap} pointerEvents="box-none">
          <Press
            label={torch ? 'Torch on' : 'Torch off'}
            onPress={() => { hapticSelection(); setTorch(v => !v); }}
            accessibilityState={{ selected: torch }}
            style={styles.glyph}
          >
            <Icon
              name={torch ? 'flashlight' : 'flashlight-outline'}
              role="control"
              color={t.colors.onCamera}
            />
          </Press>
        </View>
        {/* The camera layer is one column so nothing can sit on another at any text size: the reticle and its hint
            take the room above, the disclosure, the toast and the two links stack below in the flow; the top
            inset keeps the reticle clear of the torch. */}
        <View style={styles.camContent} pointerEvents="box-none">
          <View style={styles.reticleArea} pointerEvents="none">
            {/* Read: the frame fills and ticks, so the person knows to stop aiming. */}
            <View style={[styles.reticle, { borderColor: t.colors.onCamera }, resolving ? [styles.reticleRead, { backgroundColor: t.colors.scrim }] : null]}>
              {resolving ? <Icon name="checkmark" role="feature" color={t.colors.onCamera} /> : null}
            </View>
            <View style={[styles.scrimPill, { backgroundColor: t.colors.scrim }]}>
              <Type role="body" tone="onCamera" maxFontSizeMultiplier={fontScaleCaps.chrome}>
                {resolving ? 'Looking it up' : 'Point at a barcode'}
              </Type>
            </View>
          </View>
          <View style={styles.camBottom} pointerEvents="box-none">
            {/* LOC-1024 (F-258): said where the number leaves the phone, the same sentence as the search screen. */}
            {disclosureSeen === false ? (
              <View style={[styles.scrimPill, { backgroundColor: t.colors.scrim }]} pointerEvents="none">
                <Type role="detail" tone="onCamera" testID="scan-lookup-disclosure" maxFontSizeMultiplier={fontScaleCaps.chrome}>{LOOKUP_DISCLOSURE}</Type>
              </View>
            ) : null}
            {disclosureSeen === true ? (
              <View style={[styles.scrimPill, styles.disclosureLine, { backgroundColor: t.colors.scrim }]} pointerEvents="box-none">
                <Type role="detail" tone="onCamera" testID="scan-lookup-line" maxFontSizeMultiplier={fontScaleCaps.chrome}>Looks up open food databases.</Type>
                <Button
                  title="Details"
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  trailingIcon="chevron-forward"
                  onPress={() => { hapticSelection(); setDetailsOpen(true); }}
                  accessibilityLabel="Details: where a barcode lookup goes"
                  testID="scan-lookup-details"
                />
              </View>
            ) : null}
            {/* The links stay laid out while a code is looked up (hidden and inert), so the column below the reticle keeps
                its height and the frame holds one position in every state. */}
            <View
              style={[styles.camLinks, resolving ? styles.camLinksHidden : null]}
              pointerEvents={resolving ? 'none' : 'box-none'}
              accessibilityElementsHidden={resolving}
              importantForAccessibility={resolving ? 'no-hide-descendants' : 'auto'}
            >
              <>
              {/* LOC-1016 (L1): a toast sits in the flow of this bottom column, directly above the two links. */}
              <ToastSlot inline navigation={navigation} />
              {/* Design round 2 (2026-12-19, R1): two equal secondary buttons, the same component as the label scanner's. */}
              <CameraActions
                actions={[
                  { key: 'manual', title: 'Enter number', accessibilityLabel: 'Enter barcode number', onPress: openManual },
                  { key: 'label', title: 'Scan the label', accessibilityLabel: 'No barcode? Scan the label', onPress: gotoLabelScan },
                ]}
              />
              </>
            </View>
          </View>
        </View>
        {resolving ? (
          <View style={[styles.resolvingBadge, { backgroundColor: t.colors.scrim }]}>
            <ActivityIndicator size="small" color={t.colors.onCamera} />
          </View>
        ) : null}
      </View>

      <BottomSheet
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        accessibilityLabel="Where a barcode lookup goes"
      >
        <Type role="sheetTitle" accessibilityRole="header">Where a lookup goes</Type>
        <Type role="detail" tone="muted" testID="scan-lookup-disclosure-full">{LOOKUP_DISCLOSURE}</Type>
        <Button title="Done" variant="secondary" onPress={() => setDetailsOpen(false)} accessibilityLabel="Close details" />
      </BottomSheet>

      <BottomSheet
        visible={manualOpen}
        onClose={closeManual}
        keyboardAvoiding
        accessibilityLabel="Enter barcode number"
      >
        <Type role="sheetTitle" accessibilityRole="header">Enter barcode number</Type>
        <Type role="sub" tone="muted">
          Type the number printed under the barcode, 8 to 14 digits.
        </Type>
        <Type role="detail" tone="muted">{LOOKUP_DISCLOSURE}</Type>
        <TextField
          label="Barcode number"
          value={manualValue}
          onChangeText={onManualChange}
          placeholder="e.g. 5000159461122"
          keyboardType="number-pad"
          maxLength={14}
          autoFocus
          accessibilityLabel="Barcode number"
          error={manualError || undefined}
        />
        {/* sweep-allow competing-primary: the manual-entry sheet is its own surface over the camera; the permission button is on a different branch of this screen and is never shown with it */}
        <Button
          title="Look up"
          onPress={submitManual}
          disabled={manualValue.length === 0}
          disabledReason="Type the number to look it up."
          accessibilityLabel="Look up barcode number"
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The camera sits in a rounded panel on the page edge, as the approved frame draws it.
  cameraWrap: {
    flex: 1, borderRadius: redesignTokens.round.panel, overflow: 'hidden',
    marginTop: redesignTokens.space.xs, marginBottom: redesignTokens.space.lg,
  },
  camContent: { flex: 1 },
  // Clear of the torch (48 dp) above and below, so the reticle never sits on it.
  reticleArea: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', paddingTop: touchTarget.minimum, gap: redesignTokens.space.md },
  camBottom: { alignItems: 'center', gap: redesignTokens.space.xs, paddingHorizontal: redesignTokens.space.lg, paddingBottom: redesignTokens.space.sm },
  // sweep-allow container-border: the viewfinder frame over the live camera, a marker and not a container
  reticle: {
    width: 240, height: 160, flexShrink: 1, minHeight: 48, borderWidth: 2,
    borderRadius: redesignTokens.round.secondary, backgroundColor: 'transparent',
  },
  reticleRead: { borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  // Text over a live picture keeps a scrim behind it so it can always be read.
  // F2-4: the one-line form of the disclosure, its text and its Details control side by side (they wrap under at large text).
  disclosureLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: redesignTokens.space.sm },
  scrimPill: {
    alignItems: 'center',
    paddingHorizontal: redesignTokens.space.md, paddingVertical: redesignTokens.space.xs, borderRadius: radius.sm,
  },
  resolvingBadge: {
    // Top left: the torch owns the top right.
    position: 'absolute', top: redesignTokens.space.lg, left: redesignTokens.space.lg,
    padding: redesignTokens.space.sm, borderRadius: radius.sm,
  },
  camLinks: { alignItems: 'center', alignSelf: 'stretch', gap: redesignTokens.space.xs },
  camLinksHidden: { opacity: 0 },
  // A full 48 dp target around each quiet link.
  // Large text (L-011): the two links are full width so a long label wraps inside its own pill and the pair reads as buttons.
  camLink: { minHeight: touchTarget.minimum, justifyContent: 'center', alignSelf: 'stretch' },
  // The torch sits inside the camera area, top right, so the header is the approved food-modal header: title left, Close right.
  torchWrap: { position: 'absolute', top: 0, right: 0, zIndex: 1 },
  glyph: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  permissionWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: redesignTokens.space.sm },
  permissionTitle: { marginTop: redesignTokens.space.sm },
  permissionBody: { textAlign: 'center', marginBottom: redesignTokens.space.md },
});
