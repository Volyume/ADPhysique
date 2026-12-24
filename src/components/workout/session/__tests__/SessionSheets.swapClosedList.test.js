/**
 * Usability round one (2026-12-20), A5 (U-008): the swap sheet is never a dead end. In a plan with an authored closed
 * list (rule D227: the list and the rule are unchanged) the sheet says why in one plain line and ends with ONE row,
 * "Swap in a different exercise for today", which closes the sheet and opens the normal exercise picker in SWAP mode.
 * RE-PINNED 24 Dec 2026: it was add mode, so the old exercise stayed and the pick was appended (owner, at the gym).
 * An open (ranked) list keeps its own escape and does not show the closed-list row.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn(), commit: jest.fn(), setLogged: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn() }));
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    FlashList: ({ data, renderItem, ListEmptyComponent, ListFooterComponent }) => React.createElement(
      View, null,
      data && data.length ? data.map((item, i) => React.createElement(View, { key: i }, renderItem({ item }))) : ListEmptyComponent,
      ListFooterComponent,
    ),
  };
});

import { Platform } from 'react-native';
import SessionSheets from '../SessionSheets';

const WHY = 'This plan sets the swaps for this exercise so your block stays balanced.';

function mount(over = {}) {
  const props = {
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
    reduceMotion: true,
    exercise: { id: 'e1', name: 'Barbell Row' },
    unilateralExercises: new Set(),
    workAroundSwapRef: { current: false },
    workoutExercises: [],
    exerciseRows: [],
    showSwapModal: true,
    swapNarrowedCount: 0,
    swapStylePoolKey: null,
    swapStyleShowAll: false,
    swapClosedList: true,
    swapCandidates: [],
    swapUnavailable: false,
    setSwapStylePoolKey: jest.fn(),
    setSwapStyleShowAll: jest.fn(),
    setShowSwapModal: jest.fn(),
    setPickerMode: jest.fn(),
    setShowExercisePicker: jest.fn(),
    handleConfirmSwap: jest.fn(),
    handleOpenSwap: jest.fn(),
    ...over,
  };
  let tree;
  act(() => { tree = create(<SessionSheets {...props} />); });
  return { tree, props };
}
const texts = (tree) => tree.root.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
const addRow = (tree) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Swap in a different exercise for today' && typeof n.props.onPress === 'function')[0]
  || tree.root.findAll((n) => n.props && n.props.label === 'Swap in a different exercise for today' && typeof n.props.onPress === 'function')[0];

test('closed list, empty: says why once and ends with one row that opens the picker in swap mode, never add', () => {
  const { tree, props } = mount();
  const all = texts(tree);
  expect(all.filter((t) => t === WHY)).toHaveLength(1);
  expect(all).not.toContain('This plan lists no other exercise for this one here.');
  expect(all).not.toContain('This plan offers only the alternatives it lists for this exercise.');
  const rows = tree.root.findAll((n) => n.props && (n.props.label === 'Swap in a different exercise for today') && typeof n.props.onPress === 'function');
  expect(rows.length).toBeGreaterThan(0);
  const os = Platform.OS;
  Platform.OS = 'ios';
  try { act(() => { addRow(tree).props.onPress(); }); } finally { Platform.OS = os; }
  expect(props.setShowSwapModal).toHaveBeenCalledWith(false);
  expect(props.setPickerMode).toHaveBeenCalledWith('swap');
  expect(props.setPickerMode).not.toHaveBeenCalledWith('add');
  // iOS: the picker waits until the swap sheet has gone, or it is never presented.
  expect(props.setShowExercisePicker).not.toHaveBeenCalled();
  act(() => { tree.root.findAll((n) => n.props && n.props.visible === true && typeof n.props.onDismiss === 'function')[0].props.onDismiss(); });
  expect(props.setShowExercisePicker).toHaveBeenCalledTimes(1);
  expect(props.setShowExercisePicker).toHaveBeenCalledWith(true);
  // The swap itself was not chosen and the plan was not touched.
  expect(props.handleConfirmSwap).not.toHaveBeenCalled();
});

test('closed list with candidates: the listed swaps stay, the same line and row end the list', () => {
  const { tree } = mount({ swapCandidates: [{ exercise: { id: 'e2', name: 'Cable Row' }, reason: 'Same pattern' }] });
  const all = texts(tree);
  expect(all).toContain('Cable Row');
  expect(all).toContain(WHY);
  expect(addRow(tree)).toBeTruthy();
});

test('open list: no closed-list row, and the library search escape is still there', () => {
  const { tree } = mount({ swapClosedList: false });
  expect(addRow(tree)).toBeUndefined();
  expect(texts(tree)).not.toContain(WHY);
  expect(texts(tree).join('|')).toContain('Search exercise library');
});

test('swaps unavailable: no closed-list row (nothing to explain, nothing to add)', () => {
  const { tree } = mount({ swapUnavailable: true });
  expect(addRow(tree)).toBeUndefined();
});

test('Android has no such limit: the picker opens at once, in swap mode', () => {
  const { tree, props } = mount();
  const os = Platform.OS;
  Platform.OS = 'android';
  try { act(() => { addRow(tree).props.onPress(); }); } finally { Platform.OS = os; }
  expect(props.setPickerMode).toHaveBeenCalledWith('swap');
  expect(props.setShowExercisePicker).toHaveBeenCalledWith(true);
});
