/**
 * LOC-863 (piece 6 of LOC-855): what PressableCard, and so Press, Button and every
 * kit control built on them, must hand on to the native control.
 *
 * Found while rebuilding the logger on Press: PressableCard named its props one by
 * one and dropped the rest, so
 *   - `accessibilityValue` never reached the native view: a set's weight field
 *     could not say "72.5 kilograms" and the Last cell could not say "72.5
 *     kilograms for 8 reps" (F-197, F-199), whatever the caller passed;
 *   - the caller's `onPressOut` (and `onPressIn`) was replaced by the card's own
 *     spring handlers, so a hold-to-repeat control (the rest timer's +15 s / -15 s)
 *     never saw its release and kept repeating.
 * Both are fixed at the card. The caller's press handlers run after the spring.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// The shared reanimated mock never runs the animated style; this file needs to see what it writes.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('../../../__mocks__/react-native-reanimated'),
  useAnimatedStyle: (worklet) => worklet(),
  interpolate: (v, [a, b], [x, y]) => x + ((v - a) / (b - a)) * (y - x),
}));

const PressableCard = require('../PressableCard').default;
const Press = require('../Press').default;

function render(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const host = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0];

describe('PressableCard hands on what a control needs', () => {
  test('accessibilityValue reaches the native view', () => {
    const tree = render(
      <PressableCard testID="c" accessibilityLabel="Set 2 weight" accessibilityValue={{ text: '72.5 kilograms' }}>
        <Text>72.5</Text>
      </PressableCard>,
    );
    expect(host(tree, 'c').props.accessibilityValue).toEqual({ text: '72.5 kilograms' });
  });

  test('Press passes the value through to the native view as well', () => {
    const tree = render(
      <Press testID="p" label="Set 2 weight" accessibilityValue={{ text: 'empty' }}>
        <Text>-</Text>
      </Press>,
    );
    expect(host(tree, 'p').props.accessibilityValue).toEqual({ text: 'empty' });
  });

  test('the caller\'s onPressIn and onPressOut run (a hold-to-repeat control sees its release)', () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const tree = render(
      <PressableCard testID="c" onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>+15 s</Text>
      </PressableCard>,
    );
    const el = host(tree, 'c');
    act(() => { el.props.onPressIn({}); });
    act(() => { el.props.onPressOut({}); });
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
  });

  test('without caller handlers the press still works (the spring alone)', () => {
    const tree = render(<PressableCard testID="c"><Text>x</Text></PressableCard>);
    const el = host(tree, 'c');
    expect(() => act(() => { el.props.onPressIn({}); el.props.onPressOut({}); })).not.toThrow();
  });

  // Seen on the device: a disabled "My groups" chip looked exactly like the ones that work.
  test('the caller\'s own opacity survives the press animation (a disabled control stays dimmed)', () => {
    const tree = render(<PressableCard testID="c" disabled style={[{ padding: 4 }, { opacity: 0.5 }]}><Text>x</Text></PressableCard>);
    const flat = require('react-native').StyleSheet.flatten(host(tree, 'c').props.style);
    expect(flat.opacity).toBe(0.5);
  });
});
