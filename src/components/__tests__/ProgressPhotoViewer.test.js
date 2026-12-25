/**
 * ProgressPhotoViewer (progress-photos upgrade, B1).
 *
 * Pins the viewer contract that matters for safety and correctness:
 *  - it renders the photo's date and pose chip from the loaded metadata;
 *  - the bodyweight line is shown ONLY when usePhotoSuppression() is false and
 *    is withheld entirely when it is true (the E1 numeric-over-a-body gate,
 *    fail-closed) — mocked both ways;
 *  - delete calls onDelete(name) only AFTER the confirm's destructive action
 *    fires;
 *  - changing the pose writes through upsertPhotoMeta.
 *
 * Gesture recognisers and the metadata/suppression layers are mocked: the
 * native pinch/pan/tap cannot be driven from react-test-renderer, and the DB
 * accessors belong to B0's own unit tests. This suite exercises the viewer's
 * React behaviour and the safety gate around the weight line.
 */

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotoViewer.js'), 'utf8');

// The bodyweight line is high-risk; control the shared gate directly.
jest.mock('../../hooks/usePhotoSuppression', () => ({
  __esModule: true,
  default: jest.fn(() => false),
}));

// Metadata layer is B0's; stub it so the viewer's rendering + write wiring is
// what is under test here.
jest.mock('../../lib/progressPhotoMeta', () => ({
  __esModule: true,
  getPhotoMetaMap: jest.fn(),
  upsertPhotoMeta: jest.fn(),
}));

// appAlert is a module-level singleton needing a mounted host; replace it so
// the confirm's destructive action can be driven synchronously.
const mockAppAlert = jest.fn();
jest.mock('../AppAlert', () => ({
  __esModule: true,
  appAlert: (...args) => mockAppAlert(...args),
  AppAlertHost: () => null,
}));

// gesture-handler has no global manual mock; render its pieces as inert stubs.
jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const passthrough = (name) => (props) => React.createElement(name, props, props.children);
  const stub = new Proxy({}, { get: () => () => stub });
  const factory = () => stub;
  return {
    __esModule: true,
    GestureDetector: passthrough('GestureDetector'),
    GestureHandlerRootView: passthrough('GHRoot'),
    Gesture: {
      Pinch: factory, Pan: factory, Tap: factory, Fling: factory, LongPress: factory,
      Simultaneous: () => stub, Exclusive: () => stub, Race: () => stub,
    },
    Directions: {}, State: {},
  };
});

// Button (used for the actions) transitively pulls in expo-haptics.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import ProgressPhotoViewer from '../ProgressPhotoViewer';
import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import { getPhotoMetaMap, upsertPhotoMeta } from '../../lib/progressPhotoMeta';
import useAppStore from '../../store/useAppStore';
import { selectionAsync } from 'expo-haptics';

const TS = new Date(2026, 6, 3, 9, 0, 0).getTime(); // 3 Jul 2026
const NAME_A = `${TS}.jpg`;
const NAME_B = `${TS - 86400000}.jpg`;
const USER_ID = 'u-viewer-1';

const PHOTOS = [
  { name: NAME_A, uri: 'file:///photos/a.jpg', ts: TS },
  { name: NAME_B, uri: 'file:///photos/b.jpg', ts: TS - 86400000 },
];

const META_MAP = {
  [NAME_A]: { name: NAME_A, takenAt: TS, pose: 'front', weightKg: 72.4, note: 'Morning light' },
  [NAME_B]: { name: NAME_B, takenAt: TS - 86400000, pose: 'side', weightKg: 73.0, note: null },
};

function baseProps(overrides = {}) {
  return {
    photos: PHOTOS,
    initialName: NAME_A,
    onClose: jest.fn(),
    onDelete: jest.fn(),
    onCompareFrom: jest.fn(),
    onSetReference: jest.fn(),
    ...overrides,
  };
}

async function mount(props) {
  let tree;
  await act(async () => {
    tree = create(<ProgressPhotoViewer {...props} />);
  });
  // Flush the getPhotoMetaMap microtasks so metadata lands.
  await act(async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  });
  return tree;
}

function allText(tree) {
  return JSON.stringify(tree.toJSON());
}

