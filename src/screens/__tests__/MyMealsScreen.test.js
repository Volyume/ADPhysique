/**
 * MyMealsScreen — C6 (Wave A, 2026-07-03): logging a saved meal gives a
 * success + Undo toast, the same contract as DiaryScreen.onLogUsual and
 * FoodSearchScreen.confirmLog (see FoodSearchScreen.test.js).
 *
 * A saved meal fans out into MULTIPLE food_entries rows (one per item), so
 * this suite also pins that Undo removes EVERY entry created, not just the
 * first — the exact gap the plain `entryId` shape would have left open.
 *
 * D230 lane 3B (R12): tapping a meal opens a sheet listing its foods with
 * their grams (a house Stepper each, a remove control with Undo in the sheet),
 * and "Add to <meal>" writes the foods AS SHOWN in ONE logFoodEntries call;
 * the meal itself is never changed by logging. "Edit this meal" turns the
 * same list into an editor (rename, grams, remove, Add a food through a
 * FoodSearch round trip in route params) and Save is ONE updateSavedMeal
 * call. RE-POINTED here: the old confirmation ("Add saved meal?" / "Add this
 * meal" over applySavedMealToDiary) is that sheet; the same truths hold (only
 * an explicit button writes, the toast names the meal, Undo removes every
 * row, a failure is a calm full sentence with its cause logged).
 *
 * Heavy screen mount, mocked at the same boundaries as the other food-screen
 * suites (FoodSearchScreen.test.js, MealPlanScreen.test.js): the DB layer,
 * useAppStore, navigation/focus, AppAlert, and FlashList (captured so the
 * test can invoke a row's renderItem directly, exactly as a real tap would).
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { create, act } from 'react-test-renderer';
import fs from 'fs';
import path from 'path';

const mockToastShow = jest.fn();

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../components/Skeleton', () => ({ SkeletonRow: () => null }));
jest.mock('../../components/ModalHeader', () => () => null);
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
const mockMenuOpen = jest.fn();
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  return { __esModule: true, default: React.forwardRef(function PeekMenu(_, ref) { React.useImperativeHandle(ref, () => ({ open: mockMenuOpen })); return null; }) };
});
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/haptics', () => ({
  selection: jest.fn(),
  commit: jest.fn(),
  error: jest.fn(),
}));

// FlashList: captured, not rendered — the test calls renderItem({ item })
// directly to get the row element, the same object a real tap would fire
// onPress/onLongPress on.
let capturedListProps = null;
jest.mock('@shopify/flash-list', () => ({
  // The row sits inside SwipeActionsRow (a swipe wrapper that adds no behaviour of its own): the tests read the row itself.
  FlashList: (props) => {
    capturedListProps = {
      ...props,
      rawRenderItem: props.renderItem,
      renderItem: props.renderItem && ((info) => {
        const el = props.renderItem(info);
        return el && el.props && Array.isArray(el.props.actions) && el.props.children && !Array.isArray(el.props.children) ? el.props.children : el;
      }),
    };
    return null;
  },
}));

jest.mock('../../lib/food/db', () => ({
  listSavedMeals: jest.fn(),
  logFoodEntries: jest.fn(),
  deleteFoodEntries: jest.fn(),
  // The added rows, read back for the add's Undo (undoForAdd): live and unchanged.
  getFoodEntriesByIds: jest.fn(async (_u, ids) => ids.map((id) => ({ id, deleted_at: null }))),
  renameSavedMeal: jest.fn(),
  deleteSavedMeal: jest.fn(),
  updateSavedMeal: jest.fn(),
  upsertSlotRecent: jest.fn(),
}));
jest.mock('../../lib/food/sources/localCache', () => ({ resolveFoodRefs: jest.fn() }));

import useAppStore from '../../store/useAppStore';
import { appAlert } from '../../components/AppAlert';
import {
  listSavedMeals, logFoodEntries, deleteFoodEntries, updateSavedMeal, renameSavedMeal, upsertSlotRecent,
} from '../../lib/food/db';
import { resolveFoodRefs } from '../../lib/food/sources/localCache';
import { scaleMacros } from '../../lib/food/macros';
import MyMealsScreen from '../MyMealsScreen';
import { ICON_ROLES } from '../../components/Icon';
import { hitSlopFor } from '../../components/Press';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'MyMealsScreen.js'), 'utf8');
const store = { user: { id: 'u1' }, accessibility: { energyUnit: 'kcal' } };

function makeNav() {
  return { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
}

const CHICKEN = { foodRef: 'global:chicken', name: 'Chicken breast', quantityG: 200, kcal: 330, proteinG: 62, carbsG: 0, fatG: 7, fibreG: 0 };
const RICE = { foodRef: 'global:rice', name: 'White rice', quantityG: 150, kcal: 195, proteinG: 4.5, carbsG: 42, fatG: 0.5, fibreG: null };
const MEAL = {
  id: 'sm-1',
  name: 'Chicken and rice',
  items: [CHICKEN, RICE],
  itemCount: 2,
  totals: { kcal: 525, protein: 66.5, carbs: 42, fat: 7.5 },
};
const BARE_MEAL = { id: 'sm-0', name: 'Bare meal', itemCount: 2, totals: { kcal: 600, protein: 45, carbs: 60, fat: 12 } };

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

// LOC-852: the shipped look joins a figure and its unit with a no-break space
// ("200 g", "558 kcal"); these pins are about the figures and words, so read
// it as a space.
function flattenRaw(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenRaw).join('');
  return flattenRaw(node.children);
}
const flattenText = (node) => flattenRaw(node).replace(/\u00a0/g, ' ');

// LOC-865 piece 8: the row's controls are the shared `Press`, whose spoken name is its
// `label` prop (it sets accessibilityLabel itself when drawn), so an unrendered element
// is matched on either.
function findByA11y(element, label) {
  if (!element || typeof element !== 'object') return null;
  if (element.props?.accessibilityLabel === label || element.props?.label === label) return element;
  const children = Array.isArray(element.props?.children) ? element.props.children : [element.props?.children];
  for (const child of children) {
    const found = findByA11y(child, label);
    if (found) return found;
  }
  return null;
}

// The first pressable carrying a label (a composite and its host share props).
const byLabel = (tree, label) => tree.root.findAll(
  (n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function',
)[0];
const byTitle = (tree, title) => tree.root.findAll((n) => n.props?.title === title && typeof n.props?.onPress === 'function')[0];
const press = async (node) => { await act(async () => { await node.props.onPress(); }); };

beforeEach(() => {
  jest.clearAllMocks();
  capturedListProps = null;
  useAppStore.mockImplementation((selector) => selector(store));
  listSavedMeals.mockResolvedValue([MEAL]);
  logFoodEntries.mockResolvedValue(['entry-1', 'entry-2']);
  deleteFoodEntries.mockResolvedValue(2);
  updateSavedMeal.mockResolvedValue(undefined);
  upsertSlotRecent.mockResolvedValue(undefined);
  resolveFoodRefs.mockResolvedValue(new Map());
});

async function mountOpen(meal = MEAL, params = { mealSlot: 'snack', entryDate: '2026-07-03' }) {
  const nav = makeNav();
  let tree;
  await act(async () => { tree = create(<MyMealsScreen navigation={nav} route={{ params }} />); });
  await flush();
  const row = capturedListProps.renderItem({ item: meal });
  await act(async () => { row.props.onPress(); });
  await flush();
  return { nav, tree, row };
}

describe('MyMealsScreen saved-meal sheet', () => {
  test('uses the same Saved meals label as the food search entry point', () => {
    // Coherence pass (2026-09-03): the screen is a DiaryStack modal and now
    // carries the shared ModalHeader like its sibling food modals; the pin
    // is on the label, not the chrome.
    expect(SOURCE).toContain('<ModalHeader title="Saved meals" onClose={() => navigation.goBack()} />');
    expect(SOURCE).not.toContain('title="My meals"');
  });

  test('shows a retry state when saved meals fail to load', async () => {
    listSavedMeals.mockRejectedValueOnce(new Error('offline'));
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    let tree;
    await act(async () => { tree = create(<MyMealsScreen navigation={nav} route={route} />); });
    await flush();

    const text = flattenText(tree.toJSON());
    // RE-POINTED (D230 R15, food level-up 2026-10-16): the load-error title is
    // a full sentence; same truth, a retry state stands in for the empty prompt.
    expect(text).toContain('Your saved meals did not load');
    // L05-MM2 (2026-07-09 design audit): this is a local SQLite read failure,
    // not a network failure — "Check your connection and try again." ->
    // "Something went wrong loading these. Try again."
    expect(text).toContain('These could not be loaded. Please try again.');
    expect(text).toContain('Try again');
    expect(text).not.toContain('Save your go-to meals');
  });

  // RE-POINTED (D230 R12): the sheet that opens on a tap lists the foods and
  // its button is "Add to <meal>". Same truth: a tap on the row opens the
  // sheet and only its button writes.
  test('tapping a meal opens its sheet and only Add to <meal> writes it', async () => {
    const { tree } = await mountOpen();

    expect(appAlert).not.toHaveBeenCalled();
    expect(logFoodEntries).not.toHaveBeenCalled();
    await press(byTitle(tree, 'Add to Snacks'));
    expect(logFoodEntries).toHaveBeenCalledTimes(1);
  });

  // (a) The sheet lists the foods with their grams and the foods are written
  // AS SHOWN, scaled, in ONE logFoodEntries call.
  test('the sheet lists each food with its grams and kcal, resolved names, and a live total', async () => {
    resolveFoodRefs.mockResolvedValue(new Map([['global:chicken', { name: 'Chicken breast, grilled' }]]));
    const { tree } = await mountOpen();
    expect(resolveFoodRefs).toHaveBeenCalledTimes(1);
    expect(resolveFoodRefs).toHaveBeenCalledWith('u1', ['global:chicken', 'global:rice']);
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Chicken breast, grilled'); // the resolved name
    expect(text).toContain('White rice');              // the stored name stands in
    expect(text).toContain('200 g');
    expect(text).toContain('150 g');
    expect(text).toContain('330 kcal');
    expect(text).toContain('Total: 525 kcal, 67 g protein, 42 g carbs, 8 g fat.');
  });

  test('changed grams scale the macros and the foods are written as shown, in ONE call', async () => {
    const { tree } = await mountOpen();
    await press(byLabel(tree, 'More Chicken breast'));
    await press(byLabel(tree, 'More Chicken breast'));
    // The live total moved with the grams: 220 g chicken is 363 kcal.
    expect(flattenText(tree.toJSON())).toContain('Total: 558 kcal');

    await press(byTitle(tree, 'Add to Snacks'));

    expect(logFoodEntries).toHaveBeenCalledTimes(1);
    const [uid, rows] = logFoodEntries.mock.calls[0];
    expect(uid).toBe('u1');
    expect(rows).toHaveLength(2);
    const per100 = { kcal_100g: 165, protein_100g: 31, carbs_100g: 0, fat_100g: 3.5, fibre_100g: 0 };
    const expected = scaleMacros(per100, 220);
    expect(rows[0]).toEqual({
      entryDate: '2026-07-03', mealSlot: 'snack', foodRef: 'global:chicken', quantityG: 220,
      kcal: expected.kcal, proteinG: expected.proteinG, carbsG: expected.carbsG, fatG: expected.fatG, fibreG: expected.fibreG,
    });
    expect(rows[0].kcal).toBe(363);
    expect(rows[0].proteinG).toBe(68.2);
    // The untouched food is written exactly as stored.
    expect(rows[1]).toEqual({
      entryDate: '2026-07-03', mealSlot: 'snack', foodRef: 'global:rice', quantityG: 150,
      kcal: 195, proteinG: 4.5, carbsG: 42, fatG: 0.5, fibreG: null,
    });
    // Logging never changes the meal.
    expect(updateSavedMeal).not.toHaveBeenCalled();
    expect(renameSavedMeal).not.toHaveBeenCalled();
  });

  test('stepping up and back down returns the exact stored figures', async () => {
    const { tree } = await mountOpen();
    await press(byLabel(tree, 'More Chicken breast'));
    await press(byLabel(tree, 'Less Chicken breast'));
    await press(byTitle(tree, 'Add to Snacks'));
    expect(logFoodEntries.mock.calls[0][1][0]).toMatchObject({ quantityG: 200, kcal: 330, proteinG: 62, fatG: 7 });
  });

  // (b) A removed food is not written; Undo in the sheet puts it back; the
  // meal is unchanged by logging.
  test('a removed food is not written, Undo in the sheet brings it back, and the meal is unchanged', async () => {
    const { tree } = await mountOpen();
    await press(byLabel(tree, 'Take Chicken breast out'));
    expect(flattenText(tree.toJSON())).toContain('Chicken breast was taken out.');
    expect(flattenText(tree.toJSON())).toContain('Total: 195 kcal');

    await press(byLabel(tree, 'Put Chicken breast back'));
    expect(flattenText(tree.toJSON())).toContain('Total: 525 kcal');

    await press(byLabel(tree, 'Take Chicken breast out'));
    await press(byTitle(tree, 'Add to Snacks'));
    expect(logFoodEntries).toHaveBeenCalledTimes(1);
    const rows = logFoodEntries.mock.calls[0][1];
    expect(rows.map((r) => r.foodRef)).toEqual(['global:rice']);
    expect(updateSavedMeal).not.toHaveBeenCalled();
  });

  test('taking every food out leaves nothing to add', async () => {
    const { tree } = await mountOpen();
    await press(byLabel(tree, 'Take Chicken breast out'));
    await press(byLabel(tree, 'Take White rice out'));
    expect(flattenText(tree.toJSON())).toContain('Every food has been taken out. Put one back to add this meal.');
    expect(byTitle(tree, 'Add to Snacks').props.disabled).toBe(true);
  });

  test('the more-actions button opens the rename/delete menu', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    await act(async () => { create(<MyMealsScreen navigation={nav} route={route} />); });
    await flush();

    const row = capturedListProps.renderItem({ item: MEAL });
    const moreActions = findByA11y(row, 'More actions for Chicken and rice');
    expect(moreActions).toBeTruthy();
    await act(async () => { moreActions.props.onPress(); });

    expect(mockMenuOpen).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chicken and rice' }));
  });

  test('a successful log shows a success + Undo toast and returns to the diary', async () => {
    const { nav, tree } = await mountOpen();
    await press(byTitle(tree, 'Add to Snacks'));

    // RE-POINTED (D230 R12): the toast names the meal it went to.
    expect(mockToastShow).toHaveBeenCalledWith('Chicken and rice added to Snacks.', expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo', onPress: expect.any(Function) }),
    }));
    expect(nav.goBack).toHaveBeenCalledTimes(1);
    // The meal as a whole earns its "Add again" memory.
    expect(upsertSlotRecent).toHaveBeenCalledWith('u1', { mealSlot: 'snack', foodRef: 'meal:sm-1', quantityG: 0 });
  });

  // RE-POINTED (D230 lane 3B): the fan-out is one logFoodEntries call, so Undo
  // is one deleteFoodEntries call with every id it returned.
  test('Undo deletes every entry the saved meal created, in one call', async () => {
    const { tree } = await mountOpen();
    await press(byTitle(tree, 'Add to Snacks'));

    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });

    expect(deleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(deleteFoodEntries).toHaveBeenCalledWith('u1', ['entry-1', 'entry-2']);
  });

  test('a meal with no foods shows an info toast, writes nothing and does not navigate back', async () => {
    const { nav, tree } = await mountOpen(BARE_MEAL);
    await press(byTitle(tree, 'Add to Snacks'));

    expect(mockToastShow).toHaveBeenCalledWith('This meal has no foods in it.', expect.objectContaining({ variant: 'info' }));
    expect(logFoodEntries).not.toHaveBeenCalled();
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  // RE-POINTED (L05-MM1): the info button used to open a read-only peek; it
  // now opens the same sheet as a tap on the row (which lists the foods). Same
  // truth: opening it logs nothing and opens no menu.
  test('L05-MM1: the info button opens the meal\'s sheet, not a log or menu', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    let tree;
    await act(async () => { tree = create(<MyMealsScreen navigation={nav} route={route} />); });
    await flush();

    const row = capturedListProps.renderItem({ item: BARE_MEAL });
    const viewButton = findByA11y(row, 'View Bare meal');
    expect(viewButton).toBeTruthy();
    await act(async () => { viewButton.props.onPress(); });
    await flush();

    expect(logFoodEntries).not.toHaveBeenCalled();
    expect(appAlert).not.toHaveBeenCalled();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Bare meal');
    expect(text).toContain('No food-by-food detail is stored for this meal.');
  });

  // The swipe is a faster route to the menu's own Rename and Delete. The pan itself is unproven until run on a device.
  test('swipe actions: Rename and Delete, Delete is Undo only (no confirm) like the menu, no full swipe', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    await act(async () => { create(<MyMealsScreen navigation={nav} route={route} />); });
    await flush();

    const wrapper = capturedListProps.rawRenderItem({ item: MEAL });
    expect(wrapper.props.fullSwipeKey).toBeUndefined();
    expect(wrapper.props.actions.map((a) => a.key)).toEqual(['rename', 'delete']);
    expect(wrapper.props.actions[1].destructive).toBe(true);
    // Every action is also an accessibility action on the row itself.
    const row = capturedListProps.renderItem({ item: MEAL });
    expect(row.props.accessibilityActions.map((a) => a.name)).toEqual(['rename', 'delete']);

    // RE-PINNED (B18): the old pin required a blocking confirm. A saved-meal delete is Undo only now: the meal leaves the
    // list and an Undo toast holds the real delete for five seconds.
    await act(async () => { wrapper.props.actions[1].onPress(); });
    expect(appAlert).not.toHaveBeenCalled();
    expect(require('../../lib/food/db').deleteSavedMeal).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith('Chicken and rice deleted.', expect.objectContaining({
      variant: 'undo', action: expect.objectContaining({ label: 'Undo' }),
    }));
  });

  test('long press still opens the rename/delete menu', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    await act(async () => { create(<MyMealsScreen navigation={nav} route={route} />); });
    await flush();

    const row = capturedListProps.renderItem({ item: MEAL });
    await act(async () => { row.props.onLongPress(); });

    expect(mockMenuOpen).toHaveBeenCalledWith(expect.objectContaining({ title: 'Chicken and rice' }));
  });
});

// D230 R12, R15, R16 and R18 (food level-up 2026-10-16).
describe('MyMealsScreen: the house undo toast, calm failures, 48 dp icons (D230)', () => {
  const { logError } = require('../../lib/errorLog');
  const USUAL = { ...MEAL, id: 'sm-2', name: 'Your usual breakfast' };

  test('the toast names the meal it went to, and Undo deletes every row the write returned', async () => {
    listSavedMeals.mockResolvedValue([USUAL]);
    logFoodEntries.mockResolvedValue(['e1', 'e2', 'e3']);
    const { tree } = await mountOpen(USUAL, { mealSlot: 'breakfast', entryDate: '2026-10-16' });
    await press(byTitle(tree, 'Add to Breakfast'));

    expect(mockToastShow).toHaveBeenCalledWith('Your usual breakfast added to Breakfast.', expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo' }),
    }));
    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });
    expect(deleteFoodEntries).toHaveBeenCalledWith('u1', ['e1', 'e2', 'e3']);
  });

  test('a failed Undo is not silent: the cause is logged and the person is told', async () => {
    logFoodEntries.mockResolvedValue(['e1', 'e2']);
    deleteFoodEntries.mockRejectedValue(new Error('locked'));
    const { tree } = await mountOpen(MEAL, { mealSlot: 'lunch', entryDate: '2026-10-16' });
    await press(byTitle(tree, 'Add to Lunch'));
    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });

    expect(logError).toHaveBeenCalledWith('MyMeals.undoSavedMeal', expect.any(Error), { count: 2 });
    expect(mockToastShow).toHaveBeenCalledWith(
      'That meal was not removed. You can remove its foods from the diary.',
      { variant: 'error' },
    );
  });

  test('a failed log says what happened and what to do, and logs the cause first', async () => {
    logFoodEntries.mockRejectedValue(new Error('disk'));
    const { tree, nav } = await mountOpen(MEAL, { mealSlot: 'snack', entryDate: '2026-10-16' });
    await press(byTitle(tree, 'Add to Snacks'));

    expect(logError).toHaveBeenCalledWith('MyMeals.applySavedMeal', expect.any(Error), { mealSlot: 'snack', itemCount: 2 });
    expect(mockToastShow).toHaveBeenCalledWith('That meal was not added. Try again in a moment.', { variant: 'error' });
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  // RE-POINTED: the sheet's button no longer reads "Add this meal"; it names
  // where the foods go. The retired "Add meal" label stays retired.
  test('the sheet\'s button names the meal it adds to, and never shares the Diary\'s "Add another meal"', async () => {
    const { tree } = await mountOpen(MEAL, { mealSlot: 'snack', entryDate: '2026-10-16' });
    expect(tree.root.findAll((n) => n.props?.title === 'Add to Snacks').length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props?.title === 'Add meal')).toHaveLength(0);
    expect(tree.root.findAll((n) => n.props?.title === 'Add another meal')).toHaveLength(0);
  });

  test('the sheet titles carry the header role', async () => {
    const { tree, row } = await mountOpen(MEAL, { mealSlot: 'snack', entryDate: '2026-10-16' });
    // The log sheet's title is the meal's name.
    let headers = tree.root.findAll((n) => n.props?.accessibilityRole === 'header').map((n) => flattenText(n.props.children));
    expect(headers).toContain('Chicken and rice');
    // Open the rename sheet through the real long-press menu.
    await act(async () => { row.props.onLongPress(); });
    const rename = mockMenuOpen.mock.calls[0][0].items.find((b) => b.label === 'Rename');
    await act(async () => { rename.onPress(); });
    headers = tree.root.findAll((n) => n.props?.accessibilityRole === 'header').map((n) => flattenText(n.props.children));
    expect(headers).toContain('Rename meal');
  });

  test('the info and more icons reach 48 dp: a 24 dp glyph plus the house 12 dp hit slop', async () => {
    await act(async () => { create(<MyMealsScreen navigation={makeNav()} route={{ params: {} }} />); });
    await flush();
    const row = capturedListProps.renderItem({ item: MEAL });
    for (const label of ['View Chicken and rice', 'More actions for Chicken and rice']) {
      const button = findByA11y(row, label);
      expect(button).toBeTruthy();
      // LOC-865 piece 8: the glyph is the shared Icon at its 'control' role (24) and the shared
      // Press works the hit slop out from the drawn size (`visual`), so the contract is the
      // same 48 dp, read from the two shared parts instead of a local size and slop.
      const glyph = button.props.children;
      const drawn = ICON_ROLES[glyph.props.role];
      const slop = hitSlopFor(button.props.visual);
      expect(drawn).toBe(24);
      expect(drawn + slop.top + slop.bottom).toBeGreaterThanOrEqual(48);
      expect(drawn + slop.left + slop.right).toBeGreaterThanOrEqual(48);
    }
  });

  // (e) 48 dp on the sheet's own controls: the Stepper's buttons are the
  // house 48 dp and the remove control is a 48 dp box.
  test('the remove control and the stepper buttons are 48 dp targets', async () => {
    const { tree } = await mountOpen();
    const flat = (style) => Object.assign({}, ...[].concat(style ?? []).flat(5).filter(Boolean));
    const remove = byLabel(tree, 'Take Chicken breast out');
    expect(flat(remove.props.style).width).toBeGreaterThanOrEqual(48);
    expect(flat(remove.props.style).height).toBeGreaterThanOrEqual(48);
    for (const label of ['Less Chicken breast', 'More Chicken breast']) {
      const btn = byLabel(tree, label);
      expect(flat(btn.props.style).width).toBeGreaterThanOrEqual(48);
      expect(flat(btn.props.style).height).toBeGreaterThanOrEqual(48);
    }
  });
});

// D230 R12: "Edit this meal".
describe('MyMealsScreen: Edit this meal (D230 R12)', () => {
  const { logError } = require('../../lib/errorLog');
  const EGG = { food_ref: 'global:egg', name: 'Egg', kcal_100g: 143, protein_100g: 12.6, carbs_100g: 0.7, fat_100g: 9.5, fibre_100g: null };

  const nameField = (tree) => tree.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Meal name' && typeof n.props?.onChangeText === 'function',
  )[0];

  test('Edit this meal opens the editor with a header, the name, the foods and a Save', async () => {
    const { tree } = await mountOpen();
    await press(byTitle(tree, 'Edit this meal'));
    const headers = tree.root.findAll((n) => n.props?.accessibilityRole === 'header').map((n) => flattenText(n.props.children));
    expect(headers).toContain('Edit this meal');
    expect(nameField(tree).props.value).toBe('Chicken and rice');
    expect(nameField(tree).props.maxLength).toBe(60);
    expect(byTitle(tree, 'Save changes')).toBeTruthy();
    expect(byTitle(tree, 'Add a food')).toBeTruthy();
    // Nothing has been written by opening the editor.
    expect(updateSavedMeal).not.toHaveBeenCalled();
    expect(logFoodEntries).not.toHaveBeenCalled();
  });

  test('rename, change grams, remove a food, add a food from the search, Save: ONE updateSavedMeal call', async () => {
    const params = { mealSlot: 'snack', entryDate: '2026-07-03' };
    const { tree, nav } = await mountOpen(MEAL, params);
    await press(byTitle(tree, 'Edit this meal'));
    await act(async () => { nameField(tree).props.onChangeText('Chicken and egg'); });
    await press(byLabel(tree, 'More White rice'));          // 150 -> 160 g
    await press(byLabel(tree, 'Take Chicken breast out'));

    // Add a food: the sheet steps aside and the search opens in pick mode.
    await press(byTitle(tree, 'Add a food'));
    expect(nav.push).toHaveBeenCalledWith('FoodSearch', {
      pickMode: 'recipe', returnTo: 'MyMeals', mealSlot: 'snack', entryDate: '2026-07-03',
    });
    expect(byTitle(tree, 'Save changes')).toBeUndefined();

    // The search returns the pick in route params, with the slot and day gone
    // from them (navigate replaces params).
    await act(async () => {
      tree.update(<MyMealsScreen navigation={nav} route={{ params: { addedIngredient: { food_ref: 'global:egg', name: 'Egg', quantity_g: 120, food: EGG } } }} />);
    });
    await flush();
    expect(nav.setParams).toHaveBeenCalledWith({ addedIngredient: undefined });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Egg');
    expect(text).toContain('120 g');

    await press(byTitle(tree, 'Save changes'));
    expect(updateSavedMeal).toHaveBeenCalledTimes(1);
    const [uid, id, payload] = updateSavedMeal.mock.calls[0];
    expect(uid).toBe('u1');
    expect(id).toBe('sm-1');
    expect(payload.name).toBe('Chicken and egg');
    expect(payload.items.map((i) => i.foodRef)).toEqual(['global:rice', 'global:egg']);
    expect(payload.items[0]).toMatchObject({ quantityG: 160, kcal: 208 }); // 130 kcal per 100 g
    expect(payload.items[1]).toEqual({
      foodRef: 'global:egg', name: 'Egg', quantityG: 120,
      ...(({ kcal, proteinG, carbsG, fatG, fibreG }) => ({ kcal, proteinG, carbsG, fatG, fibreG }))(scaleMacros(EGG, 120)),
    });
    expect(payload.items[1].kcal).toBe(172);
    // The log write never ran.
    expect(logFoodEntries).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith('Chicken and egg saved.', { variant: 'success' });
  });

  test('Save is off with a blank name or no foods, and Cancel writes nothing', async () => {
    const { tree } = await mountOpen();
    await press(byTitle(tree, 'Edit this meal'));
    await act(async () => { nameField(tree).props.onChangeText('   '); });
    expect(byTitle(tree, 'Save changes').props.disabled).toBe(true);
    await act(async () => { nameField(tree).props.onChangeText('Lunch'); });
    expect(byTitle(tree, 'Save changes').props.disabled).toBe(false);
    await press(byLabel(tree, 'Take Chicken breast out'));
    await press(byLabel(tree, 'Take White rice out'));
    // lead ruling 2026-12-23: no message until a save is tried with no food; the press says why and writes nothing.
    expect(flattenText(tree.toJSON())).not.toContain('needs at least one food');
    await press(byTitle(tree, 'Save changes'));
    expect(flattenText(tree.toJSON())).toContain('Add one or put one back.');
    await press(byTitle(tree, 'Cancel'));
    expect(updateSavedMeal).not.toHaveBeenCalled();
  });

  test('a failed save is a calm full sentence with its cause logged, and the editor stays', async () => {
    updateSavedMeal.mockRejectedValue(new Error('disk'));
    const { tree } = await mountOpen();
    await press(byTitle(tree, 'Edit this meal'));
    await press(byTitle(tree, 'Save changes'));
    expect(logError).toHaveBeenCalledWith('MyMeals.updateSavedMeal', expect.any(Error), { itemCount: 2 });
    expect(mockToastShow).toHaveBeenCalledWith('That meal was not saved. Try again in a moment.', { variant: 'error' });
    expect(byTitle(tree, 'Save changes')).toBeTruthy();
  });
});

async function mountEmptyState() {
  const nav = { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
  let tree;
  await act(async () => { tree = create(<MyMealsScreen navigation={nav} route={{ params: { mealSlot: 'snack', entryDate: '2026-07-03' } }} />); });
  await flush();
  return { nav, tree };
}

const emptyStateNode = (tree) => tree.root.findAll((n) => n.props?.title === 'Save your go-to meals' && typeof n.props?.onAction === 'function')[0];
const createSheet = (tree) => tree.root.findAll((n) => typeof n.props?.onAddFood === 'function' && typeof n.props?.onSave === 'function')[0];

// B16 (2026-12-19): the empty Saved meals screen is not a dead end. With nothing saved it shows "Save your go-to meals"
// with a real primary action, "Create a saved meal", which opens the create sheet (the same sheet as "Edit this meal",
// empty, nothing written until Save), and keeps "Back to diary" as the quiet second action.
describe('B16: the empty saved-meals state offers to create one', () => {
  beforeEach(() => { listSavedMeals.mockResolvedValue([]); });

  test('it names the one action "Create a saved meal" and no bare "Back to diary" (the close cross already goes back)', async () => {
    const { tree } = await mountEmptyState();
    const empty = emptyStateNode(tree);
    expect(empty).toBeTruthy();
    expect(empty.props.actionLabel).toBe('Create a saved meal');
    // RE-PINNED (lead review 2026-12-19): the bare "Back to diary" text is gone; the close cross does it.
    expect(empty.props.secondaryLabel).toBeUndefined();
    expect(empty.props.text).toContain('press and hold a food in your diary, choose the others, then tap “Save meal”');
  });

  test('the primary action opens the create sheet, empty, and writes nothing', async () => {
    const { tree } = await mountEmptyState();
    expect(createSheet(tree).props.visible).toBe(false);
    await act(async () => { emptyStateNode(tree).props.onAction(); });
    const sheet = createSheet(tree);
    expect(sheet.props.visible).toBe(true);
    expect(sheet.props.title).toBe('Create a saved meal');
    expect(sheet.props.seed).toEqual({ mealId: null, name: '', drafts: [] });
    expect(updateSavedMeal).not.toHaveBeenCalled();
    expect(logFoodEntries).not.toHaveBeenCalled();
  });

  // RE-PINNED (lead review 2026-12-19): the empty state has no second action; the close cross goes back.
  // lead ruling 2026-12-23: a new meal says "Save meal", and shows no error before a save is tried.
  test('a new meal says "Save meal" and asks for a food only once a save is tried', async () => {
    const { tree } = await mountEmptyState();
    await act(async () => { emptyStateNode(tree).props.onAction(); });
    await act(async () => { tree.root.findAll((n) => n.props?.accessibilityLabel === 'Meal name' && typeof n.props?.onChangeText === 'function')[0].props.onChangeText('Lunch'); });
    expect(byTitle(tree, 'Save changes')).toBeUndefined();
    expect(flattenText(tree.toJSON())).not.toContain('needs at least one food');
    await press(byTitle(tree, 'Save meal'));
    expect(flattenText(tree.toJSON())).toContain('This meal needs at least one food. Add one to save it.');
    expect(updateSavedMeal).not.toHaveBeenCalled();
  });

  test('there is no second action on the empty state', async () => {
    const { tree } = await mountEmptyState();
    expect(emptyStateNode(tree).props.onSecondary).toBeUndefined();
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: an opened saved meal draws no calories or macros and can still be added', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = store.userProfile;
  try {
    await expectNumbersHidden({
      mount: async (hidden) => { store.userProfile = { ...before, hideNumbers: hidden }; return (await mountOpen()).tree; },
      keeps: ['Chicken breast'],
    });
  } finally { store.userProfile = before; }
});
