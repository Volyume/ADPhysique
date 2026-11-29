/**
 * Piece 2b, lane "nutrition" (LOC-767): the Nutrition tab and its screens,
 * drawn in the stage 2 kit. Frames are states of the screens in
 * `./nutrition/`; every figure and string is the current screen's own (see
 * each screen file for its sources). Routes use the production names.
 */
import Diary from './nutrition/Diary';
import FoodSearch from './nutrition/Search';
import { ScanBarcode, ScanLabel, AddCustomFood } from './nutrition/Scan';
import { MyRecipes, MyMeals, RecipeBuilder, MealPlan } from './nutrition/Library';
import { FoodInsights, NutritionTargets } from './nutrition/Insights';
import { NutritionEducation, SettingsDietary, Credits } from './nutrition/Info';
import { SAMPLE_BARCODE } from './nutrition/data';

const N = 'Nutrition';
// RootNavigator.js registers these routes with `presentation: 'modal'` on the root stack: they open over
// the tab bar, so their frames draw none (LOC-768 round 2, item 25: a close control and a tab bar together).
export const MODAL_ROUTES = Object.freeze(['FoodSearch', 'AddCustomFood', 'ScanBarcode', 'ScanLabel', 'MyRecipes', 'MyMeals', 'RecipeBuilder']);
const frame = (id, title, covers, states, source, route, Component, params, more = {}) => ({
  id, title, covers, states, source, route, Component, params, tab: MODAL_ROUTES.includes(route) ? null : N, ...more,
});