function findByLabel(tree, label) {
  return tree.root.findAll(
    (n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoSuppression.mockReturnValue(false);
  getPhotoMetaMap.mockResolvedValue(META_MAP);
  upsertPhotoMeta.mockResolvedValue({ name: NAME_A, takenAt: TS, pose: 'side', weightKg: 72.4, note: 'Morning light' });
  act(() => {
    useAppStore.setState({
      user: { id: USER_ID },
      bodyWeightUnits: 'kg',
      accessibility: { reduceMotion: false },
    });
  });
});

test('renders the photo date and pose chip from the metadata', async () => {
  const tree = await mount(baseProps());
  const text = allText(tree);
  expect(text).toContain('Jul'); // 3 Jul 2026, British format
  expect(text).toContain('Front'); // pose chip + selector label
  expect(text).toContain('Pose');
  expect(text).toContain('Stored on this device');
  expect(text).toContain('Export anything you want to keep before uninstalling');
});

test('shows the bodyweight line when suppression is off', async () => {
  usePhotoSuppression.mockReturnValue(false);
  const tree = await mount(baseProps());
  expect(allText(tree)).toContain('72.4');
});

test('withholds the bodyweight line entirely when suppressed (fail-closed gate)', async () => {
  usePhotoSuppression.mockReturnValue(true);
  const tree = await mount(baseProps());
  expect(allText(tree)).not.toContain('72.4');
});

// Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the same, a lower one nothing.
test.each([[2, false], [1, true]])('a Wellbeing check score of %i: the bodyweight line shows is %s', async (scoffScore, shown) => {
  const { userProfile } = useAppStore.getState();
  act(() => { useAppStore.setState({ userProfile: { ...userProfile, scoffScore } }); });
  const tree = await mount(baseProps());
  expect(allText(tree).includes('72.4')).toBe(shown);
  act(() => { useAppStore.setState({ userProfile }); });
});

test('withholds the bodyweight line when the parent scan context hides exact numbers', async () => {
  usePhotoSuppression.mockReturnValue(false);
  const tree = await mount(baseProps({ hideWeight: true }));
  expect(allText(tree)).not.toContain('72.4');
});

test('groups normal viewer actions and separates destructive delete', () => {
  expect(SOURCE).toContain('styles.actionRow');
  expect(SOURCE).toContain('styles.actionHalf');
  expect(SOURCE).toContain('styles.destructiveActionRow');
  expect(SOURCE).toMatch(/title="Set reference"/);
  expect(SOURCE).toMatch(/title="Compare"/);
  expect(SOURCE).not.toMatch(/flexWrap: 'wrap'/);
});

test('delete calls onDelete only after the destructive confirm fires', async () => {
  const props = baseProps();
  // appAlert immediately drives the destructive button's onPress.
  mockAppAlert.mockImplementation((title, message, buttons) => {
    const del = buttons.find((b) => b.style === 'destructive');
    del?.onPress?.();
  });
  const tree = await mount(props);

  expect(props.onDelete).not.toHaveBeenCalled();
  const [delBtn] = findByLabel(tree, 'Remove this photo');
  await act(async () => { delBtn.props.onPress(); });

  expect(mockAppAlert).toHaveBeenCalledTimes(1);
  expect(props.onDelete).toHaveBeenCalledWith(NAME_A);
});

test('scan-set delete copy explains that the whole photo set is removed', async () => {
  const props = baseProps({ deleteModeForPhoto: jest.fn(() => 'scan-set') });
  mockAppAlert.mockImplementation((title, message, buttons) => {
    const del = buttons.find((b) => b.style === 'destructive');
    del?.onPress?.();
  });
  const tree = await mount(props);

  expect(allText(tree)).toContain('Delete set');
  const [delBtn] = findByLabel(tree, 'Remove this photo set');
  await act(async () => { delBtn.props.onPress(); });

  const [, message, buttons] = mockAppAlert.mock.calls[0];
  expect(message).toContain('Delete this full photo set from your device');
  expect(message).toContain('every photo in the set');
  expect(message).toContain('saved Volyume Score');
  expect(buttons.find((b) => b.style === 'destructive').text).toBe('Delete set');
  expect(props.onDelete).toHaveBeenCalledWith(NAME_A);
});

test('date delete copy is explicit and separate from scored scan sets', async () => {
  const props = baseProps({ deleteModeForPhoto: jest.fn(() => 'photo-set') });
  mockAppAlert.mockImplementation((title, message, buttons) => {
    const del = buttons.find((b) => b.style === 'destructive');
    del?.onPress?.();
  });
  const tree = await mount(props);

  expect(allText(tree)).toContain('Delete set');
  const [delBtn] = findByLabel(tree, 'Remove every photo from this day');
  await act(async () => { delBtn.props.onPress(); });

  const [, message, buttons] = mockAppAlert.mock.calls[0];
  expect(message).toContain('Delete every photo saved for this date');
  expect(message).not.toContain('saved Volyume Score');
  expect(buttons.find((b) => b.style === 'destructive').text).toBe('Delete all from this date');
  expect(props.onDelete).toHaveBeenCalledWith(NAME_A);
});

test('changing the pose writes through upsertPhotoMeta', async () => {
  const tree = await mount(baseProps());
  const [sideBtn] = findByLabel(tree, 'Set pose to Side');
  await act(async () => { sideBtn.props.onPress(); });

  expect(upsertPhotoMeta).toHaveBeenCalledWith(USER_ID, NAME_A, { pose: 'side' });
});

test('editing the date writes through upsertPhotoMeta with the chosen day, re-snapshotting weight', async () => {
  const tree = await mount(baseProps());
  // Open the real date picker.
  const [editBtn] = findByLabel(tree, 'Edit the date');
  await act(async () => { editBtn.props.onPress(); });

  const dtp = tree.root.findAll((n) => n.type === 'DateTimePicker')[0];
  expect(dtp).toBeTruthy();
  // Past-only at the native level.
  expect(dtp.props.maximumDate.getTime()).toBeLessThanOrEqual(Date.now() + 1000);

  // Choose 1 Jun 2026; the viewer preserves the photo's original 09:00 time.
  const chosen = new Date(2026, 5, 1);
  await act(async () => { dtp.props.onChange({ type: 'set' }, chosen); });

  const expected = new Date(2026, 5, 1, 9, 0, 0, 0).getTime();
  expect(upsertPhotoMeta).toHaveBeenCalledWith(USER_ID, NAME_A, { takenAt: expected });
});

test('a future date cannot be committed even if the picker reports one (clamped)', async () => {
  const tree = await mount(baseProps());
  const [editBtn] = findByLabel(tree, 'Edit the date');
  await act(async () => { editBtn.props.onPress(); });
  const dtp = tree.root.findAll((n) => n.type === 'DateTimePicker')[0];

  const future = new Date(Date.now() + 40 * 86400000);
  await act(async () => { dtp.props.onChange({ type: 'set' }, future); });

  const call = upsertPhotoMeta.mock.calls.find((c) => c[2] && 'takenAt' in c[2]);
  expect(call).toBeTruthy();
  expect(call[2].takenAt).toBeLessThanOrEqual(Date.now() + 1000);
});

test('backfill: a photo with no weight snapshot lazily upserts once for its takenAt', async () => {
  // Both photos come back with a null weight snapshot (added before the meta
  // layer). Opening the viewer should backfill the CURRENT photo exactly once.
  getPhotoMetaMap.mockResolvedValue({
    [NAME_A]: { name: NAME_A, takenAt: TS, pose: 'front', weightKg: null, note: null },
    [NAME_B]: { name: NAME_B, takenAt: TS - 86400000, pose: 'side', weightKg: null, note: null },
  });
  upsertPhotoMeta.mockResolvedValue({ name: NAME_A, takenAt: TS, pose: 'front', weightKg: 80.2, note: null });

  await mount(baseProps());

  const backfillCalls = upsertPhotoMeta.mock.calls.filter(
    (c) => c[1] === NAME_A && c[2] && 'takenAt' in c[2] && !('pose' in c[2]),
  );
  expect(backfillCalls.length).toBe(1);
  // S7-8 (progress-tab audit second pass, D200 item 7): re-sending the same
  // takenAt used to be read as unchanged by upsertPhotoMeta, so a null
  // weight here could never be filled in later. resnapshotWeight forces
  // the nearest-weigh-in lookup to run again for this backfill.
  expect(backfillCalls[0]).toEqual([USER_ID, NAME_A, { takenAt: TS }, { resnapshotWeight: true }]);
});

test('backfill: does NOT fire when a weight snapshot already exists (never overwrites)', async () => {
  // META_MAP has a real weight for NAME_A, so no backfill upsert must run.
  await mount(baseProps());
  const backfillCalls = upsertPhotoMeta.mock.calls.filter(
    (c) => c[1] === NAME_A && c[2] && 'takenAt' in c[2] && !('pose' in c[2]),
  );
  expect(backfillCalls.length).toBe(0);
});

test('set-as-reference and compare-from-here call their callbacks with the photo name', async () => {
  const props = baseProps();
  const tree = await mount(props);

  const [refBtn] = findByLabel(tree, 'Set as reference photo');
  await act(async () => { refBtn.props.onPress(); });
  expect(props.onSetReference).toHaveBeenCalledWith(NAME_A);

  const [cmpBtn] = findByLabel(tree, 'Compare from here');
  await act(async () => { cmpBtn.props.onPress(); });
  expect(props.onCompareFrom).toHaveBeenCalledWith(NAME_A);
});

// ─── Pinch-zoom + fluid swipe (item 13, D25) ───────────────────────────────
//
// The native pinch/pan/tap recognisers are stubbed above (react-test-renderer
// cannot drive real gesture-handler touches), so the zoom/pan/threshold math
// itself is pinned at the source level: these regexes fail the instant the
// clamp, the reduce-motion branch, or the haptic wiring is edited away. The
// screen-reader paging path (accessibilityActions) IS real React behaviour
// and is driven end to end below.

test('gesture architecture: pinch and pan both clamp translation to the image bounds', () => {
  // clampAxis is defined once and reused by both recognisers, so a zoomed
  // photo can never be dragged or pinch-panned past its own edge.
  expect(SOURCE).toMatch(/function clampAxis\(value, boxSize, scaleValue\) \{\s*'worklet';/);
  expect(SOURCE).toContain('tx.value = clampAxis(tx.value, imgW, next);');
  expect(SOURCE).toContain('ty.value = clampAxis(ty.value, imgH, next);');
  expect(SOURCE).toContain('tx.value = clampAxis(savedTx.value + e.translationX, imgW, scale.value);');
  expect(SOURCE).toContain('ty.value = clampAxis(savedTy.value + e.translationY, imgH, scale.value);');
});

test('gesture architecture: zoom wins over paging (pan only drives the swipe at rest)', () => {
  // The pan worklet's zoomed branch (scale.value > 1) is checked first; the
  // page-swipe translation only runs in the else branch, so an active pinch
  // always takes the gesture over a page swipe.
  const panBlock = SOURCE.slice(SOURCE.indexOf('const pan = Gesture.Pan()'), SOURCE.indexOf('const doubleTap ='));
  expect(panBlock).toMatch(/onUpdate\(\(e\) => \{\s*'worklet';\s*if \(scale\.value > 1\) \{/);
});

test('reduce motion disables springs for zoom, pan and paging alike (one settle helper)', () => {
  // VOLYUME-2A: settle is now a WORKLET (the plain closure form compiled as a
  // non-worklet function whose UI-thread call was a fatal jsi::JSError on
  // every swipe release). The reduce-motion contract is unchanged.
  expect(SOURCE).toContain("const settle = (target) => {");
  expect(SOURCE).toMatch(/const settle = \(target\) => \{\s*'worklet';\s*return reduceMotion \? target : withSpring\(target, motion\.springs\.settle\);/);
});

test('zoom state resets whenever the page changes, both by swipe and by accessibility action', () => {
  const changePageBlock = SOURCE.slice(
    SOURCE.indexOf('const changePage = useCallback'),
    SOURCE.indexOf('}, [resetZoom]);'),
  );
  expect(changePageBlock).toContain('resetZoom();');
});

test('page change fires a selection haptic only when the index actually moves', () => {
  expect(SOURCE).toMatch(/if \(next !== i\) haptics\.selection\(\);/);
});

test('double-tap zoom toggle fires a selection haptic', () => {
  expect(SOURCE).toContain('function triggerZoomHaptic() { haptics.selection(); }');
  expect(SOURCE).toContain('runOnJS(triggerZoomHaptic)();');
});

test('the photo stage exposes next/previous accessibility actions so screen-reader users can page without the swipe gesture', async () => {
  const tree = await mount(baseProps());
  const stage = tree.root.findAll(
    (n) => n.props && typeof n.props.onAccessibilityAction === 'function',
  )[0];
  expect(stage).toBeTruthy();
  expect(stage.props.accessibilityRole).toBe('adjustable');
  expect(stage.props.accessibilityValue).toEqual({ min: 1, max: 2, now: 1 });
  expect(stage.props.accessibilityActions).toEqual([
    { name: 'increment', label: 'Next photo' },
    { name: 'decrement', label: 'Previous photo' },
  ]);

  selectionAsync.mockClear();
  await act(async () => {
    stage.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } });
  });

  // Paged from NAME_A (3 Jul) to NAME_B (2 Jul): the header counter moves and
  // a selection haptic fires for the genuine page change.
  expect(allText(tree)).toContain('2 / 2');
  expect(selectionAsync).toHaveBeenCalledTimes(1);

  // Decrementing past the first photo again is a genuine move (back to 1/2)
  // and fires again; a further decrement at the boundary is a no-op and must
  // NOT re-fire (no page to go to).
  selectionAsync.mockClear();
  await act(async () => {
    stage.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } });
  });
  expect(allText(tree)).toContain('1 / 2');
  expect(selectionAsync).toHaveBeenCalledTimes(1);

  selectionAsync.mockClear();
  await act(async () => {
    stage.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } });
  });
  expect(allText(tree)).toContain('1 / 2');
  expect(selectionAsync).not.toHaveBeenCalled();
});

