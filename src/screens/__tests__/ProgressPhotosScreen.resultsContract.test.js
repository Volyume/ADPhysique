/**
 * Progress-photos wave 3 (results-ui-and-copy-blueprint.md, governing;
 * scoring-accuracy-and-validation-blueprint.md §5/§9): the tier rendered
 * contract on the timeline "score row", receipts, the confidence-chip
 * regression guard, suppression, the recalibration note (once only), and the
 * meaning moment (once only, before the first score render).
 *
 * Harness mirrors ProgressPhotosScreen.compare.test.js (same mocks); this
 * file additionally drives the real progressScanPreferences module against
 * the real (mocked-in-jest-setup) AsyncStorage, clearing it per test, so the
 * once-only persistence claims are pinned against real storage rather than a
 * stub.
 */
import { create, act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

// LOC-876 s3 (F-101): progress photos are for adults only and an unknown date
// of birth fails closed, so the fixture person is an adult.
jest.mock('../../lib/database', () => ({
  ...jest.requireActual('../../lib/database'),
  getUserBodyProfile: jest.fn(async () => ({ dateOfBirth: '1990-01-01' })),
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
    data = [], renderItem, ListHeaderComponent, ListEmptyComponent, ...props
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
      ...props, data, renderItem, ListHeaderComponent, ListEmptyComponent,
    }, children);
  },
  AnimatedFlashList: ({
    data = [], renderItem, ListHeaderComponent, ListEmptyComponent, ...props
  }) => {
    const React = require('react');
    return React.createElement('FlatList', {
      ...props, data, renderItem, ListHeaderComponent, ListEmptyComponent,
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

import useAppStore from '../../store/useAppStore';
import { listProgressPhotos } from '../../lib/progressPhotos';
import { listProgressScanEntries } from '../../lib/progressScanStore';
import { PROGRESS_SCAN_HIDE_EXACT_KEY } from '../../lib/progressScanPreferences';
import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import ProgressPhotosScreen from '../ProgressPhotosScreen';
import { setJson, setInstance } from './progressPhotosSetNodes';
import ProgressScanMeaningMoment from '../../components/ProgressScanMeaningMoment';

const nav = { goBack: jest.fn(), navigate: jest.fn() };
const TS = Date.UTC(2026, 0, 10);

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
}

// The un-mounted renderItem output for the check-in card at a given
// timestamp, scoped away from every other Modal-mounted surface
// (ProgressScanCompare/Trend are always present in the test tree regardless
// of their Modal's `visible` prop, same as every other Modal in this screen;
// cards must be inspected via renderItem, not the fully mounted tree, to
// avoid cross-surface leakage).
function checkInFor(tree, ts) {
  return setJson(tree, ts);
}

// ProgressScanMeaningMoment is rendered for real (not stubbed), so it is
// found by component reference rather than by a stub's string tag.
function meaningMomentOpen(tree) {
  const modal = tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Modal'
    && n.findAllByType(ProgressScanMeaningMoment).length > 0)[0];
  return !!(modal && modal.props.visible);
}

function scan(id, {
  ts, tier = 'moderate', score = 74, assessmentOverrides = {},
} = {}) {
  return {
    id,
    status: 'complete',
    requiredPosesComplete: true,
    capturedAt: ts,
    analysisStatus: score == null ? 'abstained' : 'complete',
    qualityLabel: score == null ? 'poor' : 'good',
    copySummary: score == null
      ? 'No score this time. The back photo was too dark to read reliably. Your photos are saved.'
      : `Volyume Score ${score}/100.`,
    abstentionReasons: score == null ? ['too_dark'] : [],
    deltaExplanation: { comparisonStatus: 'baseline' },
    signals: score == null ? {} : {
      physiqueAssessment: {
        visualLeannessScore: score,
        leannessBandLabel: 'Defined',
        scanConfidenceTier: tier,
        scanConfidenceLabel: tier,
        progressSignalLabel: 'Baseline set',
        ...assessmentOverrides,
      },
    },
    // Photo names are the epoch timestamp (matching progressPhotoMeta's real
    // shape, and the mocked getPhotoMetaMap's `takenAt: parseInt(name, 10)`);
    // an arbitrary string id like "s-high-front.jpg" would parse to NaN and
    // silently drop the photo from the dated timeline grouping.
    assets: [
      { id: `${id}-front`, pose: 'front', photoName: `${ts}.jpg`, uri: `file:///${ts}.jpg`, takenAt: ts },
      { id: `${id}-back`, pose: 'back', photoName: `${ts + 1}.jpg`, uri: `file:///${ts + 1}.jpg`, takenAt: ts },
    ],
  };
}

function photosFor(scanEntry) {
  return scanEntry.assets.map((a) => ({ name: a.photoName, uri: a.uri, ts: a.takenAt }));
}

async function render(scans, {
  tier = 'pro', suppressed = false, hideExact = false,
} = {}) {
  useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier, user: { id: 'u-test' } }));
  useAppStore.getState = () => ({ tier, user: { id: 'u-test' } });
  usePhotoSuppression.mockReturnValue(suppressed);
  await AsyncStorage.clear();
  await AsyncStorage.setItem(PROGRESS_SCAN_HIDE_EXACT_KEY, hideExact ? 'true' : 'false');
  const photos = scans.flatMap(photosFor);
  listProgressPhotos.mockResolvedValue(photos);
  listProgressScanEntries.mockResolvedValue(scans);
  let tree;
  await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
  await flush();
  return tree;
}

