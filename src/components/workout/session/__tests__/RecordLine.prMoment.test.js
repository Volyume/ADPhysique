/**
 * RecordLine, the PR moment's two video actions (D229 addendum 9, items 1 and
 * 2: "This set would be a new PR" with Record it before the set; Share after it).
 * The row is still ONE row of the exercise card (D220 addendum 36: "No
 * floating surface of any kind"), so the actions live in it, not beside it.
 * Redrawn for the approved logger (LOC-863, F-204, F-422): a left aligned row,
 * the fact first, the shared TextAction after it.
 *
 * Pins, against the REAL component:
 *   - the offer form renders its words (quiet muted ink, no dot, no glyph) and
 *     the shared TextAction as a sibling after the fact, and the action calls
 *     back; it is the same left aligned wrapping row as the earned record;
 *   - the action is a button with its own label (testID
 *     volyume-record-line-action) and a 48 dp touch area, and with an action
 *     on it the row is no longer one accessible element: the fact carries the
 *     spoken words and the action is reached on its own;
 *   - the offer never animates, even if asked to celebrate;
 *   - an earned record wins over an offer;
 *   - Share renders only with a real record (never the first lift, never
 *     without a record) and is reachable;
 *   - with no offer and no action given (what the screen passes under calm
 *     mode or an open ED flag) there is no action at all, and no record plus
 *     no offer is nothing;
 *   - the words are the one rule's (CLIP_STRINGS); the file draws them with
 *     the shared Type and TextAction, and holds no Ionicons glyph, no gold and
 *     no warning colour.
 */
import fs from 'fs';
import path from 'path';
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
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../../styles/theme').resolveTheme({}),
}));

const ReactNative = require('react-native');
const { CLIP_STRINGS } = require('../../../../lib/clips/rules');
const { touchTarget } = require('../../../../styles/layout');
const { redesignTokens, resolveTheme } = require('../../../../styles/theme');
const RecordLine = require('../RecordLine').default;
const colors = resolveTheme({}).colors;

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'RecordLine.js'), 'utf8');

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce((acc, s) => ({ ...acc, ...flattenStyle(s) }), {});
  return style;
}

const RECORD = { type: 'heaviest_weight', weight: 72.5, reps: 8, value: 72.5, units: 'kg', label: 'New heaviest weight: 72.5kg × 8 reps', setId: 's2', setNumber: 2 };
const RECORD_TEXT = 'New heaviest weight · 72.5\u00A0kg\u2009\u00D7\u20098';
const FIRST = { type: 'first_lift', weight: 70, reps: 8, units: 'kg', setId: 's1' };

function offer(onAction = jest.fn()) {
  return { text: CLIP_STRINGS.prOfferText, actionLabel: CLIP_STRINGS.prOfferAction, a11y: CLIP_STRINGS.rowA11y, onAction };
}
function share(onPress = jest.fn()) {
  return { label: CLIP_STRINGS.prShareAction, a11y: CLIP_STRINGS.prShareA11y, onPress };
}

function render(props) {
  let tree;
  act(() => { tree = create(<RecordLine reduceMotion={false} {...props} />); });
  return tree;
}

// Host nodes only (the Pressable mock renders a wrapper and a host).
const buttons = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button');
// The house Text keeps a figure with its unit by a no-break space; read it as the plain space.
const plain = (c) => (typeof c === 'string' ? c.replace(/\u00A0/g, ' ') : c);
const hasText = (tree, text) => tree.root.findAll((n) => plain(n.props.children) === plain(text)).length > 0;

const actionOf = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'volyume-record-line-action')[0];
const amberDots = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && flattenStyle(n.props.style).backgroundColor === redesignTokens.color.amber);
const textNode = (tree, text) => tree.root.findAll((n) => n.type === 'Text' && plain(n.props.children) === plain(text))[0];
// What the touch reaches: the drawn height plus the hit slop above and below.
const reach = (node) => (flattenStyle(node.props.style).minHeight || 0)
  + ((node.props.hitSlop && node.props.hitSlop.top) || 0) + ((node.props.hitSlop && node.props.hitSlop.bottom) || 0);

