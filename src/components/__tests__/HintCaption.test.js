/**
 * HintCaption (Wave A C7, 2026-07-03): the shared one-time caption used by
 * DiaryScreen and FoodSearchScreen to surface a long-press gesture that was
 * previously accessibilityHint/accessibilityLabel only. Pins its contract in
 * isolation: renders the given text, renders a "Got it" dismiss link, and
 * calls onDismiss when it's tapped.
 *
 * RE-PINNED (LOC-863, review of piece 6): the caption is drawn in the kit's roles
 * (reading `sub` copy, "Got it" a Press text action with a 48 dp hit area, side
 * padding from the page token); the dismiss is found by its spoken name, not by
 * the retired TouchableOpacity.
 */
// RE-POINTED (kit pass on the tab roots): the component now draws the kit Button, which loads the haptics
// module; the native module is mocked here as every other Button-drawing suite does.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import { touchTarget } from '../../styles/layout';
import HintCaption from '../HintCaption';

test('renders the given caption text', () => {
  const root = create(<HintCaption text="Hold to add 500 ml." onDismiss={() => {}} />).root;
  const texts = root.findAllByType(Text).map((t) => t.props.children).flat();
  expect(texts).toContain('Hold to add 500 ml.');
});

test('renders a "Got it" dismiss link that calls onDismiss', () => {
  const onDismiss = jest.fn();
  const root = create(<HintCaption text="Hold to add 500 ml." onDismiss={onDismiss} />).root;
  const dismissBtn = root.findAll(
    (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Got it, dismiss this hint' && typeof n.props.onPress === 'function',
  )[0];
  expect(dismissBtn).toBeTruthy();
  // A 48 dp target, reached through the hit slop so the row stays as compact as the caption was.
  const drawn = Math.max(...[dismissBtn.props.style].flat(3).filter(Boolean).map((x) => x.minHeight || 0));
  const slop = dismissBtn.props.hitSlop;
  expect(drawn + slop.top + slop.bottom).toBeGreaterThanOrEqual(48);
  act(() => { dismissBtn.props.onPress(); });
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

// F-283 (LOC-865 piece 8): "Got it" was a 20 dp word with a thin hit slop. It is a 48 dp target now (a 24 dp drawn
// control grown by its hit slop, so the row stays compact). RE-POINTED (LOC-1017, render pass 3, L3 and N7): the row no
// longer wraps the caption beside the action at large text; the action drops under the words (TextBesideAction, pinned
// at 1.0x and 2.0x in largeTextTextBesideAction.test.js).
test('the dismiss control is a full touch target', () => {
  const root = create(<HintCaption text="Hold to add 500 ml." onDismiss={() => {}} />).root;
  const btn = root.findAll(
    (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Got it, dismiss this hint' && typeof n.props.onPress === 'function',
  )[0];
  const drawn = Math.max(...[btn.props.style].flat(3).filter(Boolean).map((x) => x.minHeight || 0));
  const slop = btn.props.hitSlop;
  expect(drawn + slop.top + slop.bottom).toBeGreaterThanOrEqual(touchTarget.minimum);
});
