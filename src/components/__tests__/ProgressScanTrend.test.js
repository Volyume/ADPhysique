// Wave 3 (results-ui-and-copy-blueprint.md §4). Render tests for the score
// trend view: comparable-only connections, the empty state, suppression
// (fail-closed like every other score surface), and focusable per-point
// accessibility labels that always carry the tier with the score.
import { create, act } from 'react-test-renderer';
import { TouchableOpacity } from 'react-native';

jest.mock('../../hooks/usePhotoSuppression', () => ({ __esModule: true, default: jest.fn(() => false) }));

import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import useAppStore from '../../store/useAppStore';
import ProgressScanTrend from '../ProgressScanTrend';

const DAY = 86400000;
const base = Date.UTC(2026, 0, 1);

function scan(id, day, { score = 66, tier = 'moderate', lightingScore = 0.7 } = {}) {
  return {
    id,
    status: 'complete',
    requiredPosesComplete: true,
    capturedAt: base + day * DAY,
    analysisStatus: score == null ? 'abstained' : 'complete',
    qualityLabel: score == null ? 'poor' : 'good',
    signals: score == null ? {} : {
      physiqueAssessment: {
        visualLeannessScore: score,
        leannessBandLabel: 'Defined',
        scanConfidenceTier: tier,
        scanConfidenceLabel: tier,
        progressSignalLabel: 'Slight positive trend',
      },
    },
    // Full quality metrics like a real measured scan (only lighting drifts in
    // the fixtures): the comparability gate fails closed below a minimum
    // compared-signal count (audit D-F3).
    assets: [
      { pose: 'front', lightingScore, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 },
      { pose: 'back', lightingScore, framingScore: 0.88, segmentationConfidence: 0.9, cameraTiltDegrees: 0 },
    ],
  };
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

async function render(scans, props = {}) {
  let tree;
  await act(async () => {
    tree = create(<ProgressScanTrend scans={scans} onClose={jest.fn()} {...props} />);
  });
  return tree;
}

afterEach(() => jest.clearAllMocks());

describe('ProgressScanTrend', () => {
  test('empty scan list shows the exact results-blueprint §7 empty state', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([]);
    expect(flattenText(tree.toJSON())).toContain('Trends appear after three comparable photo sets.');
  });

  test('suppressed renders a calm placeholder, never scores or trend language', async () => {
    usePhotoSuppression.mockReturnValue(true);
    const tree = await render([scan('a', 1), scan('b', 10)]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Trend view is hidden for now.');
    expect(text).not.toContain('66/100');
    expect(text).not.toContain('Moderate confidence');
  });

  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the same, a lower one nothing.
  test.each([[2, true], [1, false]])('a Wellbeing check score of %i: hidden is %s', async (scoffScore, hidden) => {
    usePhotoSuppression.mockReturnValue(false);
    const { userProfile } = useAppStore.getState();
    useAppStore.setState({ userProfile: { ...userProfile, scoffScore } });
    const tree = await render([scan('a', 1), scan('b', 10)]);
    expect(flattenText(tree.toJSON()).includes('Trend view is hidden for now.')).toBe(hidden);
    act(() => { tree.unmount(); });
    useAppStore.setState({ userProfile });
  });

  test('plots only comparable points; a setup break renders as an unconnected, tappable gap with a reason', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const scans = [
      scan('a', 1, { lightingScore: 0.7 }),
      scan('b', 9, { lightingScore: 0.68 }),
      scan('c', 17, { lightingScore: 0.1 }), // hard lighting drift vs b: not comparable
    ];
    const tree = await render(scans);
    const text = flattenText(tree.toJSON());
    // LOC-1217 (s4, F-105, F-108): the row shows the change word and the tier, never the number.
    expect(text).not.toContain('66/100');
    expect(text).toContain('Moderate confidence');
    // 3 total scans, but only the a-b pair is comparable (b-c broke on lighting):
    // chain length is 1 (baseline) + 1 comparable = 2 => "An early indication", not "A trend".
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(text).toContain('An early indication');

    // Tap the third (non-comparable) point open and check the gap reason renders.
    const buttons = tree.root.findAllByType(TouchableOpacity);
    const thirdPoint = buttons.find((n) => typeof n.props.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.includes('Not connected to the previous set.'));
    expect(thirdPoint).toBeTruthy();
    await act(async () => { thirdPoint.props.onPress(); });
    const expandedText = flattenText(tree.toJSON());
    expect(expandedText).toMatch(/setup changed too much/i);
  });

  // LOC-1217 (owner answer 11 Dec 2026, s4, F-107): S7-9 had the detail repeat the stored signal label ("Slight
  // positive trend", or "Slight drift" for a rise in a bulk). A comparable point now says only that it was compared.
  test("a comparable point's expanded detail names the comparison, never a direction or a number", async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([scan('a', 1), scan('b', 9)]); // comparable pair, 8 days apart
    const buttons = tree.root.findAllByType(TouchableOpacity);
    const comparablePoint = buttons.find((n) => typeof n.props.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.includes('Moderate confidence')
      && !n.props.accessibilityLabel.includes('starting point')
      && !n.props.accessibilityLabel.includes('Not connected'));
    expect(comparablePoint).toBeTruthy();
    expect(comparablePoint.props.accessibilityLabel).not.toMatch(/Volyume Score|\/100/);
    await act(async () => { comparablePoint.props.onPress(); });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Comparable with the previous set.');
    expect(text).not.toMatch(/positive trend|drift|\/100/i);
    expect(text).toContain('Photo trend');
  });

  test('confidence is legible from the accessibility label, never colour alone', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([scan('a', 1, { tier: 'high' }), scan('b', 10, { tier: 'low' })]);
    const labels = tree.root.findAllByType(TouchableOpacity).map((n) => n.props.accessibilityLabel).filter(Boolean);
    expect(labels.some((l) => l.includes('High confidence'))).toBe(true);
    expect(labels.some((l) => l.includes('Low confidence'))).toBe(true);
    // The Low-tier point's label never contains the (hidden) numeric score.
    expect(labels.find((l) => l.includes('Low confidence'))).not.toMatch(/\d+\/100/);
  });

  test('a withheld/unscored scan renders with no numeric score and no crash', async () => {
    usePhotoSuppression.mockReturnValue(false);
    const tree = await render([scan('a', 1), scan('b', 10, { score: null })]);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Not enough confidence');
  });

  test('the close button fires onClose', async () => {
    // DD3 (design-consistency-audit-2026-08-06): chrome now routes through
    // the shared ModalHeader, whose close control carries the canonical
    // "Close" label (same as every other full-screen modal) rather than a
    // screen-specific one.
    usePhotoSuppression.mockReturnValue(false);
    const onClose = jest.fn();
    const tree = await render([scan('a', 1)], { onClose });
    // LOC-861 (F-331): the shared sheet header's close is the one `Press`, no longer a
    // TouchableOpacity, so the control is found by its label and its handler, not its type.
    const closeBtn = tree.root.findAll((n) => n.props.accessibilityLabel === 'Close' && typeof n.props.onPress === 'function')[0];
    await act(async () => { closeBtn.props.onPress(); });
    expect(onClose).toHaveBeenCalled();
  });
});
