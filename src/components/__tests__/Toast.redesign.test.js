/**
 * Toast under the redesign (LOC-742 Step 2; kit Toast, LOC-767 "variant icons"
 * defect): one ink block with white words, no variant colour and no icon,
 * because the design has no alarm colour and the words carry the meaning. The
 * message is never cut (item 61); an action is a white semibold word; the hold
 * time and the announcement still follow the variant. Redesign off: the legacy
 * tinted toast with its icon is unchanged (Toast.test.js covers its timing).
 */
import { useEffect } from 'react';
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

const ReactNative = require('react-native');
ReactNative.AccessibilityInfo = {
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};
let mockRedesign = true;
// One theme object per setting, as the real hook memoises: a fresh object every
// render would change Toast's `show` each render and re-fire the trigger forever.
const mockThemes = {};
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const key = String(mockRedesign);
    if (!mockThemes[key]) mockThemes[key] = require('../../styles/theme').resolveTheme({ redesign: mockRedesign });
    return mockThemes[key];
  },
}));

const { ToastProvider, useToast } = require('../Toast');
const { redesignTokens: dt } = require('../../styles/theme');

function Trigger({ message, opts }) {
  const { show } = useToast();
  useEffect(() => { show(message, opts); }, [message, opts, show]);
  return null;
}
function mount(message, opts) {
  let tree;
  act(() => { tree = create(<ToastProvider><Trigger message={message} opts={opts} /></ToastProvider>); });
  act(() => { jest.advanceTimersByTime(50); });
  return tree;
}
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
// Styles arrive as nested arrays (and index-keyed objects through Animated views): merge later-over-earlier.
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
const style = (n) => mergeStyle(n.props.style);

beforeEach(() => { jest.useFakeTimers(); mockRedesign = true; });
afterEach(() => { jest.useRealTimers(); });

describe('Toast under the redesign', () => {
  test.each(['success', 'error', 'warning', 'info'])('a %s toast is the one ink block, with no icon', (variant) => {
    const r = mount('Could not save that. Try again.', { variant });
    const box = hosts(r, (n) => n.props.accessibilityRole === 'alert')[0];
    // 2026-12-20 (design round 3, X-003): the dark appearance is the raised surface (a cream block read as a second
    // primary); the light appearance keeps the ink block.
    const dark = require('../../styles/theme').resolveTheme({ redesign: true }).resolvedTheme !== 'light';
    expect(style(box).backgroundColor).toBe(dark ? dt.color.raised : dt.color.ink);
    expect(style(box).borderLeftWidth).toBe(dark ? 1 : 0);
    expect(r.root.findAll((n) => typeof n.props.name === 'string' && /circle|warning|information|undo/.test(n.props.name))).toHaveLength(0);
    const words = hosts(r, (n) => n.type === 'Text' && /Could not save/.test([].concat(n.props.children).join('')))[0];
    expect(style(words).color).toBe(dark ? dt.color.ink : dt.color.onInk);
  });

  test('the whole message is drawn: no line limit', () => {
    const r = mount('A long message that would be cut at three lines on a small phone at the largest text size.', { variant: 'info' });
    const words = hosts(r, (n) => n.type === 'Text' && /A long message/.test([].concat(n.props.children).join('')))[0];
    expect(words.props.numberOfLines).toBeUndefined();
  });

  test('an action is a white semibold word at the role cap', () => {
    const r = mount('Olive oil deleted.', { variant: 'undo', action: { label: 'Undo', onPress: () => {} } });
    const action = hosts(r, (n) => n.type === 'Text' && [].concat(n.props.children).join('') === 'Undo')[0];
    expect(style(action).color).toBe(require('../../styles/theme').resolveTheme({ redesign: true }).resolvedTheme !== 'light' ? dt.color.ink : dt.color.onInk);
    expect(style(action).fontFamily).toBe(dt.text.action.fontFamily);
    expect(action.props.maxFontSizeMultiplier).toBe(dt.cap.reading);
  });

  test('redesign off: the tinted legacy toast keeps its icon and message limit', () => {
    mockRedesign = false;
    const r = mount('Plan saved', { variant: 'success' });
    expect(r.root.findAll((n) => n.props.name === 'checkmark-circle').length).toBeGreaterThan(0);
    const words = hosts(r, (n) => n.type === 'Text' && /Plan saved/.test([].concat(n.props.children).join('')))[0];
    expect(words.props.numberOfLines).toBe(3);
  });
});
