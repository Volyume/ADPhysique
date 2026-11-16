/**
 * P1-03 (LOC-398, lead ruling L9): the shared Button draws ONE solid action.
 *
 * Before: `primary` was a grey surface2 pill and only `emphatic` was amber, so
 * the main action on most screens was a grey pill beside an outlined grey
 * pill. After: `primary` is the solid amber fill with the dark `onPrimary`
 * ink, `secondary` is the raised surface with a border edge and a textPrimary
 * label, `tertiary` is text only, and an unknown name draws quiet, never as a
 * second solid button. `emphatic` and `outline` are gone.
 *
 * Pins, in both themes: the three fills and inks, the amber `accent` label on
 * a tertiary, the contrast of the label on the fill and of the secondary's edge
 * on the page, the selection tick on the primary only, and that the success
 * tick still fires on the solid primary (button.stateMorph.test.js keeps the
 * morph itself).
 */
import { Text } from 'react-native';
import { create, act } from 'react-test-renderer';
import * as Haptics from 'expo-haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import Button from '../Button';
import useAppStore from '../../store/useAppStore';
import { resolveTheme } from '../../styles/theme';

const flat = (style) => (Array.isArray(style) ? Object.assign({}, ...style.flat(Infinity).filter(Boolean)) : style);

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function render(props, theme = 'dark') {
  act(() => useAppStore.setState({ accessibility: { theme } }));
  let tree;
  act(() => { tree = create(<Button title="Go" onPress={() => {}} {...props} />); });
  const pressable = tree.root.findByProps({ accessibilityRole: 'button' });
  const label = tree.root.findAllByType(Text)[0];
  return { tree, box: flat(pressable.props.style), label: flat(label.props.style), colors: resolveTheme({ theme }).colors };
}

afterEach(() => {
  jest.clearAllMocks();
  act(() => useAppStore.setState({ accessibility: {} }));
});

describe.each(['dark', 'light'])('the variants in the %s theme', (theme) => {
  test('the default is primary: solid primaryFill, onPrimary ink, no edge', () => {
    const { box, label, colors } = render({}, theme);
    expect(box.backgroundColor).toBe(colors.primaryFill);
    expect(box.borderWidth).toBe(0);
    expect(label.color).toBe(colors.onPrimary);
  });

  test('variant="primary" is the same as the default', () => {
    const a = render({}, theme);
    const b = render({ variant: 'primary' }, theme);
    expect(b.box.backgroundColor).toBe(a.box.backgroundColor);
    expect(b.label.color).toBe(a.label.color);
  });

  test('secondary is surface2 with a border edge and a textPrimary label', () => {
    const { box, label, colors } = render({ variant: 'secondary' }, theme);
    expect(box.backgroundColor).toBe(colors.surface2);
    expect(box.borderColor).toBe(colors.border);
    expect(box.borderWidth).toBe(1);
    expect(label.color).toBe(colors.textPrimary);
  });

  test('tertiary is text only in textPrimary, with no fill or edge', () => {
    const { box, label, colors } = render({ variant: 'tertiary' }, theme);
    expect(box.backgroundColor).toBe('transparent');
    expect(box.borderWidth).toBe(0);
    expect(label.color).toBe(colors.textPrimary);
  });

  test('tertiary with accent is the amber text ink, the one action that is only text', () => {
    const { box, label, colors } = render({ variant: 'tertiary', accent: true }, theme);
    expect(box.backgroundColor).toBe('transparent');
    expect(label.color).toBe(colors.primary);
  });

  test('accent does nothing on the other variants', () => {
    expect(render({ variant: 'secondary', accent: true }, theme).label.color).toBe(resolveTheme({ theme }).colors.textPrimary);
    expect(render({ accent: true }, theme).label.color).toBe(resolveTheme({ theme }).colors.onPrimary);
  });

  test('an unknown or retired name draws as secondary, never as a second solid button', () => {
    for (const variant of ['emphatic', 'outline', 'ghost', 'nonsense']) {
      const { box, colors } = render({ variant }, theme);
      expect(box.backgroundColor).toBe(colors.surface2);
      expect(box.backgroundColor).not.toBe(colors.primaryFill);
    }
  });

  test('the label on the fill clears 4.5:1 and the secondary edge clears 3:1 on the page', () => {
    const { colors } = render({}, theme);
    expect(contrast(colors.onPrimary, colors.primaryFill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.border, colors.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.textPrimary, colors.surface2)).toBeGreaterThanOrEqual(4.5);
  });

  test('the dark ink on the dark fill is the 7.34:1 the review computed', () => {
    if (theme !== 'dark') return;
    const { colors } = render({}, theme);
    expect(contrast(colors.onPrimary, colors.primaryFill)).toBeGreaterThan(7);
  });

  test('a primary icon takes the dark ink; a secondary icon takes textPrimary (amber is only the one action)', () => {
    const p = render({ icon: 'play' }, theme);
    expect(p.tree.root.findByProps({ name: 'play' }).props.color).toBe(p.colors.onPrimary);
    const s = render({ icon: 'play', variant: 'secondary' }, theme);
    expect(s.tree.root.findByProps({ name: 'play' }).props.color).toBe(s.colors.textPrimary);
  });
});

describe('the selection tick and the success tick', () => {
  test('the selection tick fires on the solid primary only', () => {
    for (const [variant, expected] of [[undefined, 1], ['primary', 1], ['secondary', 0], ['tertiary', 0], ['destructive', 0]]) {
      Haptics.selectionAsync.mockClear();
      const onPress = jest.fn();
      let tree;
      act(() => { tree = create(<Button title="Go" variant={variant} onPress={onPress} />); });
      act(() => tree.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(Haptics.selectionAsync).toHaveBeenCalledTimes(expected);
    }
  });

  test('the success tick (checkmark and commit haptic) still fires on the solid primary', () => {
    let tree;
    act(() => { tree = create(<Button title="Apply" state="loading" onPress={() => {}} />); });
    act(() => { tree.update(<Button title="Apply" state="success" onPress={() => {}} />); });
    expect(tree.root.findAllByProps({ name: 'checkmark' }).length).toBeGreaterThan(0);
    expect(Haptics.impactAsync.mock.calls.filter(([s]) => s === 'medium')).toHaveLength(1);
    const { box } = { box: flat(tree.root.findByProps({ accessibilityRole: 'button' }).props.style) };
    expect(box.backgroundColor).toBe(resolveTheme({ theme: 'dark' }).colors.primaryFill);
  });
});
