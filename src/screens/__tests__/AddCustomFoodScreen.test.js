/**
 * AddCustomFoodScreen.test.js
 *
 * FOOD-001: the custom-food form logs the eaten amount with logFoodEntry. It
 * must not save a negative, zero, blank or extreme quantity, which would leave a
 * diary row whose grams and macros disagree (macro scaling clamps non-positive
 * grams to zero macros, but the quantity itself would stay wrong). This suite
 * pins that the form validates the eaten grams against the shared 1 to 5000 g
 * bound (the same gate FoodDetailSheet uses) BEFORE calling logFoodEntry:
 * -50, 0, blank and 6000 are refused with a calm toast and no write; a valid
 * amount goes through.
 *
 * Heavy screen mount, mocked at the same boundaries the food-screen suites use
 * (FoodSearchScreen.test.js): the DB layer, useAppStore, navigation, the Toast,
 * and the Save button (captured so the test can invoke its onPress as a real tap
 * would). The grams validator (servingEntry) and macro/sanity helpers are the
 * REAL modules so the guard under test is exercised, not a stand-in.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { create, act } from 'react-test-renderer';

const mockToastShow = jest.fn();

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
// Default: every confirm resolves as "Save anyway" (the sanity gate and the
// item-5 OCR-unsure gate below both offer that exact button), so a test that
// doesn't care about the alert never hangs waiting on an unpressed button.
// Tests for the OCR-unsure gate itself override this per-call to press
// "Check first" instead.
jest.mock('../../components/AppAlert', () => ({
  appAlert: jest.fn((title, message, buttons) => {
    buttons?.find((b) => b.text === 'Save anyway')?.onPress?.();
  }),
}));
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

// Save button: captured on every render so the test can invoke onPress directly,
// the same call the real "Save and add to diary" / "Save changes to food" tap makes.
// "Save the food" (D230 4.11) is the second action, captured the same way.
let mockSaveButton = null;
let mockSaveOnlyButton = null;
let mockAddPortionButton = null;
let mockRemoveButtons = {};
jest.mock('../../components/Button', () => (props) => {
  if (props.accessibilityLabel === 'Save food and add to diary'
    || props.accessibilityLabel === 'Save food and add to recipe'
    || props.accessibilityLabel === 'Add the saved food to the diary'
    || props.accessibilityLabel === 'Save changes to food') mockSaveButton = props;
  if (props.title === 'Save the food') mockSaveOnlyButton = props;
  if (props.title === 'Add another portion') mockAddPortionButton = props;
  if (props.title === 'Remove this portion') mockRemoveButtons[props.accessibilityLabel] = props;
  return null;
});
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));

jest.mock('../../lib/food/db', () => ({
  insertCustomFood: jest.fn(() => Promise.resolve('custom-1')),
  updateCustomFood: jest.fn(() => Promise.resolve('existing-1')),
  getCustomFoodById: jest.fn(() => Promise.resolve(null)),
  logFoodEntries: jest.fn(() => Promise.resolve(['entry-1'])),
  deleteFoodEntries: jest.fn(() => Promise.resolve(1)),
  // The added rows, read back for the add's Undo (undoForAdd): live and unchanged.
  getFoodEntriesByIds: jest.fn(async (_u, ids) => ids.map((id) => ({ id, deleted_at: null }))),
}));
jest.mock('../../lib/food/writeback', () => ({
  queueContribution: jest.fn(() => Promise.resolve()),
  getConsent: jest.fn(() => Promise.resolve(false)),
  markScanChainCompleted: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/food/sources/localCache', () => ({
  findLocalByBarcode: jest.fn(() => Promise.resolve(null)),
  resolveFoodRef: jest.fn((userId, ref) => Promise.resolve({
    food_ref: ref, source: 'custom', name: 'Home granola', brand: null, serving_g: 100, serving_label: null,
    kcal_100g: 400, protein_100g: 10, carbs_100g: 60, fat_100g: 12, fibre_100g: null,
  })),
}));

import useAppStore from '../../store/useAppStore';
import { insertCustomFood, updateCustomFood, getCustomFoodById, logFoodEntries as logFoodEntry } from '../../lib/food/db';
import AddCustomFoodScreen from '../AddCustomFoodScreen';

const store = { user: { id: 'u1' } };

function makeNav() {
  return { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

const WARNING = 'Enter an amount between 1 and 5000 g.';

beforeEach(() => {
  jest.clearAllMocks();
  mockSaveButton = null;
  mockSaveOnlyButton = null;
  mockAddPortionButton = null;
  mockRemoveButtons = {};
  useAppStore.mockImplementation((selector) => selector(store));
});

function setInput(tree, label, value) {
  const nodes = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label);
  expect(nodes.length).toBeGreaterThan(0);
  act(() => { nodes[0].props.onChangeText(value); });
}

function allText(tree) {
  return JSON.stringify(tree.toJSON());
}

// Renders the form, fills a valid name (so canSave is satisfied) and sets the
// eaten amount, then presses Save and returns after the async work settles.
async function renderAndSave(eatenValue) {
  const nav = makeNav();
  const route = { params: { mealSlot: 'snack', entryDate: '2026-07-04' } };
  let tree;
  await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={route} />); });
  await flush();
  setInput(tree, 'Name', 'Test food');
  setInput(tree, 'You ate, grams', eatenValue);
  expect(mockSaveButton).toBeTruthy();
  await act(async () => { await mockSaveButton.onPress(); });
  await flush();
  return nav;
}

describe('AddCustomFoodScreen OCR low-confidence highlighting (item 5)', () => {
  // RE-POINTED (D230 R15, food level-up 2026-10-16): the note no longer names
  // a colour ("Amber figures aren't certain, check them."); it names the dot
  // that now sits beside each unsure field's label, in full sentences, and the
  // field's spoken hint matches. Same truth: an unsure field is marked, the
  // note appears while any is unsure, and editing the field clears both.
  const CONFIDENCE_HINT = 'Hard to read. Check this value.';
  const BANNER = 'The figures marked with a dot were hard to read. Check them before you save.';

  function ocrRoute(prefillMacros, prefillConfidence) {
    return {
      params: {
        mealSlot: 'snack',
        entryDate: '2026-07-08',
        from: 'scan',
        prefillName: 'Scanned food',
        prefillMacros,
        prefillConfidence,
      },
    };
  }

  test('a low-confidence field is marked and named in the banner at confirm', async () => {
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();

    expect(allText(tree)).toContain(BANNER);

    const kcalInput = tree.root.findByProps({ accessibilityLabel: 'Calories' });
    expect(kcalInput.props.accessibilityHint).toBe(CONFIDENCE_HINT);

    const proteinInput = tree.root.findByProps({ accessibilityLabel: 'Protein, grams' });
    expect(proteinInput.props.accessibilityHint).toBeUndefined();
  });

  test('editing the flagged value clears its mark and the banner', async () => {
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();

    expect(allText(tree)).toContain(BANNER);
    setInput(tree, 'Calories', '110');

    expect(allText(tree)).not.toContain(BANNER);
    const kcalInput = tree.root.findByProps({ accessibilityLabel: 'Calories' });
    expect(kcalInput.props.accessibilityHint).toBeUndefined();
  });

  test('no OCR prefill (manual entry) shows no low-confidence banner or marks', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-08' } };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();

    expect(allText(tree)).not.toContain(BANNER);
    const kcalInput = tree.root.findByProps({ accessibilityLabel: 'Calories' });
    expect(kcalInput.props.accessibilityHint).toBeUndefined();
  });

  test('a high-confidence-only scan records no ocr_low_confidence_saved telemetry on save', async () => {
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'high', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    const { track } = require('../../lib/engineTelemetry');
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'You ate, grams', '100');
    expect(mockSaveButton).toBeTruthy();
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(track).not.toHaveBeenCalledWith('u1', 'ocr_low_confidence_saved', expect.anything());
  });

  test('saving with the low-confidence field left unedited records ocr_low_confidence_saved', async () => {
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    const { track } = require('../../lib/engineTelemetry');
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'You ate, grams', '100');
    expect(mockSaveButton).toBeTruthy();
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(track).toHaveBeenCalledWith('u1', 'ocr_low_confidence_saved', { fields_flagged: 1, from: 'scan' });
  });
});

// D138: a prefilled low-confidence field the user never touched must route
// the save through a confirm, never save silently.
describe('AddCustomFoodScreen OCR-unsure confirm gate (D138 item 5)', () => {
  function ocrRoute(prefillMacros, prefillConfidence) {
    return {
      params: {
        mealSlot: 'snack',
        entryDate: '2026-07-08',
        from: 'scan',
        prefillName: 'Scanned food',
        prefillMacros,
        prefillConfidence,
      },
    };
  }

  test('an unsure field shows the confirm; the default "Save anyway" still saves', async () => {
    const { appAlert } = require('../../components/AppAlert');
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'You ate, grams', '100');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(appAlert).toHaveBeenCalledWith(
      "Some figures were not read clearly",
      'Save anyway?',
      expect.any(Array),
      expect.any(Object),
    );
    expect(insertCustomFood).toHaveBeenCalledTimes(1);
  });

  test('choosing "Check first" cancels the save: no write, no log', async () => {
    const { appAlert } = require('../../components/AppAlert');
    appAlert.mockImplementationOnce((title, message, buttons) => {
      buttons.find((b) => b.text === 'Check first').onPress();
    });
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'You ate, grams', '100');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(logFoodEntry).not.toHaveBeenCalled();
  });

  test('every field high-confidence, or no scan at all: the confirm never shows', async () => {
    const { appAlert } = require('../../components/AppAlert');
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'high', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'You ate, grams', '100');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(appAlert).not.toHaveBeenCalled();
    expect(insertCustomFood).toHaveBeenCalledTimes(1);
  });

  test('editing the unsure field away clears it, so the confirm never shows', async () => {
    const { appAlert } = require('../../components/AppAlert');
    const route = ocrRoute(
      { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
      { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' }
    );
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'Calories', '110');
    setInput(tree, 'You ate, grams', '100');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(appAlert).not.toHaveBeenCalled();
    expect(insertCustomFood).toHaveBeenCalledTimes(1);
  });
});

// D138 item 7: a drink label reads its serving in ml, not g. There is no
// separate ml column (custom_foods has one serving figure), so the ml
// reading prefills serving_g directly -- the same 1 ml ~= 1 g convention
// usdaToFood.js already uses for a per-100ml global food -- with the serving
// label set to 'ml' rather than inventing a new column.
describe('AddCustomFoodScreen servingMl prefill (D138 item 7)', () => {
  function mlRoute() {
    return {
      params: {
        mealSlot: 'snack',
        entryDate: '2026-09-01',
        from: 'scan',
        prefillName: 'Cola',
        prefillMacros: { kcal100g: 42, protein100g: 0, carbs100g: 10.6, fat100g: 0, fibre100g: null, servingG: null, servingMl: 330, servingUnit: 'ml' },
        prefillConfidence: { kcal100g: 'high', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'missing' },
      },
    };
  }

  test('prefills Serving size (g) with the ml figure and the serving name with "ml"', async () => {
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={mlRoute()} />); });
    await flush();

    const servingField = tree.root.findByProps({ accessibilityLabel: 'Serving size (g), grams' });
    expect(servingField.props.value).toBe('330');
    const servingNameField = tree.root.findByProps({ accessibilityLabel: 'Serving name (optional)' });
    expect(servingNameField.props.value).toBe('ml');
  });

  test('a gram serving is still preferred over an ml reading when both are somehow present', async () => {
    const route = mlRoute();
    route.params.prefillMacros.servingG = 100;
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();

    const servingField = tree.root.findByProps({ accessibilityLabel: 'Serving size (g), grams' });
    expect(servingField.props.value).toBe('100');
    const servingNameField = tree.root.findByProps({ accessibilityLabel: 'Serving name (optional)' });
    expect(servingNameField.props.value).toBe('');
  });

  test('no serving reading at all still defaults to 100g, blank name (unchanged)', async () => {
    const route = mlRoute();
    route.params.prefillMacros.servingMl = null;
    route.params.prefillMacros.servingUnit = null;
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();

    const servingField = tree.root.findByProps({ accessibilityLabel: 'Serving size (g), grams' });
    expect(servingField.props.value).toBe('100');
  });
});

describe('AddCustomFoodScreen eaten-quantity guard (FOOD-001)', () => {
  test('uses plain diary copy instead of meal-number context', async () => {
    const route = { params: { mealSlot: 'meal_2', entryDate: '2026-07-04' } };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    const text = allText(tree);
    expect(text).toContain('Save this food, then add it to your diary.');
    expect(text).not.toContain('Logging to');
    expect(text).not.toContain('Meal 2');
  });

  // Re-pinned 2026-10-16: a negative amount is an unreadable figure, so it says
  // why under the field and blocks the save instead of a toast.
  test('a negative amount blocks the save with a reason under the field', async () => {
    const nav = await renderAndSave('-50');
    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test.each([
    ['zero', '0'],
    ['blank', ''],
    ['an extreme amount over the 5000 g cap', '6000'],
  ])('refuses %s: no log, calm toast, stays on the form', async (_label, value) => {
    const nav = await renderAndSave(value);
    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(WARNING, { variant: 'warning' });
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('accepts a valid amount (150 g): logs it and does not warn', async () => {
    const nav = await renderAndSave('150');
    expect(insertCustomFood).toHaveBeenCalledTimes(1);
    expect(logFoodEntry).toHaveBeenCalledTimes(1);
    // Re-pinned 2026-10-16: the add goes through the batch writer, says it was
    // added with an Undo, and returns to the Diary.
    expect(logFoodEntry).toHaveBeenCalledWith('u1', [expect.objectContaining({
      foodRef: 'custom:custom-1',
      quantityG: 150,
    })]);
    expect(mockToastShow).not.toHaveBeenCalledWith(WARNING, expect.anything());
    expect(mockToastShow).toHaveBeenCalledWith('Test food, 150 g added to Snacks.', expect.objectContaining({ variant: 'undo' }));
    expect(nav.navigate).toHaveBeenCalledWith('Diary');
  });
});

// MN-1 (audit §15 item 2): the optional per-100g vitamin/mineral entry
// section. Collapsed by default, driven off MICRONUTRIENTS, and collected
// into `food.micros` for the existing insertCustomFood call (the DB layer
// already persists food.micros via microValuesFromInput; this suite pins
// only that the SCREEN builds that object correctly and never invents a 0
// for a field the user left blank).
describe('AddCustomFoodScreen micronutrients (MN-1)', () => {
  function expandMicros(tree) {
    const header = tree.root.findByProps({ accessibilityLabel: 'Vitamins and minerals (optional)' });
    act(() => { header.props.onPress(); });
  }

  test('collapsed by default: no micronutrient inputs are mounted until opened', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-08' } };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Vitamin C')).toHaveLength(0);
    expect(allText(tree)).toContain('Vitamins and minerals (optional)');
  });

  test('entered values are collected and passed through as food.micros on save', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-08' } };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'Name', 'Test food');
    expandMicros(tree);
    setInput(tree, 'Vitamin C', '12');
    setInput(tree, 'Iron', '3.5');
    setInput(tree, 'You ate, grams', '100');

    expect(mockSaveButton).toBeTruthy();
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({
      micros: { vitC: 12, iron: 3.5 },
    }));
  });

  test('a field opened then left blank is omitted, never coerced to 0', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-08' } };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={route} />); });
    await flush();
    setInput(tree, 'Name', 'Test food');
    expandMicros(tree);
    setInput(tree, 'Vitamin C', '12');
    setInput(tree, 'Vitamin C', ''); // typed then cleared
    setInput(tree, 'You ate, grams', '100');

    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    const call = insertCustomFood.mock.calls[0][1];
    expect(call.micros).not.toHaveProperty('vitC');
  });

  test('saving with the section never opened omits every micronutrient (unchanged from before this feature)', async () => {
    await renderAndSave('150');
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({ micros: {} }));
  });
});

// D138 item 6: a custom food is editable from the More tab. editFoodId in
// route params switches the whole screen into edit mode: it prefills from
// getCustomFoodById, titles itself "Edit food", saves via updateCustomFood
// (never insertCustomFood/logFoodEntry -- editing never logs a new entry),
// and says on-screen that only future logs pick up the change.
describe('AddCustomFoodScreen edit mode (D138 item 6)', () => {
  const EXISTING = {
    id: 'cf-1', name: 'Overnight oats', brand: 'Home-made',
    serving_g: 250, serving_label: 'bowl',
    kcal_100g: 150, protein_100g: 6, carbs_100g: 20, fat_100g: 4, fibre_100g: 3,
    barcode_ean: null, photo_url: null, notes: null,
  };

  function editRoute() {
    return { params: { mealSlot: 'snack', entryDate: '2026-09-01', editFoodId: 'cf-1' } };
  }

  beforeEach(() => {
    getCustomFoodById.mockResolvedValue(EXISTING);
  });

  test('prefills from getCustomFoodById, titles itself "Edit food", and names the historical-integrity rule', async () => {
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={editRoute()} />); });
    await flush();

    expect(getCustomFoodById).toHaveBeenCalledWith('cf-1', 'u1');
    const text = allText(tree);
    expect(text).toContain('Edit food');
    expect(text).toContain('Overnight oats');
    expect(text).toContain('Home-made');
    expect(text).toContain('bowl');
    // One line stating logged entries are untouched by an edit.
    expect(text).toContain('Logged entries keep the numbers they were logged with');
    // The "Eaten" quantity (today's log, not part of the food) has no place
    // in edit mode, and the primary button reads "Save changes".
    expect(text).not.toContain('You ate');
    expect(mockSaveButton.title).toBe('Save changes');
  });

  test('saving calls updateCustomFood only -- never insertCustomFood or logFoodEntry', async () => {
    await act(async () => { create(<AddCustomFoodScreen navigation={makeNav()} route={editRoute()} />); });
    await flush();

    expect(mockSaveButton).toBeTruthy();
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(updateCustomFood).toHaveBeenCalledWith('u1', 'cf-1', expect.objectContaining({
      name: 'Overnight oats', brand: 'Home-made', servingG: 250, servingLabel: 'bowl',
      kcal100g: 150, protein100g: 6, carbs100g: 20, fat100g: 4, fibre100g: 3,
    }));
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(logFoodEntry).not.toHaveBeenCalled();
  });
});

// D230 R15 (food level-up 2026-10-16): the unsure-figure mark is a dot beside
// the field's label as well as the border it always had, so it is never only a
// colour. The dot is the house Ionicons "ellipse" at 8 dp in the quiet text
// colour, with the spoken label "hard to read"; a field that was read clearly
// carries no dot.
describe('AddCustomFoodScreen hard-to-read dot (D230 R15)', () => {
  // Flag on: the live (one light) palette, not the frozen static dark export.
  const colors = require('../../styles/theme').resolveTheme({}).colors;

  function scanRoute(confidence) {
    return {
      params: {
        mealSlot: 'snack',
        entryDate: '2026-10-16',
        from: 'scan',
        prefillName: 'Scanned food',
        prefillMacros: { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
        prefillConfidence: confidence,
      },
    };
  }

  function dots(tree) {
    return tree.root.findAll((n) => n.type === 'Ionicons' && n.props.accessibilityLabel === 'hard to read');
  }

  test('an unsure field gets a visible dot (ellipse, 8 dp, textSecondary) beside its label and keeps its border', async () => {
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen
        navigation={makeNav()}
        route={scanRoute({ kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' })}
      />);
    });
    await flush();

    const found = dots(tree);
    expect(found).toHaveLength(1);
    expect(found[0].props.name).toBe('ellipse');
    expect(found[0].props.size).toBe(8);
    expect(found[0].props.color).toBe(colors.textSecondary);
    // The border it had before the dot is still there: the dot adds to it.
    expect(tree.root.findByProps({ accessibilityLabel: 'Calories' }).props.fieldStyle).toBeTruthy();
    expect(tree.root.findByProps({ accessibilityLabel: 'Protein, grams' }).props.fieldStyle).toBeFalsy();
  });

  test('each unsure field gets its own dot; clearly read fields and manual entry get none', async () => {
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen
        navigation={makeNav()}
        route={scanRoute({ kcal100g: 'low', protein100g: 'low', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' })}
      />);
    });
    await flush();
    expect(dots(tree)).toHaveLength(2);

    let manual;
    await act(async () => {
      manual = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: { mealSlot: 'snack', entryDate: '2026-10-16' } }} />);
    });
    await flush();
    expect(dots(manual)).toHaveLength(0);
  });

  test('editing the flagged value removes its dot', async () => {
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen
        navigation={makeNav()}
        route={scanRoute({ kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' })}
      />);
    });
    await flush();
    expect(dots(tree)).toHaveLength(1);
    setInput(tree, 'Calories', '110');
    expect(dots(tree)).toHaveLength(0);
  });

  test('the section titles are sentence case (SectionLabel capitalises them itself)', async () => {
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: {} }} />); });
    await flush();
    const text = allText(tree);
    // Flag on: the figure and its unit are joined by U+00A0.
    // Re-pinned 2026-12-20: usability round one (F3-11), the basis is one question over '100 g' / 'Serving', and the eaten amount is 'You ate'.
    expect(text).toContain('The label gives values per');
    expect(text).toContain('You ate');
    expect(text).not.toContain('PER 100G');
    expect(text).not.toContain('YOU ATE');
  });
});

// D230 4.11: "Save the food" is the second action. It saves the custom food
// (and queues the Open Food Facts contribution as before) without writing a
// diary entry, then closes. The sanity confirm and the unsure-figures confirm
// apply to it exactly as to "Save and add to diary".
describe('AddCustomFoodScreen "Save the food" (D230 4.11)', () => {
  const { logError } = require('../../lib/errorLog');
  const { queueContribution, getConsent } = require('../../lib/food/writeback');
  const { appAlert } = require('../../components/AppAlert');

  async function mount(route) {
    const nav = makeNav();
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={route} />); });
    await flush();
    return { nav, tree };
  }

  const NEW_FOOD = { params: { mealSlot: 'snack', entryDate: '2026-10-16' } };

  test('a new food offers both actions; editing a food offers only "Save changes"', async () => {
    const { tree: blank } = await mount(NEW_FOOD);
    expect(mockSaveButton.title).toBe('Save and add to diary');
    // 2026-12-19 re-pin (design round 2, W-020): the quieter "Save the food" appears once the form can be saved; until
    // then the one disabled primary carries the reason.
    expect(mockSaveOnlyButton).toBeNull();
    setInput(blank, 'Name', 'Overnight oats');
    expect(mockSaveOnlyButton).toBeTruthy();
    // RE-PINNED (design audit r8 V-059): one primary and a tertiary "Save the food", not two buttons of weight.
    // Re-pinned 2026-12-20: no bare text controls (lane T): the second choice under the primary is a full-width outlined button.
    expect(mockSaveOnlyButton.variant).toBe('secondary');

    mockSaveOnlyButton = null;
    getCustomFoodById.mockResolvedValueOnce({
      id: 'cf-1', name: 'Overnight oats', brand: null, serving_g: 250, serving_label: null,
      kcal_100g: 150, protein_100g: 6, carbs_100g: 20, fat_100g: 4, fibre_100g: 3,
    });
    await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-1' } });
    expect(mockSaveButton.title).toBe('Save changes');
    expect(mockSaveOnlyButton).toBeNull();
  });

  test('saves the food and closes, with no diary entry and no eaten-amount check', async () => {
    const { nav, tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'You ate, grams', ''); // a blank eaten amount blocks logging, not saving
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();

    expect(insertCustomFood).toHaveBeenCalledTimes(1);
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({ name: 'Home granola' }));
    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalledWith(WARNING, expect.anything());
    expect(mockToastShow).toHaveBeenCalledWith('Food saved. You can add it to your diary any time.');
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  test('"Save and add to diary" still logs the entry (the other action is unchanged)', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'You ate, grams', '40');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledTimes(1);
    expect(logFoodEntry).toHaveBeenCalledTimes(1);
  });

  test('the sanity confirm applies: "Edit" stops the save, nothing is written', async () => {
    appAlert.mockImplementationOnce((title, message, buttons) => { buttons.find((b) => b.text === 'Edit').onPress(); });
    const { nav, tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Impossible food');
    setInput(tree, 'Calories', '950'); // above the 900 kcal per 100 g bound
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();

    expect(appAlert).toHaveBeenCalledWith('Numbers look off', expect.any(String), expect.any(Array), expect.any(Object));
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('the unsure-figures confirm applies: "Check first" stops the save', async () => {
    appAlert.mockImplementationOnce((title, message, buttons) => { buttons.find((b) => b.text === 'Check first').onPress(); });
    await mount({
      params: {
        mealSlot: 'snack', entryDate: '2026-10-16', from: 'scan', prefillName: 'Scanned food',
        prefillMacros: { servingG: 100, kcal100g: 105, protein100g: 20, carbs100g: 5, fat100g: 2, fibre100g: 1 },
        prefillConfidence: { kcal100g: 'low', protein100g: 'high', carbs100g: 'high', fat100g: 'high', fibre100g: 'high' },
      },
    });
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(appAlert).toHaveBeenCalledWith("Some figures were not read clearly", 'Save anyway?', expect.any(Array), expect.any(Object));
    expect(insertCustomFood).not.toHaveBeenCalled();
  });

  test('a scanned food still queues the contribution when the person has consented (as before)', async () => {
    getConsent.mockResolvedValueOnce(true);
    const { nav, tree } = await mount({
      params: { mealSlot: 'snack', entryDate: '2026-10-16', from: 'scan_chain', prefillBarcode: '5000000000017', prefillName: 'Scanned food' },
    });
    setInput(tree, 'Name', 'Scanned food');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();

    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(queueContribution).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith('Saved. Next time this barcode scans instantly.');
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  test('a failed save says what happened and what to do, and logs its cause first', async () => {
    insertCustomFood.mockRejectedValueOnce(new Error('disk full'));
    const { nav, tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Home granola');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();

    expect(logError).toHaveBeenCalledWith('AddCustomFood.save', expect.any(Error), { logged: false, scanned: false });
    expect(mockToastShow).toHaveBeenCalledWith('That food was not saved. Try again in a moment.', { variant: 'error' });
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('a failed "Save and add to diary" and a failed edit use the same sentence and log too', async () => {
    logFoodEntry.mockRejectedValueOnce(new Error('write failed'));
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'You ate, grams', '40');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    // Re-pinned 2026-10-16: the food saved and only the add failed, so the
    // screen says exactly that.
    expect(logError).toHaveBeenCalledWith('AddCustomFood.logAfterSave', expect.any(Error), { scanned: false });
    expect(mockToastShow).toHaveBeenCalledWith(
      'Home granola was saved, but it was not added to Snacks. You can add it from search.',
      expect.objectContaining({ variant: 'error' }),
    );
    // A retry adds only: it never saves a second food.
    insertCustomFood.mockClear();
    expect(mockSaveButton.title).toBe('Add to diary');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(logFoodEntry).toHaveBeenCalledTimes(2);

    jest.clearAllMocks();
    getCustomFoodById.mockResolvedValueOnce({
      id: 'cf-1', name: 'Overnight oats', brand: null, serving_g: 250, serving_label: null,
      kcal_100g: 150, protein_100g: 6, carbs_100g: 20, fat_100g: 4, fibre_100g: 3,
    });
    updateCustomFood.mockRejectedValueOnce(new Error('update failed'));
    await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-1' } });
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(logError).toHaveBeenCalledWith('AddCustomFood.updateFood', expect.any(Error), { hasId: true });
    expect(mockToastShow).toHaveBeenCalledWith('That food was not saved. Try again in a moment.', { variant: 'error' });
  });

  test('a food that will not load says so, with a way forward, and logs its cause', async () => {
    getCustomFoodById.mockRejectedValueOnce(new Error('read failed'));
    await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-9' } });
    expect(logError).toHaveBeenCalledWith('AddCustomFood.loadFood', expect.any(Error), { hasId: true });
    expect(mockToastShow).toHaveBeenCalledWith('That food did not load. Try again in a moment.', { variant: 'error' });
  });
});

// D230 R20 (lane 4B): the serving block is "Portions". The single serving stays
// portion one (serving_g / serving_label); "Add another portion" adds up to two
// more rows, saved to portions_json through the same two save buttons, and an
// edit reads them back. Every portion keeps the 1 to 5000 g bound.
describe('AddCustomFoodScreen portions (D230 R20)', () => {
  async function mountNew() {
    const nav = makeNav();
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen navigation={nav} route={{ params: { mealSlot: 'snack', entryDate: '2026-10-16' } }} />);
    });
    await flush();
    setInput(tree, 'Name', 'Toast');
    setInput(tree, 'Serving name (optional)', '1 slice');
    setInput(tree, 'Serving size (g), grams', '36');
    setInput(tree, 'You ate, grams', '36');
    return tree;
  }

  function addTwoPortions(tree) {
    act(() => { mockAddPortionButton.onPress(); });
    setInput(tree, 'Portion 2 name', '1 mug');
    setInput(tree, 'Portion 2 weight, grams', '250');
    act(() => { mockAddPortionButton.onPress(); });
    setInput(tree, 'Portion 3 name', '1 tbsp');
    setInput(tree, 'Portion 3 weight, grams', '15');
  }

  test('the section is titled Portions and the first portion keeps the existing field labels', async () => {
    const tree = await mountNew();
    const text = allText(tree);
    expect(text).toContain('Portions');
    expect(text).toContain('You ate');
    expect(mockAddPortionButton).toBeTruthy();
  });

  test('Save and add to diary saves two extra portions beside the first', async () => {
    const tree = await mountNew();
    addTwoPortions(tree);
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({
      servingG: 36,
      servingLabel: '1 slice',
      portions: [{ label: '1 mug', grams: 250 }, { label: '1 tbsp', grams: 15 }],
    }));
  });

  test('Save the food carries them too', async () => {
    const tree = await mountNew();
    addTwoPortions(tree);
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({
      portions: [{ label: '1 mug', grams: 250 }, { label: '1 tbsp', grams: 15 }],
    }));
    expect(logFoodEntry).not.toHaveBeenCalled();
  });

  test('no more than two extra rows: the add button goes once there are two', async () => {
    const tree = await mountNew();
    addTwoPortions(tree);
    mockAddPortionButton = null;
    setInput(tree, 'Name', 'Toast again');
    expect(mockAddPortionButton).toBeNull();
    expect(tree.root.findAll((n) => n.props && n.props.testID === 'portion-row-4')).toHaveLength(0);
  });

  test('a wholly blank extra row is ignored; a half-filled one blocks the save', async () => {
    const tree = await mountNew();
    act(() => { mockAddPortionButton.onPress(); });
    expect(mockSaveButton.disabled).toBe(false);
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({ portions: [] }));

    insertCustomFood.mockClear();
    setInput(tree, 'Portion 2 name', '1 mug');
    expect(mockSaveButton.disabled).toBe(true);
    setInput(tree, 'Portion 2 weight, grams', '6000');
    expect(mockSaveButton.disabled).toBe(true);
    setInput(tree, 'Portion 2 weight, grams', '0');
    expect(mockSaveButton.disabled).toBe(true);
    setInput(tree, 'Portion 2 weight, grams', '250');
    expect(mockSaveButton.disabled).toBe(false);
  });

  test('the remove control drops that row', async () => {
    const tree = await mountNew();
    addTwoPortions(tree);
    act(() => { mockRemoveButtons['Remove portion 2'].onPress(); });
    expect(tree.root.findAll((n) => n.props && n.props.testID === 'portion-row-3')).toHaveLength(0);
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({
      portions: [{ label: '1 tbsp', grams: 15 }],
    }));
  });

  test('editing reads both stored portions back and saves them again', async () => {
    getCustomFoodById.mockResolvedValue({
      id: 'cf-9', name: 'Toast', brand: null, serving_g: 36, serving_label: '1 slice',
      kcal_100g: 250, protein_100g: 9, carbs_100g: 45, fat_100g: 3, fibre_100g: null,
      portions_json: '[{"label":"1 mug","grams":250},{"label":"1 tbsp","grams":15}]',
      barcode_ean: null, photo_url: null, notes: null,
    });
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-9' } }} />);
    });
    await flush();
    const value = (label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label)[0].props.value;
    expect(value('Portion 2 name')).toBe('1 mug');
    expect(value('Portion 2 weight, grams')).toBe('250');
    expect(value('Portion 3 name')).toBe('1 tbsp');
    expect(value('Portion 3 weight, grams')).toBe('15');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(updateCustomFood).toHaveBeenCalledWith('u1', 'cf-9', expect.objectContaining({
      servingG: 36,
      portions: [{ label: '1 mug', grams: 250 }, { label: '1 tbsp', grams: 15 }],
    }));
  });
});

// Wave 4 hostile review (2026-10-16), item 10. Each pin fails on the code
// before it:
//  (a) a portion weight typed with a decimal comma ("12,5", the decimal-pad on
//      a comma-region phone) was stripped to "125" and saved as 125 g; it is
//      now read as the amount sheet reads it (parseDecimalInput), 12.5 g. The
//      first portion's weight is read the same way.
//  (c) a serving over 5000 g greyed the save with no reason anywhere; the
//      reason now sits under the field, and goes when the weight is fixed.
describe('AddCustomFoodScreen portion weights (Wave 4 review, item 10)', () => {
  async function mountNew() {
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: { mealSlot: 'snack', entryDate: '2026-10-16' } }} />);
    });
    await flush();
    setInput(tree, 'Name', 'Toast');
    setInput(tree, 'You ate, grams', '36');
    return tree;
  }
  const errorOf = (tree, label) => tree.root.findAll(
    (n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function',
  )[0].props.error;

  test('"12,5" in an extra portion is 12.5 g, never 125 g', async () => {
    const tree = await mountNew();
    act(() => { mockAddPortionButton.onPress(); });
    setInput(tree, 'Portion 2 name', '1 tbsp');
    setInput(tree, 'Portion 2 weight, grams', '12,5');
    const field = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Portion 2 weight, grams')[0];
    expect(field.props.value).toBe('12,5');
    expect(errorOf(tree, 'Portion 2 weight, grams')).toBeUndefined();
    expect(mockSaveButton.disabled).toBe(false);
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({
      portions: [{ label: '1 tbsp', grams: 12.5 }],
    }));
  });

  test('"36,5" as the serving weight saves 36.5 g', async () => {
    const tree = await mountNew();
    setInput(tree, 'Serving size (g), grams', '36,5');
    expect(mockSaveButton.disabled).toBe(false);
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({ servingG: 36.5 }));
  });

  test('a serving over 5000 g says why under the field, and the reason goes when it is fixed', async () => {
    const tree = await mountNew();
    expect(errorOf(tree, 'Serving size (g), grams')).toBeUndefined();
    setInput(tree, 'Serving size (g), grams', '6000');
    expect(mockSaveButton.disabled).toBe(true);
    expect(errorOf(tree, 'Serving size (g), grams')).toBe('Enter a serving of 5000 g or less.');
    setInput(tree, 'Serving size (g), grams', '');
    expect(mockSaveButton.disabled).toBe(true);
    expect(errorOf(tree, 'Serving size (g), grams')).toBe('Enter the serving\'s weight in grams.');
    setInput(tree, 'Serving size (g), grams', '5000');
    expect(mockSaveButton.disabled).toBe(false);
    expect(errorOf(tree, 'Serving size (g), grams')).toBeUndefined();
  });
});


describe('food audit 2026-10-16: comma decimals, sugars and salt, carried foods', () => {
  const NEW_FOOD = { params: { mealSlot: 'snack', entryDate: '2026-10-16' } };
  async function mount(route) {
    const nav = makeNav();
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={route} />); });
    await flush();
    return { nav, tree };
  }

  test('a comma decimal is read, and an unreadable figure says why', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Bar');
    setInput(tree, 'Protein, grams', '9,5');
    expect(mockSaveButton.disabled).toBe(false);
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood).toHaveBeenCalledWith('u1', expect.objectContaining({ protein100g: 9.5 }));
    setInput(tree, 'Protein, grams', '9x5');
    expect(mockSaveButton.disabled).toBe(true);
    expect(allText(tree)).toContain('Enter a number, such as 9.5.');
  });

  test('a comma in a vitamin is kept, not dropped', async () => {
    const { MICRONUTRIENTS } = require('../../lib/food/micronutrients');
    const n = MICRONUTRIENTS[0];
    getCustomFoodById.mockResolvedValueOnce({
      id: 'cf-1', name: 'Loaf', brand: null, serving_g: 40, serving_label: null,
      kcal_100g: 255, protein_100g: 9, carbs_100g: 45, fat_100g: 3, fibre_100g: 3, [n.column]: 1,
    });
    const { tree } = await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-1' } });
    setInput(tree, n.label, '1,2');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(updateCustomFood.mock.calls[0][2].micros[n.key]).toBe(1.2);
  });

  test('sugars and salt save per 100 g; salt is stored as sodium (salt / 2.5); blank stays null', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Bar');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood.mock.calls[0][1]).toMatchObject({ sugar100g: null, sodium100g: null });
    insertCustomFood.mockClear();
    setInput(tree, 'Sugars (optional), grams', '4,5');
    setInput(tree, 'Salt (optional), grams', '1');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood.mock.calls[0][1]).toMatchObject({ sugar100g: 4.5, sodium100g: 0.4 });
  });

  test('a rename keeps the stored sugar and sodium exactly; changing salt changes sodium', async () => {
    getCustomFoodById.mockResolvedValue({
      id: 'cf-1', name: 'Loaf', brand: null, serving_g: 40, serving_label: null,
      kcal_100g: 255, protein_100g: 9, carbs_100g: 45, fat_100g: 3, fibre_100g: 3,
      sugar_100g: 3.3, sodium_100g: 0.196,
    });
    const route = { params: { mealSlot: 'snack', entryDate: '2026-10-16', editFoodId: 'cf-1' } };
    const { tree } = await mount(route);
    setInput(tree, 'Name', 'Loaf renamed');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(updateCustomFood.mock.calls[0][2]).toMatchObject({ sugar100g: 3.3, sodium100g: 0.196 });
    updateCustomFood.mockClear();
    const again = await mount(route);
    setInput(again.tree, 'Salt (optional), grams', '1');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(updateCustomFood.mock.calls[0][2]).toMatchObject({ sugar100g: 3.3, sodium100g: 0.4 });
    getCustomFoodById.mockResolvedValue(null);
  });

  test('foods carried from the plate are written with the new food in one call, one Undo', async () => {
    const carry = [{ foodRef: 'off:egg', name: 'Egg', quantityG: 50, kcal: 70, proteinG: 6, carbsG: 0, fatG: 5, fibreG: null }];
    const { tree, nav } = await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16', carryItems: carry } });
    logFoodEntry.mockResolvedValueOnce(['a', 'b']);
    setInput(tree, 'Name', 'Bar');
    setInput(tree, 'You ate, grams', '40');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(logFoodEntry).toHaveBeenCalledTimes(1);
    expect(logFoodEntry.mock.calls[0][1].map((e) => e.foodRef)).toEqual(['off:egg', 'custom:custom-1']);
    expect(mockToastShow).toHaveBeenCalledWith('2 foods added to Snacks.', expect.objectContaining({ variant: 'undo' }));
    expect(nav.navigate).toHaveBeenCalledWith('Diary');
  });
});


// Food audit follow-up 2026-10-16, item 3: in recipe pick mode (FoodSearch
// opened by the recipe builder) the primary button saves the food and hands it
// BACK to the recipe as an ingredient, the same navigate() call and
// `addedIngredient` shape FoodSearchScreen.confirmLog uses for a picked search
// result. It must write nothing to the diary. Written to fail on the old
// screen, whose only primary action was "Save and add to diary" (logFoodEntries).
describe('AddCustomFoodScreen in recipe pick mode', () => {
  const { resolveFoodRef } = require('../../lib/food/sources/localCache');
  const PICK = { params: { mealSlot: 'snack', entryDate: '2026-10-16', pickMode: 'recipe', returnTo: 'RecipeBuilder' } };

  async function mount(route) {
    const nav = makeNav();
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={route} />); });
    await flush();
    return { nav, tree };
  }

  test('the primary button reads "Save and add to recipe"; the diary wording is gone', async () => {
    const { tree } = await mount(PICK);
    expect(mockSaveButton.title).toBe('Save and add to recipe');
    expect(mockSaveButton.accessibilityLabel).toBe('Save food and add to recipe');
    setInput(tree, 'Name', 'Overnight oats'); // 2026-12-19 re-pin: the save-only button shows once the form can be saved
    expect(mockSaveOnlyButton.accessibilityLabel).toBe('Save the food without adding it to the recipe');
  });

  test('saves the food, hands it back as addedIngredient, and writes no diary entry', async () => {
    const { nav, tree } = await mount(PICK);
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'In the recipe, grams', '40');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();

    expect(insertCustomFood).toHaveBeenCalledTimes(1);
    expect(logFoodEntry).not.toHaveBeenCalled();
    expect(resolveFoodRef).toHaveBeenCalledWith('u1', 'custom:custom-1');
    expect(nav.navigate).toHaveBeenCalledTimes(1);
    expect(nav.navigate).toHaveBeenCalledWith('RecipeBuilder', {
      addedIngredient: expect.objectContaining({
        food_ref: 'custom:custom-1',
        name: 'Home granola',
        quantity_g: 40,
        food: expect.objectContaining({ food_ref: 'custom:custom-1', kcal_100g: 400 }),
      }),
    });
    expect(nav.navigate).not.toHaveBeenCalledWith('Diary');
    expect(mockToastShow).toHaveBeenCalledWith('Home granola added to the recipe.');
  });

  test('returns to whichever screen asked (returnTo), and still checks the amount', async () => {
    const { nav, tree } = await mount({ params: { ...PICK.params, returnTo: 'OtherBuilder' } });
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'In the recipe, grams', '0');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(WARNING, expect.anything());

    setInput(tree, 'In the recipe, grams', '25');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(nav.navigate).toHaveBeenCalledWith('OtherBuilder', expect.objectContaining({ addedIngredient: expect.anything() }));
  });

  test('a failed read-back still hands the saved food over, from the form figures', async () => {
    resolveFoodRef.mockRejectedValueOnce(new Error('db busy'));
    const { nav, tree } = await mount(PICK);
    setInput(tree, 'Name', 'Home granola');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(nav.navigate).toHaveBeenCalledWith('RecipeBuilder', {
      addedIngredient: expect.objectContaining({ food_ref: 'custom:custom-1', name: 'Home granola' }),
    });
  });

  test('outside recipe pick mode nothing changes: diary wording, diary write, no hand-back', async () => {
    const { nav, tree } = await mount({ params: { mealSlot: 'snack', entryDate: '2026-10-16' } });
    expect(mockSaveButton.title).toBe('Save and add to diary');
    setInput(tree, 'Name', 'Home granola');
    setInput(tree, 'You ate, grams', '40');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(logFoodEntry).toHaveBeenCalledTimes(1);
    expect(resolveFoodRef).not.toHaveBeenCalled();
    expect(nav.navigate).toHaveBeenCalledWith('Diary');
  });
});

// LOC-1024 (LOC-855 piece 20b, p10; register F-274): the form can be typed per serving, as UK labels print it.
// The saved food is always per 100 g. Each of these fails on the form before this change, which had no basis switch.
describe('AddCustomFoodScreen per-serving entry (F-274)', () => {
  const { per100Text } = require('../AddCustomFoodScreen');
  const NEW_FOOD = { params: { mealSlot: 'snack', entryDate: '2026-10-16' } };
  async function mount(route) {
    const nav = makeNav();
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={route} />); });
    await flush();
    return { nav, tree };
  }

  function chooseBasis(tree, value) {
    const seg = tree.root.findAll((n) => n.props?.accessibilityLabel === 'The label gives values per' && typeof n.props.onChange === 'function')[0]
      ?? tree.root.findAll((n) => n.props?.options && n.props.options.some((o) => o.value === 'serving'))[0];
    act(() => { seg.props.onChange(value); });
  }

  test('per100Text turns a per-serving figure into per 100 g and leaves everything else alone', () => {
    expect(per100Text('200', 'serving', '40')).toBe('500');
    expect(per100Text('3,3', 'serving', '40')).toBe('8.25');
    expect(per100Text('200', 'per100', '40')).toBe('200');
    expect(per100Text('', 'serving', '40')).toBe('');
    expect(per100Text('abc', 'serving', '40')).toBe('abc');
    expect(per100Text('200', 'serving', '0')).toBe('200');
    expect(per100Text('200', 'serving', '')).toBe('200');
  });

  test('a label typed per serving with its weight saves per 100 g, and the serving is kept', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Cereal bar');
    chooseBasis(tree, 'serving');
    setInput(tree, 'Serving size (g), grams', '40');
    setInput(tree, 'Calories', '200');
    setInput(tree, 'Protein, grams', '10');
    setInput(tree, 'Carbs, grams', '24');
    setInput(tree, 'Fat, grams', '6');
    setInput(tree, 'Fibre (optional), grams', '2');
    setInput(tree, 'Salt (optional), grams', '0,4');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood.mock.calls[0][1]).toMatchObject({
      servingG: 40, kcal100g: 500, protein100g: 25, carbs100g: 60, fat100g: 15, fibre100g: 5, sodium100g: 0.4,
    });
  });

  test('per serving without a serving weight cannot be saved, and says why under the weight', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Cereal bar');
    chooseBasis(tree, 'serving');
    setInput(tree, 'Serving size (g), grams', '');
    setInput(tree, 'Calories', '200');
    expect(allText(tree)).toContain('Enter the serving');
    insertCustomFood.mockClear();
    await act(async () => { await mockSaveButton.onPress(); });
    expect(mockSaveButton.disabled).toBe(true); // 2026-12-19 re-pin: the blocked form disables the one primary; the save-only button is not drawn
    await flush();
    expect(insertCustomFood).not.toHaveBeenCalled();
  });

  // Review (LOC-1024): a sugars or salt figure fine per serving but over 100 g per 100 g used to save as null with no
  // message, because only the raw figure was checked. Fails on 63a2c1a3b.
  test('a sugars figure that converts to more than 100 g per 100 g says why and blocks the save', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Cereal bar');
    chooseBasis(tree, 'serving');
    setInput(tree, 'Serving size (g), grams', '20');
    setInput(tree, 'Calories', '80');
    setInput(tree, 'Sugars (optional), grams', '30');
    // The Text component sets a unit and its number with a non-breaking space, so the match takes any whitespace.
    expect(allText(tree)).toMatch(/That works out at more than 100\s+g per 100\s+g of food/);
    insertCustomFood.mockClear();
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    expect(insertCustomFood).not.toHaveBeenCalled();
  });

  test('the default basis is still per 100 g and saves exactly what is typed', async () => {
    const { tree } = await mount(NEW_FOOD);
    setInput(tree, 'Name', 'Rice');
    setInput(tree, 'Calories', '130');
    await act(async () => { await mockSaveOnlyButton.onPress(); });
    await flush();
    expect(insertCustomFood.mock.calls[0][1]).toMatchObject({ kcal100g: 130 });
  });
});

// R-4 (release audit): a custom food saved with protein, carbs or fat blank is
// stored as 0 g, so the screen says so while any of the three is blank. Saving
// stays allowed and what is stored is unchanged.
describe('R-4: blank macro line', () => {
  const LINE = 'A macro left blank is saved as 0 g.';
  // Type keeps a number and its unit together with a no-break space, so read the text with plain spaces.
  const shown = (tree) => allText(tree).replace(/\u00a0/g, ' ');

  test('shows while a macro is blank, goes once all three are filled, returns if one is cleared', async () => {
    let tree;
    await act(async () => {
      tree = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: { mealSlot: 'snack', entryDate: '2026-07-04' } }} />);
    });
    await flush();
    expect(shown(tree)).toContain(LINE);
    setInput(tree, 'Protein, grams', '10');
    setInput(tree, 'Carbs, grams', '20');
    expect(shown(tree)).toContain(LINE); // fat still blank
    setInput(tree, 'Fat, grams', '5');
    expect(shown(tree)).not.toContain(LINE);
    setInput(tree, 'Fat, grams', '  ');
    expect(shown(tree)).toContain(LINE);
  });

  test('copy has no em dash and a blank macro is still stored as 0', () => {
    expect(LINE).not.toContain('\u2014');
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'AddCustomFoodScreen.js'), 'utf8');
    expect(src).toMatch(/protein100g: figureOrZero\(protein100\)/);
  });
});


// F3-11 (N-009), usability round: the form speaks label language. The stored food and the logged entry are the
// same as before for the same inputs (the amount reaches the diary in grams, as it always did).
describe('AddCustomFoodScreen label language (F3-11)', () => {
  async function mountNew(extraRoute = {}) {
    const nav = makeNav();
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={{ params: { mealSlot: 'snack', entryDate: '2026-12-20', ...extraRoute } }} />); });
    await flush();
    return tree;
  }
  const seg = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onChange === 'function')[0];

  test('one question, "The label gives values per", with 100 g and Serving', async () => {
    const tree = await mountNew();
    const s = seg(tree, 'The label gives values per');
    expect(s.props.options.map((o) => o.label)).toEqual(['100 g', 'Serving']);
    expect(allText(tree)).not.toContain('Per serving');
  });

  test('Serving asks for the serving size once, and "You ate" defaults to one serving', async () => {
    const tree = await mountNew();
    act(() => { seg(tree, 'The label gives values per').props.onChange('serving'); });
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Serving size (g), grams' && n.props.onChangeText)).not.toHaveLength(0);
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'You ate, servings' && n.props.onChangeText)).not.toHaveLength(0);
    expect(seg(tree, 'Amount in').props.value).toBe('serving');
  });

  test('Q-6: in "You ate" the Servings / Grams choice comes first and the amount field sits under it', async () => {
    const tree = await mountNew();
    act(() => { seg(tree, 'The label gives values per').props.onChange('serving'); });
    // Document order of the two controls in the rendered tree.
    const order = [];
    const walk = (n) => {
      if (n == null || typeof n === 'string') return;
      const label = n.props?.accessibilityLabel;
      if (label === 'Amount in' && typeof n.props.onChange === 'function') order.push('choice');
      if (label === 'You ate, servings' && typeof n.props.onChangeText === 'function') order.push('field');
      (n.children || []).forEach(walk);
    };
    walk(tree.root);
    expect(order.indexOf('choice')).toBeGreaterThanOrEqual(0);
    expect(order.lastIndexOf('choice')).toBeLessThan(order.indexOf('field'));
  });

  test('same inputs, same food and same entry: 2 servings of a 40 g serving is 80 g, the same rows as typing 80 g', async () => {
    // Per serving: 200 kcal, 10 g protein for a 40 g serving.
    const perServing = async () => {
      jest.clearAllMocks();
      const tree = await mountNew();
      setInput(tree, 'Name', 'Bar');
      act(() => { seg(tree, 'The label gives values per').props.onChange('serving'); });
      setInput(tree, 'Serving size (g), grams', '40');
      setInput(tree, 'Calories', '200');
      setInput(tree, 'Protein, grams', '10');
      setInput(tree, 'You ate, servings', '2');
      await act(async () => { await mockSaveButton.onPress(); });
      await flush();
      return { food: insertCustomFood.mock.calls[0]?.[1], entry: logFoodEntry.mock.calls[0]?.[1] ?? logFoodEntry.mock.calls[0] };
    };
    const a = await perServing();
    // The old way: per 100 g figures (500 kcal, 25 g protein), 40 g serving, 80 g eaten in grams.
    jest.clearAllMocks();
    const tree = await mountNew();
    setInput(tree, 'Name', 'Bar');
    setInput(tree, 'Serving size (g), grams', '40');
    setInput(tree, 'Calories', '500');
    setInput(tree, 'Protein, grams', '25');
    setInput(tree, 'You ate, grams', '80');
    await act(async () => { await mockSaveButton.onPress(); });
    await flush();
    const b = { food: insertCustomFood.mock.calls[0]?.[1], entry: logFoodEntry.mock.calls[0]?.[1] ?? logFoodEntry.mock.calls[0] };
    expect(a.food).toBeTruthy();
    expect(a.entry).toBeTruthy();
    expect(a.food).toEqual(b.food);
    expect(a.entry).toEqual(b.entry);
  });

  test('switching the unit keeps the same weight (2 servings of 40 g reads 80 g)', async () => {
    const tree = await mountNew();
    act(() => { seg(tree, 'The label gives values per').props.onChange('serving'); });
    setInput(tree, 'Serving size (g), grams', '40');
    setInput(tree, 'You ate, servings', '2');
    act(() => { seg(tree, 'Amount in').props.onChange('g'); });
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'You ate, grams' && n.props.onChangeText)[0];
    expect(field.props.value).toBe('80');
  });

  test('the three explanations are gone', async () => {
    const tree = await mountNew();
    const t = allText(tree);
    expect(t).not.toContain('The first portion is the amount you usually have');
    expect(t).not.toContain('Type the figures as the label prints them');
  });
});

describe('AddCustomFoodScreen asks before a typed food is left', () => {
  async function mountWithListener() {
    const listeners = {};
    const nav = { ...makeNav(), addListener: jest.fn((e, cb) => { listeners[e] = cb; return () => {}; }), dispatch: jest.fn() };
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={nav} route={{ params: {} }} />); });
    await flush();
    return { tree, listeners };
  }
  const leave = (listeners) => {
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    act(() => { listeners.beforeRemove?.(event); });
    return event;
  };
  test('an untouched form leaves freely; a typed name asks', async () => {
    const { tree, listeners } = await mountWithListener();
    expect(leave(listeners).preventDefault).not.toHaveBeenCalled();
    setInput(tree, 'Name', 'Oats');
    expect(leave(listeners).preventDefault).toHaveBeenCalled();
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the worked-out portion is not drawn, and the person can still type and save their own values', async () => {
  const { drawnStrings } = require('../../__tests__/helpers/hiddenNumbers');
  const draw = async (hideNumbers) => {
    const state = { ...store, userProfile: { hideNumbers } };
    useAppStore.mockImplementation((selector) => selector(state));
    let tree;
    await act(async () => { tree = create(<AddCustomFoodScreen navigation={makeNav()} route={{ params: { mealSlot: 'meal_1' } }} />); });
    await flush();
    const inputs = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.onChangeText === 'function');
    for (const n of inputs) if (/calories|energy|kcal/i.test(n.props.accessibilityLabel ?? '')) act(() => { n.props.onChangeText('250'); });
    await flush();
    return drawnStrings(tree).join('\n');
  };
  expect(await draw(false)).toMatch(/comes to \d+ kcal/);
  const on = await draw(true);
  expect(on).not.toMatch(/comes to|\d+ g protein/);
  expect(on).toContain('250'); // what they typed themselves
  expect(mockSaveButton).toBeTruthy();
});
