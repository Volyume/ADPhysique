/**
 * MealPlanScreen — the meal-swap sheet (rethink §3.3, founder directive: a
 * generous, scrollable list of genuinely different alternatives, not a single
 * "next" suggestion). Two contract points:
 *   - opening the swap sheet surfaces MORE than 4 alternatives when the engine
 *     returns them (the deepened pool, not a pair of near-clones), and
 *   - tapping an alternative applies that exact meal to the slot.
 * The engine is mocked at the service boundary (the screen never computes
 * nutrition); reduce-motion makes the BottomSheet mount synchronously.
 */
import { create, act } from 'react-test-renderer';
import { Share } from 'react-native';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/BackHeader', () => () => null);
// Batch 2 wave B (B-2 Button adoption): swap/repeat/shopping-list/share are now
// <Button> instead of raw TouchableOpacity, so the old `() => null` mock made
// them invisible to the buttons(tree) helper below. Render a real TouchableOpacity
// preserving accessibilityRole/onPress/accessibilityLabel so existing assertions
// (which search the tree, not a captured-props reference) still find them.
jest.mock('../../components/Button', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  const Button = ({ title, onPress, disabled, accessibilityLabel }) => (
    React.createElement(
      TouchableOpacity,
      { accessibilityRole: 'button', onPress, disabled, accessibilityLabel: accessibilityLabel || title },
      React.createElement(Text, null, title),
    )
  );
  // LOC-865 piece 8: the screen reads the kit's named buttons (PrimaryButton, SecondaryButton,
  // TextAction), each the same button with its `label` as the title.
  const named = (props) => React.createElement(Button, { ...props, title: props.label });
  Button.PrimaryButton = named;
  Button.SecondaryButton = named;
  Button.TextAction = named;
  return Button;
});
// A shared spy (D230 lane 2C) so the failure sentences below can be asserted;
// every earlier suite here ignores the toast, so nothing else changes.
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({
  useToast: () => ({ show: mockToastShow }),
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/food/mealPlanService', () => ({
  loadActiveMealPlan: jest.fn(),
  // Campaign 1 P0-3: the staleness detector; [] = no conflicts, so the
  // pre-existing tests render without the notice. Its own behaviour is
  // pinned against the REAL module in campaign1.integrity.test.js.
  planConflictsWithExclusions: jest.fn(() => []),
  generateAndSaveDayPlan: jest.fn(),
  generateAndSaveMealPlan: jest.fn(),
  regenerateActiveMealPlan: jest.fn(),
  applyPlanDayToDiary: jest.fn(),
  applyPlanWeekToDiary: jest.fn(),
  answerTrainingTodayOnActivePlan: jest.fn(),
  repeatPlanDayOnActivePlan: jest.fn(),
  swapMealInPlan: jest.fn(),
  swapFoodInMeal: jest.fn(),
  findRoleAlternatives: jest.fn(() => []),
}));
jest.mock('../../lib/food/db', () => ({
  updateMealPlan: jest.fn(),
  getFoodEntriesForDay: jest.fn(async () => []),
  clearPlannedDay: jest.fn(),
}));
// The one shared bank reader. Null (the default) is "no bank": every other suite here draws the stored day.
jest.mock('../../lib/food/remainingToday', () => ({ readDayBankContext: jest.fn(async () => null) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
// Campaign item 4's one-time dietary-chip hint (DIETARY_CHIP_HINT_KEY) reads
// and writes AsyncStorage directly, same mock idiom as
// FoodSearchScreen.holdHint.test.js. mockGetItem's return value is
// reconfigured per test to prove the once-ever seen-flag contract.
const mockGetItem = jest.fn(() => Promise.resolve(null));
const mockSetItem = jest.fn(() => Promise.resolve());
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (...a) => mockGetItem(...a),
  setItem: (...a) => mockSetItem(...a),
}));

import useAppStore from '../../store/useAppStore';
import { loadActiveMealPlan, swapMealInPlan, repeatPlanDayOnActivePlan } from '../../lib/food/mealPlanService';
import { updateMealPlan } from '../../lib/food/db';
import { appAlert } from '../../components/AppAlert';
import * as haptics from '../../lib/haptics';
import MealPlanScreen from '../MealPlanScreen';
import DietaryPreferencesEditor from '../../components/food/DietaryPreferencesEditor';

// parentNavigate stands in for the tab navigator's own `navigate`, reached
// via navigation.getParent() the way navigateCrossTab always does (see
// src/navigation/navigateCrossTab.js). Needed for the Dietary needs row
// below, which jumps from this screen's DiaryStack into ProfileTab.
const parentNavigate = jest.fn();
const nav = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  getParent: jest.fn(() => ({ navigate: parentNavigate })),
};

// A minimal plan: one day with a single dinner slot the swap acts on.
function makePlan() {
  return {
    prefs: {},
    schedule: ['training'],
    targetSnapshot: { targetKcal: 2400 },
    days: [{
      variant: 'training',
      withinTolerance: true,
      totals: { kcal: 600, protein: 40, carbs: 50, fat: 20 },
      slots: [{
        slot: 'meal_1',
        name: 'Chicken and rice',
        totals: { kcal: 600, protein: 40, carbs: 50, fat: 20 },
        items: [],
        components: [{ food: 'chicken_breast', g: 150 }],
      }],
    }],
  };
}

// A diverse alternatives pool: more than 4 so the "generous list" is real.
function makeMeal(id) {
  return {
    mealId: id,
    name: `Alt ${id}`,
    source: 'curated',
    components: [],
    items: [],
    totals: { kcal: 590 + id, protein: 39 + id, carbs: 50, fat: 19 },
  };
}

const swapResult = {
  replacement: {
    mealId: 'rep',
    name: 'Closest plate',
    source: 'curated',
    components: [],
    items: [],
    totals: { kcal: 605, protein: 41, carbs: 51, fat: 20 },
  },
  alternatives: [1, 2, 3, 4, 5, 6, 7].map(makeMeal), // 7 alternatives (> 4)
};

const store = {
  user: { id: 'u1' },
  userProfile: {},
  accessibility: { reduceMotion: true },
  addMealPlanExcludedFood: jest.fn(),
  setMealPlanPrefs: jest.fn(),
};

