import { create, act } from 'react-test-renderer';
import { TouchableOpacity } from 'react-native';

jest.mock('../../hooks/usePhotoSuppression', () => ({ __esModule: true, default: jest.fn(() => false) }));

import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import useAppStore from '../../store/useAppStore';
import { formatBodyWeight } from '../../lib/units';
import ProgressScanCompare, {
  defaultScanPair,
  orderedScanEntries,
  scanRangeLabel,
  scanWeightLabel,
} from '../ProgressScanCompare';

const DAY = 86400000;
const base = Date.UTC(2026, 0, 1);

function scan(id, day, score = 66, { tier = 'moderate' } = {}) {
  return {
    id,
    status: 'complete',
    requiredPosesComplete: true,
    capturedAt: base + day * DAY,
    analysisStatus: score == null ? 'measured' : 'complete',
    estimateBodyFatPercent: null,
    estimateRangeLow: null,
    estimateRangeHigh: null,
    qualityLabel: 'good',
    stats: { weightKg: 82 - day, photoCount: 2 },
    signals: score == null ? {} : {
      physiqueAssessment: {
        visualLeannessScore: score,
        leannessBandLabel: score >= 65 ? 'Lean' : 'Defined',
        scanConfidenceTier: tier,
        scanConfidenceLabel: tier,
        progressSignal: day > 1 ? 'slight_positive' : 'baseline',
        progressSignalLabel: day > 1 ? 'Slight positive trend' : 'Baseline set',
      },
      estimatorInputs: {
        waistToHeight: score >= 65 ? 0.18 : 0.21,
        waistToShoulder: score >= 65 ? 0.61 : 0.66,
      },
      // Real measured scans always persist per-pose quality metrics; the
      // comparability gate fails closed below a minimum compared-signal
      // count (audit D-F3), so fixtures carry them like real records.
      assets: [
        { pose: 'front', quality: { lightingScore: 0.9, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 } },
        { pose: 'back', quality: { lightingScore: 0.9, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 } },
      ],
    },
    deltaExplanation: {
      summary: 'Stored delta should not render for a selected scan pair.',
      trendSummary: 'Stored trend should not render for a selected scan pair.',
    },
    assets: [
      { id: `${id}-front`, pose: 'front', uri: `file:///${id}-front.jpg` },
      { id: `${id}-back`, pose: 'back', uri: `file:///${id}-back.jpg` },
    ],
  };
}

const ORIGINAL_BODY_WEIGHT_UNITS = useAppStore.getState().bodyWeightUnits;
afterEach(() => { useAppStore.setState({ bodyWeightUnits: ORIGINAL_BODY_WEIGHT_UNITS }); });

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function render(scans, props = {}) {
  let tree;
  await act(async () => {
    tree = create(<ProgressScanCompare scans={scans} onClose={jest.fn()} {...props} />);
  });
  return tree;
}

afterEach(() => jest.clearAllMocks());

describe('ProgressScanCompare helpers', () => {
  test('orders completed scan entries oldest first and defaults earliest to latest', () => {
    const scans = [scan('new', 20), { id: 'draft', status: 'draft', assets: [] }, scan('old', 1)];
    expect(orderedScanEntries(scans).map((s) => s.id)).toEqual(['old', 'new']);
    expect(defaultScanPair(scans)).toEqual(['old', 'new']);
  });

  test('weight labels hide exact values on request; the range label is the change word, never a number', () => {
    useAppStore.setState({ bodyWeightUnits: 'kg' });
    const s = scan('a', 1, 66);
    expect(scanRangeLabel(s)).toBe('Starting set');
    expect(scanWeightLabel(s)).toBe('81 kg');
    expect(scanWeightLabel(s, { hideExact: true })).toBeNull();
    expect(scanRangeLabel(scan('m', 2, null))).toBe('Measured only');
  });

  // S7-4 (progress-tab audit second pass, D200 item 7): scanWeightLabel used
  // to return a hard-coded `${kg} kg` regardless of the store's unit
  // preference. Tests for all three units.
  test('scanWeightLabel formats through the store bodyWeightUnits preference: kg, lbs and st', () => {
    const s = scan('a', 1, 66); // stats.weightKg = 81
    for (const units of ['kg', 'lbs', 'st']) {
      useAppStore.setState({ bodyWeightUnits: units });
      expect(scanWeightLabel(s)).toBe(formatBodyWeight(81, units));
    }
    // hideExact still wins outright, whatever the unit.
    expect(scanWeightLabel(s, { hideExact: true })).toBeNull();
  });

  // LOC-1217 (owner answer 11 Dec 2026, s4, F-105, F-108, F-110). Before: "Lean 90/100" outright, and a Low tier
  // read "Defined Show anyway" until revealed as "Defined 40/100".
  test('scanRangeLabel shows no number and no band at any tier, and nothing can reveal one', () => {
    for (const tier of ['high', 'moderate', 'low']) {
      const label = scanRangeLabel(scan(tier, 20, 40, { tier }), { revealed: true });
      expect(label).not.toMatch(/\d|\/100|Lean|Defined|Show anyway/);
    }
    expect(scanRangeLabel(scan('hi', 20, 90, { tier: 'high' }))).toBe('Change seen');
    expect(scanRangeLabel(scan('lo', 20, 40, { tier: 'low' }))).toBe('Not clear yet');
  });
});

