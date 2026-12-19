/**
 * Large text: a text block stays beside its action and wraps narrow (LOC-855 corrective, LOC-1017, render pass 3).
 *
 * The pass 3 render check found one class on five screens: at 360 wide and 2.0x text a block of words kept its
 * trailing action or value on the same row and wrapped to a sliver, where the approved frames stack the action
 * under the words. This suite mounts each producer and reads WHERE the text and its action sit in the tree: the
 * lowest container holding both lays them out as a row (beside each other) or a column (one under the other).
 *
 *   T1 NavRow's "Repeat" on Train (and every NavRow with a trailing action);
 *   L3 and N7 HintCaption: "Got it" under the first-time hint (logger rest, the Nutrition water card);
 *   H4 SearchBar: LOC-1074 restored ONE row at every size (glyph, field, clear), the glyph scaled with the text;
 *   K4 ScalePicker's point scale: "Low 1" on ONE line at large text, where label and number took two.
 *
 * Each pin is written to fail on `38b3f9cb1`, where the five producers kept a row (or two lines) at 2.0x, and each
 * has the 1.0x case beside it: the layout at normal text does not change. The N7 date row (a screen, not a
 * component) is pinned in screens/__tests__/DiaryScreen.largeTextDatePager.test.js.
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';
import HintCaption from '../HintCaption';
import SearchBar from '../SearchBar';
import ScalePicker from '../ScalePicker';
import TextBesideAction from '../TextBesideAction';
import { NavRow } from '../NavRow';

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));

function mountAt(fontScale, element) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  let tree;
  try { act(() => { tree = create(element); }); } finally { Dimensions.get = orig; }
  return tree;
}

function flat(style) {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flat));
  return typeof style === 'object' ? style : {};
}
const chain = (n) => { const a = []; for (let p = n; p; p = p.parent) a.push(p); return a; };
const textOf = (inst) => (typeof inst === 'string' ? inst : (inst.children ?? []).map(textOf).join(''));

// The lowest HOST container that holds both nodes, and the direction it lays them out in.
function directionBetween(a, b) {
  const up = new Set(chain(b));
  const lca = chain(a).find((n) => up.has(n) && typeof n.type === 'string');
  return flat(lca.props.style).flexDirection || 'column';
}
const hostText = (tree, re) => tree.root.find((n) => typeof n.type === 'string' && n.type === 'Text' && re.test(textOf(n)));
const hostLabelled = (tree, label) => tree.root.find((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label);

describe.each([[1.0, 'row'], [1.29, 'row'], [1.3, 'column'], [2.0, 'column']])('at %fx text', (scale, direction) => {
  // RE-PINNED (design pass round 3, 2026-12-19): the hint's action is the 24 dp cross now (it was a boxed "Got it"
  // that squeezed the words), so like PromptCard's cross it stays beside the words at every size.
  test('L3, N7: the hint and its dismiss cross stay on one row', () => {
    const tree = mountAt(scale, <HintCaption text="Hold to add 500 ml." onDismiss={() => {}} />);
    expect(directionBetween(hostText(tree, /Hold to add/), hostLabelled(tree, 'Got it, dismiss this hint'))).toBe('row');
  });

  test(`T1: a NavRow's meta text and its "Repeat" lay out as a ${direction}`, () => {
    const tree = mountAt(scale, (
      <NavRow first label="Lower A" sub="Wed 16 Sep · 53 min · 12 sets" onPress={() => {}} action="Repeat" onAction={() => {}} />
    ));
    expect(directionBetween(hostText(tree, /Wed 16 Sep/), hostLabelled(tree, 'Repeat Lower A'))).toBe(direction);
  });

  // LOC-1074 (H4 / M2): the search glyph, the field and the clear cross are one row at every text size.
  test('H4: the search glyph and the placeholder are one row', () => {
    const tree = mountAt(scale, <SearchBar value="" onChangeText={() => {}} placeholder="Search by exercise or workout name" />);
    const glyph = tree.root.find((n) => typeof n.type === 'string' && n.props.viewBox === '0 0 24 24');
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search by exercise or workout name');
    expect(directionBetween(glyph, input)).toBe('row');
    // The glyph is drawn at the text's scale (16 at 1.0x, up to 32 at 2.0x), and the field is one line.
    expect(Number(glyph.props.width)).toBe(Math.round(16 * Math.min(Math.max(scale, 1), 2)));
    // An empty field lets its placeholder wrap at large text (LOC-882, R143); otherwise it is one line.
    expect(input.props.multiline).toBe(scale >= 1.3);
  });

  test('H4: the clear cross stays on the same row as the field', () => {
    const tree = mountAt(scale, <SearchBar value="squat" onChangeText={() => {}} placeholder="Search" />);
    const clear = tree.root.find((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Clear search');
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search');
    expect(directionBetween(clear, input)).toBe('row');
  });

  test(`TextBesideAction puts a ${direction === 'row' ? 'trailing action beside' : 'trailing action under'} its text`, () => {
    const tree = mountAt(scale, (
      <TextBesideAction action={<Text_ label="act" />}><Text_ label="words" /></TextBesideAction>
    ));
    expect(directionBetween(hostLabelled(tree, 'words'), hostLabelled(tree, 'act'))).toBe(direction);
  });
});

function Text_({ label }) {
  const { View } = require('react-native');
  return <View accessibilityLabel={label} />;
}

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('K4: a point scale at large text puts the word and its number on one line', () => {
  const OPTIONS = [
    { value: 1, label: 'Low' }, { value: 2, label: 'Below normal' }, { value: 3, label: 'Normal' },
    { value: 4, label: 'Good' }, { value: 5, label: 'High' },
  ];

  test('2.0x: "Low" and "1" share one row inside the cell, and the cell holds nothing under it', () => {
    const tree = mountAt(2.0, <ScalePicker options={OPTIONS} value={null} onChange={() => {}} showValues />);
    const low = hostText(tree, /^Low$/);
    const one = tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && textOf(n) === '1')[0];
    expect(directionBetween(low, one)).toBe('row');
    // The container that holds both is the cell's own inner row, not the cell: the figure is not a second line.
    const holder = chain(low).find((n) => typeof n.type === 'string' && n.type === 'View');
    expect(chain(one)).toContain(holder);
  });

  test('1.0x: the five points stay one row of compact cells with the figure under the word (unchanged)', () => {
    const tree = mountAt(1.0, <ScalePicker options={OPTIONS} value={null} onChange={() => {}} showValues />);
    const low = hostText(tree, /^Low$/);
    const one = tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && textOf(n) === '1')[0];
    expect(directionBetween(low, one)).toBe('column');
  });
});

// LOC-882 (R143): the Add food placeholder was cut mid-word at 360 with 2.0x text; it wraps instead, and typing stays one line.
describe('SearchBar placeholder at large text (LOC-882)', () => {
  test.each([[1.0, false], [1.29, false], [1.3, true], [2.0, true]])('empty field at %fx: multiline=%s', (scale, expected) => {
    const tree = mountAt(scale, <SearchBar value="" onChangeText={() => {}} placeholder="Search foods or brands" />);
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search foods or brands');
    expect(input.props.multiline).toBe(expected);
    expect(input.props.submitBehavior).toBe('submit');
  });
  test('a typed value stays one line at 2.0x', () => {
    const tree = mountAt(2.0, <SearchBar value="oats" onChangeText={() => {}} placeholder="Search foods or brands" />);
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search foods or brands');
    expect(input.props.multiline).toBe(false);
  });
});