function buttons(tree) {
  return tree.root.findAll((n) => n.props.accessibilityRole === 'button'
    && typeof n.props.onPress === 'function');
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.mockImplementation((selector) => selector(store));
  swapMealInPlan.mockReturnValue(swapResult);
  updateMealPlan.mockResolvedValue(undefined);
});

// Mount the screen and await the loader effect so the plan is on screen.
async function mountLoaded() {
  const { loadActiveMealPlan } = require('../../lib/food/mealPlanService');
  loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: makePlan() });
  let tree;
  await act(async () => {
    tree = create(<MealPlanScreen navigation={nav} />);
  });
  return tree;
}

// Mount the "no plan yet" state (Meal builder before anything is generated):
// this is where the founder asked for the Dietary needs row to live, so
// meal preferences (including diet) can be set before meals are built.
async function mountEmpty(userProfile) {
  const { loadActiveMealPlan } = require('../../lib/food/mealPlanService');
  loadActiveMealPlan.mockResolvedValue(null);
  useAppStore.mockImplementation((selector) => selector({ ...store, userProfile: userProfile || {} }));
  let tree;
  await act(async () => {
    tree = create(<MealPlanScreen navigation={nav} />);
  });
  return tree;
}

describe('MealPlanScreen meal-swap sheet', () => {
  // EP-20/UI-10 (Codex end-user-polish audit): loadActiveMealPlan reads the
  // LOCAL active plan (src/lib/food/mealPlanService.js -> getActiveMealPlan,
  // SQLite), never a network call, so a failure here must never claim a
  // connection problem.
  test('shows a retryable load error instead of the empty builder state', async () => {
    loadActiveMealPlan.mockRejectedValueOnce(new Error('db failed'));
    let tree;
    await act(async () => {
      tree = create(<MealPlanScreen navigation={nav} />);
    });
    const text = JSON.stringify(tree.toJSON());
    // RE-POINTED (D230 R15, food level-up 2026-10-16): full-sentence copy,
    // same truth: a local failure, said as one, with a way to try again.
    expect(text).toContain('Could not load the meal builder');
    expect(text).toContain('Your saved meal plan and your diary are safe on this phone.');
    expect(text).not.toContain('Check your connection');
    expect(text).not.toContain('Build a day or week to your targets');
  });

  test('opens a sheet listing the replacement plus more than 4 alternatives', async () => {
    const tree = await mountLoaded();

    // Tap the slot's "Swap" button to open the sheet.
    const swapBtn = buttons(tree).find((b) => /for something else$/
      .test(String(b.props.accessibilityLabel || '')));
    expect(swapBtn).toBeTruthy();
    act(() => swapBtn.props.onPress());

    // Count the distinct meal-option rows in the sheet (replacement +
    // alternatives), deduped by label since react-test-renderer surfaces both
    // the composite and host node for one TouchableOpacity.
    const optionLabels = new Set(buttons(tree)
      .map((b) => String(b.props.accessibilityLabel || ''))
      .filter((l) => /\d+ calories, \d+ grams protein/.test(l)));
    // 1 replacement + 7 alternatives = 8, comfortably more than 4.
    expect(optionLabels.size).toBeGreaterThan(4);
    expect(optionLabels.size).toBe(8);
  });

  test('tapping an alternative applies that exact meal to the slot', async () => {
    const tree = await mountLoaded();

    const swapBtn = buttons(tree).find((b) => /for something else$/
      .test(String(b.props.accessibilityLabel || '')));
    act(() => swapBtn.props.onPress());

    // Pick a specific alternative (Alt 3) and apply it.
    const altRow = buttons(tree).find((b) => String(b.props.accessibilityLabel || '')
      .startsWith('Alt 3,'));
    expect(altRow).toBeTruthy();

    await act(async () => { await altRow.props.onPress(); });

    expect(updateMealPlan).toHaveBeenCalledTimes(1);
    const savedPlan = updateMealPlan.mock.calls[0][2];
    const savedSlot = savedPlan.days[0].slots[0];
    expect(savedSlot.name).toBe('Alt 3');
    expect(savedSlot.slot).toBe('meal_1');
  });
});

// A minimal two-day WEEK plan: distinct meals per day so a copy is provable.
function makeWeekPlan() {
  const mkDay = (variant, mealName) => ({
    variant,
    withinTolerance: true,
    totals: { kcal: 600, protein: 40, carbs: 50, fat: 20 },
    slots: [{
      slot: 'meal_1',
      name: mealName,
      totals: { kcal: 600, protein: 40, carbs: 50, fat: 20 },
      items: [],
      components: [{ food: 'chicken_breast', g: 150 }],
    }],
  });
  return {
    kind: 'week',
    prefs: {},
    schedule: ['training', 'rest'],
    targetSnapshot: { targetKcal: 2400 },
    days: [mkDay('training', 'Training day meal'), mkDay('rest', 'Rest day meal')],
  };
}

describe('MealPlanScreen — repeat this day (audit §15 item 6)', () => {
  test('the quick action is offered on a week plan, and the copy only runs after the confirm alert, with the right day indices', async () => {
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: makeWeekPlan() });
    repeatPlanDayOnActivePlan.mockResolvedValue({
      plan: { ...makeWeekPlan(), lastEditType: 'day_repeat' },
      changed: true,
    });

    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });

    const repeatBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Repeat this day onto another day');
    expect(repeatBtn).toBeTruthy();
    act(() => repeatBtn.props.onPress());

    // The picker offers the OTHER day only (day 1 is in view by default).
    // react-test-renderer surfaces both the composite and host node for one
    // TouchableOpacity, so dedupe by label as the swap-sheet test above does.
    const targetLabels = new Set(buttons(tree)
      .map((b) => String(b.props.accessibilityLabel || ''))
      .filter((l) => /^Copy meals onto /.test(l)));
    expect(targetLabels.size).toBe(1);
    const targetBtn = buttons(tree).find((b) => b.props.accessibilityLabel === [...targetLabels][0]);
    act(() => targetBtn.props.onPress());

    // Picking a target opens the confirm alert; the service is NOT called yet.
    expect(appAlert).toHaveBeenCalledTimes(1);
    expect(repeatPlanDayOnActivePlan).not.toHaveBeenCalled();
    const [title, message, alertButtons] = appAlert.mock.calls[0];
    expect(title).toBe('Repeat this day?');
    expect(message).toMatch(/replaced/i);
    const confirm = alertButtons.find((b) => b.text === 'Repeat');
    expect(confirm).toBeTruthy();

    // Confirming fires the real write with the source day (0) and chosen target (1).
    await act(async () => { await confirm.onPress(); });
    expect(repeatPlanDayOnActivePlan).toHaveBeenCalledTimes(1);
    expect(repeatPlanDayOnActivePlan).toHaveBeenCalledWith('u1', { fromIndex: 0, toIndex: 1 });
  });

  test('a single-day plan never offers the repeat action (nowhere else to copy to)', async () => {
    const tree = await mountLoaded(); // single-day plan from makePlan()
    const repeatBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Repeat this day onto another day');
    expect(repeatBtn).toBeUndefined();
  });
});