describe('ProgressScanCompare component', () => {
  test('renders the change word, confidence and a code-built comparison line; never a number, band or point delta', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([scan('new', 20, 66), scan('old', 1, 54)]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Compare photo sets');
    expect(text).toContain('by change, confidence and matched poses');
    expect(text).not.toContain('Not body fat');
    expect(text).toContain('Starting set');
    expect(text).toContain('Change seen');
    expect(text).toContain('Moderate confidence');
    expect(text).toContain('A change was seen between these sets.');
    expect(text).not.toMatch(/\/100|Lean|Defined|points|drift|Volyume Score/);
    expect(text).not.toContain('Stored delta should not render');
    expect(text).not.toMatch(/\d+-\d+%|BF est|body fat range/i);
  });

  test('hideExact withholds the set weight and still shows no number', async () => {
    usePhotoSuppression.mockReturnValue(false);
    useAppStore.setState({ bodyWeightUnits: 'kg' });
    const shown = flattenText((await render([scan('new', 20, 66), scan('old', 1, 54)])).toJSON());
    expect(shown).toMatch(/81\s*kg/);
    const tree = await render([scan('new', 20, 66), scan('old', 1, 54)], { hideExact: true });
    const text = flattenText(tree.toJSON());
    expect(text).not.toMatch(/\d\s*kg/);
    expect(text).not.toContain('Stored trend should not render');
    expect(text).not.toContain('54/100');
    expect(text).not.toContain('66/100');
  });

  test('suppressed renders a calm placeholder', async () => {
    usePhotoSuppression.mockReturnValue(true);
    const tree = await render([scan('new', 20), scan('old', 1)]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Photo comparison is hidden for now.');
    expect(text).not.toContain('66/100');
  });

  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the same, a lower one nothing.
  test.each([[2, true], [1, false]])('a Wellbeing check score of %i: hidden is %s', async (scoffScore, hidden) => {
    usePhotoSuppression.mockReturnValue(false);
    const { userProfile } = useAppStore.getState();
    useAppStore.setState({ userProfile: { ...userProfile, scoffScore } });
    const tree = await render([scan('new', 20), scan('old', 1)]);
    expect(flattenText(tree.toJSON()).includes('Photo comparison is hidden for now.')).toBe(hidden);
    act(() => { tree.unmount(); });
    useAppStore.setState({ userProfile });
  });

  test('a legacy v1 scan shows neither its stored nor its recalibrated number', () => {
    const legacy = scan('legacy', 1, 37);
    legacy.signals.physiqueAssessment.assessmentVersion = 'volyume_physique_scan_score_v1';
    legacy.signals.physiqueAssessment.leannessBandLabel = 'Athletic';
    expect(scanRangeLabel(legacy)).not.toMatch(/37|71|Athletic|Defined/);
  });

  test('a Low-tier pair has no reveal control and no number anywhere', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([scan('new', 20, 66, { tier: 'low' }), scan('old', 1, 54, { tier: 'low' })]);
    const text = flattenText(tree.toJSON());
    expect(text).not.toMatch(/Show anyway|66\/100|54\/100/);
    const revealButtons = tree.root.findAllByType(TouchableOpacity).filter(
      (node) => /Show anyway/.test(node.props.accessibilityLabel || ''),
    );
    expect(revealButtons).toHaveLength(0);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: two photo sets side by side draw no body weight', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = useAppStore.getState().userProfile;
  try {
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        act(() => { useAppStore.setState({ userProfile: { ...before, hideNumbers } }); });
        return render([scan('new', 20, 66), scan('old', 1, 54)]);
      },
    });
  } finally { act(() => { useAppStore.setState({ userProfile: before }); }); }
});
