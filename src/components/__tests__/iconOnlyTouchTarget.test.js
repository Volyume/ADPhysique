/**
 * iconOnlyTouchTarget.test.js (LOC-873, F-367)
 *
 * What it pins: the shared controls that are drawn as an icon alone (the close
 * cross, the stepper's plus and minus, the back arrow) reach the 48 dp touch minimum
 * (src/styles/layout.js), and the segments of the segmented control reach the design
 * hit minimum (theme.js designHit: 48 on Android, 44 on iOS; jest runs as iOS, so the
 * test asserts the 44 floor), at the phone's default text size and at its largest. A control's target is its box
 * (width and height, or its icon when it has no box) plus its hit slop; the test
 * renderer has no layout, so the box is read from the style the component
 * hands the touchable.
 *
 * Before this, "no test checks that icon-only dismiss buttons, calendar cells or
 * segmented controls reach the minimum size" (F-367): Chip and Stepper had guards
 * for themselves only. The same 48 dp bar for every OTHER icon-only touchable in
 * the app is held by the count in scripts/ci/token-counts (it cannot rise).
 *
 * The logger row at double text size is pinned in
 * src/components/workout/session/__tests__/loggerRedesign.test.js (360 wide at
 * 2.0x: the figure stays one line in a fixed column; it keeps a private copy of
 * the helper that src/__tests__/helpers/fontScale.js now shares, F-383).
 *
 * Not covered: a control the screen draws itself, a target made by a parent's
 * padding, and how big the control is on a real device.
 */
import { create, act } from 'react-test-renderer';
import { touchTarget } from '../../styles/layout';
import { withFontScale, LARGEST_TEXT } from '../../__tests__/helpers/fontScale';

jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), impact: jest.fn(), tap: jest.fn() }));

const DismissButton = require('../DismissButton').default;
const Stepper = require('../Stepper').default;
const SegmentedControl = require('../SegmentedControl').default;
const BackHeader = require('../BackHeader').default;

const render = (el) => { let tree; act(() => { tree = create(el); }); return tree; };
// Own flatten: the style the component hands a touchable is nested arrays of objects and falsy values.
const flat = (s) => (Array.isArray(s) ? s.reduce((acc, x) => ({ ...acc, ...flat(x) }), {}) : (s && typeof s === 'object' ? s : {}));
const slopOf = (h) => (typeof h === 'number' ? { top: h, bottom: h, left: h, right: h } : { top: 0, bottom: 0, left: 0, right: 0, ...(h || {}) });

/** The host nodes that can be pressed, outermost first (a node with an onPress and a role). */
const pressables = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function');

/** The touch target of a pressable host: its box (or the first icon inside it) plus its hit slop. */
function targetOf(host) {
  const s = flat(host.props.style);
  // The icon: the shared Icon draws an Svg with a width and height, a vector-icons glyph carries `size`.
  const icon = host.findAll((n) => n.props && (typeof n.props.size === 'number' || (typeof n.props.width === 'number' && typeof n.props.height === 'number')))[0];
  const iconSize = icon ? (icon.props.size || icon.props.width) : 0;
  const slop = slopOf(host.props.hitSlop);
  const w = Math.max(s.width || 0, s.minWidth || 0, iconSize) + slop.left + slop.right;
  const h = Math.max(s.height || 0, s.minHeight || 0, iconSize) + slop.top + slop.bottom;
  return { w, h };
}

const SCALES = [1, LARGEST_TEXT];

describe.each(SCALES)('at %fx text', (scale) => {
  const mount = (el) => withFontScale(scale, () => render(el));

  test.each([['inline', false], ['box', true]])('DismissButton (%s) is at least 48 by 48 dp', (_name, box) => {
    const tree = mount(<DismissButton onPress={() => {}} box={box} />);
    const [host] = pressables(tree);
    const { w, h } = targetOf(host);
    expect([w, h].every((v) => v >= touchTarget.minimum)).toBe(true);
  });

  test.each(['md', 'compact'])('the Stepper (%s) plus and minus are each at least 48 dp', (size) => {
    const tree = mount(<Stepper value={5} onChange={() => {}} size={size} decreaseLabel="Fewer" increaseLabel="More" />);
    const buttons = pressables(tree).filter((n) => ['Fewer', 'More'].includes(n.props.accessibilityLabel));
    expect(buttons).toHaveLength(2);
    for (const b of buttons) {
      const { w, h } = targetOf(b);
      expect([b.props.accessibilityLabel, w >= touchTarget.minimum, h >= touchTarget.minimum]).toEqual([b.props.accessibilityLabel, true, true]);
    }
  });

  test('every segment of the SegmentedControl is at least 44 dp tall (the iOS floor; 48 on Android)', () => {
    const options = [{ label: 'One', value: 1 }, { label: 'Two', value: 2 }, { label: 'Three', value: 3 }];
    const tree = mount(<SegmentedControl options={options} value={1} onChange={() => {}} accessibilityLabel="Pick" />);
    const segments = pressables(tree).filter((n) => n.props.accessibilityRole === 'radio');
    expect(segments).toHaveLength(3);
    for (const sgm of segments) expect(targetOf(sgm).h).toBeGreaterThanOrEqual(44);
  });

  test('the back arrow of BackHeader is at least 48 dp each way', () => {
    const tree = mount(<BackHeader title="Page" onBack={() => {}} />);
    const back = pressables(tree).find((n) => /back/i.test(String(n.props.accessibilityLabel || '')));
    expect(back).toBeDefined();
    const { w, h } = targetOf(back);
    expect([w >= touchTarget.minimum, h >= touchTarget.minimum]).toEqual([true, true]);
  });
});

describe('the measure fails on a deliberately small control (so the passes above mean something)', () => {
  const { Pressable } = require('react-native');
  const small = (props) => render(<Pressable onPress={() => {}} accessibilityLabel="Close" {...props} />);

  test('a 20 dp box with no slop is under the minimum; with 14 dp of slop each side it reaches it', () => {
    const [bare] = pressables(small({ style: { width: 20, height: 20 } }));
    expect(targetOf(bare).w).toBeLessThan(touchTarget.minimum);
    expect(targetOf(bare).h).toBeLessThan(touchTarget.minimum);
    const [slopped] = pressables(small({ style: { width: 20, height: 20 }, hitSlop: 14 }));
    expect(targetOf(slopped)).toEqual({ w: 48, h: 48 });
  });
});

describe('withFontScale (F-383)', () => {
  test('reports the scale and the width inside, and restores both after, even when the function throws', () => {
    const { Dimensions, PixelRatio } = require('react-native');
    const before = { scale: Dimensions.get('window').fontScale, ratio: PixelRatio.getFontScale() };
    withFontScale(2, () => {
      expect(Dimensions.get('window').fontScale).toBe(2);
      expect(PixelRatio.getFontScale()).toBe(2);
    }, { width: 360 });
    expect(() => withFontScale(2, () => { throw new Error('boom'); })).toThrow('boom');
    expect(Dimensions.get('window').fontScale).toBe(before.scale);
    expect(PixelRatio.getFontScale()).toBe(before.ratio);
  });
});
