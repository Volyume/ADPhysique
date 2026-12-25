/**
 * LOC-866 (LOC-855 piece 9), register rows F-139 and F-122 (the history half).
 *
 * Pins, against the REAL screen (only the data reads, the native haptics and the
 * header title are mocked):
 *  - F-139, RE-PINNED (LOC-978, render pass 2): the screen is called "Coaching history", as the approved
 *    decision frame names the row that opens it (HELD.title); the Coach home row stays "Past decisions";
 *  - F-139: a decision line reads as the Coaching decision screen reads the same
 *    event ("2 more sets for each muscle that can take them", "Pull back 1 set per muscle group",
 *    "Take a recovery week", the signed calorie figure), not "More work added this
 *    week" / "Volume pulled back this week" / "A lighter week this week"; a week saved
 *    with no usable set count says the direction with no number;
 *  - F-139: the week header opens that week's decision (CoachOutput with { weekStart }),
 *    so the Coach home's old direct door to a past decision is kept;
 *  - F-122: a "How your coach decides" row ends the screen and opens Methodology with
 *    source "held_decisions";
 *  - the footer count stays grammatical ("1 decision across 1 week").
 * The fail-closed read behaviour is pinned in CoachHeldHistoryScreen.failClosed.test.js.
 * Each test is written to fail against the screen it replaces.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../../components/BackHeader', () => ({ title }) => {
  const React = require('react');
  const { Text } = require('react-native');
  return React.createElement(Text, { accessibilityRole: 'header' }, `HEADER:${title}`);
});
jest.mock('../../components/EngineLog', () => () => null);
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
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
import CoachHeldHistoryScreen from '../CoachHeldHistoryScreen';

const WEEK_A = new Date(2026, 8, 7).getTime();
const WEEK_B = new Date(2026, 8, 14).getTime();

function week(weekStart, over) {
  return { weekStart, adjustments: { calories: null, training: { signal: 'hold', note: '' } }, heldDecisions: [], ...over };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

// Text keeps a figure and its unit together with a no-break space: compare as plain spaces.
const plain = (s) => s.replace(/\u00a0/g, ' ');

async function mount(history, navigation = { navigate: jest.fn() }) {
  getCoachOutputHistory.mockResolvedValue(history);
  let tree;
  await act(async () => { tree = create(<CoachHeldHistoryScreen navigation={navigation} />); });
  await flush();
  return { tree, navigation, text: plain(flattenText(tree.toJSON())) };
}

function pressByLabel(tree, startsWith) {
  const hit = tree.root.findAll((n) => typeof n.type !== 'string'
    && typeof n.props.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith(startsWith)
    && typeof n.props.onPress === 'function')[0];
  if (!hit) throw new Error(`no pressable labelled "${startsWith}"`);
  act(() => { hit.props.onPress(); });
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' } }));
  getOpenEdPatternFlag.mockResolvedValue(false);
});

describe('Coaching history (F-139, render pass 2)', () => {
  test('the screen is titled "Coaching history", the name of the decision\'s Plan ahead row that opens it', async () => {
    const { text } = await mount([]);
    expect(text).toContain('HEADER:Coaching history');
    expect(text).not.toContain('HEADER:Past decisions');
  });

  test('a decision line reads as the Coaching decision screen reads the same event', async () => {
    const { text } = await mount([
      week(WEEK_A, { volumeSignal: 2, adjustments: { calories: { change: 150, note: 'Intake has run under target.' }, training: { signal: 'push', note: 'Recovery is good.' } } }),
      week(WEEK_B, { volumeSignal: -1, adjustments: { calories: null, training: { signal: 'reduce', note: 'Recovery is low.' } }, deloadSuggested: true, deloadNote: 'Fatigue is building.' }),
    ]);
    expect(text).toContain('2 more sets for each muscle that can take them');
    expect(text).toContain('Pull back 1 set per muscle group');
    expect(text).toContain('Take a recovery week');
    expect(text).toContain('Calorie target +150 kcal');
    expect(text).not.toMatch(/More work added this week|Volume pulled back this week|A lighter week this week/);
  });

  test('a week saved without a usable set count names the direction and invents no number', async () => {
    const { text } = await mount([
      week(WEEK_A, { adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    expect(text).toContain('More sets for each muscle that can take them');
    expect(text).not.toMatch(/\d+ more sets?/);
  });

  test('a recovery week that was applied reads as set, as the decision screen words it', async () => {
    const { text } = await mount([
      week(WEEK_A, { deloadSuggested: true, deloadNote: 'Fatigue is building.', appliedAdjustments: { deload: { sharePct: 60 } } }),
    ]);
    expect(text).toContain('Recovery week set for next week');
  });

  test('the week header opens that week\'s decision', async () => {
    const { tree, navigation } = await mount([
      week(WEEK_A, { volumeSignal: 1, adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    pressByLabel(tree, 'Week of 7 Sep');
    expect(navigation.navigate).toHaveBeenCalledWith('CoachOutput', { weekStart: WEEK_A });
  });

  test('the footer count stays grammatical for one decision in one week', async () => {
    const { text } = await mount([
      week(WEEK_A, { volumeSignal: 1, adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    expect(text).toContain('1 decision across 1 week');
  });
});

describe('Methodology door (F-122)', () => {
  test('a "How your coach decides" row opens Methodology from the held-decisions source', async () => {
    const { tree, navigation } = await mount([]);
    pressByLabel(tree, 'How your coach decides');
    expect(navigation.navigate).toHaveBeenCalledWith('Methodology', { source: 'held_decisions' });
  });
});
