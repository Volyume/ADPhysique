/**
 * ProgressPhotosScreen with the redesign on (LOC-742 plan section 3, Step 6;
 * spec docs/design/loc742-step6-progress-spec.md; review item 53).
 *
 * What this suite pins and why:
 *  - when photos are suppressed (calm mode, an open flag or a failed read: the
 *    one `usePhotoSuppression` gate), a scored set's card says so in ONE line
 *    ("The score, leanness, change and confidence figures are hidden.") where the
 *    live screen drew four cells that each read "Hidden". What is withheld is the
 *    same four figures: no score, band, change or confidence figure appears in
 *    either form;
 *  - unsuppressed, the four cells are drawn as before and the line is absent;
 *  - LOC-867 (piece 10): the Progress photos screen is drawn in the one approved layout, so the line is the same with
 *    the redesign flag off; the four "Hidden" cells no longer exist in any state, and none of the four figures is drawn.
 * Reuses the render and mock scaffold of ProgressPhotosScreen.checkInValueLine.test.js.
 */
import { act } from 'react-test-renderer';

let mockRedesign = true;
const mockThemes = {};
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  // Built once per flag value, as the real hook memoises it: a fresh palette on every call made each
  // render of a screen that calls useTheme in many components slow enough to time out under load.
  default: () => { const k = String(mockRedesign); return (mockThemes[k] = mockThemes[k] || require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' })); },
}));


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

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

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


const { PHOTO_FIGURES_HIDDEN_LINE } = require('../../lib/progress/progressHome');

const scans = () => [eligibleScan('scan-new', NEW)];
const cardJson = (tree) => JSON.stringify(checkInFor(tree, NEW));
const hiddenCells = (json) => (json.match(/"Hidden"/g) || []).length;

beforeEach(() => { mockRedesign = true; });
afterEach(() => jest.clearAllMocks());

// LOC-867: an Earlier sets row is its own way of drawing a set. Under the shared withhold it draws the one line and
// none of the four figures, the weight or the receipt (the mutation that removed the row's `!suppressed` gate survived
// before this test).
describe('an Earlier sets row under the withhold', () => {
  const { progressScanAssessmentCopy } = require('../../lib/progressScanAnalysis');
  const { getPhotoMetaMap } = require('../../lib/progressPhotoMeta');
  const scoredScan = (id, photo, score) => {
    const physiqueAssessment = { visualLeannessScore: score, scanConfidenceTier: 'high', leannessBandLabel: 'Lean', scanConfidenceLabel: 'High', progressSignalLabel: 'Improving' };
    return eligibleScan(id, photo, {
      signals: { physiqueAssessment },
      copySummary: progressScanAssessmentCopy(physiqueAssessment),
      deltaExplanation: { comparisonStatus: 'comparable', summary: 'Your waist signal is narrower than last time.' },
    });
  };
  const withWeights = () => getPhotoMetaMap.mockImplementation(async (names) => {
    const m = {};
    for (const n of names) m[n] = { name: n, takenAt: parseInt(n, 10), pose: null, weightKg: 81.2, note: 'Morning, fasted' };
    return m;
  });

  test('suppressed: the hidden line is drawn, and no figure, weight or receipt', async () => {
    withWeights();
    const tree = await render([NEW, OLD], { scans: [scoredScan('s-new', NEW, 66), scoredScan('s-old', OLD, 42)], suppressed: true });
    const text = flattenText(setJson(tree, OLD.ts));
    expect(text).toContain(PHOTO_FIGURES_HIDDEN_LINE);
    expect(text).not.toMatch(/Score|Leanness|Confidence|Lean\b|42|81|\d+\s*st|\d+\s*lb|narrower than last time|Hidden/);
  });

  test('not suppressed: the same row draws its figures, its weight and its receipt', async () => {
    withWeights();
    const tree = await render([NEW, OLD], { scans: [scoredScan('s-new', NEW, 66), scoredScan('s-old', OLD, 42)], suppressed: false });
    const text = flattenText(setJson(tree, OLD.ts));
    expect(text).not.toContain(PHOTO_FIGURES_HIDDEN_LINE);
    expect(text).toContain('Score 42/100');
    expect(text).toMatch(/\d+\s*st\s*\d+\s*lb|\d+(\.\d)?\s*kg/); // the weight, in the person's unit
    expect(text).toContain('narrower than last time');
  });
});

describe('hidden photo figures (review item 53)', () => {
  test('suppressed with the redesign on: one line, and none of the four figures', async () => {
    const json = cardJson(await render([NEW, OLD], { scans: scans(), suppressed: true }));
    expect(json).toContain(PHOTO_FIGURES_HIDDEN_LINE);
    expect(json).toContain('photo-figures-hidden');
    expect(hiddenCells(json)).toBe(0);
    // Nothing of the score, band, change or confidence is drawn (the same withhold as the four "Hidden" cells).
    expect(json).not.toMatch(/"Lean"|"Moderate"|"High"|"66"|Show anyway/);
  });

  test('suppressed with the redesign off: the same one line (LOC-867: the screen has one layout, the four "Hidden" cells are gone)', async () => {
    mockRedesign = false;
    const json = cardJson(await render([NEW, OLD], { scans: scans(), suppressed: true }));
    expect(hiddenCells(json)).toBe(0);
    expect(json).toContain(PHOTO_FIGURES_HIDDEN_LINE);
    expect(json).not.toMatch(/"Lean"|"Moderate"|"High"|"66"|Show anyway/);
  });

  test('not suppressed with the redesign on: the figures are drawn and the line is absent', async () => {
    const json = cardJson(await render([NEW, OLD], { scans: scans(), suppressed: false }));
    expect(json).not.toContain(PHOTO_FIGURES_HIDDEN_LINE);
    expect(hiddenCells(json)).toBe(0);
    expect(json).toContain('Lean');
  });

  test('the line is one fixed sentence that names no reason (calm mode, flag and failed read read alike)', () => {
    expect(PHOTO_FIGURES_HIDDEN_LINE).toBe('The score, leanness, change and confidence figures are hidden.');
    expect(PHOTO_FIGURES_HIDDEN_LINE).not.toMatch(/calm|flag|eating|screening|failed/i);
  });
});