afterEach(() => jest.clearAllMocks());

// LOC-1217 (owner answer 11 Dec 2026, s4: F-105, F-106, F-108, F-110). Before LOC-1217 the card printed "74/100" for
// High and Moderate and held a Low-tier number behind a "Show anyway" reveal.
describe('Tier rendered contract on the set: no number, no band, no reveal, at any tier', () => {
  test.each([
    ['high', 'High'],
    ['moderate', 'Moderate'],
    ['low', 'Low'],
  ])('%s: the change word and the tier word render; no number, band or reveal', async (tier, word) => {
    const s = scan(`s-${tier}`, { ts: TS, tier, score: 61 });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ChangeStarting set');
    // LOC-867: the cell is labelled "Confidence", so its value is the one word, never "Confidence High confidence".
    expect(cardText).toContain(`Confidence${word}`);
    expect(cardText).not.toMatch(/61|\/100|Defined|Show anyway|Score/);
    const reveal = setInstance(tree, TS).findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && /Show anyway|Score hidden/.test(n.props.accessibilityLabel));
    expect(reveal).toHaveLength(0);
  });

  test('Not enough: no number, and the confidence cell says so', async () => {
    const s = scan('s-none', { ts: TS, score: null });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ConfidenceNot enough');
    expect(cardText).not.toMatch(/\d+\/100/);
  });
});

// F-261 (owner answer 11 Dec 2026, s2): the hide-exact preference had no control and this screen ignored it. Its
// control now sits on this screen, and the set's exact figures (the weight and the confidence) follow it.
describe('the hide-exact control (F-261)', () => {
  test('on: no confidence cell and no weight; the control turns it off and stores the choice', async () => {
    const s = scan('s-hide', { ts: TS, tier: 'high', score: 61 });
    const tree = await render([s], { hideExact: true });
    let cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ChangeStarting set');
    expect(cardText).not.toContain('Confidence');
    const toggle = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Show weight and confidence on your photo sets'
      && typeof n.props.onPress === 'function')[0];
    expect(toggle).toBeTruthy();
    await act(async () => { toggle.props.onPress(); });
    await flush();
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_HIDE_EXACT_KEY)).toBe('false');
    cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ConfidenceHigh');
  });

  test('off: the control reads Hide, and turning it on stores true', async () => {
    const tree = await render([scan('s-show', { ts: TS, tier: 'high', score: 61 })]);
    const toggle = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Hide weight and confidence on your photo sets'
      && typeof n.props.onPress === 'function')[0];
    await act(async () => { toggle.props.onPress(); });
    await flush();
    expect(await AsyncStorage.getItem(PROGRESS_SCAN_HIDE_EXACT_KEY)).toBe('true');
    expect(flattenText(checkInFor(tree, TS))).not.toContain('Confidence');
  });

  test('under the withhold the control is not drawn', async () => {
    const tree = await render([scan('s-supp2', { ts: TS, tier: 'high', score: 61 })], { suppressed: true });
    // RE-POINTED (design audit 2026-12-19, #53): the control is a NavRow now, found by its spoken name either way.
    expect(tree.root.findAll((n) => /weight and confidence on your photo sets/.test(n.props?.accessibilityLabel || ''))).toHaveLength(0);
  });
});

