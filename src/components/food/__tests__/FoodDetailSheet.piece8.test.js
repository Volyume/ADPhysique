/**
 * FoodDetailSheet.piece8.test.js
 *
 * LOC-865 (LOC-855 piece 8, Nutrition to the approved layout), the two behavioural rows of the
 * amount sheet. Written to FAIL against the sheet as it stood before:
 *
 *   F-272  the unit chips were shown only for a food with a named serving or custom portions
 *          (`units.length > 1`), so a plain per-100 g food had no chip row at all and the unit was
 *          only implied. Now the chip row is offered for EVERY food: "Grams", plus the food's own
 *          serving and custom portions when it has them. The typed amount (the Stepper's centre) and
 *          the 10 g Stepper both stay.
 *   F-273  Remove asked "Remove this entry?" first, while a swipe on the diary row removes with no
 *          question and offers Undo (two safety models). The sheet's Remove now calls the caller's
 *          onDelete straight away (the caller raises the same Undo toast the swipe does); a failed
 *          remove still says so and keeps the sheet open. The delete behaviour is also pinned in
 *          diaryAudit.2026-10-16.test.js (items 6).
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

let mockState;
const mockToastShow = jest.fn();
const mockAppAlert = jest.fn();

jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector(mockState);
  return { __esModule: true, default: fn };
});
jest.mock('../../Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../AppAlert', () => ({ appAlert: (...a) => mockAppAlert(...a), AppAlertHost: () => null }));
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../../lib/food/waterfall', () => ({ refetchStaleFood: jest.fn(() => Promise.resolve()) }));

import FoodDetailSheet from '../FoodDetailSheet';
import { isoDate } from '../../../lib/food/diaryDates';
import { resolveTheme } from '../../../styles/theme';

const PLAIN = {
  name: 'Porridge oats', source: 'curated', food_ref: 'curated:oats',
  kcal_100g: 370, protein_100g: 13, carbs_100g: 60, fat_100g: 7,
};
const WITH_SERVING = { ...PLAIN, name: 'Plain bagel', serving_g: 90, serving_label: 'bagel' };

function render(props = {}) {
  mockState = { user: { id: 'u1' }, userProfile: {}, accessibility: { reduceMotion: true, energyUnit: 'kcal' } };
  let tree;
  act(() => {
    tree = create(
      <FoodDetailSheet
        visible mode="add" food={PLAIN} initialMealSlot="meal_1" initialEntryDate={isoDate(new Date())}
        onSave={jest.fn(async () => {})} onClose={jest.fn()} {...props}
      />,
    );
  });
  return tree;
}

const radios = (tree) => [...new Set(tree.root
  .findAll((n) => n.props?.accessibilityRole === 'radio' && typeof n.props.accessibilityLabel === 'string')
  .map((n) => n.props.accessibilityLabel))];

beforeEach(() => jest.clearAllMocks());

describe('F-272: unit chips for every food, typing stays first-class', () => {
  test('a food with only grams still shows the "Grams" chip (before: no chip row at all)', () => {
    expect(radios(render({ food: PLAIN }))).toContain('Grams');
  });

  test('a food with a named serving shows its chip beside "Grams"', () => {
    const labels = radios(render({ food: WITH_SERVING }));
    expect(labels).toContain('Grams');
    expect(labels).toContain('Per bagel');
  });

  test('the typed amount field and the Stepper buttons are both still there', () => {
    const tree = render({ food: PLAIN });
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Amount in grams' && typeof n.props.onChangeText === 'function');
    expect(field.length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Increase amount').length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Decrease amount').length).toBeGreaterThan(0);
  });
});

describe('F-273: one delete model, the sheet asks no question', () => {
  // RE-POINTED (kit pass on the tab roots): the sheet's bin icon is now a compact "Delete" button, so its spoken name is "Delete entry" (was "Remove entry").
  const removeButton = (tree) => tree.root.findAll((n) => n.props?.accessibilityLabel === 'Delete entry' && typeof n.props.onPress === 'function')[0];

  test('Remove calls onDelete at once and never opens a confirmation dialog', async () => {
    const onDelete = jest.fn(async () => {});
    const onClose = jest.fn();
    const tree = render({ mode: 'edit', onDelete, onClose });
    await act(async () => { removeButton(tree).props.onPress(); });
    expect(mockAppAlert).not.toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a failed remove says so and keeps the sheet open', async () => {
    const onDelete = jest.fn(async () => { throw new Error('disk'); });
    const onClose = jest.fn();
    const tree = render({ mode: 'edit', onDelete, onClose });
    await act(async () => { removeButton(tree).props.onPress(); });
    expect(mockAppAlert).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith('That entry was not removed. Try again in a moment.', { variant: 'error' });
  });

  test('the diary caller supplies the same Undo toast the swipe shows (source pin on DiaryScreen)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', '..', 'screens', 'DiaryScreen.js'), 'utf8');
    const fn = src.slice(src.indexOf('async function deleteFromEditSheet'), src.indexOf('function lightTap'));
    expect(fn).toMatch(/variant: 'undo'/);
    expect(fn).toMatch(/restoreFoodEntry/);
  });
});

// Usability round one (R1-3): the allergen lines on the food detail sheet are ONE caution callout. The strings and which lines show are unchanged.
const MILK = { name: 'Semi-skimmed milk', source: 'off', food_ref: 'off:milk', kcal_100g: 46, protein_100g: 3.4, carbs_100g: 4.8, fat_100g: 1.7 };
const PACK = { ...MILK, name: 'Milk chocolate bar', food_ref: 'off:5012345678900', barcode_ean: '5012345678900', pack_allergens: ['milk'], pack_traces: ['nuts'] };

function renderAllergen(food, tags = ['milk']) {
  mockState = { user: { id: 'u1' }, userProfile: { mealPlanExcludeTags: tags }, accessibility: { reduceMotion: true, energyUnit: 'kcal' } };
  let tree;
  act(() => {
    tree = create(<FoodDetailSheet visible mode="add" food={food} initialMealSlot="meal_1" initialEntryDate={isoDate(new Date())} onSave={jest.fn(async () => {})} onClose={jest.fn()} />);
  });
  return tree;
}
const callout = (tree) => tree.root.findAll((n) => n.props?.testID === 'food-sheet-allergen' && typeof n.type === 'string')[0];

describe('allergen callout', () => {
  test('a name match draws a callout filled and edged from the theme caution tokens, with the glyph kept', () => {
    const tree = renderAllergen(MILK);
    const box = callout(tree);
    expect(box).toBeTruthy();
    const flat = StyleSheet.flatten(box.props.style);
    const c = resolveTheme({}).colors;
    expect(typeof flat.backgroundColor).toBe('string');
    // Re-pinned 2026-12-20 (audit ten, Y10-004): the fill is the theme's warning tint and the edge its warning ink, so the
    // box is yellow in light as well as dark (a tint of the light theme's dark ink drew grey-beige).
    expect(flat.borderColor).toBe(c.warning);
    expect(flat.borderWidth).toBe(1);
    expect(flat.alignItems).toBe('flex-start');
    expect(flat.backgroundColor).toBe(c.warningBg);
    // the glyph is still there
    expect(box.findAll((n) => n.props?.name === 'warning-outline').length).toBeGreaterThan(0);
  });

  test('pack lines: all lines share one column; only the first is the stronger weight; the strings are unchanged', () => {
    const tree = renderAllergen(PACK);
    const box = callout(tree);
    const lines = box.findAll((n) => n.props?.role && (n.props.role === 'labelStrong' || n.props.role === 'sub') && typeof n.type !== 'string');
    const words = lines.map((n) => [].concat(n.props.children).join(''));
    expect(words[0]).toBe('Name suggests milk, which you set as an allergen');
    expect(words).toContain('Pack data lists: milk.');
    expect(lines.map((n) => n.props.role)).toEqual(['labelStrong', ...words.slice(1).map(() => 'sub')]);
    // one column: the three lines are the children of one container, none carries its own indent
    const parents = new Set(lines.map((n) => n.parent));
    expect(parents.size).toBe(1);
    lines.forEach((n) => expect(StyleSheet.flatten(n.props.style) || {}).not.toHaveProperty('marginLeft'));
  });

  test('no allergen set: no callout', () => {
    expect(callout(renderAllergen(MILK, []))).toBeUndefined();
  });
});