describe('the offer: "This set would be a new PR", then its action', () => {
  test('renders the words quietly (muted, no dot, no glyph) and the action as the shared TextAction, which calls back', () => {
    const onAction = jest.fn();
    const tree = render({ record: null, offer: offer(onAction) });
    expect(hasText(tree, 'This set would be a new PR')).toBe(true);
    expect(hasText(tree, 'Film it')).toBe(true);
    // Quiet: muted words, no amber dot, no icon of any kind.
    expect(flattenStyle(textNode(tree, 'This set would be a new PR').props.style).color).toBe(colors.textMuted);
    expect(amberDots(tree)).toHaveLength(0);
    expect(tree.root.findAll((n) => n.type === 'Ionicons')).toHaveLength(0);
    const action = actionOf(tree);
    expect(action.props.accessibilityRole).toBe('button');
    expect(action.props.accessibilityLabel).toBe('Film this set');
    act(() => action.props.onPress());
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => { tree.unmount(); });
  });

  test('is the same row as the earned record: in flow, left aligned, wrapping, the action a sibling after the fact', () => {
    const tree = render({ record: null, offer: offer() });
    const band = flattenStyle(tree.root.findByProps({ testID: 'volyume-record-line' }).props.style);
    expect(band.position).toBeUndefined();
    expect(band.top).toBeUndefined();
    expect(band.bottom).toBeUndefined();
    expect(band.flexDirection).toBe('row');
    expect(band.justifyContent).toBeUndefined();
    expect(band.borderBottomWidth).toBeUndefined();
    // At the largest text sizes the action wraps under the words, never clips.
    expect(band.flexWrap).toBe('wrap');
    // The fact (words) comes first and the action is not inside it.
    const band$ = tree.root.findByProps({ testID: 'volyume-record-line' });
    const fact = band$.findAll((n) => typeof n.type === 'string' && n.props.accessible === true && n.props.accessibilityRole === 'text')[0];
    expect(fact).toBeTruthy();
    expect(fact.findAll((n) => n.props.testID === 'volyume-record-line-action')).toHaveLength(0);
    const order = band$.findAll((n) => typeof n.type === 'string' && (n === fact || n.props.testID === 'volyume-record-line-action'));
    expect(order[0]).toBe(fact);
    act(() => { tree.unmount(); });
  });

  test('the action is a button with a 48 dp touch area, and the words and the action are reached apart', () => {
    const tree = render({ record: null, offer: offer() });
    const band = tree.root.findByProps({ testID: 'volyume-record-line' });
    expect(band.props.accessible).toBe(false);
    expect(buttons(tree).filter((n) => n.props.testID === 'volyume-record-line-action')).toHaveLength(1);
    expect(reach(actionOf(tree))).toBeGreaterThanOrEqual(touchTarget.minimum);
    expect(touchTarget.minimum).toBe(48);
    const words = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessible === true && n.props.accessibilityRole === 'text');
    expect(words.map((n) => n.props.accessibilityLabel)).toEqual(['This set would be a new PR']);
    act(() => { tree.unmount(); });
  });

  test('never animates, even when asked to celebrate', () => {
    const timing = jest.spyOn(ReactNative.Animated, 'timing');
    const tree = render({ record: null, offer: offer(), celebrate: true });
    expect(timing).not.toHaveBeenCalled();
    const band = flattenStyle(tree.root.findByProps({ testID: 'volyume-record-line' }).props.style);
    expect(band.opacity).not.toBe(0);
    timing.mockRestore();
    act(() => { tree.unmount(); });
  });

  test('an earned record wins: the offer is not shown beside it', () => {
    const tree = render({ record: RECORD, offer: offer() });
    expect(hasText(tree, RECORD_TEXT)).toBe(true);
    expect(hasText(tree, 'This set would be a new PR')).toBe(false);
    expect(buttons(tree)).toHaveLength(0);
    expect(actionOf(tree)).toBeUndefined();
    act(() => { tree.unmount(); });
  });

  test('an offer without its words or its handler is nothing', () => {
    for (const bad of [{ ...offer(), text: '' }, { ...offer(), onAction: undefined }, { ...offer(), actionLabel: '' }]) {
      const tree = render({ record: null, offer: bad });
      expect(tree.toJSON()).toBeNull();
      act(() => { tree.unmount(); });
    }
  });

  test('when the set is logged the earned record takes the row and animates in once', () => {
    const timing = jest.spyOn(ReactNative.Animated, 'timing');
    let tree;
    act(() => { tree = create(<RecordLine record={null} offer={offer()} celebrate={false} reduceMotion={false} />); });
    expect(timing).not.toHaveBeenCalled();
    act(() => { tree.update(<RecordLine record={RECORD} offer={null} celebrate reduceMotion={false} />); });
    expect(timing.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(hasText(tree, RECORD_TEXT)).toBe(true);
    expect(hasText(tree, 'This set would be a new PR')).toBe(false);
    timing.mockRestore();
    act(() => { tree.unmount(); });
  });
});