describe('MealPlanScreen — shopping-list share (audit §15 item 6)', () => {
  test('sharing the built list sends plain text using the same names and grams the sheet shows', async () => {
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    const tree = await mountLoaded();

    const groceryBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Shopping list');
    expect(groceryBtn).toBeTruthy();
    act(() => groceryBtn.props.onPress());

    const shareBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Share shopping list');
    expect(shareBtn).toBeTruthy();
    await act(async () => { await shareBtn.props.onPress(); });

    expect(Share.share).toHaveBeenCalledTimes(1);
    const { message } = Share.share.mock.calls[0][0];
    expect(message).toContain('Shopping list, 1 day');
    expect(message).toContain('Proteins');
    // Founder ruling 2026-10-19: shop weight first, cooked weight beside it.
    expect(message).toContain('Chicken breast fillet, 200 g raw (150 g cooked)');
    Share.share.mockRestore();
  });
});

describe('MealPlanScreen — grocery list check-off (D138)', () => {
  test('ticking an item persists per plan id, in AsyncStorage only, and survives reopening the sheet', async () => {
    mockGetItem.mockImplementation(() => Promise.resolve(null));
    const tree = await mountLoaded(); // record.id = 'rec1' (see makePlan/mountLoaded above)

    const groceryBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Shopping list');
    act(() => groceryBtn.props.onPress());
    await act(async () => { await Promise.resolve(); });

    const checkboxes = () => tree.root.findAll((n) => n.props.accessibilityRole === 'checkbox');
    expect(checkboxes().length).toBeGreaterThan(0);
    expect(checkboxes()[0].props.accessibilityState.checked).toBe(false);

    act(() => { checkboxes()[0].props.onPress(); });

    // Persisted per PLAN id, not globally.
    const ticksCall = mockSetItem.mock.calls.find(([key]) => key === '@volyume_grocery_ticks_rec1');
    expect(ticksCall).toBeTruthy();
    const savedRaw = ticksCall[1];
    expect(Object.keys(JSON.parse(savedRaw))).toHaveLength(1);

    // The row itself now renders ticked, without closing the sheet.
    expect(checkboxes()[0].props.accessibilityState.checked).toBe(true);

    // Close and reopen the sheet: the tick reloads from AsyncStorage, not
    // component state (which the sheet visibility already tore down).
    mockGetItem.mockImplementation((key) => (
      key === '@volyume_grocery_ticks_rec1' ? Promise.resolve(savedRaw) : Promise.resolve(null)
    ));
    act(() => { groceryBtn.props.onPress(); });
    await act(async () => { await Promise.resolve(); });

    expect(checkboxes()[0].props.accessibilityState.checked).toBe(true);
  });

  test('a freshly regenerated plan (new record id) opens its shopping list with no ticks', async () => {
    // The regenerate/generate flow always writes a NEW plan row (a fresh id
    // via saveActiveMealPlan), so a previous plan's AsyncStorage key is
    // simply never read for the new one -- this pins that natural behaviour
    // rather than any explicit "clear on regenerate" step.
    mockGetItem.mockImplementation((key) => (
      key === '@volyume_grocery_ticks_rec1' ? Promise.resolve('{"Proteins::Chicken breast fillet (cooked)":true}') : Promise.resolve(null)
    ));
    const { loadActiveMealPlan } = require('../../lib/food/mealPlanService');
    loadActiveMealPlan.mockResolvedValue({ id: 'rec2', plan: makePlan() });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });

    const groceryBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Shopping list');
    act(() => groceryBtn.props.onPress());
    await act(async () => { await Promise.resolve(); });

    const checkboxes = tree.root.findAll((n) => n.props.accessibilityRole === 'checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
    expect(checkboxes.every((c) => c.props.accessibilityState.checked === false)).toBe(true);
  });
});

