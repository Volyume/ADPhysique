/**
 * C8 (Wave A item 8, verified 2026-07-03): skipName() only set local step
 * state, so the "skip the name step" choice was forgotten between scans.
 * This suite pins the persisted-flag contract added in ScanLabelScreen.js:
 *
 *   - tapping "Skip name" writes @volyume_scan_skip_name = 'true'
 *     (AsyncStorage, following the existing '@volyume_*' key convention)
 *   - with that flag already set, a fresh mount opens straight on the
 *     nutrition step, no front-of-pack camera step first
 *   - the nutrition step's quiet "Add a name" link returns to the front
 *     step for that scan only, and never writes/clears the flag
 *
 * Full mount at the same native/store boundary the other camera+food
 * screens use (FoodSearchScreen.test.js, MealPlanScreen.test.js): vision
 * camera, NetInfo, safe-area, navigation focus, AsyncStorage and the OCR
 * helpers are mocked so the real component tree renders under the node
 * test environment; `buttons(tree)` finds by accessibilityRole + label,
 * matching MealPlanScreen.test.js's helper.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

let mockLargeText = false;

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn(() => Promise.resolve({ isConnected: true, isInternetReachable: true })) },
}));
jest.mock('react-native-vision-camera', () => ({
  Camera: Object.assign((_props) => null, {
    getCameraPermissionStatus: jest.fn(() => 'granted'),
    requestCameraPermission: jest.fn(() => Promise.resolve('granted')),
  }),
  useCameraDevice: jest.fn(() => ({ id: 'back' })),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/food/ocr', () => ({
  isOcrConfigured: jest.fn(() => true),
  recogniseText: jest.fn(() => Promise.resolve('')),
  recogniseBlocks: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('../../lib/food/ocrParser', () => ({ parseNutritionLabel: jest.fn(() => null) }));
jest.mock('../../lib/food/labelName', () => ({ pickProductName: jest.fn(() => null) }));
// Button pulls in expo-haptics (native), unused on the granted-permission,
// OCR-available path these tests exercise; stub it like MealPlanScreen.test.js.
// 2026-12-19 re-pin: the camera's doors ("Skip name", "Add a name", "Type it in") are the kit Button via CameraActions,
// so the stub draws a pressable host carrying the Button's label and handler.
jest.mock('../../components/Button', () => (props) => require('react').createElement('Pressable', {
  accessibilityRole: 'button', accessibilityLabel: props.accessibilityLabel || props.title, onPress: props.onPress,
}));
// Campaign 24 Wave B: the torch toggle now fires haptics.selection() (parity
// fix with ScanBarcodeScreen.js's identical torch control), matching
// ScanBarcodeScreen.test.js's own mock of this module.
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
// R1-10: the large-text switch the stacked doors read, driven from the test (false everywhere else).
jest.mock('../../hooks/useStackAtLargeText', () => ({ __esModule: true, default: () => mockLargeText, stackAtFontScale: () => mockLargeText }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { selection as hapticSelection } from '../../lib/haptics';
import ScanLabelScreen, { SKIP_NAME_KEY, getInitialStep, shouldOfferAddNameLink } from '../ScanLabelScreen';

const nav = { goBack: jest.fn(), replace: jest.fn() };

function buttons(tree) {
  return tree.root.findAll((n) => n.props.accessibilityRole === 'button'
    && typeof n.props.onPress === 'function');
}

function byLabel(tree, label) {
  return buttons(tree).find((b) => b.props.accessibilityLabel === label);
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

async function mount() {
  let tree;
  await act(async () => { tree = create(<ScanLabelScreen navigation={nav} route={{ params: {} }} />); });
  await flush();
  return tree;
}

beforeEach(() => {
  jest.clearAllMocks();
  AsyncStorage.getItem.mockResolvedValue(null);
  AsyncStorage.setItem.mockResolvedValue(undefined);
});

describe('getInitialStep (pure)', () => {
  test('opens on nutrition only when the remembered flag is exactly "true"', () => {
    expect(getInitialStep('true')).toBe('nutrition');
    expect(getInitialStep(null)).toBe('front');
    expect(getInitialStep(undefined)).toBe('front');
    expect(getInitialStep('false')).toBe('front');
  });
});

describe('shouldOfferAddNameLink (pure)', () => {
  test('only offers the way back on the nutrition step, when remembered, and not mid-capture', () => {
    expect(shouldOfferAddNameLink({ step: 'nutrition', skipRemembered: true, busy: false })).toBe(true);
    expect(shouldOfferAddNameLink({ step: 'front', skipRemembered: true, busy: false })).toBe(false);
    expect(shouldOfferAddNameLink({ step: 'nutrition', skipRemembered: false, busy: false })).toBe(false);
    expect(shouldOfferAddNameLink({ step: 'nutrition', skipRemembered: true, busy: true })).toBe(false);
  });
});

describe('ScanLabelScreen skip-name persistence (C8)', () => {
  test('live camera close button is labelled', async () => {
    const tree = await mount();
    expect(byLabel(tree, 'Close')).toBeTruthy();
  });

  // Campaign 24 Wave B PRESENTATION_DEFECT finding (docs/whole-app-
  // coherence-campaign-24-2026-08-17/WAVE-B-FINDINGS.md): the torch toggle
  // used to fire no haptic here while its sibling on ScanBarcodeScreen.js
  // did (ScanBarcodeScreen.test.js's own "fires haptics.selection() on
  // press" pin). Same assertion shape on this screen now the fix matches.
  test('the torch toggle fires haptics.selection() on press, matching ScanBarcodeScreen', async () => {
    const tree = await mount();

    expect(hapticSelection).not.toHaveBeenCalled();

    const torch = buttons(tree).find((b) => (
      b.props.accessibilityLabel === 'Torch off' || b.props.accessibilityLabel === 'Torch on'
    ));
    expect(torch).toBeTruthy();

    await act(async () => { torch.props.onPress(); });

    expect(hapticSelection).toHaveBeenCalledTimes(1);
  });

  test('tapping "Skip name" persists the flag and moves to the nutrition step', async () => {
    const tree = await mount();

    expect(byLabel(tree, 'Skip name')).toBeTruthy();
    expect(byLabel(tree, 'Capture front of pack')).toBeTruthy();

    await act(async () => { byLabel(tree, 'Skip name').props.onPress(); });
    await flush();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(SKIP_NAME_KEY, 'true');
    // Now on the nutrition step: the front-only controls are gone, the
    // capture button relabels, and the quiet way back appears.
    expect(byLabel(tree, 'Skip name')).toBeFalsy();
    expect(byLabel(tree, 'Capture nutrition panel')).toBeTruthy();
    expect(byLabel(tree, 'Add a name')).toBeTruthy();
  });

  test('with the flag already set, a fresh mount opens straight on the nutrition step', async () => {
    AsyncStorage.getItem.mockImplementation((key) => (
      key === SKIP_NAME_KEY ? Promise.resolve('true') : Promise.resolve(null)
    ));
    const tree = await mount();

    expect(byLabel(tree, 'Capture nutrition panel')).toBeTruthy();
    expect(byLabel(tree, 'Capture front of pack')).toBeFalsy();
    expect(byLabel(tree, 'Skip name')).toBeFalsy();
    // The remembered flag caused this skip too, so the way back is offered.
    expect(byLabel(tree, 'Add a name')).toBeTruthy();
  });

  test('"Add a name" returns to the front step for this scan, without touching the flag', async () => {
    AsyncStorage.getItem.mockImplementation((key) => (
      key === SKIP_NAME_KEY ? Promise.resolve('true') : Promise.resolve(null)
    ));
    const tree = await mount();
    expect(byLabel(tree, 'Add a name')).toBeTruthy();

    await act(async () => { byLabel(tree, 'Add a name').props.onPress(); });
    await flush();

    expect(byLabel(tree, 'Capture front of pack')).toBeTruthy();
    expect(byLabel(tree, 'Skip name')).toBeTruthy();
    expect(byLabel(tree, 'Add a name')).toBeFalsy();
    // The flag is set-only: going back never writes/clears it.
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });
});

// Usability round one (R1-10): the "miss" state with no label reader says it ONCE (the banner names why; no second
// "Label reading is not available" bubble), and at large text the two doors stack one to a row at the full width.
describe('barcode miss with no label reader (R1-10)', () => {
  const { isOcrConfigured } = require('../../lib/food/ocr');
  const MISS = { prefillBarcode: '5000000000017' };
  async function mountMiss(params) {
    let tree;
    await act(async () => { tree = create(<ScanLabelScreen navigation={nav} route={{ params }} />); });
    await flush();
    return tree;
  }
  const json = (tree) => JSON.stringify(tree.toJSON());
  const rowsOf = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.columnGap != null);
  beforeEach(() => { isOcrConfigured.mockReturnValue(false); mockLargeText = false; });
  afterEach(() => { isOcrConfigured.mockReturnValue(true); mockLargeText = false; });

  test('a miss says it once: the banner names why, with no second bubble', async () => {
    const text = json(await mountMiss(MISS));
    expect(text).toContain('not in our food library');
    expect((text.match(/Label reading is not available/g) || []).length).toBe(1);
  });

  test('without a barcode the plain no-reader message is still drawn, once', async () => {
    const text = json(await mountMiss({}));
    expect((text.match(/Label reading is not available/g) || []).length).toBe(1);
    expect(text).not.toContain('not in our food library');
  });

  test('normal text: both doors share one row', async () => {
    const tree = await mountMiss(MISS);
    expect(byLabel(tree, 'Search for this food by name')).toBeTruthy();
    expect(byLabel(tree, 'Type it in')).toBeTruthy();
    expect(rowsOf(tree)).toHaveLength(1);
  });

  // Usability round two (X10-010): the doors sit 16 in from the camera frame, as the miss banner above and the barcode scanner's do.
  test('the doors row is inset 16 on each side, the same as the miss banner', async () => {
    const tree = await mountMiss(MISS);
    const row = rowsOf(tree)[0];
    let n = row.parent;
    while (n && !(typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.paddingHorizontal != null)) n = n.parent;
    expect(StyleSheet.flatten(n.props.style).paddingHorizontal).toBe(16);
  });

  test('large text: each door sits in its own full-width row, stacked', async () => {
    mockLargeText = true;
    const tree = await mountMiss(MISS);
    expect(byLabel(tree, 'Search for this food by name')).toBeTruthy();
    expect(byLabel(tree, 'Type it in')).toBeTruthy();
    const rows = rowsOf(tree);
    expect(rows).toHaveLength(2);
    rows.forEach((r) => expect(StyleSheet.flatten(r.props.style).alignSelf).toBe('stretch'));
    expect(tree.root.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.rowGap != null)).toHaveLength(1);
  });
});
