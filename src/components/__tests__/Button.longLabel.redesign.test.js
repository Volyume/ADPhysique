/**
 * Button, a label longer than the button (LOC-742; the clip check at 360 wide
 * and 2.0x text found "See this week's coaching" 17 px past the page).
 *
 * The redesigned label may wrap whole (`redesignLabel` has `flexShrink: 1`),
 * but a label can only shrink if every box between it and the button may
 * shrink too. The content row between them had no `flexShrink`, so the row kept
 * its one-line width and pushed the label past the page. On the redesigned
 * path the row now has `flexShrink: 1` and `minWidth: 0`; with the redesign
 * off it is unchanged. A layout engine is not available under Jest, so this
 * pins the styles on the real component, and the clip check pins the result.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

const Button = require('../Button').default;

const LONG = "See this week's coaching";
const mounted = [];
function mount(title) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale: 2 });
  try {
    let tree;
    act(() => { tree = create(<Button title={title} onPress={() => {}} />); });
    mounted.push(tree);
    return tree;
  } finally { Dimensions.get = orig; }
}
afterEach(() => {
  while (mounted.length) {
    const tree = mounted.pop();
    try { act(() => { tree.unmount(); }); } catch (_) { /* already unmounted */ }
  }
});

// Every flex row between the label and the button (the cross-fade view and the content row): each is
// a host or animated node with `flexDirection: row`, `justifyContent: center` and a gap.
function labelRows(tree) {
  const text = tree.root.findAll((n) => typeof n.type !== 'string' && n.props?.children === LONG)[0];
  const rows = [];
  for (let node = text.parent; node; node = node.parent) {
    const flat = StyleSheet.flatten(node.props?.style);
    if (flat?.flexDirection === 'row' && flat?.justifyContent === 'center' && flat?.gap != null) rows.push(flat);
  }
  return rows;
}

describe('Button content row, redesigned', () => {
  beforeEach(() => { mockRedesign = true; });
  test('the row may shrink, so a long label wraps inside the button (360 wide, 2.0x text)', () => {
    const rows = labelRows(mount(LONG));
    // The cross-fade view and the content row: both must be able to shrink, or the label overflows the one that cannot.
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const row of rows) {
      expect(row.flexShrink).toBe(1);
      expect(row.minWidth).toBe(0);
    }
  });
  test('the label itself still wraps whole and is not cut to a line', () => {
    const tree = mount(LONG);
    const text = tree.root.findAll((n) => typeof n.type !== 'string' && n.props?.children === LONG)[0];
    expect(text.props.numberOfLines).toBeUndefined();
  });
});

describe('Button content row, redesign off', () => {
  test('is unchanged: no flexShrink, no minWidth', () => {
    mockRedesign = false;
    const rows = labelRows(mount(LONG));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const row of rows) {
      expect(row.flexShrink).toBeUndefined();
      expect(row.minWidth).toBeUndefined();
    }
  });
});