describe('MealPlanScreen review-before-add flow', () => {
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');

  test('puts the add-to-diary action after the meal list and day totals', () => {
    // LOC-865 piece 8 (F-129, F-276): re-pinned to the approved layout. The header
    // says "Meal builder" once, so the body no longer opens on a second "Meal builder"
    // title (the old emptyTitle); the plan card and its buttons are the shared kit
    // parts (Card, PrimaryButton, SecondaryButton, TextAction). Every pinned sentence,
    // the order of the sections and the one main action are unchanged.
    expect(source).not.toContain('styles.emptyTitle');
    // RE-PINNED 2026-12-20 (design round 5, Z-007): the screen has one name in every state, "Meal builder", as its door in the diary says.
    expect(source).toContain('<BackHeader title="Meal builder"');
    expect(source).toContain('Build meals from your targets, review them, then add the ones you want to your diary.');
    expect(source).toContain('label="Build today"');
    expect(source).toContain('label="Build week"');
    expect(source).not.toContain('<Text style={styles.emptyTitle}>Create meals</Text>');
    expect(source).not.toContain('title="Plan this day"');
    expect(source).not.toContain('title="Plan the week"');
    expect(source).toContain('Nothing counts until you mark it eaten');
    expect(source.indexOf('{/* Day totals')).toBeLessThan(source.indexOf('F-276: ONE main action'));
    expect(source.indexOf('Meal preferences')).toBeLessThan(source.indexOf('Review meals'));
    expect(source.indexOf('Meal preferences')).toBeLessThan(source.indexOf('F-276: ONE main action'));
    expect(source).toContain('const [prefsOpen, setPrefsOpen] = useState(false);');
    expect(source).toContain('Changes update the meals around the same targets.');
    expect(source).toContain('easy to repeat');
    expect(source).not.toContain('repeat-friendly');
    expect(source).toContain('Repeat is easiest to prep. Mixed keeps some meals familiar. Varied changes more across the week.');
    // Founder order 2026-07-13: the "Around training" (Off / Pre + post)
    // control is REMOVED from the Meal Builder. It never added the meals it
    // promised (day plans always assemble as rest-day variants and "Repeat"
    // weeks collapse to one rest day, so the toggle read as broken on
    // device). Pinned OUT so it cannot quietly return without a decision.
    expect(source).not.toContain('Switch this on if you want separate meals before and after training.');
    expect(source).not.toContain("label: 'Pre + post'");
    // The preference options are the shared Chip as a radio (its own checked state);
    // the page's bottom padding comes from the shared Page, so the screen no longer
    // computes its own from the safe-area insets.
    expect(source).toContain('accessibilityRole="radio"');
    expect(source).not.toContain('useSafeAreaInsets');
    expect(source).toContain("edges={['top', 'bottom']}");
    expect(source).toContain('const hasSwappableFoods = (day?.slots || []).some');
    expect(source).toContain('Hold a swappable food, or open its swap list, and choose "Don\\\'t suggest again" to leave it out of future plans.');
    expect(source).toContain('Review the meals and add the plan when it looks right.');
    expect(source).toContain("const todayWord = planStartDate === todayLocalKey() ? 'today' : planStartLabel;");
    expect(source).toContain('`Ready to add ${todayWord}`');
    // Item 24 / F4 (2026-10-20): the card names the diary day it writes to and
    // says what the button really does; the Build week card no longer claims
    // to leave logged food alone, because it writes nothing to the diary.
    expect(source).toContain('Adds the meals that are still empty on ${todayWord}. Food you have logged stays, and planned meals already there are replaced.');
    expect(source).toContain('Adds the week from the date shown, into meals that are still empty. Food you have logged stays, and you can choose to replace planned meals.');
    expect(source).not.toContain('Adds these meals to today');
    expect(source).toContain('Build seven dated days and a shopping list. Nothing is added to your diary until you tap Add this week.');
    expect(source).not.toContain('Build seven dated days and a shopping list. Existing logged food is left alone.');
    expect(source).toContain('accessibilityLabel="Refresh meals"');
    expect(source).toContain("isDayPlan ? 'Create week' : 'Create day'");
    // F-276: Swap and Keep are the shared outlined button; the footer keeps ONE main button.
    // RE-PINNED 2026-12-20 (third-round X-021): Swap and Keep are quiet tertiary small buttons in the meal header.
    // RE-PINNED 2026-12-20 (design round 5, meal plan review): Swap and Keep are two equal-width small secondary outline buttons.
    expect(source).toMatch(/title="Swap"[\s\S]{0,240}variant="secondary"/);
    // Re-pinned 2026-12-20: usability round one (F2-7): the day and week primaries are one pinned footer Button.
    expect((source.match(/<PrimaryButton label="Add this (day|week)"/g) || []).length).toBe(0);
    expect(source).toMatch(/onPress=\{isDayPlan \? handleLogDay : handleLogWeek\}/);
  });

  // RE-ANCHORED (route; founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit):
  // it is pushed over the meal builder, so Back returns there by itself and no return params are passed.
  test('nutrition-target redirect returns to Meal Plan on Back', () => {
    expect(source).toContain("navigation.navigate('NutritionTargets', { source: 'meal_plan_no_target' })");
    expect(source).not.toContain("returnToScreen: 'MealPlan'");
  });
});

