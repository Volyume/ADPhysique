/**
 * RecordLine (D220 addendum 36, founder device verdict 2026-10-09: the
 * record pop-up "pops up at first just on the line of the set for half a
 * second and then pops up at the bottom on top of other data ... A
 * completely different way of doing it that fits in with the logger now!
 * Not moving it to be ON TOP of other data").
 *
 * Pins, against the REAL component, that the record is a line IN the card
 * and nothing floats:
 *   - it renders in flow (no absolute position, no top/bottom offset) with
 *     the record's own label, and nothing without a record;
 *   - celebrateRecord (called by the screen the moment a record is earned)
 *     announces it as a record and plays the record haptic ladder; a first
 *     lift is announced as the honest first with the light tick and no
 *     record wording; calm mode and reduce-motion keep the light tick;
 *   - the component itself never announces or buzzes (a jump back or a
 *     remount never celebrates twice);
 *   - the enter animation's easing is a FUNCTION (the theme's control-point
 *     array threw on the native driver; pre-build review 2026-10-09);
 *   - the approved look (LOC-863, F-204, F-422): a left aligned row with an
 *     amber dot and the words in ink for an earned record; a first lift is
 *     quiet (muted words, no dot); no gold, no warning yellow, no glyph, so the
 *     words alone carry it and it reads in greyscale.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), prAchieved: jest.fn() }));
jest.mock('../../../../lib/wellbeing', () => ({
  getWellbeingMode: jest.fn(() => Promise.resolve('standard')),
  isCalm: jest.fn((m) => m === 'calm'),
}));
jest.mock('@expo/vector-icons/Ionicons', () => (props) => {
  const React = require('react');
  return React.createElement('Ionicons', props);
});
// The shared Type reads the live theme; one light palette under the redesign.
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({}),
}));

const ReactNative = require('react-native');
const announce = jest.fn();
ReactNative.AccessibilityInfo = {
  announceForAccessibility: announce,
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

const haptics = require('../../../../lib/haptics');
const wellbeing = require('../../../../lib/wellbeing');
const { resolveTheme, redesignTokens } = require('../../../../styles/theme');
// The tones Type draws: ink is the live textPrimary, muted the live textMuted.
const colors = resolveTheme({}).colors;
const RecordLine = require('../RecordLine').default;
const { celebrateRecord } = require('../RecordLine');

const flat = (style) => flattenStyle(style);
// The house Text keeps a figure with its unit by a no-break space; read it as the plain space.
const plain = (c) => (typeof c === 'string' ? c.replace(/\u00A0/g, ' ') : c);
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce((acc, s) => ({ ...acc, ...flattenStyle(s) }), {});
  return style;
}

const RECORD = { type: 'heaviest_weight', weight: 72.5, reps: 8, value: 72.5, units: 'kg', label: 'New heaviest weight: 72.5kg × 8 reps', setId: 's2' };
const RECORD_TEXT = 'New heaviest weight \u00B7 72.5\u00A0kg\u2009\u00D7\u20098';
const FIRST = { type: 'first_lift', weight: 70, reps: 8, units: 'kg', setId: 's1' };
const FIRST_TEXT = 'First lift logged \u00B7 70\u00A0kg\u2009\u00D7\u20098';

beforeEach(() => {
  announce.mockClear();
  haptics.selection.mockClear();
  haptics.prAchieved.mockClear();
  wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('standard'));
});

describe('the record is a line of the card, not a floating surface', () => {
  test('renders the record label in flow, left aligned, never positioned', () => {
    let tree;
    act(() => { tree = create(<RecordLine record={RECORD} celebrate={false} />); });
    const line = tree.root.findByProps({ testID: 'volyume-record-line' });
    const style = flattenStyle(line.props.style);
    expect(style.position).toBeUndefined();
    expect(style.top).toBeUndefined();
    expect(style.bottom).toBeUndefined();
    // A left aligned row that wraps under the largest text, not a centred, ruled band.
    expect(style.flexDirection).toBe('row');
    expect(style.flexWrap).toBe('wrap');
    expect(style.justifyContent).toBeUndefined();
    expect(style.borderBottomWidth).toBeUndefined();
    // The logger's own grammar ("72.5 kg × 8"), never detectPR's summary label.
    const texts = tree.root.findAll((n) => plain(n.props.children) === plain(RECORD_TEXT));
    expect(texts.length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props.children === RECORD.label)).toHaveLength(0);
    act(() => { tree.unmount(); });
  });

  test('an earned record: an 8 dp amber dot and the words in ink, no glyph, no gold, no warning yellow', () => {
    let tree;
    act(() => { tree = create(<RecordLine record={RECORD} celebrate={false} />); });
    // No icon of any kind (the words carry it, so it reads in greyscale).
    expect(tree.root.findAll((n) => n.type === 'Ionicons')).toHaveLength(0);
    const dots = tree.root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === redesignTokens.color.amber);
    expect(dots).toHaveLength(1);
    const dot = flat(dots[0].props.style);
    expect(dot.width).toBe(8);
    expect(dot.height).toBe(8);
    const word = tree.root.findAll((n) => n.type === 'Text' && plain(n.props.children) === plain(RECORD_TEXT))[0];
    const w = flat(word.props.style);
    expect(w.color).toBe(colors.textPrimary);
    // The 'sub' role at ink, from the shared Type.
    const { cap, tabular, ...face } = redesignTokens.text.sub;
    expect(w.fontSize).toBe(face.fontSize);
    expect(w.fontFamily).toBe(face.fontFamily);
    expect(word.props.maxFontSizeMultiplier).toBe(cap);
    // Nothing in the tree is gold or the warning yellow.
    const drawn = JSON.stringify(tree.toJSON());
    expect(drawn).not.toContain(colors.gold);
    expect(drawn).not.toContain(colors.warning);
    act(() => { tree.unmount(); });
  });

  test('the row is one accessible text with the record spoken as a record, when it has no action', () => {
    let tree;
    act(() => { tree = create(<RecordLine record={RECORD} celebrate={false} />); });
    const line = tree.root.findByProps({ testID: 'volyume-record-line' });
    expect(line.props.accessible).toBe(true);
    expect(line.props.accessibilityRole).toBe('text');
    expect(line.props.accessibilityLabel).toBe(`Personal record. ${RECORD_TEXT}`);
    act(() => { tree.unmount(); });
  });

  test('renders nothing without a record', () => {
    let tree;
    act(() => { tree = create(<RecordLine record={null} celebrate />); });
    expect(tree.toJSON()).toBeNull();
    act(() => { tree.unmount(); });
  });

  test('celebrateRecord: announced as a record with the PR ladder', async () => {
    celebrateRecord(RECORD, { reduceMotion: false });
    await flush();
    expect(announce).toHaveBeenCalledWith(`Personal record. ${RECORD_TEXT}.`);
    expect(haptics.prAchieved).toHaveBeenCalledTimes(1);
    expect(haptics.selection).not.toHaveBeenCalled();
    const better = { type: '1rm_estimate', weight: 80, reps: 8, value: 95.04, units: 'kg', label: 'New estimated max: 95.0kg', setId: 's3' };
    celebrateRecord(better, { reduceMotion: false });
    await flush();
    expect(announce).toHaveBeenLastCalledWith('Personal record. New estimated max \u00B7 95\u00A0kg.');
    expect(haptics.prAchieved).toHaveBeenCalledTimes(2);
  });

  test('the component itself never announces or buzzes, celebrating or not', async () => {
    let tree;
    act(() => { tree = create(<RecordLine record={RECORD} celebrate />); });
    await flush();
    act(() => { tree.update(<RecordLine record={RECORD} celebrate={false} />); });
    await flush();
    act(() => { tree.unmount(); });
    act(() => { tree = create(<RecordLine record={RECORD} celebrate={false} />); });
    await flush();
    expect(announce).not.toHaveBeenCalled();
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    expect(haptics.selection).not.toHaveBeenCalled();
    act(() => { tree.unmount(); });
  });

  test('the enter animation passes Animated a real easing function', () => {
    // The Jest react-native mock stubs Easing (every curve is a number), so
    // the proof is in two halves: the component builds its curve through
    // Easing.bezier from the theme's control points (source), and the REAL
    // Easing module turns those points into a function (the production
    // value). The raw control-point array is what threw on the device.
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', 'RecordLine.js'), 'utf8');
    expect(src).toContain('const EASE_DECELERATE = Easing.bezier(...motion.easeDecelerate);');
    expect(src).toMatch(/easing: EASE_DECELERATE, useNativeDriver: true/);
    expect(src).not.toMatch(/easing: motion\./);
    const RealEasing = jest.requireActual('react-native/Libraries/Animated/Easing').default;
    const { motion } = require('../../../../styles/theme');
    expect(typeof RealEasing.bezier(...motion.easeDecelerate)).toBe('function');
    // And the timings that run are native-driver timings with that curve.
    const timing = jest.spyOn(ReactNative.Animated, 'timing');
    let tree;
    act(() => { tree = create(<RecordLine record={RECORD} celebrate />); });
    const configs = timing.mock.calls.map((c) => c[1]);
    expect(configs.length).toBeGreaterThanOrEqual(2);
    for (const c of configs) expect(c.useNativeDriver).toBe(true);
    timing.mockRestore();
    act(() => { tree.unmount(); });
  });

  test('a first lift is the honest first: quiet muted words, no dot, light tick, no record wording', async () => {
    celebrateRecord(FIRST, { reduceMotion: false });
    await flush();
    expect(announce).toHaveBeenCalledWith(`First lift logged. ${FIRST_TEXT}.`);
    expect(announce.mock.calls.join(' ')).not.toMatch(/record/i);
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    let tree;
    act(() => { tree = create(<RecordLine record={FIRST} celebrate />); });
    expect(tree.root.findAll((n) => n.type === 'Ionicons')).toHaveLength(0);
    // No amber dot: a first lift is not a record.
    expect(tree.root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === redesignTokens.color.amber)).toHaveLength(0);
    const word = tree.root.findAll((n) => n.type === 'Text' && plain(n.props.children) === plain(FIRST_TEXT))[0];
    expect(flat(word.props.style).color).toBe(colors.textMuted);
    const line = tree.root.findByProps({ testID: 'volyume-record-line' });
    expect(line.props.accessibilityLabel).toBe(FIRST_TEXT);
    act(() => { tree.unmount(); });
  });

  test('calm mode and reduce-motion keep the light tick for a real record', async () => {
    wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('calm'));
    celebrateRecord(RECORD, { reduceMotion: false });
    await flush();
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    haptics.selection.mockClear();
    wellbeing.getWellbeingMode.mockClear();
    wellbeing.getWellbeingMode.mockImplementation(() => Promise.resolve('standard'));
    celebrateRecord(RECORD, { reduceMotion: true });
    await flush();
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(haptics.prAchieved).not.toHaveBeenCalled();
    expect(wellbeing.getWellbeingMode).not.toHaveBeenCalled();
  });
});

describe('exports the screen relies on', () => {
  test('recordGlyph keeps its mapping (the screen and the share card still read it)', () => {
    const { recordGlyph } = require('../RecordLine');
    expect(recordGlyph('first_lift')).toBe('barbell-outline');
    expect(recordGlyph('1rm_estimate')).toBe('trophy');
    expect(recordGlyph('heaviest_weight')).toBe('barbell');
    expect(recordGlyph('most_reps_at_weight')).toBe('flash');
  });
});

// LOC-863 (review of piece 6): the approved personal-best moment, "New personal best: 34 kg × 9".
describe('the personal-best toast', () => {
  const { recordSetText, toastRecord } = require('../RecordLine');
  const tick = () => new Promise((r) => setImmediate(r));
  const HEAVIEST = { type: 'heaviest_weight', weight: 34, reps: 9, units: 'kg' };

  test('the set is worded as the approved toast words it; an estimated max names itself', () => {
    // The set comes from the one producer (kgByReps): no-break space before the unit, thin spaces round the cross.
    expect(recordSetText(HEAVIEST)).toBe('34\u00A0kg\u2009\u00D7\u20099');
    expect(recordSetText({ type: '1rm_estimate', value: 129.4, units: 'kg' })).toBe('129.4\u00A0kg estimated max');
    expect(recordSetText(null)).toBe('');
    expect(recordSetText({ type: 'heaviest_weight' })).toBe('');
  });

  test('a real record shows "New personal best: ..." once', async () => {
    const show = jest.fn();
    toastRecord(HEAVIEST, show);
    await tick();
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0][0]).toBe('New personal best: 34\u00A0kg\u2009\u00D7\u20099');
  });

  test('a first lift stays quiet, and nothing without words to say', async () => {
    const show = jest.fn();
    toastRecord({ type: 'first_lift', weight: 20, reps: 10, units: 'kg' }, show);
    toastRecord(null, show);
    toastRecord({ type: 'heaviest_weight' }, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
  });

  test('under calm mode there is no toast', async () => {
    jest.resetModules();
    jest.doMock('../../../../lib/wellbeing', () => ({ getWellbeingMode: () => Promise.resolve('calm'), isCalm: (m) => m === 'calm' }));
    const { toastRecord: calmToast } = require('../RecordLine');
    const show = jest.fn();
    calmToast(HEAVIEST, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
    jest.dontMock('../../../../lib/wellbeing');
  });

  test('a failed calm-mode read shows no toast (fails closed)', async () => {
    jest.resetModules();
    jest.doMock('../../../../lib/wellbeing', () => ({ getWellbeingMode: () => Promise.reject(new Error('read failed')), isCalm: () => false }));
    const { toastRecord: failToast } = require('../RecordLine');
    const show = jest.fn();
    failToast(HEAVIEST, show);
    await tick();
    expect(show).not.toHaveBeenCalled();
    jest.dontMock('../../../../lib/wellbeing');
  });

  test('the screen shows it where a record is earned (noteRecord), through the toast', () => {
    const SRC = require('fs').readFileSync(require('path').join(__dirname, '..', '..', '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');
    expect(SRC).toContain('toastRecord(record, (message) => toast.show(message));');
  });
});

// LOC-970 (plan D4): the record line's tap opens Records at the record just earned. Only a real record is a
// button: a first lift is not a record, and the pre-set offer is not one either.
describe('the record line opens Records (LOC-960 D4)', () => {
  const opener = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-record-line-open');

  test('a real record is one button that calls onOpen and names the record', async () => {
    const onOpen = jest.fn();
    let tree;
    await act(async () => { tree = create(<RecordLine record={RECORD} onOpen={onOpen} />); });
    const nodes = opener(tree);
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].props.accessibilityLabel).toContain('Open records');
    await act(async () => { nodes[0].props.onPress(); });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('without onOpen the record stays plain text (no button)', async () => {
    let tree;
    await act(async () => { tree = create(<RecordLine record={RECORD} />); });
    expect(opener(tree)).toHaveLength(0);
  });

  test('a first lift is never a button, even with onOpen', async () => {
    let tree;
    await act(async () => { tree = create(<RecordLine record={FIRST} onOpen={jest.fn()} />); });
    expect(opener(tree)).toHaveLength(0);
  });

  test('the pre-set offer is never the record button', async () => {
    let tree;
    const offer = { text: 'A PR if you hit it', actionLabel: 'Record it', a11y: 'Record it', onAction: jest.fn() };
    await act(async () => { tree = create(<RecordLine record={null} offer={offer} onOpen={jest.fn()} />); });
    expect(opener(tree)).toHaveLength(0);
  });
});
