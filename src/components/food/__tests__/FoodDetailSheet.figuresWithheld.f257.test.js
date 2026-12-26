/**
 * LOC-1214 (s2, F-257; reviewer finding 3): the Diary row withholds an
 * entry's calorie and macro figures under the wider safety chain, and its tap
 * opens this sheet in edit mode. So the sheet withholds the same figures when
 * the Diary passes `figuresWithheld`: no energy and macro line, no "More about
 * this food". Amount, meal, note, time, Save, Remove and Select entries stay.
 * The control (prop absent) still shows the line. Real component, mounted.
 */
import { create, act } from 'react-test-renderer';

let mockState;
const mockToastShow = jest.fn();

jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector(mockState);
  return { __esModule: true, default: fn };
});
jest.mock('../../Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../../lib/haptics', () => ({
  selection: jest.fn(),
  commit: jest.fn(),
}));
// The opportunistic stale-food refresh reaches the network layer; it is
// fire-and-forget and irrelevant to the layout under test.
jest.mock('../../../lib/food/waterfall', () => ({
  refetchStaleFood: jest.fn(() => Promise.resolve()),
}));

import FoodDetailSheet from '../FoodDetailSheet';
import { isoDate } from '../../../lib/food/diaryDates';

const DAY_MS = 24 * 60 * 60 * 1000;

// 90 g bagel: 225 kcal, 9 g protein, 45 g carbs, 1.8 g fat, 2.7 g fibre,
// 4.5 g sugars, 360 mg sodium (0.9 g salt).
function bagel(overrides = {}) {
  return {
    name: 'Plain bagel',
    brand: 'Bakery Co',
    source: 'off',
    food_ref: 'off:5000000000001',
    fetched_at: Date.now() - 3 * DAY_MS,
    kcal_100g: 250,
    protein_100g: 10,
    carbs_100g: 50,
    fat_100g: 2,
    fibre_100g: 3,
    sugar_100g: 5,
    sodium_100g: 0.4,
    serving_g: 90,
    serving_label: 'bagel',
    ...overrides,
  };
}

function baseState(accessibility = {}) {
  return {
    user: { id: 'user-1' },
    userProfile: {},
    accessibility: { reduceMotion: true, energyUnit: 'kcal', ...accessibility },
  };
}

function render(props = {}) {
  const merged = {
    visible: true,
    mode: 'add',
    food: bagel(),
    initialMealSlot: 'meal_1',
    initialEntryDate: isoDate(new Date()),
    onSave: jest.fn(async () => {}),
    onClose: jest.fn(),
    ...props,
  };
  let tree;
  act(() => {
    tree = create(<FoodDetailSheet {...merged} />);
  });
  return { tree, props: merged };
}

function textOf(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('|');
  return textOf(node.children);
}

// Every rendered string, with the macro line's no-break spaces read as spaces.
function allText(tree) {
  return textOf(tree.toJSON()).replace(/\u00A0/g, ' ');
}

function hostByTestID(tree, id) {
  return tree.root.find((n) => typeof n.type === 'string' && n.props.testID === id);
}

const EDIT = { mode: 'edit', initialQuantityG: 90, onDelete: jest.fn(), onSelectEntries: jest.fn() };

beforeEach(() => { mockState = baseState(); });

test('control: the edit sheet shows the energy and macro line and "More"', () => {
  const { tree } = render(EDIT);
  // RE-POINTED (26 Dec 2026): the figures card draws the energy and its unit as two pieces.
  expect(allText(tree)).toMatch(/225\|kcal/);
  expect(allText(tree)).toMatch(/Protein\|9 g/);
  expect(tree.root.findAll((n) => n.props.testID === 'food-sheet-more').length).toBeGreaterThan(0);
});

test('withheld: no energy or macro figure, shown or spoken, and no "More"', () => {
  const { tree } = render({ ...EDIT, figuresWithheld: true });
  const text = allText(tree);
  expect(text).not.toMatch(/kcal|kJ|protein|carbs|fat|fibre|Salt/);
  const spoken = tree.root.findAll((n) => typeof n.props.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel).join(' | ');
  expect(spoken).not.toMatch(/calorie|kilojoule|protein|carbs/);
  expect(tree.root.findAll((n) => n.props.testID === 'food-sheet-summary').length).toBe(0);
  expect(tree.root.findAll((n) => n.props.testID === 'food-sheet-more').length).toBe(0);
});

test('withheld: amount, meal, note, time and every action stay', () => {
  const { tree } = render({ ...EDIT, figuresWithheld: true });
  const text = allText(tree);
  expect(hostByTestID(tree, 'food-sheet-amount')).toBeTruthy();
  expect(hostByTestID(tree, 'food-sheet-meal')).toBeTruthy();
  expect(text).toMatch(/Note/);
  expect(text).toMatch(/Eaten at/);
  expect(text).toMatch(/Save changes/);
  // RE-POINTED (kit pass on the tab roots): Select and Delete are compact buttons now (spoken names on accessibilityLabel).
  const labelled = tree.root.findAll((n) => typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel);
  expect(labelled).toEqual(expect.arrayContaining(['Delete food', 'Select foods']));
});

test('withheld, fixed entry (quick add): no figure, the plain line stays', () => {
  const { tree } = render({ ...EDIT, figuresWithheld: true, fixedMacros: { kcal: 400, protein: 20, carbs: 40, fat: 10, fibre: null } });
  expect(allText(tree)).not.toMatch(/400|kcal|protein/);
  expect(allText(tree)).toMatch(/keeps the figures it was added with/);
});
