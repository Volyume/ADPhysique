/**
 * Sample figures for the Nutrition frames (LOC-767). Since LOC-768 round 2 (item 1) every
 * figure here is read from the one sample world (`../../sampleWorld.js`): the persona's
 * targets, the foods of a full day, the remaining amounts. Strings that are the app's own
 * (the empty-tab lines, the failed-save line) stay as the app words them, with the file
 * that holds each named. Nothing here is a new coaching number.
 */
import { formatCount } from '../../kit/format';
import * as W from '../../sampleWorld';

export const TARGET_KCAL = formatCount(W.TARGETS.kcal);
export const DAY_FULL = W.DAY_FULL;
// Empty day: the targets with nothing logged. "Nothing logged yet" is the S5 text.
export const DAY_EMPTY = W.DAY_EMPTY;

// The foods of a full day: meals, their subtotals (sums of the foods) and foods.
export const MEALS = W.LOGGED_MEALS.map((m) => ({ title: m.title, detail: m.detail, items: m.rows }));
export const EMPTY_MEAL_TITLES = ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'];

// DiaryScreen: Water row and tools.
export const WATER_TARGET_L = W.WATER_TARGET_L;
export const TOOLS = {
  builder: { label: 'Meal builder', detail: 'Build a day or week from your targets.' },
  bank: { label: 'Higher-calorie day', detail: 'Plan one for this week. Your weekly total stays the same.' },
};

// Per 100 g from src/lib/food/curatedFoods.js: F('Chicken breast fillet (cooked)', 165, 31, 0, 3.6).
export const CHICKEN = { name: 'Chicken breast fillet (cooked)', kcal: 165, protein: 31, carbs: 0, fat: 3.6, grams: 160, source: 'Volyume' };
// The foods the persona logged at Meal 2, shown as recents.
export const RECENTS = W.RECENT_FOODS;
// FoodSearchScreen EMPTY_COPY and renderSuggested copy, verbatim.
export const TAB_COPY = {
  suggested: 'No suggestions ready for this meal. Try search, or create meals from your targets.',
  favourites: 'No favourites yet. Hold a food to star it.',
  frequents: 'Foods you log often will appear here.',
};
// The search box text for the no-results and offline frames: the Name placeholder from AddCustomFoodScreen.
export const SAMPLE_QUERY = 'Chicken breast, raw';
// ScanBarcodeScreen manual-entry placeholder "e.g. 5000159461122".
export const SAMPLE_BARCODE = '5000159461122';

export const FAILED_SAVE = 'That entry was not saved. Try again in a moment.'; // FoodDetailSheet.js handleSave