// Founder ask (recorded 2026-07-09; superseded 2026-07-10 by the inline-editor
// fix below): a "Dietary needs" entry point inside the Meal Builder's
// preferences area, reading the same profile fields SettingsDietaryScreen
// reads/writes (single source of truth, no second store) with a live
// summary. The row used to navigate to Settings; the founder reported that
// as a stranding defect (tapping it left no way back), so it now opens the
// SAME DietaryPreferencesEditor component inline, in a sheet on this
// screen, instead of leaving it.
describe('MealPlanScreen — Dietary needs row (founder ask 2026-07-09, inline fix 2026-07-10)', () => {
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');

  test('summarises the diet choice and combined exclusion count, the same fields SettingsDietaryScreen writes', async () => {
    const tree = await mountEmpty({
      dietPreference: 'vegetarian',
      mealPlanExcludeTags: ['gluten'],
      mealPlanExcludeFoods: ['peanut_butter'],
    });
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Dietary needs');
    expect(text).toContain('Vegetarian · 2 foods excluded');
  });

  test('reads "Not set" when no diet is chosen and nothing is excluded (omnivore default)', async () => {
    const tree = await mountEmpty({ dietPreference: 'omnivore' });
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Not set');
  });

  test('reads "Not set" for a brand-new profile with no dietary fields at all', async () => {
    const tree = await mountEmpty({});
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Not set');
  });

  test('a diet choice with no exclusions omits the exclusion clause entirely', async () => {
    const tree = await mountEmpty({ dietPreference: 'vegan' });
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Vegan');
    expect(text).not.toContain('excluded');
  });

  test('tapping the row opens the inline dietary sheet on THIS screen, never navigates away (the founder-reported stranding defect is gone)', async () => {
    const tree = await mountEmpty({ dietPreference: 'vegetarian', mealPlanExcludeTags: [], mealPlanExcludeFoods: [] });

    const row = buttons(tree).find((b) => b.props.accessibilityLabel === 'Dietary needs');
    expect(row).toBeTruthy();
    await act(async () => { row.props.onPress(); });

    // No cross-tab jump: nothing to strand the user away from any more.
    expect(parentNavigate).not.toHaveBeenCalled();

    // The sheet now renders DietaryPreferencesEditor inline, on this screen,
    // by component identity (not by guessing at its rendered copy).
    expect(tree.root.findAllByType(DietaryPreferencesEditor).length).toBe(1);
  });

  // Founder device bug: the sheet had no visible completion control, only a
  // guessable back gesture / backdrop tap. "Done" (not "Save") because every
  // choice inside DietaryPreferencesEditor writes straight to the profile
  // store the moment it is made -- there is no staged/local draft to commit.
  test('the sheet offers a "Done" control that closes it, since every choice inside applies immediately (no staged draft to save)', async () => {
    const tree = await mountEmpty({ dietPreference: 'vegetarian', mealPlanExcludeTags: [], mealPlanExcludeFoods: [] });

    const row = buttons(tree).find((b) => b.props.accessibilityLabel === 'Dietary needs');
    await act(async () => { row.props.onPress(); });
    expect(tree.root.findAllByType(DietaryPreferencesEditor).length).toBe(1);

    const doneBtn = buttons(tree).find((b) => b.props.accessibilityLabel === 'Done, close dietary needs');
    expect(doneBtn).toBeTruthy();
    await act(async () => { doneBtn.props.onPress(); });

    // The sheet (and the editor it renders) is gone once Done is pressed.
    expect(tree.root.findAllByType(DietaryPreferencesEditor).length).toBe(0);
  });

  test('SettingsDietary still resolves to SettingsDietaryScreen for Settings own entry point, and BOTH screens render the SAME DietaryPreferencesEditor (single source of truth, no fork)', () => {
    const rootNavSource = require('fs').readFileSync(
      require('path').join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8',
    );
    // Settings' own row (SettingsScreen.js) navigates straight to
    // 'SettingsDietary'; RootNavigator registers exactly one screen under
    // that name, backed by SettingsDietaryScreen. That path is untouched by
    // the inline-editor fix -- only the meal builder's own link-out is gone.
    expect(rootNavSource).toMatch(
      /<Stack\.Screen name="SettingsDietary" component=\{SettingsDietaryScreen\}/,
    );
    // Extraction-and-reuse, not duplication: both files import the exact
    // same component from the exact same path and render it, so a change to
    // the selection UI can only ever happen in one place.
    const settingsScreenSource = require('fs').readFileSync(
      require('path').join(__dirname, '..', 'SettingsDietaryScreen.js'), 'utf8',
    );
    expect(source).toContain("import DietaryPreferencesEditor from '../components/food/DietaryPreferencesEditor';");
    expect(settingsScreenSource).toContain("import DietaryPreferencesEditor from '../components/food/DietaryPreferencesEditor';");
    expect(source).toContain('<DietaryPreferencesEditor />');
    expect(settingsScreenSource).toContain('<DietaryPreferencesEditor sectioned />');
    // No more cross-tab jump to Settings from the meal builder for this.
    expect(source).not.toContain("navigateCrossTab(navigation, 'ProfileTab', 'SettingsDietary')");
  });

  test('guard: the row sits inside the preferences area, ahead of the meals-per-day dial, in both the empty-builder and built-plan panels', () => {
    // Anchored inside MealPreferencesControls (the one component rendered in
    // both the pre-generation empty state and the built-plan collapsible
    // panel), so the row appears wherever meal preferences render, not just
    // one of the two.
    const controlsBody = source.slice(
      source.indexOf('function MealPreferencesControls'),
      source.indexOf('export default function MealPlanScreen'),
    );
    expect(controlsBody).toContain('label="Dietary needs"');
    expect(controlsBody.indexOf('label="Dietary needs"')).toBeLessThan(controlsBody.indexOf('label="Meal plan meals per day"'));
    expect(controlsBody).toContain('sub={dietSummary}');
    expect(controlsBody).toContain('onPress={onOpenDietary}');
    // LOC-865 piece 8: the controls are built ONCE (one element, wired to the live
    // summary and the same handler) and placed in both panels, the empty builder's
    // and the built plan's collapsible one: still no two divergent copies.
    expect((source.match(/\{preferencesControls\}/g) || []).length).toBe(2);
    const callSites = source.match(/<MealPreferencesControls[^/]*\/>/g) || [];
    expect(callSites.length).toBe(1);
    callSites.forEach((call) => {
      expect(call).toContain('dietSummary={dietSummary}');
      expect(call).toContain('onOpenDietary={handleOpenDietary}');
    });
  });
});

// Campaign 24 Wave B finding (docs/whole-app-coherence-campaign-24-2026-08-17/
// WAVE-B-FINDINGS.md, MealPlanScreen.js section): this row used to share the
// bare "Meals per day" label with NutritionTargetsScreen's "Diary meals per
// day" row while writing a completely different key with a different effect
// (mealPlanMealsPerDay only sizes this auto-generated meal plan; it never
// touches the diary's meal-slot count, @volyume_meals_per_day). Campaign 3
// disambiguated the Nutrition Targets side only; this pins the completed,
// two-sided fix so the two screens cannot drift back into sharing a label.
describe('MealPlanScreen — "Meal plan meals per day" label/help disambiguation (Campaign 24 Wave B)', () => {
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');

  test('renders the disambiguated label, not the bare "Meals per day" string', () => {
    expect(source).toContain('label="Meal plan meals per day"');
    expect(source).not.toMatch(/label="Meals per day"/);
  });

  test('help text names the scope of this control and points to Nutrition targets for the diary count', () => {
    expect(source).toMatch(
      /Choose how many meals Volyume should build before snacks or pre-workout extras\. This is separate from your diary's meal count, which you set in Nutrition targets\./,
    );
  });

  test('still writes the same mealPlanMealsPerDay key, never the diary AsyncStorage key, from this row', () => {
    const controlsBody = source.slice(
      source.indexOf('function MealPreferencesControls'),
      source.indexOf('export default function MealPlanScreen'),
    );
    expect(controlsBody).toContain('mealPlanMealsPerDay: v');
    expect(controlsBody).not.toContain('@volyume_meals_per_day');
  });
});

