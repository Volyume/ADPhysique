/**
 * A2 (Wave A first-week trust): confirmLog (the ServingPicker sheet's "Add to
 * diary") and confirmQuickAdd (the flash-icon quick add) previously logged
 * silently, with no toast at all — every OTHER log path (quickLogRelog,
 * DiaryScreen's onLogUsual) already shows a success + Undo toast. This suite
 * pins both paths to the same feedback contract.
 *
 * Heavy screen mount, mocked at the same boundaries the other food-screen
 * suites use (MealPlanScreen.test.js, FoodInsightsScreen.test.js): the DB
 * layer, useAppStore, navigation context, and the two sheet components
 * (captured so the test can call their onSave directly, exactly as a real
 * "Add to diary" / "Save" tap would).
 */
const fs = require('fs');
const path = require('path');

import { create, act } from 'react-test-renderer';

// Declared before every jest.mock() call (not just "mock"-prefixed) so there
// is no ambiguity around hoisting: this reference is fully initialised before
// any mocked module's factory can possibly read it.
const mockToastShow = jest.fn();

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
// The screen's renderEmpty() now goes through the shared EmptyState -> Button
// primitive (Batch 2 EmptyState adoption), which pulls in expo-haptics
// transitively; expo-haptics throws under the Jest node environment when not
// mocked (see WeeklyCheckInScreen.scanEvidence.test.js for the same pattern).
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn(), error: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({ data = [], renderItem, ListEmptyComponent }) => {
    const React = require('react');
    const { View } = require('react-native');
    if (!data.length) {
      const Empty = ListEmptyComponent;
      return <View>{typeof Empty === 'function' ? <Empty /> : Empty}</View>;
    }
    return (
      <View>
        {data.map((item, index) => (
          <React.Fragment key={item.key ?? index}>
            {renderItem({ item, index })}
          </React.Fragment>
        ))}
      </View>
    );
  },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../components/Skeleton', () => ({ SkeletonRow: () => null }));
jest.mock('../../components/food/CuratedMealSheet', () => () => null);
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/food/FoodRow', () => ({ food }) => {
  const { Text } = require('react-native');
  return <Text>{food?.name ?? 'Food row'}</Text>;
});
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

// Sheets: captured on every render so the test can invoke onSave directly,
// the same call the real sheet makes on its own "Save" / "Add to diary" tap.
let mockSheetProps = null;
jest.mock('../../components/food/FoodDetailSheet', () => (props) => {
  // Lane 3C (D230 R13): the screen mounts a second FoodDetailSheet for the
  // typed line's review, closed here (no food). This suite is about the
  // picker's sheet, so only an OPEN sheet is captured, as before.
  if (props.visible) mockSheetProps = props;
  return null;
});
let mockQuickAddProps = null;
jest.mock('../../components/food/QuickAddSheet', () => (props) => { mockQuickAddProps = props; return null; });

