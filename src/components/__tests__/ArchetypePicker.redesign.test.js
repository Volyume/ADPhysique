/**
 * ArchetypePicker, redesigned path (LOC-742 plan Step 8, review item 62): the
 * training-style cards ("Powerbuilder", "Minimalist") keep whole titles inside
 * their card at 360 wide and at 2.0x text. The cards reflow to one per row
 * instead of cutting a word. The REAL component is mounted with the redesign
 * palette; the width and the text scale come from the window, as on a phone.
 * With the redesign off the card layout is the old one, unchanged.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../BodyDiagramHeatmap', () => {
  const React = require('react');
  return { __esModule: true, default: (props) => React.createElement('BodyDiagramHeatmap', props) };
});

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

const ArchetypePicker = require('../ArchetypePicker').default;
const { titlesNeedOneColumn } = require('../ArchetypePicker');
const { ARCHETYPE_OPTIONS } = require('../../lib/trainingArchetypes');
const { textWidth } = require('../../lib/textWidth');
const { resolveTheme } = require('../../styles/theme');

function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
const cardWidths = (tree) => ARCHETYPE_OPTIONS.map((o) => {
  const card = tree.root.findAll((n) => n.props?.testID === `archetype-${o.value}`)[0];
  return mergeStyle(card.props.style).width;
});
const mount = (width, fontScale) => withWindow(width, fontScale, () => {
  let tree;
  act(() => { tree = create(<ArchetypePicker onChange={() => {}} />); });
  return tree;
});

describe('titlesNeedOneColumn (pure)', () => {
  const size = resolveTheme({ redesign: true, theme: 'dark' }).type.bodyStrong.fontSize;
  test('a title that no longer fits half a card at the drawn size means one column', () => {
    const widest = Math.max(...ARCHETYPE_OPTIONS.map((o) => textWidth(o.label, size)));
    // A grid exactly wide enough for the widest title in a half card keeps two columns; one dp less does not.
    // Audit #104: a half card is half the grid less the 8 gap, with an 8 inset and a 1 edge each side.
    const need = 2 * (widest + 2 * (8 + 1)) + 8;
    expect(titlesNeedOneColumn(need + 2, size, 1)).toBe(false);
    expect(titlesNeedOneColumn(need - 20, size, 1)).toBe(true);
  });
  test('text scale widens the title, so a grid that fits at 1.0 can fail at 2.0', () => {
    expect(titlesNeedOneColumn(330, size, 2)).toBe(true);
  });
});

describe('ArchetypePicker, redesigned', () => {
  beforeEach(() => { mockRedesign = true; });

  test('360 wide at 2.0x text: one card per row, so no title is cut', () => {
    const tree = mount(360, 2);
    expect(cardWidths(tree)).toEqual(ARCHETYPE_OPTIONS.map(() => '100%'));
  });

  test('wide screen at normal text keeps two columns', () => {
    const tree = mount(700, 1);
    expect(cardWidths(tree)).toEqual(ARCHETYPE_OPTIONS.map(() => '48%'));
  });

  // RE-PINNED (design audit r8 V-163, lead ruling: two columns at both widths): a long title wraps whole inside its
  // half card; only large text stacks. titlesNeedOneColumn stays exported and pure.
  test('a narrow grid at normal text keeps two columns (the title wraps inside its card)', () => {
    const tree = mount(240, 1);
    expect(cardWidths(tree)).toEqual(ARCHETYPE_OPTIONS.map(() => '48%'));
  });

  test('every style title is drawn whole and has no line limit', () => {
    const tree = mount(360, 2);
    for (const o of ARCHETYPE_OPTIONS) {
      const title = tree.root.findAll((n) => typeof n.type !== 'string' && (n.props?.children === o.label || (o.value === 'upper_density' && n.props?.children === 'Upper density')));
      // RE-PINNED 2026-12-20 (third-round X-045): the long "Upper-body density" is drawn as "Upper density" so every title fits one line at 360; the full label stays the spoken one.
      expect(title.length).toBeGreaterThan(0);
      expect(title[0].props.numberOfLines).toBeUndefined();
    }
  });
});

describe('ArchetypePicker, selected state (kit pass 2, finding 6)', () => {
  beforeEach(() => { mockRedesign = true; });
  const card = (tree, v) => tree.root.findAll((n) => n.props?.testID === `archetype-${v}`)[0];
  test('the chosen card carries the kit tick, a mark that is not a colour; the others do not', () => {
    let tree;
    const pick = ARCHETYPE_OPTIONS[1].value;
    act(() => { tree = create(<ArchetypePicker value={pick} onChange={() => {}} />); });
    expect(card(tree, pick).props.accessibilityState).toEqual({ checked: true });
    expect(card(tree, pick).findAll((n) => n.props?.testID === 'archetype-selected-tick').length).toBeGreaterThan(0);
    const other = ARCHETYPE_OPTIONS[0].value;
    expect(card(tree, other).findAll((n) => n.props?.testID === 'archetype-selected-tick')).toHaveLength(0);
  });
});

describe('ArchetypePicker, flag off', () => {
  test('360 wide at 1.0x text keeps the old two columns (the layout rule is unchanged)', () => {
    mockRedesign = false;
    const tree = mount(360, 1);
    expect(cardWidths(tree)).toEqual(ARCHETYPE_OPTIONS.map(() => '48%'));
  });
  test('the old 1.3x rule still stacks to one column', () => {
    mockRedesign = false;
    const tree = mount(360, 1.3);
    expect(cardWidths(tree)).toEqual(ARCHETYPE_OPTIONS.map(() => '100%'));
  });
});

// Emulator pass, 2026-12-23: Continue with no style chosen scrolled to this group's heading, and the red line was
// under four tall cards, out of view. It is drawn above them now, so it is on screen where the step lands.
describe('ArchetypePicker, a missed answer', () => {
  beforeEach(() => { mockRedesign = true; });
  test('the error is drawn above the cards, and is announced', () => {
    let tree;
    act(() => { tree = create(<ArchetypePicker onChange={() => {}} error="Choose a training style." />); });
    const json = JSON.stringify(tree.toJSON());
    const errorAt = json.indexOf('Choose a training style.');
    const firstCardAt = json.indexOf(`archetype-${ARCHETYPE_OPTIONS[0].value}`);
    expect(errorAt).toBeGreaterThan(-1);
    expect(firstCardAt).toBeGreaterThan(-1);
    expect(errorAt).toBeLessThan(firstCardAt);
    const line = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'alert');
    expect(line.length).toBe(1);
  });
  test('no error, no line', () => {
    let tree;
    act(() => { tree = create(<ArchetypePicker onChange={() => {}} />); });
    expect(JSON.stringify(tree.toJSON())).not.toContain('Choose a training style.');
  });
});
