/**
 * D231 (app layout rework, 2026-10-22): the Athlete profile is retired and its
 * Volyume Score "goes to Progress photos" (owner answer, verbatim: "Retire it,
 * move its parts (Recommended)"). The screen already carries the score for
 * every photo set (Score, Leanness, Change, Confidence on each card, newest
 * first by default) and the persistent "how this works" tooltip on the Photo
 * library title, so nothing was duplicated onto it; this suite pins that the
 * part lives here with the rule the profile tile carried (D228 item 2, Wave 4
 * suppression unification): under calm mode, an open ED flag or a failed read
 * (usePhotoSuppression, plus the screen's own raw wellbeing read) NO score, band,
 * change or confidence prints and NO body composition figure prints in its
 * place. The old tile's fall-through to a logged body fat percentage has no
 * counterpart here: this screen never reads body composition at all.
 * It is a score from the person's own photos, never described as a body fat
 * measurement (the glossary line says so).
 *
 * Same render scaffold as ProgressPhotosScreen.checkInValueLine.test.js.
 */
import { act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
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
  AnimatedFlashList: ({
    data = [],
    renderItem,
    ListHeaderComponent,
    ListEmptyComponent,
    ...props
  }) => {
    const React = require('react');
    return React.createElement('FlatList', {
      ...props,
      data,
      renderItem,
      ListHeaderComponent,
      ListEmptyComponent,
    });
  },
}));
jest.mock('../../lib/wellbeing', () => ({
  WELLBEING_KEY: jest.requireActual('../../lib/wellbeing').WELLBEING_KEY,
  isCalm: (m) => m === 'calm',
}));
jest.mock('../../lib/progressPhotos', () => ({
  listProgressPhotos: jest.fn(),
  saveProgressPhoto: jest.fn(),
  deleteProgressPhoto: jest.fn(async () => true),
  markPhotosOwner: jest.fn(),
}));
jest.mock('../../lib/progressPhotoMeta', () => ({
  getPhotoMetaMap: jest.fn(async (names) => {
    const m = {};
    for (const n of names) m[n] = { name: n, takenAt: parseInt(n, 10), pose: null, weightKg: null, note: null };
    return m;
  }),
  deletePhotoMeta: jest.fn(async () => true),
}));
jest.mock('../../lib/progressScanStore', () => ({
  addProgressScanAsset: jest.fn(async () => true),
  createProgressScanSession: jest.fn(async () => ({ id: 'scan-test' })),
  detachProgressScanPhoto: jest.fn(async () => true),
  deleteProgressScanSession: jest.fn(async () => true),
  finishProgressScanSession: jest.fn(async () => true),
  listProgressScanEntries: jest.fn(async () => []),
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

import { create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import { WELLBEING_KEY } from '../../lib/wellbeing';
import { listProgressPhotos } from '../../lib/progressPhotos';
import { listProgressScanEntries } from '../../lib/progressScanStore';
import { PROGRESS_SCAN_HIDE_EXACT_KEY } from '../../lib/progressScanPreferences';
import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import ProgressPhotosScreen from '../ProgressPhotosScreen';
import { setJson } from './progressPhotosSetNodes';

const mk = (y, m, d) => {
  const ts = new Date(y, m - 1, d).getTime();
  return { name: `${ts}.jpg`, uri: `file:///photos/${ts}.jpg`, ts };
};
const OLD = mk(2026, 1, 5);
const NEW = mk(2026, 6, 20);
const nav = { goBack: jest.fn(), navigate: jest.fn() };

function eligibleScan(id, photo, overrides = {}) {
  return {
    id,
    status: 'complete',
    requiredPosesComplete: true,
    capturedAt: photo.ts,
    signals: {
      physiqueAssessment: { visualLeannessScore: 66, scanConfidenceTier: 'moderate', leannessBandLabel: 'Lean' },
    },
    deltaExplanation: { comparisonStatus: 'comparable' },
    assets: [{ id: `${id}-front`, pose: 'front', photoName: photo.name, uri: photo.uri, takenAt: photo.ts }],
    ...overrides,
  };
}

async function flush() {
  await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
}

async function render(photos, { tier = 'pro', suppressed = false, scans = [] } = {}) {
  useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier, user: { id: 'u-test' } }));
  useAppStore.getState = () => ({ tier, user: { id: 'u-test' } });
  usePhotoSuppression.mockReturnValue(suppressed);
  await AsyncStorage.setItem(WELLBEING_KEY, 'unspecified');
  await AsyncStorage.setItem(PROGRESS_SCAN_HIDE_EXACT_KEY, 'false');
  listProgressPhotos.mockResolvedValue(photos);
  listProgressScanEntries.mockResolvedValue(scans);
  let tree;
  await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
  await flush();
  return tree;
}

// LOC-867: a set is the Latest set block or an Earlier sets row, read by the time it was taken.
function checkInFor(tree, photo) {
  return setJson(tree, photo.ts);
}

afterEach(() => jest.clearAllMocks());

// Flag on (LOC-742 Step 6, review item 53): under the same `suppressed` gate the
// four cells (Score, Leanness, Change, Confidence) are not drawn at all; the
// card says once, in one line and naming no reason, that those four figures
// are hidden. Same protection as the old four "Hidden" cells: no figure, no
// cell, only the one line.
// LOC-1217 (F-102): the one line now says why: calm mode by the register's words, anything else by the plain line.
function expectFiguresHiddenOnce(card, line = 'Scores are off for now, to keep this space calm.') {
  expect(card).toContain('testID":"photo-figures-hidden"');
  expect(card.split(line)).toHaveLength(2);
  for (const label of ['Score', 'Leanness', 'Change', 'Confidence']) expect(card).not.toContain(`"${label}"`);
  expect(card).not.toContain('"Hidden"'); // the word as a cell's value (an icon's accessibilityElementsHidden is not a cell)
}

const fs = require('fs');
const path = require('path');
const { GLOSSARY } = require('../../lib/coachGlossary');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'ProgressPhotosScreen.js'), 'utf8');
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