// ─── Grid -> viewer hero morph (item 15, D31) ──────────────────────────────
//
// The morph owns the open/close transition only; item 13's suppression gate
// and paging must be exactly as before when a morph origin rect is present.
// Reduce Motion flattening and the centre/instant fallback are pinned at the
// source level below (react-test-renderer never lays out, so the timed morph
// itself cannot be driven here — same posture as the gesture pins above).

test('suppression still withholds the bodyweight line with the hero morph present (fail-closed)', async () => {
  usePhotoSuppression.mockReturnValue(true);
  const tree = await mount(baseProps({ originRect: { x: 20, y: 300, width: 120, height: 120 } }));
  // The high-risk numeric-over-a-body line stays withheld even with the morph
  // origin supplied — the morph never touches the suppression gate.
  expect(allText(tree)).not.toContain('72.4');
});

test('paging stays available (pure viewing) with the hero morph present', async () => {
  usePhotoSuppression.mockReturnValue(false);
  const tree = await mount(baseProps({ originRect: { x: 20, y: 300, width: 120, height: 120 } }));
  const stage = tree.root.findAll(
    (n) => n.props && typeof n.props.onAccessibilityAction === 'function',
  )[0];
  expect(stage.props.accessibilityActions).toEqual([
    { name: 'increment', label: 'Next photo' },
    { name: 'decrement', label: 'Previous photo' },
  ]);
});

