/**
 * ProgressPhotosScreen — the ADD flow with the "Photo details" step
 * (progress-photos DATING upgrade).
 *
 * Pins the core new behaviour: picking an image no longer saves silently at
 * file-time. It opens the calm Photo details step, and only on confirm does it
 * saveProgressPhoto(uri, undefined, userId) THEN upsertPhotoMeta(userId, name, { takenAt, pose }),
 * which snapshots the weigh-in nearest the CHOSEN date. This is what makes the
 * founder's target scenario work: add last week's photo today, set the date to
 * last week, and it indexes under last week with last week's weight.
 *
 * The four heavy child surfaces are stubbed to inert hosts; PhotoDetailsSheet is
 * REAL so the date/pose collection is exercised end to end. The native date
 * picker is stubbed via moduleNameMapper.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({
    data = [],
    renderItem,
    ListHeaderComponent,
    ListEmptyComponent,
    ...props
  }) => {
    const React = require('react');
    const renderComponent = (Component, key) => {
      if (!Component) return null;
      if (typeof Component === 'function') return React.createElement(Component, { key });
      return React.cloneElement(Component, { key });
    };
    const children = [
      renderComponent(ListHeaderComponent, 'header'),
      ...(data.length
        ? data.map((item, index) => React.createElement(React.Fragment, { key: item.key || index }, renderItem({ item, index })))
        : [renderComponent(ListEmptyComponent, 'empty')]),
    ].filter(Boolean);
    return React.createElement('FlatList', {
      ...props,
      data,
      renderItem,
      ListHeaderComponent,
      ListEmptyComponent,
    }, children);
  },
}));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: (...a) => mockToastShow(...a) }) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/wellbeing', () => ({
  WELLBEING_KEY: jest.requireActual('../../lib/wellbeing').WELLBEING_KEY,
  isCalm: (m) => m === 'calm',
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// AppAlert is driven so we can pick "Choose from photos".
const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAppAlert(...a) }));

// The image picker (native): granted permission, one asset.
const mockLaunchLibrary = jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///picked.jpg' }] }));
jest.mock('expo-image-picker', () => ({
  __esModule: true,
  MediaTypeOptions: { Images: 'Images' },
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: (...a) => mockLaunchLibrary(...a),
}));

jest.mock('../../lib/progressPhotos', () => ({
  listProgressPhotos: jest.fn(async () => []),
  saveProgressPhoto: jest.fn(async () => ({ name: '1700000000000.jpg', uri: 'file:///photos/1700000000000.jpg', ts: 1700000000000 })),
  deleteProgressPhoto: jest.fn(async () => true),
  markPhotosOwner: jest.fn(),
}));
jest.mock('../../lib/progressPhotoMeta', () => ({
  getPhotoMetaMap: jest.fn(async () => ({})),
  deletePhotoMeta: jest.fn(async () => true),
  upsertPhotoMeta: jest.fn(async () => ({})),
}));
jest.mock('../../lib/progressScanStore', () => ({
  createProgressScanSession: jest.fn(async (_userId, opts = {}) => ({ id: 'scan-1', capturedAt: opts.capturedAt })),
  addProgressScanAsset: jest.fn(async () => ({ id: 'asset-1' })),
  detachProgressScanPhoto: jest.fn(async () => true),
  deleteProgressScanSession: jest.fn(async () => true),
  finishProgressScanSession: jest.fn(async () => ({ id: 'scan-1' })),
  listProgressScanEntries: jest.fn(async () => []),
}));
jest.mock('../../lib/progressScanVision', () => ({
  analyseProgressScanPhoto: jest.fn(async () => ({ ok: true })),
  assetFieldsFromVisionResult: jest.fn(() => ({
    qualityScore: 0.9,
    lightingScore: 0.9,
    blurScore: 0.9,
    framingScore: 0.9,
    segmentationConfidence: 0.9,
    signals: { modelBacked: true, quality: { lightingScore: 0.9, framingScore: 0.9 } },
  })),
  retakeCopyForVisionResult: jest.fn(() => null),
}));
jest.mock('../../lib/progressScanPreferences', () => ({
  getProgressScanCapturePreferences: jest.fn(async () => ({ timerSeconds: 10 })),
  getProgressScanHideExactPreference: jest.fn(async () => false),
  setProgressScanHideExactPreference: jest.fn(async () => {}),
  getSeenRecalibrationScanIds: jest.fn(async () => []),
  markRecalibrationNoteSeen: jest.fn(async () => {}),
  // p9 / F-100 (LOC-1217): the photo disclosure is agreed in these flows unless a test says otherwise.
  getProgressPhotoDisclosureAgreed: jest.fn(async () => true),
  setProgressPhotoDisclosureAgreed: jest.fn(async () => {}),
}));
jest.mock('../../lib/database', () => ({
  // LOC-876 s3: photos are for adults; the fixture person is one.
  getUserBodyProfile: jest.fn(async () => ({ dateOfBirth: '1990-01-01' })),
}));
jest.mock('../../hooks/usePhotoSuppression', () => ({ __esModule: true, default: jest.fn(() => false) }));

const stub = (name) => ({ __esModule: true, default: (props) => {
  const React = require('react');
  return React.createElement(name, props);
} });
jest.mock('../../components/ProgressPhotoViewer', () => stub('ProgressPhotoViewer'));
jest.mock('../../components/ProgressPhotoCompare', () => stub('ProgressPhotoCompare'));
jest.mock('../../components/ProgressGhostCapture', () => stub('ProgressGhostCapture'));
jest.mock('../../components/BeforeAfterShareSheet', () => stub('BeforeAfterShareSheet'));

import useAppStore from '../../store/useAppStore';
import { listProgressPhotos, saveProgressPhoto } from '../../lib/progressPhotos';
import { getPhotoMetaMap, upsertPhotoMeta } from '../../lib/progressPhotoMeta';
import { createProgressScanSession, addProgressScanAsset, finishProgressScanSession } from '../../lib/progressScanStore';
import { analyseProgressScanPhoto, retakeCopyForVisionResult } from '../../lib/progressScanVision';
import ProgressPhotosScreen from '../ProgressPhotosScreen';

const USER_ID = 'u-add-1';
const nav = { goBack: jest.fn() };

async function flush() {
  await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
}

async function render({ tier = 'pro' } = {}) {
  useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier, user: { id: USER_ID } }));
  useAppStore.getState = () => ({ tier, user: { id: USER_ID } });
  let tree;
  await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
  await flush();
  return tree;
}

function pressLabel(tree, label) {
  const node = tree.root.findAll(
    (n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function',
  )[0];
  if (!node) throw new Error(`No pressable labelled "${label}"`);
  return act(async () => { node.props.onPress(); });
}

function hasPressableLabel(tree, label) {
  return tree.root.findAll(
    (n) => typeof n.type === 'string' && n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function',
  ).length > 0;
}

function allTexts(tree) {
  return tree.root
    .findAll((n) => typeof n.type === 'string' && n.type === 'Text')
    .map((t) => {
      const walk = (node) => {
        if (node == null) return '';
        if (typeof node === 'string' || typeof node === 'number') return String(node);
        if (Array.isArray(node)) return node.map(walk).join('');
        return walk(node.children);
      };
      return walk(t.props.children);
    });
}

async function openImportScanDateStep(tree) {
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  await pressLabel(tree, 'Import photo set');
}

async function importFrontScanPhoto(tree) {
  await openImportScanDateStep(tree);
  await flush();
  await pressLabel(tree, 'Import photos for this photo set');
}

async function approveScanReview(tree) {
  expect(allTexts(tree).join(' ')).toContain('Check front photo');
  expect(tree.root.findAll(
    (n) => n.props?.source?.uri === 'file:///photos/1700000000000.jpg',
  ).length).toBeGreaterThan(0);
  expect(analyseProgressScanPhoto).not.toHaveBeenCalled();
  await pressLabel(tree, 'Use photo');
  await flush();
}

beforeEach(() => jest.clearAllMocks());

test('add photos sheet presents guided capture and import as the two scan paths', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');

  expect(mockAppAlert).not.toHaveBeenCalled();
  const copy = allTexts(tree).join(' ');
  expect(copy).toContain('Add your first set');
  expect(copy).toContain('Add a new set from the camera or your photo library.');
  expect(copy).toContain('Use front, back and side photos.');
  expect(copy).toContain('Take a new photo set');
  expect(copy).toContain('Import a photo set');
  expect(copy).not.toContain('For new photos taken today.');
  expect(copy).not.toContain('For older photos already on your phone.');
  expect(copy).not.toContain('Choose the front relaxed photo');
  expect(hasPressableLabel(tree, 'Start photo set')).toBe(true);
  expect(hasPressableLabel(tree, 'Import photo set')).toBe(true);
  expect(hasPressableLabel(tree, 'Choose from photos')).toBe(false);
});

// p9 / F-100 (LOC-1217, owner answer 11 Dec 2026). Before LOC-1217, Add went straight to the capture sheet and the
// explainer only appeared after a set had been scored.
describe('the photo disclosure is agreed before the first capture (F-100)', () => {
  const prefs = require('../../lib/progressScanPreferences');

  test('not yet agreed: Add opens the disclosure, not the capture sheet; Not now captures nothing', async () => {
    prefs.getProgressPhotoDisclosureAgreed.mockResolvedValueOnce(false);
    mockAppAlert.mockImplementation(() => {});
    const tree = await render();
    await pressLabel(tree, 'Add your first set of photos');
    await flush();
    expect(hasPressableLabel(tree, 'Agree and continue')).toBe(true);
    expect(hasPressableLabel(tree, 'Start photo set')).toBe(false);
    expect(allTexts(tree).join(' ')).toContain('It gives no score and no body rating.');
    await pressLabel(tree, 'Not now');
    await flush();
    expect(prefs.setProgressPhotoDisclosureAgreed).not.toHaveBeenCalled();
    expect(hasPressableLabel(tree, 'Start photo set')).toBe(false);
    expect(createProgressScanSession).not.toHaveBeenCalled();
  });

  test('agreeing stores the answer and carries on to the capture choice', async () => {
    prefs.getProgressPhotoDisclosureAgreed.mockResolvedValueOnce(false);
    mockAppAlert.mockImplementation(() => {});
    const tree = await render();
    await pressLabel(tree, 'Add your first set of photos');
    await flush();
    await pressLabel(tree, 'Agree and continue');
    await flush();
    expect(prefs.setProgressPhotoDisclosureAgreed).toHaveBeenCalledTimes(1);
    expect(hasPressableLabel(tree, 'Start photo set')).toBe(true);
    expect(hasPressableLabel(tree, 'Agree and continue')).toBe(false);
  });

  test('once agreed, the text can still be re-read, with nothing to agree to', async () => {
    mockAppAlert.mockImplementation(() => {});
    const tree = await render();
    await pressLabel(tree, 'About photo readings');
    await flush();
    expect(hasPressableLabel(tree, 'Close')).toBe(true);
    expect(hasPressableLabel(tree, 'Agree and continue')).toBe(false);
  });
});

test('importing photos asks for the photo set date before touching the library', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await openImportScanDateStep(tree);
  await flush();
  const importAction = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Import photos for this photo set');
  expect(importAction.length).toBeGreaterThan(0);
  expect(createProgressScanSession).not.toHaveBeenCalled();
  expect(saveProgressPhoto).not.toHaveBeenCalled();
  expect(upsertPhotoMeta).not.toHaveBeenCalled();
});

test('confirming the photo set date imports the first photo into the scan pipeline', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await importFrontScanPhoto(tree);
  await flush();

  expect(createProgressScanSession).toHaveBeenCalledWith(USER_ID, expect.objectContaining({ capturedAt: expect.any(Number) }));
  expect(saveProgressPhoto).toHaveBeenCalledWith('file:///picked.jpg', undefined, USER_ID);
  expect(upsertPhotoMeta).toHaveBeenCalledTimes(1);
  const [uid, name, patch] = upsertPhotoMeta.mock.calls[0];
  expect(uid).toBe(USER_ID);
  expect(name).toBe('1700000000000.jpg');
  expect(patch.pose).toBe('front');
  // Today by default.
  const startOfToday = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); })();
  expect(patch.takenAt).toBeGreaterThanOrEqual(startOfToday);
  await approveScanReview(tree);
  expect(analyseProgressScanPhoto).toHaveBeenCalledWith({ uri: 'file:///photos/1700000000000.jpg', pose: 'front' });
  expect(addProgressScanAsset).toHaveBeenCalledWith(USER_ID, 'scan-1', expect.objectContaining({
    pose: 'front',
    photoName: '1700000000000.jpg',
    takenAt: patch.takenAt,
  }));
});

test('camera scan captures show the photo preview before analysis runs', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  await pressLabel(tree, 'Start photo set');
  await flush();

  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  expect(capture).toBeTruthy();
  await act(async () => {
    capture.props.onCaptured('1700000000000.jpg', {
      name: '1700000000000.jpg',
      uri: 'file:///photos/1700000000000.jpg',
      ts: 1700000000000,
    });
    await Promise.resolve();
  });
  await flush();

  expect(allTexts(tree).join(' ')).toContain('Check front photo');
  expect(tree.root.findAll(
    (n) => n.props?.source?.uri === 'file:///photos/1700000000000.jpg',
  ).length).toBeGreaterThan(0);
  expect(analyseProgressScanPhoto).not.toHaveBeenCalled();
  expect(mockAppAlert).not.toHaveBeenCalledWith(expect.stringContaining('Use this photo?'), expect.anything(), expect.anything(), expect.anything());

  await pressLabel(tree, 'Use photo');
  await flush();
  expect(analyseProgressScanPhoto).toHaveBeenCalledWith({ uri: 'file:///photos/1700000000000.jpg', pose: 'front' });
});

test('rapid route taps only start one guided photo set', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  const start = tree.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Start photo set' && typeof n.props.onPress === 'function',
  )[0];

  await act(async () => {
    start.props.onPress();
    start.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
  await flush();

  expect(createProgressScanSession).toHaveBeenCalledTimes(1);
});

test('retake warning save action cannot insert the same scan asset twice', async () => {
  mockAppAlert.mockImplementation(() => {});
  retakeCopyForVisionResult.mockReturnValueOnce('The photo is not clear enough for a score.');
  let resolveAsset;
  addProgressScanAsset.mockImplementationOnce(() => new Promise((resolve) => {
    resolveAsset = () => resolve({ id: 'asset-1' });
  }));
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  await pressLabel(tree, 'Start photo set');
  await flush();

  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  await act(async () => {
    capture.props.onCaptured('1700000000000.jpg', {
      name: '1700000000000.jpg',
      uri: 'file:///photos/1700000000000.jpg',
      ts: 1700000000000,
    });
    await Promise.resolve();
  });
  await flush();
  await pressLabel(tree, 'Use photo');
  await flush();

  const retakeAlert = mockAppAlert.mock.calls.find((call) => call[0] === 'Retake this photo?');
  expect(retakeAlert).toBeTruthy();
  const saveButton = retakeAlert[2].find((button) => button.text === 'Save without a reading');
  await act(async () => {
    saveButton.onPress();
    saveButton.onPress();
    await Promise.resolve();
  });
  expect(addProgressScanAsset).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolveAsset();
    await Promise.resolve();
    await Promise.resolve();
  });
});

test('setting the imported photo set date to the past indexes the set under that day', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await openImportScanDateStep(tree);
  await flush();

  const field = tree.root.findAll(
    (n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith('Change photo set date')
      && typeof n.props.onPress === 'function',
  )[0];
  await act(async () => { field.props.onPress(); });

  const dtp = tree.root.findAll((n) => n.type === 'DateTimePicker')[0];
  const wk = new Date();
  wk.setDate(wk.getDate() - 7);
  const pastDay = new Date(wk.getFullYear(), wk.getMonth(), wk.getDate()).getTime();
  await act(async () => { dtp.props.onChange({ type: 'set' }, new Date(pastDay)); });

  await pressLabel(tree, 'Import photos for this photo set');
  await flush();

  expect(createProgressScanSession).toHaveBeenCalledWith(USER_ID, expect.objectContaining({ capturedAt: pastDay }));
  const patch = upsertPhotoMeta.mock.calls[0][2];
  expect(patch.takenAt).toBe(pastDay);
  await approveScanReview(tree);
  expect(addProgressScanAsset).toHaveBeenCalledWith(USER_ID, 'scan-1', expect.objectContaining({
    takenAt: pastDay,
  }));
});

// Progress-photos wave 2 (founder gate F2 = tag route, F3 baseline framing).
// The quick camera/library route is reached today via the guided ghost
// camera's fallback (onFallback -> pickFrom('library') when no scan flow is
// active), which is exactly the pickFrom() code path these pin.
async function quickAddViaFallback(tree, uri = 'file:///picked.jpg') {
  mockLaunchLibrary.mockImplementationOnce(async () => ({ canceled: false, assets: [{ uri }] }));
  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  expect(capture).toBeTruthy();
  await act(async () => {
    capture.props.onFallback();
    await Promise.resolve();
  });
  await flush();
}

test('quick-add photos are permanently tagged unscored and never run analysis', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await quickAddViaFallback(tree);

  expect(allTexts(tree).join(' ')).toContain('Photo details');
  await pressLabel(tree, 'Set pose to Front');
  await pressLabel(tree, 'Save the progress photo');
  await flush();

  expect(saveProgressPhoto).toHaveBeenCalledWith('file:///picked.jpg', undefined, USER_ID);
  expect(upsertPhotoMeta).toHaveBeenCalledTimes(1);
  const [uid, name, patch] = upsertPhotoMeta.mock.calls[0];
  expect(uid).toBe(USER_ID);
  expect(name).toBe('1700000000000.jpg');
  expect(patch.pose).toBe('front');
  expect(patch.unscored).toBe(true);
  // The uniform pipeline rule (scoring blueprint §4): a quick-add photo never
  // runs the vision pipeline and never becomes a scan asset.
  expect(analyseProgressScanPhoto).not.toHaveBeenCalled();
  expect(addProgressScanAsset).not.toHaveBeenCalled();
  expect(createProgressScanSession).not.toHaveBeenCalled();
});

// Founder decision 2026-07-09 (widening the F2 tag route): a guided single
// photo (the non-scan ghost-overlay route) is captured OUTSIDE any scan flow
// and can never become a scan asset either, so it gets the SAME permanent
// unscored tag as a quick-add. This closes the narrow same-day-fallback edge
// a check-in built entirely from guided singles could otherwise hit (wave 2's
// resolveScanForCheckIn fence only ever checked the unscored flag itself).
test('a guided single photo (non-scan ghost capture) is permanently tagged unscored', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  // No route pressed: ProgressGhostCapture is always mounted (every Modal in
  // this screen renders its children regardless of `visible`, same as the
  // resultsContract suite relies on), and `scanFlow` is still its pristine
  // initial null here, exactly the "no scan flow active" case ghost capture's
  // own onCaptured branches on (screen ~1880-1883).
  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  expect(capture).toBeTruthy();
  await act(async () => {
    capture.props.onCaptured('1700000000000.jpg', {
      name: '1700000000000.jpg',
      uri: 'file:///photos/1700000000000.jpg',
      ts: 1700000000000,
    });
    await Promise.resolve();
  });
  await flush();

  expect(allTexts(tree).join(' ')).toContain('Photo details');
  await pressLabel(tree, 'Save the progress photo');
  await flush();

  expect(saveProgressPhoto).not.toHaveBeenCalled();
  expect(upsertPhotoMeta).toHaveBeenCalledTimes(1);
  const [uid, name, patch] = upsertPhotoMeta.mock.calls[0];
  expect(uid).toBe(USER_ID);
  expect(name).toBe('1700000000000.jpg');
  expect(patch.unscored).toBe(true);
  expect(analyseProgressScanPhoto).not.toHaveBeenCalled();
  expect(addProgressScanAsset).not.toHaveBeenCalled();
  expect(createProgressScanSession).not.toHaveBeenCalled();
});

test('a quick-add photo saved without a pose is not tagged for a pose and skips the baseline sentence', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await quickAddViaFallback(tree);
  await pressLabel(tree, 'Save the progress photo');
  await flush();

  const patch = upsertPhotoMeta.mock.calls[0][2];
  expect(patch.pose).toBeNull();
  expect(patch.unscored).toBe(true);
  expect(mockToastShow).not.toHaveBeenCalledWith(expect.stringContaining('These become your reference set.'), expect.anything());
});

test('the first-ever photo of a pose shows the baseline framing sentence exactly once', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await quickAddViaFallback(tree);
  await pressLabel(tree, 'Set pose to Front');
  await pressLabel(tree, 'Save the progress photo');
  await flush();

  expect(mockToastShow).toHaveBeenCalledWith(
    'Saved. These become your reference set.',
    { variant: 'success' },
  );
});

test('a second photo of an already-saved pose does not repeat the baseline sentence', async () => {
  mockAppAlert.mockImplementation(() => {});
  listProgressPhotos.mockResolvedValueOnce([
    { name: 'existing-front.jpg', uri: 'file:///existing-front.jpg', ts: 1690000000000 },
  ]);
  getPhotoMetaMap.mockResolvedValueOnce({
    'existing-front.jpg': {
      takenAt: 1690000000000, pose: 'front', weightKg: null, note: null, unscored: false,
    },
  });
  const tree = await render();
  await quickAddViaFallback(tree);
  await pressLabel(tree, 'Set pose to Front');
  await pressLabel(tree, 'Save the progress photo');
  await flush();

  expect(upsertPhotoMeta.mock.calls[0][2].pose).toBe('front');
  expect(mockToastShow).not.toHaveBeenCalledWith(
    'Saved. These become your reference set.',
    expect.anything(),
  );
});

test('finishScan re-entrancy guard: rapid double-tap on Finish without side produces exactly one session mutation', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  await pressLabel(tree, 'Start photo set');
  await flush();

  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];

  await act(async () => {
    capture.props.onCaptured('front.jpg', { name: 'front.jpg', uri: 'file:///photos/front.jpg', ts: 1700000000000 });
    await Promise.resolve();
  });
  await flush();
  await pressLabel(tree, 'Use photo');
  await flush();

  // F-099 (LOC-1217): no "Front saved" alert. The camera stays on, now on the back pose, with an inline banner.
  const captureNow = () => tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  expect(mockAppAlert.mock.calls.find((call) => call[0] === 'Front saved')).toBeUndefined();
  expect(captureNow().props.pose).toBe('back');
  expect(captureNow().props.banner.text).toMatch(/^Front saved\. Turn around for the back photo\./);

  await act(async () => {
    captureNow().props.onCaptured('back.jpg', { name: 'back.jpg', uri: 'file:///photos/back.jpg', ts: 1700000000001 });
    await Promise.resolve();
  });
  await flush();
  await pressLabel(tree, 'Use photo');
  await flush();

  expect(mockAppAlert.mock.calls.find((call) => call[0] === 'Back saved')).toBeUndefined();
  expect(captureNow().props.pose).toBe('side');
  const { banner } = captureNow().props;
  expect(banner.text).toMatch(/^Back saved\./);
  expect(banner.actionLabel).toBe('Finish without side');

  await act(async () => {
    banner.onAction();
    banner.onAction();
    await Promise.resolve();
    await Promise.resolve();
  });
  await flush();

  expect(finishProgressScanSession).toHaveBeenCalledTimes(1);
});

test('the continue-after-pose entry path (final pose double-tap) also produces exactly one session mutation', async () => {
  mockAppAlert.mockImplementation(() => {});
  const tree = await render();
  await pressLabel(tree, 'Add your first set of photos');
  await flush();
  await pressLabel(tree, 'Start photo set');
  await flush();

  const capture = tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];

  await act(async () => {
    capture.props.onCaptured('front.jpg', { name: 'front.jpg', uri: 'file:///photos/front.jpg', ts: 1700000000000 });
    await Promise.resolve();
  });
  await flush();
  await pressLabel(tree, 'Use photo');
  await flush();
  // F-099: the flow moves straight on to the back pose, then the side pose, with no alert in between.
  const captureNow = () => tree.root.findAll((n) => n.type === 'ProgressGhostCapture')[0];
  expect(captureNow().props.pose).toBe('back');
  await act(async () => {
    captureNow().props.onCaptured('back.jpg', { name: 'back.jpg', uri: 'file:///photos/back.jpg', ts: 1700000000001 });
    await Promise.resolve();
  });
  await flush();
  await pressLabel(tree, 'Use photo');
  await flush();
  expect(captureNow().props.pose).toBe('side');
  expect(mockAppAlert).not.toHaveBeenCalled();

  await act(async () => {
    captureNow().props.onCaptured('side.jpg', { name: 'side.jpg', uri: 'file:///photos/side.jpg', ts: 1700000000002 });
    await Promise.resolve();
  });
  await flush();

  // Rapid double-tap on the final pose's own approval button. The second tap
  // reads the same (not-yet-re-rendered) scanReview state, so both fire the
  // same save; the asset dedup guard (scanSaveInFlightRef) then blocks the
  // duplicate before it ever reaches continueScanAfterPose, so finishScan is
  // reached exactly once via this entry path too.
  await act(async () => {
    const usePhoto = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Use photo' && typeof n.props.onPress === 'function',
    )[0];
    usePhoto.props.onPress();
    usePhoto.props.onPress();
    await Promise.resolve();
  });
  await flush();

  expect(addProgressScanAsset).toHaveBeenCalledTimes(3); // front, back, side (once each)
  expect(finishProgressScanSession).toHaveBeenCalledTimes(1);
});
