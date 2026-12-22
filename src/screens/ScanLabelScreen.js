/**
 * ScanLabelScreen (Move #1.5 phase 3, vision-camera build).
 *
 * Two-step food capture, the way Cronometer does it: first the front of
 * pack (to read the product name), then the nutrition panel (to read the
 * macros). Takes each photo via react-native-vision-camera, runs the
 * on-device MLKit text recogniser (@react-native-ml-kit/text-recognition),
 * picks the name from the front-of-pack blocks and parses macros from the
 * panel, then navigates to AddCustomFood with the name + macros prefilled
 * and the original image queued for OFF write-back (if the user opted in).
 * The name step can be skipped, and the whole thing degrades to manual
 * entry when OCR isn't in the binary.
 *
 * Two entry contexts:
 *   - With prefillBarcode (from a ScanBarcode miss): top banner
 *     surfaces "Barcode {ean} not in our food library" + guidance.
 *   - Without prefillBarcode (direct "snap a label" entry): default
 *     "Frame the nutrition panel" hint.
 *
 * If the MLKit native module isn't present in the running binary
 * (e.g. Expo Go without the dev client), the capture button hides
 * and the screen surfaces a "Type it in" CTA that routes straight
 * to AddCustomFood. EAS dev-client builds with the package in
 * dependencies pick it up via autolinking.
 *
 * D230 R15 and R18 (food level-up 2026-10-16): the screen is titled "Scan label",
 * the barcode screen's pattern ("Scan barcode"; LOC-865 F-288: one title pattern,
 * "Scan <thing>", on both scan screens), the offline
 * arrival line is a full sentence, and every catch that used to drop its cause (the capture failure above all,
 * which routes on without a word) logs it with logError first.
 *
 * Voice rules: short, no encouragement, no AI tells.
 */
import { todayLocalKey } from '../lib/dayKey';
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, StyleSheet, ActivityIndicator,
  Linking, AppState, useWindowDimensions,
} from 'react-native';
import Type from '../components/Type';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spacing, radius, circle, redesignTokens } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import { usePageSide } from '../components/Page';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { selection as hapticSelection } from '../lib/haptics';
import Button from '../components/Button';
import ButtonPair from '../components/ButtonPair';
import CameraActions from '../components/food/CameraActions';
import ModalHeader from '../components/ModalHeader';
import NetInfo from '@react-native-community/netinfo';
import { isOcrConfigured, recogniseText, recogniseBlocks } from '../lib/food/ocr';
import { parseNutritionLabel } from '../lib/food/ocrParser';
import { pickProductName } from '../lib/food/labelName';
import { logError } from '../lib/errorLog';
import { trackNow } from '../lib/telemetry/growth';

// C8 (Wave A): remembers a "skip the name step" choice across scans, so a
// user who never bothers with front-of-pack photos isn't asked every time.
// Set-only from the UI (skipName below); the per-scan "Add a name" link only
// affects that one scan. L05-SL1 (design audit 2026-07-09): the global reset
// lives in SettingsDataScreen.js as a two-way Switch reading/writing this
// same key (hardcoded there, matching the '@volyume_*' key convention rather
// than importing this screen's module) - toggling it off clears the flag, so
// the next scan asks for a name again.
export const SKIP_NAME_KEY = '@volyume_scan_skip_name';

// UI-15: the alignment guide's design size (was the fixed styles.frame
// width/height). Kept as the max/cap so typical and wide devices look
// exactly as before; ScanLabelScreen derives a responsive width off these.
export const FRAME_DESIGN_W = 280;
export const FRAME_ASPECT = 280 / 360; // width:height, unchanged

// Pure: the step to open on given the persisted flag's raw AsyncStorage
// value ('true' / null / anything else). Exported for the colocated test.
export function getInitialStep(flagValue) {
  return flagValue === 'true' ? 'nutrition' : 'front';
}