// Campaign item 4 (dietary-needs discoverability,
// docs/ux-world-class-audit-2026-07-09/CAMPAIGN-2026-07-10-APPROVED-SLATE.md):
// the "Dietary needs" row above only shows once the preferences accordion is
// opened, and that accordion defaults CLOSED once a plan exists (prefsOpen
// starts false), so a whole session could pass without it ever being seen.
// These tests cover the new chip on the primary surface (visible with the
// accordion closed), the one-time pointer hint, and that both stay on
// theme tokens. The chip used to navigate to Settings (founder-reported
// stranding defect); it now opens the same inline dietarySheet the
// accordion's "Dietary needs" row opens (founder ask, fixed 2026-07-10).
describe('MealPlanScreen — dietary needs chip on the primary surface (campaign item 4)', () => {
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');

  // The outer beforeEach only clears call history (jest.clearAllMocks), it
  // does not remove a `.mockImplementation` set by an earlier test in this
  // describe, so pin the default back to "no flag stored" before each test
  // here (the "shows once" test below is the one that changes it).
  beforeEach(() => {
    mockGetItem.mockImplementation(() => Promise.resolve(null));
  });

  // Loaded-plan mount (the state where the preferences accordion defaults
  // CLOSED, prefsOpen starts false) with a caller-chosen userProfile, so the
  // chip's summary/active state can be proven for each field combination.
  async function mountLoadedWithProfile(userProfile) {
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: makePlan() });
    useAppStore.mockImplementation((selector) => selector({ ...store, userProfile: userProfile || {} }));
    let tree;
    await act(async () => {
      tree = create(<MealPlanScreen navigation={nav} />);
    });
    return tree;
  }

  test('reads plain "Dietary needs" (no diet, no exclusions)', async () => {
    const tree = await mountLoadedWithProfile({ dietPreference: 'omnivore' });
    const chipBtn = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn).toBeTruthy();
    expect(chipBtn.props.accessibilityLabel).toBe('Dietary needs, Dietary needs');
  });

  test('diet only: shows just the diet name, no "excluded" clause', async () => {
    const tree = await mountLoadedWithProfile({ dietPreference: 'pescatarian' });
    const chipBtn = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn.props.accessibilityLabel).toBe('Dietary needs, Pescatarian');
  });

  test('exclusions only: shows the combined count with the short "excluded" wording (not "foods excluded")', async () => {
    const tree = await mountLoadedWithProfile({
      dietPreference: 'omnivore',
      mealPlanExcludeTags: ['gluten', 'dairy'],
      mealPlanExcludeFoods: ['peanut_butter'],
    });
    const chipBtn = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn.props.accessibilityLabel).toBe('Dietary needs, 3 excluded');
  });

  test('both diet and exclusions: middot-joined, matching the campaign example wording', async () => {
    const tree = await mountLoadedWithProfile({
      dietPreference: 'vegetarian',
      mealPlanExcludeTags: ['gluten'],
      mealPlanExcludeFoods: ['peanut_butter'],
    });
    const chipBtn = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn.props.accessibilityLabel).toBe('Dietary needs, Vegetarian · 2 excluded');
    expect(chipBtn.props.accessibilityLabel).not.toContain('—'); // never an em dash
  });

  test('tapping the chip fires the meal-builder selection haptic and opens the inline dietary sheet (no navigation, no stranding)', async () => {
    const tree = await mountLoadedWithProfile({ dietPreference: 'vegan' });
    const chipBtn = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn).toBeTruthy();
    await act(async () => { chipBtn.props.onPress(); });
    expect(haptics.selection).toHaveBeenCalledTimes(1);
    expect(parentNavigate).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(DietaryPreferencesEditor).length).toBe(1);
  });

  test('the one-time hint shows on first sight as the row sub text and is never shown again once the row is opened (seen-flag idiom)', async () => {
    // RE-PINNED 2026-12-20 (round 7, V7-005): the tip is the Dietary needs row's one-line sub text, no cross; opening the
    // row marks it seen.
    mockGetItem.mockImplementation(() => Promise.resolve(null));
    const firstTree = await mountLoadedWithProfile({});
    expect(JSON.stringify(firstTree.toJSON())).toContain('Diet, allergens and foods to skip');
    expect(mockGetItem).toHaveBeenCalledWith('@volyume_seen_mealplan_dietary_chip');
    expect(buttons(firstTree).find((b) => b.props.accessibilityLabel === 'Got it, dismiss this hint')).toBeFalsy();

    const chipBtn = buttons(firstTree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Dietary needs,'));
    expect(chipBtn).toBeTruthy();
    await act(async () => { chipBtn.props.onPress(); });
    expect(mockSetItem).toHaveBeenCalledWith('@volyume_seen_mealplan_dietary_chip', 'true');

    mockGetItem.mockImplementation(() => Promise.resolve('true'));
    const secondTree = await mountLoadedWithProfile({});
    expect(JSON.stringify(secondTree.toJSON())).not.toContain('Diet, allergens and foods to skip');
  });

  test('guard: source uses the @volyume_seen_* once-ever convention and theme tokens only for the new chip/hint styles', () => {
    expect(source).toContain("const DIETARY_CHIP_HINT_KEY = '@volyume_seen_mealplan_dietary_chip';");
    expect(source).toMatch(
      /AsyncStorage\.getItem\(DIETARY_CHIP_HINT_KEY\)\.then\(\(v\) => \{\s*if \(active && v !== 'true'\) setShowDietaryChipHint\(true\);\s*\}\)/,
    );
    // RE-POINTED (D230 R18, food level-up 2026-10-16): the dismiss write's
    // catch now logs its cause instead of dropping it. Same truth: the key is
    // written 'true' once, on dismiss, and a failed write never throws.
    expect(source).toMatch(
      /const dismissDietaryChipHint = useCallback\(\(\) => \{\s*setShowDietaryChipHint\(false\);\s*AsyncStorage\.setItem\(DIETARY_CHIP_HINT_KEY, 'true'\)\.catch\(\(e\) => \{\s*logError\('MealPlanScreen\.saveChipHint', e\);\s*\}\);\s*\}, \[\]\);/,
    );
    // Neutral tokens only: the new styles read spacing/radius tokens, never a
    // hard-coded hex colour or literal RGB.
    const stylesBody = source.slice(source.indexOf('const styles = StyleSheet.create({'));
    const dietaryChipRowBlock = stylesBody.slice(
      stylesBody.indexOf('dietaryChipRow:'),
      stylesBody.indexOf('dietaryChipHint:') + 200,
    );
    expect(dietaryChipRowBlock).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(dietaryChipRowBlock).not.toMatch(/rgba?\(/);
    // No em dash anywhere in the new hint copy.
    expect(source).toContain('Diet, allergens and foods to skip');
    expect(source).not.toMatch(/Diet, allergens and foods to skip[^"']*—/);
  });
});

// D230 R15 and R18 (food level-up 2026-10-16): every failure on this screen is
// "<What happened>. <What to do>." with the cause logged first (one logError
// against about twenty-five catches before), "We will not suggest X" is
// "X will not be suggested again.", and the sheet titles are headings. The
// screen's copy and logging only: the plan floors and the assembler are not
// touched by this lane.
describe('MealPlanScreen — calm failures with a logged cause, sheet headings (D230)', () => {
  const { logError } = require('../../lib/errorLog');
  const { swapFoodInMeal } = require('../../lib/food/mealPlanService');

  function planWithOats() {
    const plan = makePlan();
    plan.days[0].slots[0].items = [{ foodRef: 'curated:oats', name: 'Porridge oats', quantityG: 60 }];
    return plan;
  }

  async function mountWithOats() {
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: planWithOats() });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });
    return tree;
  }

  test('a failed meal swap says what happened and what to do, and logs the cause', async () => {
    updateMealPlan.mockRejectedValueOnce(new Error('disk'));
    const tree = await mountLoaded();
    act(() => buttons(tree).find((b) => /for something else$/.test(String(b.props.accessibilityLabel || ''))).props.onPress());
    const altRow = buttons(tree).find((b) => String(b.props.accessibilityLabel || '').startsWith('Alt 3,'));
    await act(async () => { await altRow.props.onPress(); });

    expect(logError).toHaveBeenCalledWith('MealPlanScreen.swapMeal', expect.any(Error), { slotKey: 'meal_1' });
    expect(mockToastShow).toHaveBeenCalledWith('That meal was not swapped. Try again in a moment.', { variant: 'error' });
  });

  test('a failed raw or cooked choice is told, not dropped', async () => {
    updateMealPlan.mockRejectedValueOnce(new Error('disk'));
    // Founder ruling 2026-10-19: only a food with a CoFID raw/cooked pair
    // has the choice, so this uses pasta (oats has none).
    const plan = makePlan();
    plan.days[0].slots[0].items = [{ foodRef: 'curated:pasta', name: 'Pasta (dry)', quantityG: 70 }];
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });
    const raw = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Weigh Pasta (dry) cooked' && typeof n.props.onPress === 'function')[0];
    expect(raw).toBeTruthy();
    await act(async () => { await raw.props.onPress(); });

    expect(logError).toHaveBeenCalledWith('MealPlanScreen.setItemWeightState', expect.any(Error), { slotKey: 'meal_1' });
    expect(mockToastShow).toHaveBeenCalledWith('That raw or cooked choice was not saved. Try again in a moment.', { variant: 'error' });
  });

  test('"Stop suggesting this" ends with "<food> will not be suggested again."', async () => {
    swapFoodInMeal.mockReturnValueOnce(null);
    const tree = await mountWithOats();
    const row = tree.root.findAll((n) => typeof n.props?.onLongPress === 'function'
      && /Porridge oats/.test(String(n.props.accessibilityLabel || '')))[0];
    expect(row).toBeTruthy();
    act(() => { row.props.onLongPress(); });
    const [title, , alertButtons] = appAlert.mock.calls[0];
    expect(title).toBe('Stop suggesting this?');
    await act(async () => { await alertButtons.find((b) => b.text === "Don't suggest again").onPress(); });

    expect(mockToastShow).toHaveBeenCalledWith('Porridge oats will not be suggested again.', { variant: 'success' });
    expect(mockToastShow).not.toHaveBeenCalledWith(expect.stringContaining('We will not'), expect.anything());
  });

  test('a failed "Stop suggesting this" is told, with the cause logged', async () => {
    const failing = jest.fn(() => Promise.reject(new Error('prefs write failed')));
    useAppStore.mockImplementation((selector) => selector({ ...store, addMealPlanExcludedFood: failing }));
    const tree = await mountWithOats();
    const row = tree.root.findAll((n) => typeof n.props?.onLongPress === 'function'
      && /Porridge oats/.test(String(n.props.accessibilityLabel || '')))[0];
    act(() => { row.props.onLongPress(); });
    const [, , alertButtons] = appAlert.mock.calls[0];
    await act(async () => { await alertButtons.find((b) => b.text === "Don't suggest again").onPress(); });

    expect(logError).toHaveBeenCalledWith('MealPlanScreen.flagFood', expect.any(Error), { slotKey: 'meal_1' });
    expect(mockToastShow).toHaveBeenCalledWith('That food was not left out of your plans. Try again in a moment.', { variant: 'error' });
  });

  test('the swap sheet\'s title is a heading', async () => {
    const tree = await mountLoaded();
    act(() => buttons(tree).find((b) => /for something else$/.test(String(b.props.accessibilityLabel || ''))).props.onPress());
    const headings = tree.root.findAll((n) => n.props?.accessibilityRole === 'header').map((n) => n.props.children);
    expect(headings).toContain('Swap this meal');
  });
});