export const frames = [
  frame('nutrition-diary-empty', 'Diary, empty day: full panel, ring start tick, Log food and Scan, empty meals, Water, tools, offer', ['D1'], ['empty', 'default'], 'DiaryScreen', 'Nutrition', Diary, { state: 'empty' }),
  frame('nutrition-diary-full', 'Diary, full day: compact summary with the remaining numbers, three meals of foods', ['D1'], ['full'], 'DiaryScreen', 'Nutrition', Diary, { state: 'full' }),
  frame('nutrition-diary-added', 'Diary after one food is added to an empty day: only that meal holds it, and the remaining figures are the target less it', ['D1'], ['added'], 'DiaryScreen', 'Nutrition', Diary, { state: 'added' }),
  frame('nutrition-diary-calm', 'Diary under calm mode: no meal-reminder offer', ['D1'], ['calm'], 'DiaryScreen', 'Nutrition', Diary, { state: 'calm' }, { flags: ['S'] }),
  frame('nutrition-diary-flag', 'Diary under an open ED flag: no meal-reminder offer, no Higher-calorie day', ['D1'], ['flag'], 'DiaryScreen', 'Nutrition', Diary, { state: 'flag' }, { flags: ['S'] }),
  frame('nutrition-diary-loading', 'Diary while it loads: skeleton', ['D1'], ['loading'], 'DiaryScreen', 'Nutrition', Diary, { state: 'loading' }),
  frame('nutrition-search-default', 'Food search: tabs, Recent foods with their source', ['D2'], ['default'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'default' }),
  frame('nutrition-search-suggested', 'Food search, Suggested tab with the app\'s own empty line', ['D2'], ['default'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'default', tab: 'suggested' }),
  frame('nutrition-search-more', 'Food search, More tab: custom food, scan, recipes, saved meals', ['D2'], ['default'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'default', tab: 'custom' }),
  frame('nutrition-search-no-results', 'Food search with no matches', ['D2'], ['no-results'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'no-results' }),
  frame('nutrition-search-offline', 'Food search offline', ['D2'], ['offline'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'offline' }),
  frame('nutrition-search-portion', 'Amount and meal step over the search (the sheet that opens when a food is chosen)', ['D2'], ['default'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'default', chosen: true }),
  frame('nutrition-search-failed-save', 'Amount and meal step with the failed-save toast', ['D2'], ['failed-save'], 'FoodSearchScreen', 'FoodSearch', FoodSearch, { state: 'default', chosen: true, failed: true }),
  frame('nutrition-scan-barcode', 'Barcode scan', ['D3'], ['default'], 'ScanBarcodeScreen', 'ScanBarcode', ScanBarcode, {}, { sampleFree: true }),
  frame('nutrition-scan-barcode-miss', 'Barcode not found: the label scan opens with "Not in the food library yet"', ['D3'], ['miss'], 'ScanLabelScreen', 'ScanLabel', ScanLabel, { prefillBarcode: SAMPLE_BARCODE, choice: true }),
  frame('nutrition-scan-label', 'Label scan, front of pack', ['D3'], ['default'], 'ScanLabelScreen', 'ScanLabel', ScanLabel, {}, { sampleFree: true }),
  frame('nutrition-scan-label-miss', 'Label scan after a barcode miss: the barcode is carried across', ['D3'], ['miss'], 'ScanLabelScreen', 'ScanLabel', ScanLabel, { prefillBarcode: SAMPLE_BARCODE }),
  frame('nutrition-custom-food', 'Add custom food', ['D3'], ['default'], 'AddCustomFoodScreen', 'AddCustomFood', AddCustomFood, {}),
  frame('nutrition-custom-food-scanned', 'Add custom food after a scan miss', ['D3'], ['miss'], 'AddCustomFoodScreen', 'AddCustomFood', AddCustomFood, { prefillBarcode: SAMPLE_BARCODE }),
  frame('nutrition-recipes', 'My recipes (empty: the persona has none)', ['D4'], ['default', 'empty'], 'MyRecipesScreen', 'MyRecipes', MyRecipes, {}, { sampleFree: true }),
  frame('nutrition-recipe-builder', 'Recipe builder', ['D4'], ['default'], 'RecipeBuilderScreen', 'RecipeBuilder', RecipeBuilder, {}),
  frame('nutrition-meals', 'Saved meals (empty: the persona has none)', ['D4'], ['default', 'empty'], 'MyMealsScreen', 'MyMeals', MyMeals, {}, { sampleFree: true }),
  frame('nutrition-meal-plan', 'Meal plan: review day meals', ['D5'], ['default'], 'MealPlanScreen', 'MealPlan', MealPlan, {}, { flags: ['S'] }),
  frame('nutrition-food-insights', 'Food insights (Trends)', ['D6'], ['default'], 'FoodInsightsScreen', 'FoodInsights', FoodInsights, {}, { flags: ['S'] }),
  frame('nutrition-food-insights-calm', 'Food insights under calm mode or an open flag: totals kept, no target comparison', ['D6'], ['calm'], 'FoodInsightsScreen', 'FoodInsights', FoodInsights, { state: 'calm' }, { flags: ['S'] }),
  frame('nutrition-targets', 'Nutrition targets', ['D7'], ['default'], 'NutritionTargetsScreen', 'NutritionTargets', NutritionTargets, {}, { tab: 'Coach', flags: ['S', 'E'] }),
  frame('nutrition-targets-calm', 'Nutrition targets under calm mode or an open flag: no energy slider', ['D7'], ['calm'], 'NutritionTargetsScreen', 'NutritionTargets', NutritionTargets, { state: 'calm' }, { tab: 'Coach', flags: ['S', 'E'] }),
  frame('nutrition-education', 'Nutrition basics', ['D7'], ['default'], 'NutritionEducationScreen', 'NutritionEducation', NutritionEducation, {}, { tab: 'Coach', sampleFree: true }),
  frame('nutrition-dietary', 'Dietary needs', ['D7'], ['default'], 'SettingsDietaryScreen', 'SettingsDietary', SettingsDietary, {}, { tab: 'Coach', sampleFree: true, flags: ['G'] }),
  frame('nutrition-credits', 'Credits', ['D7'], ['default'], 'CreditsScreen', 'Credits', Credits, {}, { tab: 'Coach', sampleFree: true }),
];

export const routes = {
  tabs: { Nutrition: Diary },
  stack: {
    FoodSearch, ScanBarcode, ScanLabel, AddCustomFood, MyRecipes, RecipeBuilder, MyMeals, MealPlan,
    FoodInsights, NutritionTargets, NutritionEducation, SettingsDietary, Credits,
  },
  full: {},
};

export const journeys = [
  {
    id: 'food-logging',
    title: 'Food logging',
    steps: [
      { frame: 'nutrition-diary-empty', caption: 'Today, before anything is logged. The summary shows the targets and "Nothing logged yet". Log food opens the search.', tap: { label: 'Log food' } },
      { frame: 'nutrition-search-default', caption: 'The search opens on Recent foods, each with its source. Tap a food.', tap: { label: 'Chicken breast fillet (cooked)', local: true } },
      { frame: 'nutrition-search-portion', caption: 'The amount and meal step. Change the amount and the figures follow. Add it to the meal.', tap: { label: 'Add to Meal 2' } },
      { frame: 'nutrition-diary-added', caption: 'Back on the Diary. Only Meal 2 holds the chicken, and the summary is one compact line: the day\'s target less that food, with the remaining protein, carbs and fat as numbers.' },
    ],
  },
];