test('Reduce Motion disables the morph and keeps the original fade/instant Modal open', () => {
  // Source-level: the morph only arms when an origin rect is present AND
  // Reduce Motion is off; the Modal falls back to the exact prior
  // reduceMotion ? 'none' : 'fade' behaviour when the morph is off.
  expect(SOURCE).toContain("const morphEnabled = !!originRect\n    && !reduceMotion");
  expect(SOURCE).toContain("animationType={morphEnabled ? 'none' : (reduceMotion ? 'none' : 'fade')}");
});

test('the morph overlay transform is a pure-arithmetic worklet (no theme reads)', () => {
  // Overlay geometry is interpolated from morph + measured rects only, the
  // same pure-arithmetic worklet discipline item 13 used for clampAxis.
  expect(SOURCE).toContain('const overlayStyle = useAnimatedStyle(() => {');
  expect(SOURCE).toMatch(/const scaleX = interpolate\(morph\.value, \[0, 1\], \[oW \/ dw, 1\]\);/);
  expect(SOURCE).toContain("morph.value = withTiming(0, { duration: motion.exit }");
});

test('a single-photo gallery gets no paging actions (nothing to page to)', async () => {
  const tree = await mount(baseProps({ photos: [PHOTOS[0]] }));
  const stage = tree.root.findAll(
    (n) => n.props && typeof n.props.onAccessibilityAction === 'function',
  )[0];
  expect(stage.props.accessibilityRole).toBe('image');
  expect(stage.props.accessibilityActions).toBeUndefined();
  expect(stage.props.accessibilityValue).toBeUndefined();
});

