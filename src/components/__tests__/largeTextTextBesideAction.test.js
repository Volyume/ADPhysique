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
import { SettingRow } from '../SettingsPrimitives';
import { Switch as RNSwitch } from 'react-native';
import { scalePickerOptions } from '../../lib/checkInChipText';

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
    // Re-pinned 2026-12-22 (owner report: the search keyboard never left the screen): the Search key still submits, never adds
    // a line at any text size, and now closes the keyboard too.
    expect(input.props.submitBehavior).toBe('blurAndSubmit');
  });
  test('a typed value stays one line at 2.0x', () => {
    const tree = mountAt(2.0, <SearchBar value="oats" onChangeText={() => {}} placeholder="Search foods or brands" />);
    const input = tree.root.find((n) => typeof n.type === 'string' && n.props.placeholder === 'Search foods or brands');
    expect(input.props.multiline).toBe(false);
  });
});

// Usability round one, R2-3 (2026-12-20): on a 360 phone the five cells of a 1 to 5 scale all print their word on ONE line
// ("Very high" used to split into Very / high and take three lines beside neighbours of two).
describe('R2-3: the point scale at 360 dp and normal text', () => {
  const SORENESS = scalePickerOptions([
    { value: 1, label: 'None' }, { value: 2, label: 'Mild' }, { value: 3, label: 'Moderate', short: 'Medium' },
    { value: 4, label: 'High' }, { value: 5, label: 'Very high' },
  ]);
  const words = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && typeof n.props.children === 'string').map((n) => n.props.children);
  test('"Very high" prints whole, on one line, never split at its space', () => {
    const w = words(mountAt(1, <ScalePicker options={SORENESS} value={null} onChange={() => {}} showValues allowClear />));
    expect(w).toContain('Very high');
    expect(w).not.toContain('Very');
    expect(w.some((t) => String(t).includes('\n'))).toBe(false);
  });
  test('every cell draws the same structure: one word line and one figure (equal heights)', () => {
    const tree = mountAt(1, <ScalePicker options={SORENESS} value={null} onChange={() => {}} showValues allowClear />);
    const cells = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function');
    expect(cells).toHaveLength(5);
    expect(new Set(cells.map((c) => c.findAll((n) => typeof n.type === 'string' && n.type === 'Text').length)).size).toBe(1);
  });
});

// Usability round one, R2-9 (2026-12-20): at large text a switch row keeps the switch on the title's line (the title wraps beside
// it) and the description goes under both. At normal text the row is what it was.
describe('R2-9: the kit switch row', () => {
  const SUB = 'A long description that runs to several lines at the largest text size so the switch used to drop below it.';
  const row = () => <SettingRow label="Questions before a session" sub={SUB} showArrow={false} rightElement={<RNSwitch value onValueChange={() => {}} />} />;
  const hostParent = (node) => { let n = node.parent; while (n && typeof n.type !== 'string') n = n.parent; return n; };
  const textNode = (tree, str) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && n.props.children === str)[0];

  test('2.0x: the switch shares a row with the title; the description is outside that row, under both', () => {
    const tree = mountAt(2, row());
    const title = textNode(tree, 'Questions before a session');
    const sub = textNode(tree, SUB);
    let head = hostParent(title);
    while (head && flat(head.props.style).flexDirection !== 'row') head = hostParent(head);
    expect(head.findAllByType(RNSwitch)).toHaveLength(1);
    expect(head.findAll((n) => n === sub)).toHaveLength(0);
    expect(flat(hostParent(sub).props.style).flexDirection).toBe('column');
  });

  test('1.0x: the text column holds title and description, the switch sits beside it (unchanged)', () => {
    const tree = mountAt(1, row());
    expect(hostParent(textNode(tree, SUB)) === hostParent(textNode(tree, 'Questions before a session'))).toBe(true);
  });
});

// Emulator pass, 2026-12-23 (Android phone, normal text). "Any allergies or foods you avoid?" on Nutrition kept its
// two buttons BESIDE the copy, which was squeezed to a 70 dp column thirteen lines tall: the card asked the copy for
// the whole row with a percentage basis inside a wrapping row, and on the phone the row did not wrap (it does in the
// web previews, which is how it passed). A stacked card is now a real column, with nothing that depends on wrapping.
describe('PromptCard: the action sits under the copy, in a column, at normal text', () => {
  const PromptCard = require('../PromptCard').default;
  const copyAndAction = (el, copyRe, actionLabel) => {
    const tree = mountAt(1.0, el);
    return directionBetween(hostText(tree, copyRe), hostLabelled(tree, actionLabel));
  };

  test('a button prompt with a title and a line (the Nutrition allergies card)', () => {
    expect(copyAndAction((
      <PromptCard
        icon="restaurant-outline"
        title="Any allergies or foods you avoid?"
        line="Set them once and food search and meal ideas leave them out."
        actionLabel="Set dietary needs" actionKind="button" onAction={() => {}}
        secondaryLabel="No, none" onSecondary={() => {}}
      />
    ), /Any allergies/, 'Set dietary needs')).toBe('column');
  });

  test('a one-line button prompt (the diary\'s "Set my own targets")', () => {
    expect(copyAndAction((
      <PromptCard line="Set a calorie and protein target to log against." actionLabel="Set my own targets" actionKind="button" onAction={() => {}} />
    ), /Set a calorie/, 'Set my own targets')).toBe('column');
  });

  test('the icon stays beside the copy, on the first row', () => {
    const tree = mountAt(1.0, (
      <PromptCard icon="restaurant-outline" title="Any allergies or foods you avoid?" line="Set them once." actionLabel="Set dietary needs" actionKind="button" onAction={() => {}} />
    ));
    const copy = hostText(tree, /Any allergies/);
    const row = chain(copy).filter((n) => typeof n.type === 'string').find((n) => flat(n.props.style).flexDirection === 'row');
    const column = chain(copy).filter((n) => typeof n.type === 'string').find((n) => flat(n.props.style).flexDirection === 'column');
    // The first row holds the copy and not the action; the column outside it holds both.
    expect(row).toBeTruthy();
    expect(chain(hostLabelled(tree, 'Set dietary needs'))).not.toContain(row);
    expect(chain(hostLabelled(tree, 'Set dietary needs'))).toContain(column);
    // No percentage basis left for the phone to disagree about.
    expect(flat(copy.parent.props.style).flexBasis).not.toBe('100%');
  });

  test('a one-line notice with a link keeps its row (unchanged)', () => {
    const tree = mountAt(1.0, <PromptCard line="Your tracker is connected." actionLabel="Open" onPress={() => {}} />);
    const copy = hostText(tree, /Your tracker/);
    const link = hostText(tree, /^Open$/);
    expect(directionBetween(copy, link)).toBe('row');
  });
});