describe('Share, on an earned record with its video', () => {
  test('renders after the fact on a real record (with its amber dot) and opens the share', () => {
    const onPress = jest.fn();
    const tree = render({ record: RECORD, action: share(onPress) });
    expect(hasText(tree, RECORD_TEXT)).toBe(true);
    expect(hasText(tree, 'Share')).toBe(true);
    const action = actionOf(tree);
    expect(action.props.accessibilityLabel).toBe('Share this PR with its video');
    act(() => action.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    // The record keeps its own spoken label, apart from the action.
    const words = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessible === true && n.props.accessibilityRole === 'text');
    expect(words.map((n) => n.props.accessibilityLabel)).toEqual([`Personal record. ${RECORD_TEXT}`]);
    expect(tree.root.findByProps({ testID: 'volyume-record-line' }).props.accessible).toBe(false);
    // The earned record keeps its amber dot and ink words with an action on it; no glyph, no gold.
    expect(amberDots(tree)).toHaveLength(1);
    expect(flattenStyle(textNode(tree, RECORD_TEXT).props.style).color).toBe(colors.textPrimary);
    expect(tree.root.findAll((n) => n.type === 'Ionicons')).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).not.toContain(colors.gold);
    act(() => { tree.unmount(); });
  });

  test('never on the first lift, and nothing without a record', () => {
    const first = render({ record: FIRST, action: share() });
    expect(buttons(first)).toHaveLength(0);
    expect(hasText(first, 'Share')).toBe(false);
    act(() => { first.unmount(); });
    const none = render({ record: null, action: share() });
    expect(none.toJSON()).toBeNull();
    act(() => { none.unmount(); });
  });
});

describe('with nothing offered (calm mode or an open ED flag: the screen passes neither)', () => {
  test('a record row has no action and stays one accessible line', () => {
    const tree = render({ record: RECORD, offer: null, action: null });
    expect(buttons(tree)).toHaveLength(0);
    expect(actionOf(tree)).toBeUndefined();
    const band = tree.root.findByProps({ testID: 'volyume-record-line' });
    expect(band.props.accessible).toBe(true);
    expect(band.props.accessibilityLabel).toBe(`Personal record. ${RECORD_TEXT}`);
    act(() => { tree.unmount(); });
  });

  test('no record and no offer renders nothing', () => {
    const tree = render({ record: null, offer: null, action: null });
    expect(tree.toJSON()).toBeNull();
    act(() => { tree.unmount(); });
  });
});

describe('source', () => {
  test('the shared Type and TextAction, no glyph, no gold, no warning colour', () => {
    expect(SOURCE).toContain("import Type from '../../Type';");
    expect(SOURCE).toContain("import { TextAction } from '../../Button';");
    expect(SOURCE).not.toMatch(/Ionicons/);
    expect(SOURCE).not.toContain('colors.gold');
    // The row draws only what it is given: its code holds no video words.
    const code = SOURCE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/warning/i);
    expect(code).not.toMatch(/['"`][^'"`\n]*\b(video|Film it|Share)\b[^'"`\n]*['"`]/);
    // The amber dot comes from the redesign tokens.
    expect(code).toContain('pv.color.amber');
  });
});