test('suppression still gates the comparison entry and bodyweight line around the new zoom/swipe surface (fail-closed)', async () => {
  usePhotoSuppression.mockReturnValue(true);
  const tree = await mount(baseProps());
  // The high-risk numeric-over-a-body line stays withheld...
  expect(allText(tree)).not.toContain('72.4');
  // ...while paging (a pure viewing action) is untouched by suppression.
  const stage = tree.root.findAll(
    (n) => n.props && typeof n.props.onAccessibilityAction === 'function',
  )[0];
  expect(stage.props.accessibilityActions).toEqual([
    { name: 'increment', label: 'Next photo' },
    { name: 'decrement', label: 'Previous photo' },
  ]);
});

// ─── Smart Invert stays off real photos (launch accessibility audit, AX-13) ─
//
// The audit found the main stage photo omitted accessibilityIgnoresInvertColors,
// so on iOS Smart Invert a user's own progress photo would render as a colour
// negative. Both the main stage image and the hero-morph overlay image now
// route through the shared ProgressPhotoImage (AX-13 fix), which always sets
// the flag; this pins the real render, not just the source.

test('AX-13: the main stage photo ignores Smart Invert', async () => {
  const tree = await mount(baseProps());
  const images = tree.root.findAll((n) => n.type === 'Image');
  expect(images.length).toBeGreaterThan(0);
  for (const img of images) {
    expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
  }
});