jest.mock('../../lib/food/db', () => ({
  logFoodEntry: jest.fn(),
  deleteFoodEntry: jest.fn(),
  getFavourites: jest.fn(() => Promise.resolve([])),
  getDislikes: jest.fn(() => Promise.resolve([])),
  cycleFoodPreference: jest.fn(),
  getAllCustomFoods: jest.fn(() => Promise.resolve([])),
  getFoodFrequents: jest.fn(() => Promise.resolve([])),
  // Re-pinned 2026-10-16: the Often tab now merges the device's own counts.
  getLocalFoodFrequents: jest.fn(() => Promise.resolve([])),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  getLoggedMealSlotsForDay: jest.fn(() => Promise.resolve([])),
  applyCuratedMealToDiary: jest.fn(),
  applySavedMealToDiary: jest.fn(),
  upsertSlotRecent: jest.fn(() => Promise.resolve()),
  getSlotRecents: jest.fn(() => Promise.resolve([])),
  resolveSlotRecentRef: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('../../lib/database', () => ({ getNutritionTargets: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../lib/food/curatedMeals', () => ({ getCuratedCandidates: jest.fn(() => []) }));
jest.mock('../../lib/food/mealSuggest', () => ({
  rankSuggestions: jest.fn(() => ({ suggestions: [], remaining: null, perMeal: null })),
  mealsLeftToday: jest.fn(() => 1),
}));
// Re-pinned 2026-10-16: mergeFrequents is the real pure function (the Often tab merges local counts).
jest.mock('../../lib/food/frequents', () => ({
  refreshFrequentsIfStale: jest.fn(() => Promise.resolve()),
  mergeFrequents: (...a) => jest.requireActual('../../lib/food/frequents').mergeFrequents(...a),
}));
jest.mock('../../lib/food/waterfall', () => ({ searchFoods: jest.fn(() => Promise.resolve([])) }));
jest.mock('../../lib/food/sources/localCache', () => ({ resolveFoodRef: jest.fn(() => Promise.resolve(null)) }));

import useAppStore from '../../store/useAppStore';
import { logFoodEntry, deleteFoodEntry, upsertSlotRecent } from '../../lib/food/db';
import { getNutritionTargets } from '../../lib/database';
import { getCuratedCandidates } from '../../lib/food/curatedMeals';
import { searchFoods } from '../../lib/food/waterfall';
import FoodSearchScreen from '../FoodSearchScreen';
import { appAlert } from '../../components/AppAlert';

const SCREEN_SOURCE = fs.readFileSync(path.join(__dirname, '..', 'FoodSearchScreen.js'), 'utf8');

// Re-pinned 2026-12-24: a search also says how to ask online (cancellable, as typed) and hears of a failure.
const ONLINE_SEARCH = {
  limit: 25, signal: expect.any(AbortSignal), typed: true,
  onLocal: expect.any(Function), onOnlineFailure: expect.any(Function),
};

const store = { user: { id: 'u1' }, userProfile: {}, accessibility: { energyUnit: 'kcal' } };

function makeNav() {
  return { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
}

const SCANNED_FOOD = {
  food_ref: 'off:chicken',
  name: 'Chicken breast',
  source: 'off',
  kcal_100g: 165,
  protein_100g: 31,
  carbs_100g: 0,
  fat_100g: 3.6,
};

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSheetProps = null;
  mockQuickAddProps = null;
  useAppStore.mockImplementation((selector) => selector(store));
  logFoodEntry.mockResolvedValue('entry-1');
  deleteFoodEntry.mockResolvedValue(undefined);
  upsertSlotRecent.mockResolvedValue(undefined);
});
afterEach(() => { jest.useRealTimers(); });

function treeHasText(tree, value) {
  return tree.root.findAll((node) => (
    Array.isArray(node.children)
    && node.children.some((child) => typeof child === 'string' && child.includes(value))
  )).length > 0;
}

describe('FoodSearchScreen selected plate sheet accessibility', () => {
  test('uses shared BottomSheet chrome with a labelled header', () => {
    expect(SCREEN_SOURCE).toMatch(/import BottomSheet from '\.\.\/components\/BottomSheet';/);
    expect(SCREEN_SOURCE).toMatch(/<BottomSheet[\s\S]*visible=\{showPlate\}[\s\S]*accessibilityLabel="Selected foods"/);
    expect(SCREEN_SOURCE).toMatch(/accessibilityRole="header"[\s\S]*Selected foods \(\{plate\.length\}\)/);
    expect(SCREEN_SOURCE).not.toMatch(/<Modal visible=\{showPlate\}/);
    // The blanket "no useSafeAreaInsets anywhere in this file" ban dates from
    // when the plate sheet was a raw Modal doing its own manual inset maths;
    // that anti-pattern is what the two guards above and below rule out. The
    // design-usability sweep (batch 1, lane-03) legitimately reintroduced
    // useSafeAreaInsets for a DIFFERENT, unrelated purpose: this screen is a
    // root-stack modal outside the tab navigator, so it must pad its own
    // sticky plateBar footer for the bottom system inset. The plate SHEET
    // itself still takes its chrome entirely from shared BottomSheet, which
    // is what this test actually pins.
    expect(SCREEN_SOURCE).not.toMatch(/plateModalBackdrop/);
  });

  test('keeps extra food actions in the Custom tab, not as a header icon pile', () => {
    expect(SCREEN_SOURCE).toMatch(/key: 'cta-scan-barcode'/);
    // RE-POINTED (LOC-865, F-270): Quick add calories left the "More" tab for its own door under
    // the search box (see the door test below); the other doors stay under More.
    expect(SCREEN_SOURCE).not.toMatch(/key: 'cta-quick-add'/);
    // Re-pinned 2026-12-20: usability round one (N-003): Saved meals and Recipes left the "My foods" tab for the three
    // doors under the search field (one door each, behaviour pinned in FoodSearchScreen.levelUp.test.js).
    expect(SCREEN_SOURCE).toMatch(/navigation\.navigate\(key === 'meals' \? 'MyMeals' : 'MyRecipes', \{ mealSlot, entryDate \}\)/);
    expect(SCREEN_SOURCE).not.toMatch(/key: 'cta-my-meals'/);
    expect(SCREEN_SOURCE).not.toMatch(/key: 'cta-my-recipes'/);
    expect(SCREEN_SOURCE).not.toMatch(/accessibilityLabel="Add a saved meal"/);
    expect(SCREEN_SOURCE).not.toMatch(/styles\.headerActions/);
  });

  test('keeps the plate log button slot-neutral on screen', () => {
    // Batch 1 lane-03 moved the top header onto the shared ModalHeader
    // component (was a bespoke <View style={styles.header}> with its own
    // styles.headerTitle Text).
    // REVERSED BY RULING (D230 R5, food level-up 2026-10-16): the header now
    // says where the add is logging, "Add to <meal name>" through
    // mealSlotLabel, so a renamed meal shows its own name. The plate bar's
    // visible button stays slot-neutral ("Log N"); its accessibility label
    // names the meal, as before.
    // Fresh-eyes review 2026-10-16: in pick mode nothing is logged from here,
    // so the header reads "Choose a food" there and names the meal otherwise.
    // Re-pinned 2026-12-20: usability round one (N-002): the meal is no longer words in the title; it is the header's
    // tappable control ("Meal 2" with a chevron) that opens the meal chooser, so the title reads "Add food".
    expect(SCREEN_SOURCE).toMatch(/<ModalHeader title=\{isRecipePick \? 'Choose a food' : 'Add food'\} onClose=\{/);
    expect(SCREEN_SOURCE).toMatch(/testID="food-search-meal-control"/);
    expect(SCREEN_SOURCE).not.toMatch(/headerSubtitle/);
    expect(SCREEN_SOURCE).not.toMatch(/>to \{slotName\(mealSlot\)\}/);
    // RE-POINTED (LOC-865): the plate's buttons are the shared Button with no local button or
    // text styles (the sweep forbids them), so the old textStyle pin is replaced by the pin that
    // the button is the shared Button carrying the meal-naming accessibility label.
    expect(SCREEN_SOURCE).toMatch(/title="Log selected"[\s\S]{0,220}accessibilityLabel=\{`Log \$\{plate\.length\} to \$\{slotName\(mealSlot\)\}`\}/);
    expect(SCREEN_SOURCE).not.toMatch(/textStyle=/);
    expect(SCREEN_SOURCE).toMatch(/accessibilityLabel=\{`Log \$\{plate\.length\} to \$\{slotName\(mealSlot\)\}`\}/);
    expect(SCREEN_SOURCE).not.toMatch(/<Text style=\{styles\.plateLogText\}>Log \{plate\.length\} to \{mealSlotLabel\(mealSlot\)\}<\/Text>/);
  });

  test('does not duplicate the custom-food CTA while already on the custom tab', () => {
    expect(SCREEN_SOURCE).toMatch(/if \(activeTab === 'custom'\) \{/);
    expect(SCREEN_SOURCE).toMatch(/label: 'Add custom food'/);
    expect(SCREEN_SOURCE).toMatch(/activeTab !== 'custom' && query\.trim\(\)\.length >= 2 && results\.length > 0/);
  });

  test('the no-target suggested state can open Nutrition Targets across tabs', () => {
    expect(SCREEN_SOURCE).toMatch(/import \{ navigateCrossTab \} from '\.\.\/navigation\/navigateCrossTab';/);
    expect(SCREEN_SOURCE).toMatch(/Set your targets first and Volyume can suggest meals that fit them\./);
    expect(SCREEN_SOURCE).toMatch(/navigateCrossTab\(navigation, 'ProfileTab', 'NutritionTargets', \{ returnToTab: 'DiaryTab' \}\)/);
    // Batch 2 EmptyState adoption (2026-07-09): this block was a hand-rolled
    // emptyWrap/emptyActionText pair, now the shared EmptyState primitive.
    // old -> new: accessibilityLabel="Set nutrition targets" on a raw
    // TouchableOpacity -> actionAccessibilityLabel="Set nutrition targets" on
    // EmptyState (same accessible name, same tap target); the hand-rolled
    // <Text style={styles.emptyActionText}> label -> EmptyState's actionLabel
    // prop, rendered through the shared Button primitive.
    expect(SCREEN_SOURCE).toMatch(/actionLabel="Set nutrition targets"/);
    expect(SCREEN_SOURCE).toMatch(/actionAccessibilityLabel="Set nutrition targets"/);
  });

  // Re-pinned 2026-12-20: usability round one (N-003): the plain names now label the doors under the search field.
  test('the doors label saved meal surfaces plainly', () => {
    expect(SCREEN_SOURCE).toMatch(/label: 'Recipes'/);
    expect(SCREEN_SOURCE).toMatch(/label: 'Saved meals'/);
    expect(SCREEN_SOURCE).not.toMatch(/label: 'My recipes'/);
    expect(SCREEN_SOURCE).not.toMatch(/label: 'My meals'/);
  });

  test('suggested empty copy uses meal wording, not internal slot jargon', () => {
    expect(SCREEN_SOURCE).toContain('No suggestions ready for this meal');
    expect(SCREEN_SOURCE).not.toContain('No suggestions ready for this slot');
  });

  // RE-POINTED (LOC-865): the fallback is the shared outlined secondary Button (never a text link,
  // never a hand-styled box); the old pin on the local footerBtn style objects described the
  // look this piece retires.
  test('custom-food fallback is the shared outlined secondary button, not an orange text link', () => {
    expect(SCREEN_SOURCE).toMatch(/title="Add custom food"[\s\S]{0,120}variant="secondary"[\s\S]{0,80}style=\{styles\.footer\}/);
    expect(SCREEN_SOURCE).not.toMatch(/footerBtn/);
  });

  // LOC-865 (F-270): Quick add calories is a visible door by name, under the search box, on every
  // tab, in place of a row hidden under "More". Its sheet (QuickAddSheet) is the same one.
  test('Quick add calories is a door by name under the search box, not a row under More', () => {
    // Re-pinned 2026-12-20 (design round 4, Z-005): the door is a row under the search field.
    // Re-pinned 2026-12-20: usability round one (N-003): it is the first of three equal doors ("Quick add", spoken
    // "Quick add calories"); openDoor('quick') opens the same QuickAddSheet through openQuickAdd.
    expect(SCREEN_SOURCE).toMatch(/\{ key: 'quick', label: 'Quick add', spoken: 'Quick add calories' \}/);
    expect(SCREEN_SOURCE).toMatch(/if \(key === 'quick'\) \{ openQuickAdd\(\); return; \}/);
    const door = SCREEN_SOURCE.indexOf('food-search-door-');
    expect(SCREEN_SOURCE.indexOf('<SearchBar')).toBeLessThan(door);
    expect(SCREEN_SOURCE).toMatch(/<QuickAddSheet/);
  });
});

describe('FoodSearchScreen confirmLog (A2)', () => {
  test('a successful "Add to diary" shows a success + Undo toast, matching DiaryScreen.onLogUsual', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03', scannedFood: SCANNED_FOOD } };
    await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush(); // the scannedFood effect opens the picker

    expect(mockSheetProps).toBeTruthy();
    expect(mockSheetProps.food).toEqual(SCANNED_FOOD);

    await act(async () => {
      await mockSheetProps.onSave({ quantityG: 150, mealSlot: 'snack', entryDate: '2026-07-03' });
    });

    expect(logFoodEntry).toHaveBeenCalledWith('u1', expect.objectContaining({
      entryDate: '2026-07-03',
      mealSlot: 'snack',
      foodRef: 'off:chicken',
      quantityG: 150,
    }));
    // Re-pinned 2026-10-16: the sheet add names the meal, as the plate does.
    expect(mockToastShow).toHaveBeenCalledWith('Chicken breast added to Snacks.', expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo', onPress: expect.any(Function) }),
    }));
    expect(nav.goBack).toHaveBeenCalledTimes(1);

    // The Undo action deletes exactly the entry just created.
    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });
    expect(deleteFoodEntry).toHaveBeenCalledWith('entry-1', 'u1');
  });
});

describe('FoodSearchScreen confirmQuickAdd (A2)', () => {
  test('a successful quick add shows a success + Undo toast', async () => {
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();

    expect(mockQuickAddProps).toBeTruthy();
    await act(async () => {
      await mockQuickAddProps.onSave({ kcal: 300, protein: 20, carbs: 30, fat: 10, mealSlot: 'snack' });
    });

    expect(logFoodEntry).toHaveBeenCalledWith('u1', expect.objectContaining({
      foodRef: 'quick:adhoc',
      quantityG: 0,
      kcal: 300,
    }));
    expect(mockToastShow).toHaveBeenCalledWith('Added to Snacks.', expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo', onPress: expect.any(Function) }),
    }));

    const [, opts] = mockToastShow.mock.calls[0];
    await act(async () => { await opts.action.onPress(); });
    expect(deleteFoodEntry).toHaveBeenCalledWith('entry-1', 'u1');
  });
});