function tooltips(tree) {
  return tree.root.findAll((n) => n.props && n.props.text === GLOSSARY.volyumeScore);
}

describe('D231: the Volyume Score lives on Progress photos, with its show rule', () => {
  // LOC-1217 (owner answer 11 Dec 2026, s4): the number and the band ladder are no longer shown (F-105, F-108).
  test('the newest set card prints Change and Confidence from the scan, and no score or band', async () => {
    const scans = [eligibleScan('scan-new', NEW)];
    const tree = await render([NEW, OLD], { scans });
    const card = JSON.stringify(checkInFor(tree, NEW));
    expect(card).not.toMatch(/66|\/100|"Lean"/);
    for (const label of ['Change', 'Confidence']) expect(card).toContain(`"${label}"`);
    for (const label of ['Score', 'Leanness']) expect(card).not.toContain(`"${label}"`);
    expect(card).not.toContain('"Hidden"'); // the word as a cell's value (an icon's accessibilityElementsHidden is not a cell)
  });

  test('the persistent "how this works" tooltip carries the Volyume Score line, which says it is not a body fat measurement', async () => {
    const tree = await render([NEW, OLD], { scans: [eligibleScan('scan-new', NEW)] });
    expect(tooltips(tree).length).toBeGreaterThan(0);
    expect(GLOSSARY.volyumeScore).toMatch(/not a body fat measurement/);
  });

  test('under photo suppression (calm mode, an open flag, a failed read) every score cell reads Hidden and no figure prints', async () => {
    const tree = await render([NEW, OLD], { scans: [eligibleScan('scan-new', NEW)], suppressed: true });
    const card = JSON.stringify(checkInFor(tree, NEW));
    expect(card).not.toContain('66/100');
    expect(card).not.toContain('"Lean"');
    expectFiguresHiddenOnce(card);
    expect(card).not.toMatch(/body fat/i);
  });

  test('under the screen\'s own raw calm read alone (hook says not suppressed) the cells are Hidden too: the stricter of the two wins', async () => {
    const scans = [eligibleScan('scan-new', NEW)];
    useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier: 'pro', user: { id: 'u-test' } }));
    usePhotoSuppression.mockReturnValue(false);
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await AsyncStorage.setItem(PROGRESS_SCAN_HIDE_EXACT_KEY, 'false');
    listProgressPhotos.mockResolvedValue([NEW, OLD]);
    listProgressScanEntries.mockResolvedValue(scans);
    let tree;
    await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
    await flush();
    const card = JSON.stringify(checkInFor(tree, NEW));
    expect(card).not.toContain('66/100');
    expectFiguresHiddenOnce(card, 'Scores are off while you have calmer mode on.');
  });

  test('this screen never reads or prints a body fat percentage (the old tile\'s fall-through has no counterpart)', () => {
    const src = code(SOURCE);
    expect(src).not.toMatch(/getLatestBodyComposition|bodyFatPercent|bodyFatLoggedAt/);
  });

  test('the show rule is the shared fail-closed one: the hook, then the screen\'s own calm read', () => {
    expect(SOURCE).toMatch(/import usePhotoComparisonSuppression from '\.\.\/hooks\/usePhotoComparisonSuppression'/);
    expect(SOURCE).toMatch(/const photoSuppressed = usePhotoComparisonSuppression\(userId\);/);
    expect(SOURCE).toMatch(/const suppressed = photoSuppressed \|\| calm;/);
    // LOC-1217: the cells are built through the contract under the same verdict and drawn only outside it.
    expect(SOURCE).toMatch(/buildScoreTierContract\(scan, \{ suppressed \}\)/);
    expect(SOURCE).toMatch(/const fields = m\.scanSummary && !suppressed/);
    expect(SOURCE).toMatch(/const cells = m\.scanSummary && !suppressed \? m\.scanSummary : null;/);
  });
});
