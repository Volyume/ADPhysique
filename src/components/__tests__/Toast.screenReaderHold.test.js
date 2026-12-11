/**
 * LOC-1016 (review): a toast that carries an action stays open for a screen reader.
 *
 * The personal-best toast gained a "Share" action (D229 addendum 9 item 2). The toast host held only the
 * `undo` variant open for TalkBack / VoiceOver; every other toast was closed by its timer, so Share closed
 * before a screen-reader user could reach it (landing note (a) ruled the same against the saved-video toast).
 * The host now holds any toast with an action. Without an action, or with no screen reader, the timer closes it
 * as before. Every other toast in the app that carries an action is already the `undo` variant (swept in the
 * hand-off), so nothing else changes.
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const ReactNative = require('react-native');
let mockScreenReader = true;
ReactNative.AccessibilityInfo = {
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(mockScreenReader)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

const { ToastProvider, useToast } = require('../Toast');

let api;
function Probe() { api = useToast(); return null; }
const textOf = (n) => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(textOf).join('') : textOf(n.children));
const shown = (tree) => textOf(tree.toJSON()).includes('personal best');

async function mountReady() {
  let tree;
  await act(async () => { tree = create(<ToastProvider><Probe /></ToastProvider>); });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return tree;
}

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('a toast with an action under a screen reader', () => {
  test('the personal-best toast with Share is still there after its duration, until dismissed', async () => {
    mockScreenReader = true;
    const tree = await mountReady();
    const onPress = jest.fn();
    act(() => { api.show('New personal best: 34 kg × 9', { action: { label: 'Share', a11y: 'Share this PR with its video', onPress }, duration: 6000 }); });
    act(() => { jest.advanceTimersByTime(50); });
    expect(shown(tree)).toBe(true);
    act(() => { jest.advanceTimersByTime(30000); });
    expect(shown(tree)).toBe(true);
    // The action is spoken with its own words and runs, then the toast goes.
    const share = tree.root.find((n) => n.props && n.props.accessibilityLabel === 'Share this PR with its video' && typeof n.props.onPress === 'function');
    act(() => { share.props.onPress(); });
    act(() => { jest.advanceTimersByTime(1000); });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(shown(tree)).toBe(false);
  });

  test('without an action the timer still closes it', async () => {
    mockScreenReader = true;
    const tree = await mountReady();
    act(() => { api.show('New personal best: 34 kg × 9', { duration: 6000 }); });
    act(() => { jest.advanceTimersByTime(50); });
    expect(shown(tree)).toBe(true);
    act(() => { jest.advanceTimersByTime(7000); });
    expect(shown(tree)).toBe(false);
  });

  test('with no screen reader the timer closes a toast with an action, as before', async () => {
    mockScreenReader = false;
    const tree = await mountReady();
    act(() => { api.show('New personal best: 34 kg × 9', { action: { label: 'Share', onPress: jest.fn() }, duration: 6000 }); });
    act(() => { jest.advanceTimersByTime(50); });
    expect(shown(tree)).toBe(true);
    act(() => { jest.advanceTimersByTime(7000); });
    expect(shown(tree)).toBe(false);
  });
});
