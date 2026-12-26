/**
 * LOC-1214 (s2, F-257; owner answer 11 Dec 2026): under the wider safety
 * chain the Diary's meals draw no subtotal and each food row shows and says
 * its name and amount only, no calorie or macro figure. With
 * `figuresWithheld` off the meal is unchanged (control). Real components.
 */
import { create, act } from 'react-test-renderer';
import { Text as RNText } from 'react-native';

jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  return function MockSwipeable(props) {
    return React.createElement('Swipeable', props, props.children);
  };
});
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn() }));

import MealSection from '../MealSection';

const SLOT = { key: 'meal_1', label: 'Breakfast' };
const ENTRIES = [
  { id: 'e1', meal_slot: 'meal_1', food_ref: 'global:oats', _name: 'Porridge oats', quantity_g: 60, kcal: 227, protein_g: 8, carbs_g: 36, fat_g: 5 },
  { id: 'e2', meal_slot: 'meal_1', food_ref: 'global:milk', _name: 'Milk', quantity_g: 200, kcal: 130, protein_g: 7, carbs_g: 10, fat_g: 7 },
];

function render(extra) {
  let r;
  act(() => {
    r = create(<MealSection slot={SLOT} entries={ENTRIES} onAdd={jest.fn()} onEdit={jest.fn()} onDelete={jest.fn()} {...extra} />);
  });
  return r;
}
const allText = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join('')).join(' | ').replace(/\u00a0/g, ' ');
const labels = (r) => r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel).join(' | ').replace(/\u00a0/g, ' ');

test('control: the subtotal and each food figure show', () => {
  const r = render({});
  expect(allText(r)).toMatch(/357 kcal/);
  expect(allText(r)).toMatch(/P 15 g · C 46 g · F 12 g/);
  // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): a food's figure is the number alone.
  expect(allText(r)).toMatch(/\| 227 \|/);
  expect(labels(r)).toMatch(/227 calories/);
});

test('"Hide numbers" on: the same, with nothing passed in', () => {
  const useAppStore = require('../../../store/useAppStore').default;
  const before = useAppStore.getState().userProfile;
  act(() => { useAppStore.setState({ userProfile: { ...before, hideNumbers: true } }); });
  const r = render({});
  const text = `${allText(r)} | ${labels(r)}`;
  expect(text).not.toMatch(/kcal|kJ|calorie|kilojoule|protein|carbs|\bfat\b|357|227|130|[PCF]\s\d/i);
  expect(text).toMatch(/Porridge oats/);
  act(() => { r.unmount(); useAppStore.setState({ userProfile: before }); });
});

test('withheld: no subtotal and no food figure, shown or spoken; amounts stay', () => {
  const r = render({ figuresWithheld: true });
  const text = `${allText(r)} | ${labels(r)}`;
  expect(text).not.toMatch(/kcal|kJ|calorie|kilojoule|protein|carbs|\bfat\b/i);
  expect(text).not.toMatch(/357|227|130|[PCF]\s\d/);
  expect(text).toMatch(/Porridge oats/);
  expect(text).toMatch(/60 g/);
  expect(text).toMatch(/200 g/);
});