describe('FoodSearchScreen Suggested tab (dietary-needs build 2026-07-09)', () => {
  test('passes the user\'s avoid-list foods and allergen tags through to getCuratedCandidates', async () => {
    const dietaryStore = {
      user: { id: 'u1' },
      userProfile: {
        dietPreference: 'vegan',
        mealPlanExcludeFoods: ['peanut_butter'],
        mealPlanExcludeTags: ['peanuts'],
      },
      accessibility: { energyUnit: 'kcal' },
    };
    useAppStore.mockImplementation((selector) => selector(dietaryStore));
    getNutritionTargets.mockResolvedValue({ targetKcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 });

    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03', initialTab: 'suggested' } };
    await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();

    expect(getCuratedCandidates).toHaveBeenCalledWith(expect.objectContaining({
      diet: 'vegan',
      slot: 'snack',
      excludeFoodKeys: ['peanut_butter'],
      excludeTags: ['peanuts'],
    }));
  });
});

describe('FoodSearchScreen live search race guard', () => {
  test('a slower older search response cannot overwrite the latest query results', async () => {
    jest.useFakeTimers();
    const older = deferred();
    const newer = deferred();
    searchFoods.mockImplementation((_userId, q) => {
      if (q === 'ri') return older.promise;
      if (q === 'ric') return newer.promise;
      return Promise.resolve([]);
    });

    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    let tree;
    await act(async () => { tree = create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();

    const input = tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
    act(() => { input.props.onChangeText('ri'); });
    act(() => { jest.advanceTimersByTime(250); });
    await flush();
    expect(searchFoods).toHaveBeenCalledWith('u1', 'ri', ONLINE_SEARCH);

    act(() => { input.props.onChangeText('ric'); });
    act(() => { jest.advanceTimersByTime(250); });
    await flush();
    expect(searchFoods).toHaveBeenCalledWith('u1', 'ric', ONLINE_SEARCH);

    await act(async () => {
      newer.resolve([{ food_ref: 'local:rice', name: 'Rice cakes', kcal_100g: 380 }]);
      await Promise.resolve();
    });
    expect(treeHasText(tree, 'Rice cakes')).toBe(true);

    await act(async () => {
      older.resolve([{ food_ref: 'local:risotto', name: 'Old risotto result', kcal_100g: 220 }]);
      await Promise.resolve();
    });

    expect(treeHasText(tree, 'Rice cakes')).toBe(true);
    expect(treeHasText(tree, 'Old risotto result')).toBe(false);

    jest.useRealTimers();
  });
});

// LOC-1024 (LOC-855 piece 20b, p10; register F-260): the allergens set under Dietary needs now hide
// a typed search's matching foods (with a way to show them) and ask before one is logged. Each fails
// on the screen before this change, which listed every food and logged without a word.
describe('FoodSearchScreen allergen filter (F-260)', () => {
  const withAllergens = (tags) => { store.userProfile = { mealPlanExcludeTags: tags }; };
  afterEach(() => { store.userProfile = {}; });

  async function typeSearch(results) {
    jest.useFakeTimers();
    searchFoods.mockImplementation(() => Promise.resolve(results));
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    let tree;
    await act(async () => { tree = create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();
    const input = tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
    act(() => { input.props.onChangeText('ch'); });
    act(() => { jest.advanceTimersByTime(250); });
    await flush();
    return tree;
  }
  const FOODS = [
    { food_ref: 'local:cheddar', name: 'Mature Cheddar Cheese', kcal_100g: 410 },
    { food_ref: 'local:chicken', name: 'Chicken breast', kcal_100g: 165 },
  ];

  test('a typed search hides the foods whose name matches an allergen the person set, and says how many', async () => {
    withAllergens(['milk']);
    const tree = await typeSearch(FOODS);
    expect(treeHasText(tree, 'Chicken breast')).toBe(true);
    expect(treeHasText(tree, 'Mature Cheddar Cheese')).toBe(false);
    expect(treeHasText(tree, '1 food is hidden because the name matches an allergen you set.')).toBe(true);
  });

  test('"Show them" brings the hidden foods back', async () => {
    withAllergens(['milk']);
    const tree = await typeSearch(FOODS);
    const show = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Show the foods that match an allergen you set' && typeof n.props.onPress === 'function')[0];
    await act(async () => { show.props.onPress(); });
    expect(treeHasText(tree, 'Mature Cheddar Cheese')).toBe(true);
    expect(treeHasText(tree, '1 food matches an allergen you set. They are shown, each with a note.')).toBe(true);
  });

  test('with no allergen set nothing is hidden', async () => {
    withAllergens([]);
    const tree = await typeSearch(FOODS);
    expect(treeHasText(tree, 'Mature Cheddar Cheese')).toBe(true);
    expect(treeHasText(tree, 'hidden because')).toBe(false);
  });

  test('logging a food whose name matches an allergen asks first; "Do not add" logs nothing, "Add anyway" logs it', async () => {
    withAllergens(['milk']);
    const nav = makeNav();
    const food = { food_ref: 'off:choc', name: 'Milk chocolate bar', source: 'off', kcal_100g: 530, protein_100g: 7, carbs_100g: 57, fat_100g: 30 };
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03', scannedFood: food } };
    await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();
    let done;
    await act(async () => { done = mockSheetProps.onSave({ quantityG: 40, mealSlot: 'snack', entryDate: '2026-07-03' }); await Promise.resolve(); });
    expect(appAlert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = appAlert.mock.calls[0];
    expect(title).toBe('Check the label first');
    expect(message).toContain('may contain milk');
    expect(message).toContain('based on the food\'s name');
    expect(logFoodEntry).not.toHaveBeenCalled();
    await act(async () => { buttons.find((b) => b.text === 'Do not add').onPress(); await done; });
    expect(logFoodEntry).not.toHaveBeenCalled();

    appAlert.mockClear();
    await act(async () => { done = mockSheetProps.onSave({ quantityG: 40, mealSlot: 'snack', entryDate: '2026-07-03' }); await Promise.resolve(); });
    await act(async () => { appAlert.mock.calls[0][2].find((b) => b.text === 'Add anyway').onPress(); await done; });
    expect(logFoodEntry).toHaveBeenCalledWith('u1', expect.objectContaining({ foodRef: 'off:choc', quantityG: 40 }));
  });

  test('a food that does not match logs with no question', async () => {
    withAllergens(['milk']);
    const nav = makeNav();
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03', scannedFood: SCANNED_FOOD } };
    await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
    await flush();
    await act(async () => { await mockSheetProps.onSave({ quantityG: 150, mealSlot: 'snack', entryDate: '2026-07-03' }); });
    expect(appAlert).not.toHaveBeenCalled();
    expect(logFoodEntry).toHaveBeenCalled();
  });
});
