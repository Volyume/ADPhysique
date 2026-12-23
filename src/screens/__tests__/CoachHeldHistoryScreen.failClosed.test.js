/**
 * RE-POINTED (LOC-866, F-139 / F-122): the screen now draws the week header and
 * the methodology door with NavRow, which ticks through expo-haptics, so this
 * mount test mocks that native module (nothing it asserts has changed: the
 * fail-closed read, the empty state and the suppressed scorecard).
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/EngineLog', () => () => null);
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../components/EmptyState', () => ({ title, text, actionLabel, onAction }) => {
  const React = require('react');
  const { Text, TouchableOpacity, View } = require('react-native');
  return React.createElement(
    View,
    null,
    React.createElement(Text, null, `${title}. ${text}`),
    actionLabel ? React.createElement(TouchableOpacity, { accessibilityLabel: actionLabel, onPress: onAction }, React.createElement(Text, null, actionLabel)) : null,
  );
});
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve('unspecified')),
}));
jest.mock('../../lib/database', () => ({
  getCoachOutputHistory: jest.fn(),
  getOpenEdPatternFlag: jest.fn(),
}));

import useAppStore from '../../store/useAppStore';
import { getCoachOutputHistory, getOpenEdPatternFlag } from '../../lib/database';
import { logError } from '../../lib/errorLog';
import CoachHeldHistoryScreen from '../CoachHeldHistoryScreen';

let store;

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

beforeEach(() => {
  jest.clearAllMocks();
  store = { user: { id: 'u1' } };
  useAppStore.mockImplementation((selector) => selector(store));
  getCoachOutputHistory.mockResolvedValue([]);
  getOpenEdPatternFlag.mockResolvedValue(false);
});

describe('CoachHeldHistoryScreen fail-closed loading', () => {
  test('does not call coach history APIs when no user is present', async () => {
    store.user = null;
    let tree;
    await act(async () => { tree = create(<CoachHeldHistoryScreen />); });
    await flush();

    expect(getCoachOutputHistory).not.toHaveBeenCalled();
    expect(getOpenEdPatternFlag).not.toHaveBeenCalled();
    expect(flattenText(tree.toJSON())).toContain('No entries yet');
  });

  // Same-meaning re-anchor (C5-P35-06, D96). The empty state used to offer a
  // "Start check-in" CTA that, on day 0, ALWAYS landed on the check-in's own
  // "needs more data" gate (the first check-in requires five days of data),
  // contradicting the sentence directly above it for the whole period the
  // empty state is visible. The property worth pinning is that the empty
  // state is not a dead end: it states what unlocks the screen. It now does
  // that in copy instead of routing to a gate.
  test('empty history states what unlocks it and never routes to a gate that will bounce', async () => {
    const navigation = { navigate: jest.fn() };
    let tree;
    await act(async () => { tree = create(<CoachHeldHistoryScreen navigation={navigation} />); });
    await flush();

    const text = flattenText(tree.toJSON());
    expect(text).toContain('After your first weekly check-in');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(text).toMatch(/keeps your targets the same while your coach builds a baseline/);
    expect(text).not.toContain('Start check-in');
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  test('load failure clears history and says it failed, never "No entries yet" (D255)', async () => {
    getCoachOutputHistory.mockRejectedValueOnce(new Error('offline'));
    let tree;
    await act(async () => { tree = create(<CoachHeldHistoryScreen />); });
    await flush();

    const text = flattenText(tree.toJSON());
    expect(logError).toHaveBeenCalledWith('CoachHeldHistory.load', expect.any(Error), expect.objectContaining({ hasUser: true }));
    expect(text).toContain('Could not load your coaching history');
    expect(text).not.toContain('No entries yet');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(text).not.toContain('Weeks you applied the change');
    expect(text).not.toContain('Applied');
  });
});