describe('A scored set prints its figures once (F-116)', () => {
  const { progressScanAssessmentCopy } = require('../../lib/progressScanAnalysis');
  const withRealCopy = (id, opts) => {
    const base = scan(id, opts);
    return { ...base, copySummary: progressScanAssessmentCopy(base.signals.physiqueAssessment) };
  };

  test('the receipt adds no sentence that repeats score, band, confidence or change', async () => {
    const s = withRealCopy('s-real', { ts: TS, tier: 'high', score: 74 });
    expect(s.copySummary).toMatch(/Scan Confidence:.*Progress Signal:/); // the producer's real wording
    const tree = await render([s]);
    const text = flattenText(checkInFor(tree, TS));
    expect(text).not.toMatch(/\/100|Scan Confidence|Progress Signal|Volyume Score|Lean band|Defined band/);
  });

  test('the calibration honesty line still shows when the anchor engaged', async () => {
    const s = { ...withRealCopy('s-anchor', { ts: TS, tier: 'moderate', score: 61, assessmentOverrides: { anchorEngaged: true } }), deltaExplanation: { comparisonStatus: 'comparable' } };
    const tree = await render([s]);
    const text = flattenText(checkInFor(tree, TS));
    expect(text).toContain('Scoring is still being calibrated for your build');
    expect(text).not.toMatch(/\/100/);
  });

  test('the (i) is there with one set, beside the figures it explains, and repeats the disclosure (F-100)', async () => {
    const tree = await render([scan('s-one', { ts: TS, tier: 'high', score: 74 })]);
    expect(flattenText(tree.toJSON())).toContain('Volyume reads your own photos, with your height and weight');
    expect(flattenText(tree.toJSON())).toContain('It gives no score and no body rating.');
  });
});

describe('Suppression: fail-closed, no scores/chips/receipts, photos stay viewable', () => {
  test('suppressed hides the score, the confidence chip and the receipt sentence', async () => {
    const s = scan('s-supp', { ts: TS, tier: 'high', score: 74 });
    const tree = await render([s], { suppressed: true });
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).not.toContain('74/100');
    expect(cardText).not.toContain('High confidence');
    expect(cardText).not.toContain('Volyume Score');
    // The photos themselves stay viewable: the Latest set's tiles and the way to add a set are still there.
    expect(flattenText(tree.toJSON())).toContain('Latest set');
    expect(flattenText(tree.toJSON())).toContain('Add a new set');
  });
});

describe('Receipts render one calm sentence, never a Why? expansion', () => {
  test('a withheld scan shows the engine copySummary with no Why? section (founder order 2026-07-13)', async () => {
    // The Why? expansion was removed on founder order: the receipt sentence
    // already carries the primary reason, and the extra box read as clutter
    // on device. This pins that no scan card ever renders "Why?" or the
    // why-line copy again.
    const s = scan('s-withheld', { ts: TS, score: null });
    const tree = await render([s]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('No score this time. The back photo was too dark to read reliably. Your photos are saved.');
    expect(text).not.toContain('Why?');
    expect(text).not.toContain('One of the photos was too dark to read reliably.');
  });
});

describe('Recalibration note: renders once for a migrated assessment, never again after being seen', () => {
  function legacyScan() {
    return scan('s-legacy', {
      ts: TS,
      score: 37,
      assessmentOverrides: { assessmentVersion: 'volyume_physique_scan_score_v1', leannessBandLabel: 'Athletic' },
    });
  }

  test('first encounter: the note renders and the scan id is persisted as seen', async () => {
    const tree = await render([legacyScan()]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Photo readings were recalibrated in an update. Your photos are unchanged.');
    await flush();
    const stored = JSON.parse((await AsyncStorage.getItem('@volyume_progress_scan_recalibration_seen_ids')) || '[]');
    expect(stored).toContain('s-legacy');
  });

  test('a future mount (already marked seen in storage) never shows the note again', async () => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@volyume_progress_scan_recalibration_seen_ids', JSON.stringify(['s-legacy']));
    await AsyncStorage.setItem(PROGRESS_SCAN_HIDE_EXACT_KEY, 'false');
    const s = legacyScan();
    listProgressPhotos.mockResolvedValue(photosFor(s));
    listProgressScanEntries.mockResolvedValue([s]);
    useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier: 'pro', user: { id: 'u-test' } }));
    useAppStore.getState = () => ({ tier: 'pro', user: { id: 'u-test' } });
    usePhotoSuppression.mockReturnValue(false);
    let tree;
    await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
    await flush();
    expect(flattenText(tree.toJSON())).not.toContain('Photo readings were recalibrated in an update.');
  });
});

// p9 / F-100 (LOC-1217): the explainer used to open on its own after the first score. It is now the disclosure asked
// before the first capture (ProgressPhotosScreen.addFlow.test.js pins that), so a scored set never opens it.
describe('the disclosure never opens on its own after a set is read', () => {
  test('a scored set on a device that never agreed: the disclosure stays closed until Add or About is pressed', async () => {
    const tree = await render([scan('s-meaning', { ts: TS, tier: 'high', score: 74 })]);
    expect(meaningMomentOpen(tree)).toBe(false);
    const about = tree.root.findAll((n) => n.props?.accessibilityLabel === 'About photo readings' && typeof n.props.onPress === 'function')[0];
    await act(async () => { about.props.onPress(); });
    expect(meaningMomentOpen(tree)).toBe(true);
    expect(flattenText(tree.toJSON())).toContain('Before your first photos');
  });
});
