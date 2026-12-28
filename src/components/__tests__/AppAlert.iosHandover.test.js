/**
 * Two dialogs in a row on an iPhone (owner report, 28 Dec 2026, 4.7.3: Delete account froze). iOS refuses to show a
 * dialog while the last one is still closing, and says nothing, so the next must not be drawn, nor the press acted on,
 * until the phone reports the first one gone.
 */
import { create, act } from 'react-test-renderer';
import { appAlert, AppAlertHost } from '../AppAlert';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
import Button from '../Button';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

const { Modal, Platform } = require('react-native');

let tree;
const modal = () => tree.root.findAllByType(Modal)[0];
const press = (title) => act(() => {
  tree.root.findAllByType(Button).find((b) => b.props.title === title).props.onPress();
});
const says = (text) => tree.root.findAll((n) => n.props.children === text).length > 0;

beforeEach(async () => {
  jest.useFakeTimers();
  Platform.OS = 'ios';
  await act(async () => { tree = create(<AppAlertHost />); });
});
afterEach(() => { act(() => { jest.runOnlyPendingTimers(); }); jest.useRealTimers(); });

test('Delete account: the second dialog waits until the phone has closed the first', () => {
  const deleted = jest.fn();
  act(() => {
    appAlert('Delete account?', 'a', [{
      text: 'Continue',
      onPress: () => appAlert('Are you sure?', 'b', [{ text: 'Delete forever', onPress: deleted }]),
    }]);
  });
  press('Continue');
  // The phone is still closing the first one: nothing new may be drawn.
  act(() => { jest.advanceTimersByTime(300); });
  expect(says('Are you sure?')).toBe(false);
  expect(modal().props.visible).toBe(false);
  act(() => { modal().props.onDismiss(); });
  act(() => { jest.advanceTimersByTime(1); });
  expect(says('Are you sure?')).toBe(true);
  expect(modal().props.visible).toBe(true);
  // The first one's safety timer is spent: it must not close the second.
  act(() => { jest.advanceTimersByTime(5000); });
  expect(says('Are you sure?')).toBe(true);
  press('Delete forever');
  act(() => { modal().props.onDismiss(); });
  act(() => { jest.advanceTimersByTime(1); });
  expect(deleted).toHaveBeenCalledTimes(1);
});

test('a dialog already queued also waits', () => {
  act(() => { appAlert('First', 'a', [{ text: 'OK' }]); appAlert('Second', 'b', [{ text: 'Go' }]); });
  press('OK');
  expect(says('Second')).toBe(false);
  act(() => { modal().props.onDismiss(); });
  expect(says('Second')).toBe(true);
});

test('a lost report never loses the press, and two presses count once', () => {
  const onPress = jest.fn();
  act(() => { appAlert('Sign out?', 'a', [{ text: 'Sign out', onPress }]); });
  press('Sign out');
  press('Sign out');
  act(() => { jest.advanceTimersByTime(5000); });
  act(() => { jest.advanceTimersByTime(1); });
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});
