/**
 * Regression for the founder QA bug (2026-06-16): a delete "Undo" toast
 * stayed on screen until tapped instead of auto-dismissing.
 *
 * Root cause: dismiss() only cleared the toast inside the out-animation's
 * completion callback. With useNativeDriver, that callback can fail to fire
 * when the animation is interrupted (e.g. a tab navigation), leaving the
 * dismissed toast pinned until the user taps it.
 *
 * This test simulates the callback never firing (Animated.parallel().start
 * swallows its callback) and asserts the toast still clears after its window.
 */
import { useEffect } from 'react';
import { Animated } from 'react-native';
import { create, act } from 'react-test-renderer';

const ReactNative = require('react-native');
const mockAccessibilityInfo = {
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};
ReactNative.AccessibilityInfo = mockAccessibilityInfo;

const { ToastProvider, useToast } = require('../Toast');

function Trigger({ message, opts }) {
  const { show } = useToast();
  useEffect(() => { show(message, opts); }, [message, opts, show]);
  return null;
}

function text(tree) {
  return JSON.stringify(tree.toJSON());
}

describe('Toast auto-dismiss (QA repro)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockAccessibilityInfo.isScreenReaderEnabled.mockResolvedValue(false);
    mockAccessibilityInfo.addEventListener.mockReturnValue({ remove: jest.fn() });
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); jest.clearAllMocks(); });

  test('an undo toast disappears after its window even if the animation callback never fires', () => {
    // Simulate the real-world failure: the out-animation's completion callback
    // is never invoked (interrupted native animation).
    jest.spyOn(Animated, 'parallel').mockImplementation(() => ({ start: () => {} }));

    let tree;
    act(() => {
      tree = create(
        <ToastProvider>
          <Trigger message="Olive oil deleted." opts={{ variant: 'undo', action: { label: 'Undo', onPress: () => {} } }} />
        </ToastProvider>,
      );
    });
    act(() => { jest.advanceTimersByTime(50); });
    expect(text(tree)).toContain('Olive oil deleted');

    // Past the 8s undo window + the dismissal fallback.
    act(() => { jest.advanceTimersByTime(9000); });
    expect(text(tree)).not.toContain('Olive oil deleted');
  });

  test('a second action (addendum 13, "Watch") runs and dismisses the ordinary way, so an undo toast\'s pending commit still happens', () => {
    const onTimeout = jest.fn();
    const onUndo = jest.fn();
    const onWatch = jest.fn();
    let tree;
    act(() => {
      tree = create(
        <ToastProvider>
          <Trigger
            message="Your video is saved with this workout"
            opts={{
              variant: 'undo',
              action: { label: 'Undo', onPress: onUndo },
              secondaryAction: { label: 'Watch', onPress: onWatch },
              onTimeout,
            }}
          />
        </ToastProvider>,
      );
    });
    act(() => { jest.advanceTimersByTime(50); });
    // Both actions are there, the second before the first.
    const labels = tree.root.findAll((n) => n.props.accessibilityRole === 'button').map((n) => n.props.accessibilityLabel);
    expect(labels.indexOf('Watch')).toBeGreaterThan(-1);
    expect(labels.indexOf('Watch')).toBeLessThan(labels.indexOf('Undo'));
    const watch = tree.root.findByProps({ accessibilityLabel: 'Watch' });
    act(() => { watch.props.onPress(); });
    expect(onWatch).toHaveBeenCalledTimes(1);
    expect(onUndo).not.toHaveBeenCalled();
    // The ordinary dismiss: the pending commit runs, the toast goes.
    act(() => { jest.advanceTimersByTime(1000); });
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(text(tree)).not.toContain('Your video is saved');
  });

  test('screen reader users keep undo toasts until they choose dismiss or undo', async () => {
    mockAccessibilityInfo.isScreenReaderEnabled.mockResolvedValueOnce(true);
    const onTimeout = jest.fn();
    const onUndo = jest.fn();

    let tree;
    await act(async () => {
      tree = create(
        <ToastProvider>
          <Trigger
            message="Olive oil deleted."
            opts={{
              variant: 'undo',
              action: { label: 'Undo', onPress: onUndo },
              onTimeout,
            }}
          />
        </ToastProvider>,
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => { jest.advanceTimersByTime(50); });

    expect(text(tree)).toContain('Olive oil deleted');
    act(() => { jest.advanceTimersByTime(9000); });
    expect(text(tree)).toContain('Olive oil deleted');
    expect(onTimeout).not.toHaveBeenCalled();

    const dismiss = tree.root.findAll(
      node => String(node.props.accessibilityLabel || '').startsWith('Dismiss undo message'),
    )[0];
    const undo = tree.root.findByProps({ accessibilityLabel: 'Undo' });
    expect(dismiss.props.accessibilityHint).toBe('Closes this notification and keeps the pending change.');
    expect(undo.props.accessibilityHint).toBe('Restores the change and closes this notification.');

    act(() => { undo.props.onPress(); });
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});

// Audit A6 (2026-10-17): the "Set deleted." Undo toast stayed up after its
// delete had been committed by something else (a finish, the screen flush).
// hide(key) takes a keyed toast away, queued or showing, WITHOUT running its
// onTimeout (the caller already did that work).
describe('Toast hide(key) (audit A6)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockAccessibilityInfo.isScreenReaderEnabled.mockResolvedValue(false);
    mockAccessibilityInfo.addEventListener.mockReturnValue({ remove: jest.fn() });
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); jest.clearAllMocks(); });

  test('hide removes the keyed toast that is showing and does not run its onTimeout', () => {
    const onTimeout = jest.fn();
    let api;
    function Grab() { api = useToast(); return null; }
    let tree;
    act(() => {
      tree = create(
        <ToastProvider>
          <Grab />
        </ToastProvider>,
      );
    });
    act(() => {
      api.show('Set deleted.', { variant: 'undo', key: 'set-delete-s1', action: { label: 'Undo', onPress: () => {} }, onTimeout });
    });
    act(() => { jest.advanceTimersByTime(50); });
    expect(text(tree)).toContain('Set deleted.');
    act(() => { api.hide('set-delete-s1'); });
    act(() => { jest.advanceTimersByTime(500); });
    expect(text(tree)).not.toContain('Set deleted.');
    expect(onTimeout).not.toHaveBeenCalled();
  });

  test('hide leaves a toast with a different key alone', () => {
    let api;
    function Grab() { api = useToast(); return null; }
    let tree;
    act(() => { tree = create(<ToastProvider><Grab /></ToastProvider>); });
    act(() => { api.show('Set deleted.', { variant: 'undo', key: 'set-delete-s1', action: { label: 'Undo', onPress: () => {} } }); });
    act(() => { jest.advanceTimersByTime(50); });
    act(() => { api.hide('set-delete-other'); });
    act(() => { jest.advanceTimersByTime(500); });
    expect(text(tree)).toContain('Set deleted.');
  });
});