test('AX-13: the hero-morph overlay photo also ignores Smart Invert', async () => {
  const tree = await mount(baseProps({ originRect: { x: 20, y: 300, width: 120, height: 120 } }));
  const images = tree.root.findAll((n) => n.type === 'Image');
  // At least the stage image and the morph overlay image should be present.
  expect(images.length).toBeGreaterThanOrEqual(2);
  for (const img of images) {
    expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
  }
});

test('AX-13 source guard: both real-photo sites route through the shared ProgressPhotoImage', () => {
  expect(SOURCE).toContain("import ProgressPhotoImage from './ProgressPhotoImage';");
  expect(SOURCE).toContain('Animated.createAnimatedComponent(ProgressPhotoImage)');
  expect(SOURCE).toContain('<ProgressPhotoImage');
  // Never re-import expo-image's Image directly in this file (that would let
  // a future edit bypass the shared invert-ignore flag).
  expect(SOURCE).not.toMatch(/import\s*\{\s*Image\s*\}\s*from\s*'expo-image';/);
});

// D255 lane A: a tap outside keeps a typed note.
test('a typed note is saved when the person taps outside the note editor', async () => {
  const tree = await mount(baseProps());
  await act(async () => { findByLabel(tree, 'Add or edit a note')[0].props.onPress(); });
  const input = tree.root.findAll((n) => n.props.accessibilityLabel === 'Photo note' && typeof n.props.onChangeText === 'function')[0];
  await act(async () => { input.props.onChangeText('Morning light, fasted'); });
  await act(async () => { findByLabel(tree, 'Dismiss the note editor')[0].props.onPress(); });
  expect(upsertPhotoMeta).toHaveBeenCalledWith(USER_ID, NAME_A, { note: 'Morning light, fasted' });
});

test('tapping outside an unchanged note writes nothing', async () => {
  const tree = await mount(baseProps());
  await act(async () => { findByLabel(tree, 'Add or edit a note')[0].props.onPress(); });
  await act(async () => { findByLabel(tree, 'Dismiss the note editor')[0].props.onPress(); });
  expect(upsertPhotoMeta).not.toHaveBeenCalled();
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the viewer draws no body weight and keeps the photo, its date and its pose', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = useAppStore.getState().userProfile;
  try {
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        act(() => { useAppStore.setState({ userProfile: { ...before, hideNumbers } }); });
        return mount(baseProps());
      },
      keeps: ['Front', 'Pose'],
    });
  } finally { act(() => { useAppStore.setState({ userProfile: before }); }); }
});