// "Plan a bigger day": the builder draws the day it will add to that date, and never writes banked grams into the
// stored plan.
describe('MealPlanScreen: a banked date is drawn and added banked', () => {
  const { readDayBankContext } = require('../../lib/food/remainingToday');
  const service = require('../../lib/food/mealPlanService');
  const { resolveComponent } = require('../../lib/food/curatedFoods');
  const { mealTotals } = require('../../lib/food/curatedMeals');
  const { todayLocalKey } = require('../../lib/dayKey');
  const LINE = 'Higher-calorie day. These portions are sized for it.';

  function realPlan() {
    const components = [{ food: 'chicken_breast', g: 150 }, { food: 'white_rice', g: 200 }];
    const items = components.map((c) => resolveComponent(c.food, c.g));
    const totals = mealTotals(items);
    return {
      kind: 'day',
      prefs: {},
      targetSnapshot: { targetKcal: 2400 },
      days: [{ withinTolerance: true, totals, slots: [{ slot: 'meal_1', name: 'Chicken and rice', components, items, totals }] }],
    };
  }
  const context = (delta) => ({ deltaFor: (d) => (d === todayLocalKey() ? delta : 0), floorKcal: 100 });
  const flat = (node, out) => {
    if (node == null) return out;
    if (typeof node === 'string') { out.push(node); return out; }
    if (Array.isArray(node)) { node.forEach((n) => flat(n, out)); return out; }
    return flat(node.children, out);
  };
  // The kit may join a figure to its unit with a non-breaking space.
  const text = (tree) => flat(tree.toJSON(), []).join('').replace(/\s/g, ' ');
  const riceGrams = (tree) => Number(/(\d+)\s*g\s*White\s*rice/.exec(text(tree))[1]);

  async function mountBanked(delta) {
    const plan = realPlan();
    readDayBankContext.mockResolvedValue(context(delta));
    service.loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });
    await act(async () => {});
    return { tree, plan };
  }
  afterEach(() => { readDayBankContext.mockResolvedValue(null); });

  test('header, cards and footer show the bigger day and say why', async () => {
    const { tree, plan } = await mountBanked(100);
    const t = text(tree);
    expect(riceGrams(tree)).toBeGreaterThan(200);
    expect(t).toContain(' of 2,500');
    expect(t).toContain(LINE);
    expect(t).not.toContain(`Add this day \u00b7 ${plan.days[0].totals.kcal} `);
  });

  test('a move the portions cannot fully carry is drawn as far as it goes, and the line says exactly that', async () => {
    const { editPlanDayForDate, bankedDayLine } = require('../../lib/food/planDayBank');
    const { tree, plan } = await mountBanked(300);
    const { day, change } = editPlanDayForDate(plan.days[0], { deltaKcal: 300, floorKcal: 100 });
    // The one rice portion tops out before 300 kcal, so this fixture is the part-way case.
    expect(Math.abs(change.adjustmentKcalApplied - 300)).toBeGreaterThan(10);
    const t = text(tree);
    expect(riceGrams(tree)).toBe(day.slots[0].components[1].g);
    expect(t).toContain(' of 2,700');
    expect(t).toContain(bankedDayLine({ bankedDelta: 300, change }));
    expect(t).toContain('Higher-calorie day. These portions are sized as close to it as they go.');
    expect(t).not.toContain(LINE);
  });

  test('meals with no portion to resize say they stay as planned, never that they are sized', async () => {
    const plan = realPlan();
    // A saved meal or recipe: no components, so the editor moves nothing.
    plan.days[0].slots[0] = { ...plan.days[0].slots[0], components: undefined };
    readDayBankContext.mockResolvedValue(context(300));
    service.loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });
    await act(async () => {});
    const t = text(tree);
    expect(riceGrams(tree)).toBe(200);
    expect(t).toContain(' of 2,700');
    expect(t).toContain('Higher-calorie day. These meals stay as planned.');
    expect(t).not.toContain('sized for it');
  });

  test('no bank: the stored day, with no extra line', async () => {
    const { tree } = await mountBanked(0);
    expect(riceGrams(tree)).toBe(200);
    expect(text(tree)).toContain(' of 2,400');
    expect(text(tree)).not.toContain('sized for it');
  });

  // Owner ruling (26 Dec 2026): no "training day" wording; a training plan uses the same higher-calorie line.
  test('a training plan uses the higher-calorie line, not a "Training day" label', async () => {
    useAppStore.mockImplementation((selector) => selector({ ...store, userProfile: { calorieBank: { purpose: 'training' } } }));
    const { tree } = await mountBanked(100);
    expect(text(tree)).toContain('Higher-calorie day. These portions are sized for it.');
    expect(text(tree)).not.toContain('Training day');
    act(() => { tree.unmount(); });
    useAppStore.mockImplementation((selector) => selector(store));
  });

  test('an edit saves the stored grams, never the banked ones', async () => {
    const { tree } = await mountBanked(300);
    const raw = tree.root.findAll((n) => /^Weigh .*rice.* raw$/i.test(n.props.accessibilityLabel || '') && n.props.onPress)[0];
    await act(async () => { await raw.props.onPress(); });
    const saved = updateMealPlan.mock.calls[0][2].days[0];
    expect(saved.slots[0].items[1]).toEqual(expect.objectContaining({ quantityG: 200, weightState: 'raw' }));
    expect(saved.slots[0].components[1].g).toBe(200);
  });

  test('adding the day hands the bank to the diary write, with the stored day', async () => {
    const { tree, plan } = await mountBanked(300);
    service.applyPlanDayMerging = jest.fn(async () => ({ logged: 2, addedSlots: ['meal_1'], skippedSlots: [] }));
    service.describeDayMerge = jest.fn(() => 'Added');
    const add = buttons(tree).filter((b) => /^Add this day/.test(b.props.accessibilityLabel || ''))[0];
    await act(async () => { await add.props.onPress(); });
    const [, day, opts] = service.applyPlanDayMerging.mock.calls[0];
    expect(day).toBe(plan.days[0]);
    expect(opts.bank.deltaFor(todayLocalKey())).toBe(300);
    expect(opts.bank.floorKcal).toBe(100);
  });

  test('the shopping list lists what will be added', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({});
    const { tree } = await mountBanked(300);
    const shown = riceGrams(tree);
    expect(shown).toBeGreaterThan(200);
    await act(async () => { buttons(tree).filter((b) => b.props.accessibilityLabel === 'Shopping list')[0].props.onPress(); });
    const btn = buttons(tree).filter((b) => /share/i.test(b.props.accessibilityLabel || ''))[0];
    await act(async () => { await btn.props.onPress(); });
    const line = share.mock.calls[0][0].message.split('\n').find((l) => /rice/i.test(l));
    expect(line).not.toBeUndefined();
    expect(line).toContain('cooked');
    expect(line).toContain(String(Math.round(shown / 5) * 5));
    share.mockRestore();
  });
});

describe('MealPlanScreen reads the stored plan again when it is focused', () => {
  test('a plan changed on another screen replaces the one in view, without the placeholder', async () => {
    const listeners = [];
    const focusNav = { ...nav, addListener: jest.fn((name, cb) => { listeners.push(cb); return () => {}; }) };
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: makePlan() });
    let tree;
    await act(async () => { tree = create(<MealPlanScreen navigation={focusNav} />); });
    const adjusted = makePlan();
    adjusted.days[0].slots[0].name = 'Adjusted dinner';
    loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan: adjusted });
    await act(async () => { listeners.forEach((cb) => cb()); });
    expect(JSON.stringify(tree.toJSON())).toContain('Adjusted dinner');
  });
});