// The keyed weight jump message (D317): a delete straight after a saved jump shows its Undo now, not after the eight
// seconds the jump message would have held, and the message is spoken once, as it appears.
describe('the weight jump message', () => {
  const mockAnnounce = jest.fn();
  let toast;
  const Holder = () => { toast = useToast(); return null; };
  const JUMP = 'Weight saved. Up 0.9 kg on yesterday. The two weigh-ins are days apart.';
  const { JUMP_TOAST_KEY, JUMP_TOAST_MS } = require('../../lib/weightJumpFacts');
  const jumpOptions = { variant: 'success', duration: JUMP_TOAST_MS, key: JUMP_TOAST_KEY, announce: true };
  let tree;
  const drawn = () => JSON.stringify(tree.toJSON());
  const wait = (ms) => act(() => { jest.advanceTimersByTime(ms); });

  beforeEach(() => {
    jest.useFakeTimers();
    mockAnnounce.mockClear();
    mockAccessibilityInfo.announceForAccessibility = mockAnnounce;
    act(() => { tree = create(<ToastProvider><Holder /></ToastProvider>); });
  });
  afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); delete mockAccessibilityInfo.announceForAccessibility; });

  test('taken away first, the Undo is up within half a second and can be pressed', () => {
    const undo = jest.fn();
    act(() => { toast.show(JUMP, jumpOptions); });
    wait(500);
    expect(drawn()).toContain(JUMP);
    act(() => { toast.hide(JUMP_TOAST_KEY); toast.show('Entry deleted.', { variant: 'undo', action: { label: 'Undo', onPress: undo } }); });
    wait(500);
    expect(drawn()).toContain('Entry deleted.');
    expect(drawn()).not.toContain(JUMP);
    act(() => { tree.root.findAll((n) => n.props.accessibilityLabel === 'Undo' && n.props.onPress)[0].props.onPress(); });
    expect(undo).toHaveBeenCalledTimes(1);
  });

  test('spoken once, as it is shown; an ordinary saved message is still left to its screen', () => {
    act(() => { toast.show('Weight saved.', { variant: 'success' }); toast.show(JUMP, jumpOptions); });
    wait(100);
    expect(mockAnnounce).not.toHaveBeenCalled();
    wait(4000);
    expect(mockAnnounce.mock.calls).toEqual([[JUMP]]);
    wait(9000);
    expect(mockAnnounce).toHaveBeenCalledTimes(1);
  });
});