// Pure: whether the quiet "Add a name" link should show on the nutrition
// step. Only offered when this scan's name step was skipped (this session's
// tap, or the remembered flag auto-skipping on arrival) and never while busy
// capturing/processing a photo.
export function shouldOfferAddNameLink({ step, skipRemembered, busy }) {
  return step === 'nutrition' && !!skipRemembered && !busy;
}

export default function ScanLabelScreen({ navigation, route }) {
  const mealSlot = route?.params?.mealSlot ?? 'snack';
  const entryDate = route?.params?.entryDate ?? todayLocalKey();
  const prefillBarcode = route?.params?.prefillBarcode ?? null;
  const t = useTheme();
  const side = usePageSide();

  // UI-15: the alignment guide was a fixed 280x360 box, which left only
  // 20dp of margin per side on a 320dp-wide screen. Same responsive shape
  // as ShareCardScreen's preview (EP-11/UI-03): cap at the current design
  // size, shrink to fit the available width first so it never crowds a
  // narrow device, same aspect ratio throughout. Guide overlay sizing only,
  // no scanning/camera-logic change.
  const { width: windowWidth } = useWindowDimensions();
  // Usability round one (R1-10): at large text the two doors under a miss stack, one to a line at the full width.
  const stackDoors = useStackAtLargeText();
  const frameW = Math.min(FRAME_DESIGN_W, windowWidth - 2 * redesignTokens.space.xl);
  const frameH = frameW / FRAME_ASPECT;

  const [permission, setPermission] = useState(Camera.getCameraPermissionStatus());
  const [busy, setBusy] = useState(false);
  // Two-step capture: 'front' reads the product name, 'nutrition' reads the
  // panel. productName carries the read name across to the nutrition step.
  const [step, setStep] = useState('front');
  const [productName, setProductName] = useState('');
  // C8: true when this scan's name step was skipped (either just now via
  // "Skip name", or on arrival because the remembered flag was already set).
  // Drives the quiet "Add a name" way back on the nutrition step.
  const [skipRemembered, setSkipRemembered] = useState(false);
  const [torch, setTorch] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [focused, setFocused] = useState(true);
  const cameraRef = useRef(null);
  const scanEndedRef = useRef(false);

  // Growth telemetry: one food_scan_result per label scan. Never blocks the scan.
  const emitScan = (outcome) => {
    try {
      scanEndedRef.current = true;
      trackNow('food_scan_result', { method: 'label', outcome });
    } catch (_) { /* telemetry never blocks the scan */ }
  };
  // Closing the scanner before any result is a cancelled scan.
  const closeScan = () => {
    if (!scanEndedRef.current) emitScan('cancelled');
    navigation.goBack();
  };
  const device = useCameraDevice('back');
  const ocrAvailable = isOcrConfigured();

  // COMP-022 arrival choice: a barcode miss lands here. Rather than dumping the
  // user straight into the camera, present a one-tap decision (scan the label /
  // type it in). Skipped when OCR isn't in the binary (the existing type-in CTA
  // path covers that, State C). `reachable` picks honest copy: a confirmed
  // miss (online) vs "couldn't check" (offline), no waterfall hot-path change.
  const [arrivalChoice, setArrivalChoice] = useState(!!prefillBarcode && ocrAvailable);
  const [reachable, setReachable] = useState(null); // null = checking, treated as online
  useEffect(() => {
    if (!prefillBarcode) return;
    let cancelled = false;
    NetInfo.fetch()
      .then((s) => { if (!cancelled) setReachable(s?.isConnected !== false && s?.isInternetReachable !== false); })
      .catch((e) => {
        logError('ScanLabel.netInfo', e);
        if (!cancelled) setReachable(true);
      });
    return () => { cancelled = true; };
  }, [prefillBarcode]);
  const offline = reachable === false;

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  // C8: load the remembered "skip the name step" flag once on mount. If set,
  // this scan opens straight on the nutrition step, same as tapping "Skip
  // name" just now. Never overrides a step the user has already moved past.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SKIP_NAME_KEY).then((v) => {
      if (cancelled || getInitialStep(v) !== 'nutrition') return;
      setSkipRemembered(true);
      setStep('nutrition');
    }).catch((e) => {
      // A failed read of the remembered choice only means the name step is
      // offered again; the cause is kept.
      logError('ScanLabel.readSkipName', e);
    });
    return () => { cancelled = true; };
  }, []);

  const requestPermission = useCallback(async () => {
    const next = await Camera.requestCameraPermission();
    setPermission(next);
  }, []);

  // First-time arrivals get the OS permission dialog automatically
  // instead of being stranded on a spinner. Mirrors the same fix in
  // ScanBarcodeScreen.
  useEffect(() => {
    if (permission === 'not-determined') {
      requestPermission().catch((e) => {
        logError('ScanLabel.requestPermission', e);
      });
    }
  }, [permission, requestPermission]);

  const onCapture = useCallback(async () => {
    if (busy || !cameraRef.current) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash: torch ? 'on' : 'off',
        enableShutterSound: false,
      });
      // vision-camera returns path without scheme; the recogniser
      // needs a file:// URI so MLKit's image loader can read it.
      const uri = photo?.path?.startsWith('file://') ? photo.path : `file://${photo?.path ?? ''}`;

      // Step 1: front of pack. Read the name, then move to the panel.
      // A failed or empty read just advances with no name, never blocks.
      if (step === 'front') {
        if (uri) {
          const ocr = await recogniseBlocks(uri);
          const nm = ocr ? pickProductName(ocr) : null;
          if (nm) setProductName(nm);
        }
        // A real capture attempt this scan, not a skip, so the "Add a name"
        // link has nothing to offer back to.
        setSkipRemembered(false);
        setStep('nutrition');
        setBusy(false);
        return;
      }

      // Step 2: nutrition panel. Parse macros and hand off to AddCustomFood
      // with the name (if read) and macros prefilled.
      const nameParam = productName || undefined;
      if (!uri) {
        emitScan('not_found');
        navigation.replace('AddCustomFood', {
          mealSlot, entryDate, prefillBarcode, prefillName: nameParam,
        });
        return;
      }
      const text = await recogniseText(uri);
      const parsed = text ? parseNutritionLabel(text) : null;
      const macros = parsed?.fields || {};
      const confidence = parsed?.confidence || null;
      emitScan(Object.keys(macros).length > 0 ? 'found' : 'not_found');

      // OFF contribution is NOT queued here any more (COMP-022): queuing at
      // capture sent unconfirmed OCR, which contradicts the consent copy
      // ("the macros you confirm") and left an orphan queue entry if the
      // user abandoned the save. It now fires from AddCustomFood's onSave
      // with the values the user actually confirmed.
      navigation.replace('AddCustomFood', {
        mealSlot, entryDate, prefillBarcode, prefillMacros: macros,
        prefillConfidence: confidence, prefillName: nameParam,
        from: 'scan_chain',
      });
    } catch (e) {
      // The capture or the read failed. The scan still routes on (the name
      // step advances with no name; the panel step opens the form to type
      // into), so the failure is never a dead end, but it is no longer
      // silent: the cause and the step are logged.
      logError('ScanLabel.capture', e, { step, hadBarcode: !!prefillBarcode });
      if (step !== 'front') emitScan('error');
      if (step === 'front') {
        setSkipRemembered(false);
        setStep('nutrition');
        setBusy(false);
        return;
      }
      navigation.replace('AddCustomFood', {
        mealSlot, entryDate, prefillBarcode, prefillName: productName || undefined,
      });
    }
  }, [busy, navigation, mealSlot, entryDate, prefillBarcode, torch, step, productName]);

  // Skip the name step and go straight to the nutrition panel. C8: also
  // remembers the choice for future scans (set-only; never cleared here).
  const skipName = () => {
    if (busy) return;
    setSkipRemembered(true);
    setStep('nutrition');
    AsyncStorage.setItem(SKIP_NAME_KEY, 'true').catch((e) => {
      logError('ScanLabel.saveSkipName', e);
    });
  };

  // C8: the quiet way back from the nutrition step to the name step, for
  // this scan only. Does not clear the remembered flag, so the next scan
  // still opens on nutrition unless the user comes back here again.
  const addNameBack = () => {
    if (busy) return;
    setStep('front');
  };

  // Usability round one (F2-3, N-007, 2026-12-20): a barcode that is not found is not a dead end. "Search by name"
  // opens food search with the keyboard up for the same meal and date. FoodSearch has no barcode-linking parameter,
  // so the barcode is not carried (only "Scan the label" and "Type it in" save it); this only searches.
  const gotoSearchByName = () => {
    navigation.replace('FoodSearch', { mealSlot, entryDate, focusSearch: true });
  };

  const gotoManual = () => {
    navigation.replace('AddCustomFood', {
      mealSlot, entryDate, prefillBarcode, prefillName: productName || undefined,
      from: 'scan_manual',
    });
  };

  if (permission === 'not-determined') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]}>
        <View style={styles.center}><ActivityIndicator color={t.colors.textMuted} /></View>
      </SafeAreaView>
    );
  }

  if (permission !== 'granted') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
        <ModalHeader title="Scan label" onClose={closeScan} />
        <View style={[styles.fallbackWrap, { paddingHorizontal: side }]}>
          <Icon name="camera" role="feature" color={t.colors.textMuted} />
          <Type role="section" style={styles.fallbackTitle}>Camera access needed</Type>
          <Type role="body" tone="muted" style={styles.fallbackBody}>
            Volyume uses the camera to read nutrition labels.
          </Type>
          {/* One main action: Settings once the camera has been refused, the request before that. */}
          <Button
            title={permission === 'denied' ? 'Open Settings' : 'Allow camera'}
            onPress={permission === 'denied' ? () => Linking.openSettings() : requestPermission}
          />
          <Button title="Type it in instead" variant="secondary" onPress={gotoManual} />
        </View>
      </SafeAreaView>
    );
  }

  if (!device) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
        <ModalHeader title="Scan label" onClose={closeScan} />
        <View style={[styles.fallbackWrap, { paddingHorizontal: side }]}>
          <Icon name="alert-circle-outline" role="feature" color={t.colors.textMuted} />
          <Type role="section" style={styles.fallbackTitle}>No camera available</Type>
          <Button title="Type it in instead" variant="secondary" onPress={gotoManual} />
        </View>
      </SafeAreaView>
    );
  }

  const isActive = focused && appActive;
  const onFront = step === 'front';
  const hintText = busy
    ? 'Reading'
    : onFront ? 'Front of pack (1 of 2)' : 'Nutrition panel (2 of 2)';

  // Text over the live picture keeps a scrim behind it so it can always be read.
  const scrimPill = { backgroundColor: t.colors.scrim };
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <ModalHeader title="Scan label" onClose={closeScan} />

      <View style={[styles.cameraWrap, { backgroundColor: t.colors.camera, marginHorizontal: side }]}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFillObject}
          device={device}
          isActive={isActive}
          photo={true}
          torch={torch ? 'on' : 'off'}
          enableZoomGesture
        />
        {prefillBarcode ? (
          <View style={[styles.missBanner, { backgroundColor: t.colors.surface }]} pointerEvents="none">
            <Type role="label">
              {offline
                ? `Barcode ${prefillBarcode}`
                : `Barcode ${prefillBarcode} not in our food library`}
            </Type>
            <Type role="detail" tone="muted">
              {!ocrAvailable
                // Usability round one (R1-10): this is the miss's ONE message. It names why the camera is not reading
                // the label, so the camera area draws no second "Label reading is not available" bubble beside it.
                ? 'Label reading is not available on this phone. Type in the numbers from the pack; the barcode is saved with them, so next time it scans straight away.'
                : onFront
                  ? 'Scan the front for the name, then the nutrition panel.'
                  : 'Frame the nutrition panel and tap the shutter.'}
            </Type>
          </View>
        ) : null}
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
        {ocrAvailable ? (
          <View style={styles.overlay} pointerEvents="none">
            <View style={[styles.frame, { borderColor: t.colors.onCamera, width: frameW, height: frameH }]} />
            <View style={[styles.hint, scrimPill]}>
              <Type role="body" tone="onCamera">{hintText}</Type>
            </View>
          </View>
        ) : prefillBarcode ? null : (
          // LOC-865 (F-288): without the label reader there was only a bare "Type it in". Say why,
          // and what to do, in two plain lines. (After a barcode miss the banner above already says it: one message.)
          <View style={styles.overlay} pointerEvents="none">
            <View style={[styles.hint, styles.hintAligned, scrimPill]}>
              <Type role="body" tone="onCamera" style={styles.centred}>
                Label reading is not available on this phone. Type in the numbers from the pack instead.
              </Type>
            </View>
          </View>
        )}
        <View style={styles.captureRow}>
          {ocrAvailable ? (
            <>
              <Press
                label={onFront ? 'Capture front of pack' : 'Capture nutrition panel'}
                onPress={onCapture}
                disabled={busy}
                style={[styles.shutter, { borderColor: t.colors.onCamera }, busy && styles.shutterBusy]}
              >
                {busy ? <ActivityIndicator color={t.colors.onCamera} /> : <View style={[styles.shutterInner, { backgroundColor: t.colors.onCamera }]} />}
              </Press>
              {/* While the label is read the links stay laid out, hidden and inert, so the frame above holds one
                  position in every state. */}
              <View
                style={[styles.camLinks, busy ? styles.camLinksHidden : null]}
                pointerEvents={busy ? 'none' : 'box-none'}
                accessibilityElementsHidden={busy}
                importantForAccessibility={busy ? 'no-hide-descendants' : 'auto'}
              >
              <CameraActions
                actions={[
                  onFront ? { key: 'skip', title: 'Skip name', onPress: skipName } : null,
                  // C8: quiet, discoverable way back to the name step for this scan only, when the step was skipped.
                  shouldOfferAddNameLink({ step, skipRemembered, busy: false }) ? { key: 'name', title: 'Add a name', onPress: addNameBack } : null,
                  // COMP-022: a barcode heal must never dead-end mid-capture, a persistent escape that keeps the barcode.
                  prefillBarcode ? { key: 'type', title: 'Type it in', onPress: gotoManual } : null,
                ]}
              />
              </View>
            </>
          ) : (
            (() => {
              const doors = [
                // F2-3: with no label reading on this phone the arrival sheet is not shown, so a miss offers the search here.
                prefillBarcode ? { key: 'search', title: 'Search by name', accessibilityLabel: 'Search for this food by name', onPress: gotoSearchByName } : null,
                { key: 'type', title: 'Type it in', onPress: gotoManual },
              ].filter(Boolean);
              // R1-10: side by side at normal text; at large text one CameraActions per door, so each takes the full row
              // (the shared row's cells are equal width, and "Search by name" wrapped to two lines beside a one-line door).
              return stackDoors
                ? <View style={styles.doorsStacked}>{doors.map((d) => <CameraActions key={d.key} actions={[d]} />)}</View>
                : <CameraActions actions={doors} />;
            })()
          )}
        </View>
      </View>

      {/* COMP-022 arrival choice: camera warm behind the scrim, one tap in. */}
      {arrivalChoice ? (
        <View style={styles.choiceOverlay}>
          <View style={[styles.choiceScrim, { backgroundColor: t.colors.scrim }]} />
          <View style={[styles.choiceCard, { backgroundColor: t.colors.background }]}>
            <Type role="sheetTitle" accessibilityRole="header">
              {offline ? 'The full food library could not be checked' : 'We could not find that barcode.'}
            </Type>
            <Type role="sub" tone="muted">
              {offline
                ? "You're offline, so only the on-device list was checked. Label scanning still works offline. Whatever you save is kept on this phone."
                : 'Scan the label, about 30 seconds, and the barcode is saved so next time it scans instantly. Or search for it by name.'}
            </Type>
            {/* sweep-allow competing-primary: the arrival sheet's one main action; the permission button is on a different branch of this screen and is never shown with it */}
            <Button title="Scan the label" onPress={() => setArrivalChoice(false)} />
            {/* Design audit nine: the two other ways in are a pair of outlined buttons, as on the miss state, not bare text links. */}
            <ButtonPair
              equal
              primary={<Button title="Search by name" variant="secondary" onPress={gotoSearchByName} accessibilityLabel="Search for this food by name" />}
              secondary={<Button title="Type it in" variant="secondary" onPress={gotoManual} />}
            />
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  choiceOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  choiceScrim: { ...StyleSheet.absoluteFillObject },
  // The approved sheet: page colour, rounded top, 24 side padding.
  choiceCard: {
    borderTopLeftRadius: redesignTokens.round.sheet, borderTopRightRadius: redesignTokens.round.sheet,
    padding: redesignTokens.space.xl, paddingBottom: spacing.xxl, gap: redesignTokens.space.md,
  },
  // The camera sits in a rounded panel on the page edge, as the approved frame draws it.
  cameraWrap: {
    flex: 1, borderRadius: redesignTokens.round.panel, overflow: 'hidden',
    marginTop: redesignTokens.space.xs, marginBottom: redesignTokens.space.lg,
  },
  overlay: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  // sweep-allow container-border: the alignment guide over the live camera, a marker and not a container
  frame: {
    width: 280, height: 360, borderWidth: 2,
    borderRadius: redesignTokens.round.secondary, backgroundColor: 'transparent',
  },
  hint: { marginTop: redesignTokens.space.lg, marginHorizontal: redesignTokens.space.md, paddingHorizontal: redesignTokens.space.md, paddingVertical: redesignTokens.space.sm, borderRadius: radius.sm },
  centred: { textAlign: 'center' },
  // R1-10: the no-reader message box takes the same side margin as the miss banner above it, so the two share an edge.
  hintAligned: { marginHorizontal: redesignTokens.space.lg },
  doorsStacked: { alignSelf: 'stretch', rowGap: redesignTokens.space.sm },
  // The barcode-miss line, a grey panel on the picture's top edge (the approved banner).
  missBanner: {
    // In the flow, under the torch's 48 dp row, so the glyph and the camera text below never sit on it.
    marginTop: touchTarget.minimum, marginHorizontal: redesignTokens.space.lg, marginBottom: redesignTokens.space.sm,
    borderRadius: redesignTokens.round.panel,
    paddingHorizontal: redesignTokens.space.md, paddingVertical: redesignTokens.space.md, gap: redesignTokens.space.xs,
  },
  captureRow: {
    // In the flow under the camera text, so the two never draw on each other at any text size.
    // Usability round two (X10-010): the same 16 side inset as the miss banner above and the barcode scanner's buttons.
    paddingBottom: redesignTokens.space.md, paddingHorizontal: redesignTokens.space.lg, alignItems: 'center',
  },
  // sweep-allow container-border: the shutter ring, a camera control outline and not a container
  shutter: {
    width: 72, height: 72, borderRadius: circle(72),
    borderWidth: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  shutterBusy: { opacity: 0.6 },
  shutterInner: { width: 48, height: 48, borderRadius: circle(48) },
  camLinks: { alignItems: 'center', alignSelf: 'stretch' },
  camLinksHidden: { opacity: 0 },
  // A full 48 dp target around each quiet link.
  camLink: { minHeight: touchTarget.minimum, justifyContent: 'center', paddingHorizontal: redesignTokens.space.md },
  linkPill: { paddingHorizontal: redesignTokens.space.md, paddingVertical: redesignTokens.space.xs, borderRadius: radius.sm },
  // The torch sits inside the camera area, top right, so the header is the approved food-modal header: title left, Close right.
  torchWrap: { position: 'absolute', top: 0, right: 0, zIndex: 1 },
  glyph: { width: touchTarget.minimum, height: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  fallbackWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: redesignTokens.space.sm },
  fallbackTitle: { marginTop: redesignTokens.space.sm },
  fallbackBody: { textAlign: 'center', marginBottom: redesignTokens.space.md },
});
