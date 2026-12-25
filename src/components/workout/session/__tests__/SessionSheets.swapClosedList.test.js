/**
 * Usability round one (2026-12-20), A5 (U-008): the swap sheet is never a dead end. In a plan with an authored closed
 * list (rule D227: the list and the rule are unchanged) the sheet says why in one plain line. RE-PINNED 24 Dec 2026
 * (owner: suggested swaps, then everything else): the way on is the sheet's own second section, headed "A different
 * exercise for today", not a row that closed the sheet and opened the picker. The picker, in SWAP mode, is the last row.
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
// A searched name is drawn in parts (the typed letters at full strength), so a text is read through its nested parts.
const read = (c) => [].concat(c).map((x) => (x?.props ? read(x.props.children) : x ?? '')).join('');
const texts = (tree) => tree.root.findAll((n) => n.type === 'Text').map((n) => read(n.props.children));
const LIBRARY = [{ id: 'e2', name: 'Cable Row', primaryMuscle: 'back' }, { id: 'e3', name: 'Dumbbell Curl', primaryMuscle: 'biceps', equipmentProfiles: ['full_gym'] }];
const lib = (over = {}) => ({ exercises: LIBRARY, equipment: null, held: new Set(), why: null, ...over });
const press = (tree, start) => tree.root.findAll((n) => n.props && typeof n.props.onPress === 'function'
  && String(n.props.label ?? n.props.accessibilityLabel ?? '').startsWith(start))[0];
const ownRow = (tree) => press(tree, 'Add your own exercise');

test('closed list, empty: says why once, and any other exercise is swapped in from the same sheet, never added', () => {
  const { tree, props } = mount({ swapLibrary: lib() });
  const all = texts(tree);
  expect(all.filter((t) => t === WHY)).toHaveLength(1);
  expect(all).not.toContain('This plan lists no other exercise for this one here.');
  expect(all).not.toContain('This plan offers only the alternatives it lists for this exercise.');
  expect(all).toContain('A different exercise for today');
  act(() => { press(tree, 'Swap in Dumbbell Curl').props.onPress(); });
  expect(props.handleConfirmSwap).toHaveBeenCalledWith(LIBRARY[1]);
  // Nobody is sent out of the sheet and back in.
  expect(props.setShowSwapModal).not.toHaveBeenCalled();
  expect(props.setPickerMode).not.toHaveBeenCalled();
});

test('an exercise that is not in the library: one row opens the picker in swap mode, never add', () => {
  const { tree, props } = mount({ swapLibrary: lib() });
  const os = Platform.OS;
  Platform.OS = 'ios';
  try { act(() => { ownRow(tree).props.onPress(); }); } finally { Platform.OS = os; }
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

test('closed list with candidates: the listed swaps come first, the same line and every other exercise follow', () => {
  const { tree } = mount({ swapLibrary: lib(), swapCandidates: [{ exercise: { id: 'e2', name: 'Cable Row' }, reason: 'Same pattern' }] });
  const all = texts(tree);
  expect(all.filter((t) => t === 'Cable Row')).toHaveLength(1);
  expect(all.indexOf('Suggested')).toBeLessThan(all.indexOf('Cable Row'));
  expect(all.indexOf('Cable Row')).toBeLessThan(all.indexOf(WHY));
  expect(all.indexOf(WHY)).toBeLessThan(all.indexOf('Dumbbell Curl'));
});

test('open list: no closed-list line, and every exercise is under its own heading', () => {
  const { tree } = mount({ swapClosedList: false, swapLibrary: lib() });
  expect(texts(tree)).not.toContain(WHY);
  expect(texts(tree)).toContain('All exercises');
  expect(texts(tree)).toContain('Dumbbell Curl');
});

test('one search covers everything, suggestions included', () => {
  const { tree } = mount({ swapClosedList: false, swapLibrary: lib(), swapCandidates: [{ exercise: LIBRARY[0], reason: 'Same pattern' }] });
  const field = tree.root.findAll((n) => n.props && n.props.placeholder === 'Search all exercises' && typeof n.props.onChangeText === 'function')[0];
  act(() => { field.props.onChangeText('cable'); });
  const all = texts(tree);
  expect(all).toContain('Cable Row');
  expect(all).not.toContain('Suggested');
  expect(all).not.toContain('Dumbbell Curl');
});

test('what the equipment setting rules out is counted, and one tap shows it', () => {
  const { tree } = mount({ swapClosedList: false, swapLibrary: lib({ equipment: 'dumbbells_only' }) });
  expect(texts(tree)).toContain('1 not in your equipment');
  expect(texts(tree)).not.toContain('Dumbbell Curl');
  act(() => { press(tree, 'Show 1 not in your equipment').props.onPress(); });
  expect(texts(tree)).toContain('Dumbbell Curl');
  expect(texts(tree).join('|')).toMatch(/Biceps · Not in your equipment/);
});

test('one the plan rules out says why beside it and cannot be picked, so no pick is refused afterwards', () => {
  const { tree } = mount({ swapClosedList: false, swapLibrary: lib({ why: (e) => (e.id === 'e3' ? 'With this change pulling would fall behind pressing.' : null) }) });
  expect(texts(tree)).toContain('Your plan rules this out: pulling would fall behind pressing');
  const row = tree.root.findAll((n) => n.props && String(n.props.label ?? '').startsWith('Swap in Dumbbell Curl'))[0];
  expect(row.props.disabled).toBe(true);
});

test('swaps unavailable: nothing to explain and nothing to pick', () => {
  const { tree } = mount({ swapUnavailable: true, swapLibrary: null });
  expect(texts(tree)).not.toContain(WHY);
  expect(ownRow(tree)).toBeUndefined();
  expect(texts(tree)).toContain('Swaps are not available right now. Try again in a moment.');
});

test('Android has no such limit: the picker opens at once, in swap mode', () => {
  const { tree, props } = mount({ swapLibrary: lib() });
  const os = Platform.OS;
  Platform.OS = 'android';
  try { act(() => { ownRow(tree).props.onPress(); }); } finally { Platform.OS = os; }
  expect(props.setPickerMode).toHaveBeenCalledWith('swap');
  expect(props.setShowExercisePicker).toHaveBeenCalledWith(true);
});

test('Recent sits under the suggestions, each lift once, and a search marks the typed letters', () => {
  const { tree, props } = mount({
    swapClosedList: false,
    swapCandidates: [{ exercise: { id: 'e9', name: 'Chest Row' }, reason: 'Same muscle' }],
    swapLibrary: lib({ recent: [LIBRARY[0]] }),
  });
  const all = texts(tree);
  expect(all.indexOf('Suggested')).toBeLessThan(all.indexOf('Recent'));
  expect(all.indexOf('Recent')).toBeLessThan(all.indexOf('All exercises'));
  expect(all.filter((t) => t === 'Cable Row')).toHaveLength(1);
  act(() => press(tree, 'Swap in Cable Row').props.onPress());
  expect(props.handleConfirmSwap).toHaveBeenCalledWith(LIBRARY[0]);
  const search = tree.root.findAll((n) => n.props?.testID === 'volyume-swap-search' && typeof n.props.onChangeText === 'function')[0];
  act(() => search.props.onChangeText('cab'));
  expect(texts(tree)).toContain('Cab');
  expect(texts(tree)).not.toContain('Recent');
});
