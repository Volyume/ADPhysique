// F-167: pins that a set row redraws only when what it shows changes. The
// logger rebuilds every row object and its handlers on each render; before
// this, typing a weight redrew every set on the screen. Also pins that a row
// skipped by the memo still calls the newest handler, never a stale one.
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const theme = require('../../../../styles/theme');
    return theme.resolveTheme({ redesign: true, theme: 'dark', narrow: false });
  },
}));
// Counts every Type drawn, so a row's redraw is visible as extra calls.
let typeRenders = 0;
jest.mock('../../../Type', () => {
  const R = require('react');
  const { Text } = require('react-native');
  return { __esModule: true, default: (props) => { typeRenders += 1; return R.createElement(Text, props, props.children); } };
});

const SetTable = require('../SetTable').default;
const { setRowPropsEqual } = require('../SetRow');

const rows = (onCheck, weightOfB = 70) => [
  { id: 'a', marker: 1, last: { text: '70 x 8', stale: false }, wells: { weight: 70, reps: 8, state: 'logged' }, check: 'logged', onCheck: () => onCheck('a') },
  { id: 'b', marker: 2, last: { text: '70 x 8', stale: false }, wells: { weight: weightOfB, reps: 8, state: 'next' }, check: 'next', onCheck: () => onCheck('b') },
  { id: 'c', marker: 3, last: null, wells: { weight: 70, reps: 8, state: 'pending' }, check: 'pending' },
];

function draw(tree, props) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 390, fontScale: 1 });
  try {
    act(() => {
      if (tree.current) tree.current.update(<SetTable columnsLabel={{ weight: 'kg' }} {...props} />);
      else tree.current = create(<SetTable columnsLabel={{ weight: 'kg' }} {...props} />);
    });
  } finally { Dimensions.get = orig; }
}

test('an unchanged row does not redraw when the logger rebuilds its rows', () => {
  const header = { current: null };
  typeRenders = 0; draw(header, { rows: [] });
  const headerCost = typeRenders;

  const tree = { current: null };
  draw(tree, { rows: rows(jest.fn()) });
  typeRenders = 0;
  draw(tree, { rows: rows(jest.fn()) });
  expect(typeRenders).toBe(headerCost);
});

test('only the row whose numbers changed redraws', () => {
  const tree = { current: null };
  draw(tree, { rows: rows(jest.fn()) });
  typeRenders = 0;
  draw(tree, { rows: rows(jest.fn()) });
  const unchanged = typeRenders;
  typeRenders = 0;
  draw(tree, { rows: rows(jest.fn(), 72.5) });
  expect(typeRenders).toBeGreaterThan(unchanged);
});

test('a skipped row calls the newest handler', () => {
  const tree = { current: null };
  const first = jest.fn();
  const second = jest.fn();
  draw(tree, { rows: rows(first) });
  draw(tree, { rows: rows(second) });
  const memoRows = tree.current.root.findAll((n) => n.props && n.props.check === 'logged' && typeof n.props.onCheck === 'function');
  act(() => { memoRows[0].props.onCheck(); });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith('a');
});

test('setRowPropsEqual: data by value, handlers by presence', () => {
  const base = { marker: 1, wells: { weight: 70, reps: 8 }, onCheck: () => {} };
  expect(setRowPropsEqual(base, { ...base, wells: { weight: 70, reps: 8 }, onCheck: () => {} })).toBe(true);
  expect(setRowPropsEqual(base, { ...base, wells: { weight: 72.5, reps: 8 } })).toBe(false);
  expect(setRowPropsEqual(base, { marker: 1, wells: base.wells })).toBe(false);
  expect(setRowPropsEqual({ inputField: { v: 1 } }, { inputField: { v: 1 } })).toBe(false);
});
