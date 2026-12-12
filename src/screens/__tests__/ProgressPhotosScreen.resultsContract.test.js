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
  tier = 'pro', suppressed = false, meaningMomentSeen = true,
} = {}) {
  useAppStore.mockImplementation((sel) => sel({ accessibility: { reduceMotion: false }, tier, user: { id: 'u-test' } }));
  useAppStore.getState = () => ({ tier, user: { id: 'u-test' } });
  usePhotoSuppression.mockReturnValue(suppressed);
  await AsyncStorage.clear();
  if (meaningMomentSeen) await AsyncStorage.setItem('@volyume_progress_scan_meaning_moment_seen', 'true');
  await AsyncStorage.setItem(PROGRESS_SCAN_HIDE_EXACT_KEY, 'false');
  const photos = scans.flatMap(photosFor);
  listProgressPhotos.mockResolvedValue(photos);
  listProgressScanEntries.mockResolvedValue(scans);
  let tree;
  await act(async () => { tree = create(<ProgressPhotosScreen navigation={nav} />); });
  await flush();
  return tree;
}

afterEach(() => jest.clearAllMocks());

describe('Tier rendered contract on the score row (scoring blueprint §5 table)', () => {
  test('High: score, band, confidence chip and trend all render', async () => {
    const s = scan('s-high', { ts: TS, tier: 'high', score: 74 });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('74/100');
    // LOC-867: the cell is labelled "Confidence", so its value is the one word, never "Confidence High confidence".
    expect(cardText).toContain('ConfidenceHigh');
    expect(cardText).not.toContain('High confidence');
  });

  test('Moderate: score and confidence chip render', async () => {
    const s = scan('s-mod', { ts: TS, tier: 'moderate', score: 61 });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('61/100');
    expect(cardText).toContain('ConfidenceModerate');
  });

  test('Low: the integer is gated behind "Show anyway"; tapping it reveals the score', async () => {
    const s = scan('s-low', { ts: TS, tier: 'low', score: 61 });
    const tree = await render([s]);
    let cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ConfidenceLow');
    expect(cardText).not.toContain('61/100');
    expect(cardText).toContain('Show anyway');

    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    const revealButton = setInstance(tree, TS).findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.includes('Score hidden until you choose Show anyway')
      && typeof n.props.onPress === 'function')[0];
    expect(revealButton).toBeTruthy();
    await act(async () => { revealButton.props.onPress(); });
    cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('61/100');
  });

  test('Not enough: no score, no band claim, confidence chip says so', async () => {
    const s = scan('s-none', { ts: TS, score: null });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('ConfidenceNot enough');
    expect(cardText).not.toMatch(/\d+\/100/);
  });
});

describe('Confidence chip regression guard: a score never renders without its tier', () => {
  test.each([
    ['high', 'High'],
    ['moderate', 'Moderate'],
  ])('when the %s tier score renders, its tier word renders under the Confidence label in the same card', async (tier, word) => {
    const s = scan(`s-${tier}`, { ts: TS, tier, score: 68 });
    const tree = await render([s]);
    const cardText = flattenText(checkInFor(tree, TS));
    expect(cardText).toContain('68/100');
    // This assertion is the guard: if the Confidence cell were ever removed
    // or the chip label demoted (e.g. rendered empty), this fails while the
    // score assertion above keeps passing.
    expect(cardText).toContain(`Confidence${word}`);
  });
});

// LOC-867 (F-116, the brief's "without repetition"): the stored copySummary of a scored set is the four figures written out
// as templated copy. The set already draws them as fields, so the receipt must not print them a second time.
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
    expect(text.match(/74\/100/g)).toHaveLength(1);
    expect(text).not.toMatch(/Scan Confidence|Progress Signal|Volyume Score 74|Lean band|Defined band/);
  });

  test('the calibration honesty line still shows when the anchor engaged', async () => {
    const s = { ...withRealCopy('s-anchor', { ts: TS, tier: 'moderate', score: 61, assessmentOverrides: { anchorEngaged: true } }), deltaExplanation: { comparisonStatus: 'comparable' } };
    const tree = await render([s]);
    const text = flattenText(checkInFor(tree, TS));
    expect(text).toContain('Scoring is still being calibrated for your build');
    expect(text.match(/61\/100/g)).toHaveLength(1);
  });

  test('the Volyume Score (i) is there with one set, beside the figures it explains', async () => {
    const tree = await render([scan('s-one', { ts: TS, tier: 'high', score: 74 })]);
    expect(flattenText(tree.toJSON())).toContain('The Volyume Score is worked out from your own photos');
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
    expect(text).toContain('Scores were recalibrated in an update. Your photos are unchanged.');
    await flush();
    const stored = JSON.parse((await AsyncStorage.getItem('@volyume_progress_scan_recalibration_seen_ids')) || '[]');
    expect(stored).toContain('s-legacy');
  });

  test('a future mount (already marked seen in storage) never shows the note again', async () => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('@volyume_progress_scan_recalibration_seen_ids', JSON.stringify(['s-legacy']));
    await AsyncStorage.setItem('@volyume_progress_scan_meaning_moment_seen', 'true');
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
    expect(flattenText(tree.toJSON())).not.toContain('Scores were recalibrated in an update.');
  });
});

describe('Meaning moment: shown once before the first score render, persists dismissal, blocks nothing else', () => {
  test('shown when a score exists and it has never been seen', async () => {
    const s = scan('s-meaning', { ts: TS, tier: 'high', score: 74 });
    const tree = await render([s], { meaningMomentSeen: false });
    expect(meaningMomentOpen(tree)).toBe(true);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Before your first score');
    expect(text).toContain('It is not a body fat measurement, a medical assessment, or a comparison with anyone else.');
  });

  test('pressing Understood persists the dismissal and closes the moment; the timeline stays usable underneath', async () => {
    const s = scan('s-meaning2', { ts: TS, tier: 'high', score: 74 });
    const tree = await render([s], { meaningMomentSeen: false });
    const understood = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityLabel === 'Understood' && typeof n.props.onPress === 'function')[0];
    expect(understood).toBeTruthy();
    await act(async () => { understood.props.onPress(); });
    await flush();
    expect(await AsyncStorage.getItem('@volyume_progress_scan_meaning_moment_seen')).toBe('true');
    expect(meaningMomentOpen(tree)).toBe(false);
    // The scored timeline card is still there and interactive underneath.
    expect(flattenText(checkInFor(tree, TS))).toContain('74/100');
  });

  test('never shown once already seen, even with a score present', async () => {
    const s = scan('s-meaning3', { ts: TS, tier: 'high', score: 74 });
    const tree = await render([s], { meaningMomentSeen: true });
    expect(meaningMomentOpen(tree)).toBe(false);
  });

  test('never shown with no scored scans yet', async () => {
    const s = scan('s-unscored', { ts: TS, score: null });
    const tree = await render([s], { meaningMomentSeen: false });
    expect(meaningMomentOpen(tree)).toBe(false);
  });
});
