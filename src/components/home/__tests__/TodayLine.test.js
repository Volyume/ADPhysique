/**
 * TodayLine - D231 (app layout rework, batch 1): the three occupants that moved
 * onto the line from unclamped cards and rows (the plan update choice, the
 * plan-rebuilt note, a limitation waiting for a decision) are shown in full, so
 * a long limitation sentence or a large system text size never cuts a question
 * off at two lines. Every other occupant keeps its two-line clamp.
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

jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ accessibility: { reduceMotion: true } }),
}));

import TodayLine from '../TodayLine';

const lineText = (tree) => tree.root.findAllByType(Text).find((n) => typeof n.props.children === 'string');

function mount(item) {
  let tree;
  act(() => { tree = create(<TodayLine item={item} testID="today-line" />); });
  return tree;
}

describe('TodayLine wrap', () => {
  const base = { key: 'k', text: 'A sentence.', onPress: () => {}, onDismiss: null, accessibilityLabel: 'A sentence.' };

  // Flag on (LOC-742 Step 4, review item 61): the redesign's attention row
  // never clamps, so even the older occupants show their sentence in full.
  it('does not clamp by default with the redesign on (the older occupants)', () => {
    expect(lineText(mount(base)).props.numberOfLines).toBeUndefined();
  });

  it('shows the sentence in full when the item says wrap', () => {
    expect(lineText(mount({ ...base, wrap: true })).props.numberOfLines).toBeUndefined();
  });

  it('renders nothing without an item', () => {
    expect(mount(null).toJSON()).toBeNull();
  });
});
