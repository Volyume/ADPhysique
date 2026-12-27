// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
let mockGrouped = true; // null: the real stored choice
jest.mock('../../../lib/food/diaryGrouping', () => {
  const actual = jest.requireActual('../../../lib/food/diaryGrouping');
  return { ...actual, isDiaryGrouped: () => mockGrouped ?? actual.isDiaryGrouped() };
});
import { create, act } from 'react-test-renderer';

const mockToastShow = jest.fn();

jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true } });
  return { __esModule: true, default: fn };
});
jest.mock('../../Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../../lib/haptics', () => ({
  selection: jest.fn(),
  commit: jest.fn(),
}));
jest.mock('../../../lib/errorLog', () => ({ logError: jest.fn() }));

import QuickAddSheet from '../QuickAddSheet';

function render(props = {}) {
  const merged = {
    visible: true,
    initialMealSlot: 'snack',
    onSave: jest.fn(async () => {}),
    onClose: jest.fn(),
    ...props,
  };
  let tree;
  act(() => {
    tree = create(<QuickAddSheet {...merged} />);
  });
  return { tree, props: merged };
}

function setInput(tree, label, value) {
  const node = tree.root.findAll(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function',
  )[0];
  expect(node).toBeTruthy();
  act(() => node.props.onChangeText(value));
}

async function press(tree, label) {
  const node = tree.root.findAll(
    (n) => (label instanceof RegExp ? label.test(String(n.props.accessibilityLabel)) : n.props.accessibilityLabel === label) && typeof n.props.onPress === 'function',
  )[0];
  expect(node).toBeTruthy();
  await act(async () => {
    await node.props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('QuickAddSheet', () => {
  test('blocks invalid calories and marks the field', async () => {
    const { tree, props } = render();

    await press(tree, /^Add to /);

    expect(props.onSave).not.toHaveBeenCalled();
    // X1: the copy names the unit the user is typing in. Default preference
    // is kcal, so the bound is unchanged at 5000 for this case.
    expect(mockToastShow).not.toHaveBeenCalled();
    expect(tree.root.findAll((n) => n.props.error === 'Enter energy between 1 and 5000 kcal.').length).toBeGreaterThan(0);
  });

  test('saves calories, macros and meal slot', async () => {
    const { tree, props } = render({ initialMealSlot: 'dinner' });
    setInput(tree, 'Energy in kcal', '300');
    setInput(tree, 'Protein in grams', '20');
    setInput(tree, 'Carbohydrates in grams', '31.5');
    setInput(tree, 'Fat in grams', '9');

    await press(tree, /^Add to /);

    expect(props.onSave).toHaveBeenCalledWith({
      kcal: 300,
      protein: 20,
      carbs: 31.5,
      fat: 9,
      mealSlot: 'dinner',
    });
  });
});

// D230 R15, R16 and R18 (food level-up 2026-10-16): a failed save says what
// was being saved and what to do, with the cause logged first; the title is a
// heading; the field labels are the house SectionLabel.
describe('QuickAddSheet failure sentence, heading and labels (D230)', () => {
  const { logError } = require('../../../lib/errorLog');

  test('a failed save is a full sentence naming the quick add, and logs its cause', async () => {
    const { tree, props } = render({
      initialMealSlot: 'lunch',
      onSave: jest.fn(async () => { throw new Error('disk full'); }),
    });
    setInput(tree, 'Energy in kcal', '300');
    await press(tree, /^Add to /);

    expect(props.onSave).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledWith('QuickAddSheet.save', expect.any(Error), { mealSlot: 'lunch' });
    expect(mockToastShow).toHaveBeenCalledWith('That quick add was not saved. Try again in a moment.', { variant: 'error' });
  });

  test('the sheet title is a heading', () => {
    const { tree } = render();
    const headings = tree.root.findAll((n) => n.props?.accessibilityRole === 'header');
    expect(headings.map((n) => n.props.children)).toContain('Quick add');
  });
});

// Founder ruling 26 Dec 2026: flat diary by default, grouping optional.
test('with the diary not grouped, the quick add names no meal and still saves the one it was given', async () => {
  mockGrouped = false;
  try {
    const { tree, props } = render({ initialMealSlot: 'meal_3' });
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/Meal/);
    setInput(tree, 'Energy in kcal', '300');
    await press(tree, 'Add');
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ kcal: 300, mealSlot: 'meal_3' }));
  } finally { mockGrouped = true; }
});

describe('QuickAddSheet macro limits', () => {
  test.each(['-5', 'abc', '5001'])('"%s" is refused under the field and nothing is saved', async (value) => {
    const { tree, props } = render();
    setInput(tree, 'Energy in kcal', '300');
    setInput(tree, 'Protein in grams', value);
    await press(tree, /^Add to /);
    expect(props.onSave).not.toHaveBeenCalled();
    expect(tree.root.findAll((n) => n.props.error === 'Enter a number from 0 to 5000, such as 9.5.').length).toBeGreaterThan(0);
  });

  test('a comma decimal is read as a decimal point and blank counts as 0', async () => {
    const { tree, props } = render();
    setInput(tree, 'Energy in kcal', '300');
    setInput(tree, 'Protein in grams', '9,5');
    await press(tree, /^Add to /);
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ protein: 9.5, carbs: 0, fat: 0 }));
  });
});
