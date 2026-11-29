/**
 * Sample figures for the Nutrition frames (LOC-767). Each block names its
 * source: the current render of the seeded test persona "Alex" (412 wide,
 * /tmp/loc767/cur-412, DiaryScreen and the others), or a constant in the
 * app's own code. Nothing here is a new coaching number.
 */

// DiaryScreen render, Thu 17 Sept: 1,025 left, 1,625 of 2,650 kcal; protein 127 of 170 g (43 g to go),
// carbs 186 of 313 g (127 g to go), fat 43 of 80 g (37 g to go).
export const TARGET_KCAL = '2,650';
export const DAY_FULL = {
  hero: '1,025', heroLabel: 'kcal remaining', sub: '1,625 of 2,650 kcal', ringValue: 1625, ringMax: 2650,
  macros: [
    { key: 'p', label: 'Protein', figures: '127 of 170 g', remaining: '43 g to go', value: 127, max: 170 },
    { key: 'c', label: 'Carbs', figures: '186 of 313 g', remaining: '127 g to go', value: 186, max: 313 },
    { key: 'f', label: 'Fat', figures: '43 of 80 g', remaining: '37 g to go', value: 43, max: 80 },
  ],
};
// Empty day: the same targets with nothing logged (arithmetic on the figures above). "Nothing logged yet" is the S5 text.
export const DAY_EMPTY = {
  hero: '2,650', heroLabel: 'kcal remaining', sub: '0 of 2,650 kcal', emptyNote: 'Nothing logged yet', ringValue: 0, ringMax: 2650,
  macros: [
    { key: 'p', label: 'Protein', figures: '0 of 170 g', remaining: '170 g to go', value: 0, max: 170 },
    { key: 'c', label: 'Carbs', figures: '0 of 313 g', remaining: '313 g to go', value: 0, max: 313 },
    { key: 'f', label: 'Fat', figures: '0 of 80 g', remaining: '80 g to go', value: 0, max: 80 },
  ],
};

// DiaryScreen render: meals, their subtotals and foods (grams, kcal).
export const MEALS = [
  { title: 'Meal 1', detail: 'Includes Breakfast · 511 kcal · 25 g protein', items: [
    { name: 'Porridge oats', detail: '70 g · 265 kcal' }, { name: 'Whole eggs (medium/large)', detail: '120 g · 157 kcal' }, { name: 'Banana', detail: '100 g · 89 kcal' } ] },
  { title: 'Meal 2', detail: 'Includes Lunch · 551 kcal · 58 g protein', items: [
    { name: 'Chicken breast fillet (cooked)', detail: '160 g · 264 kcal' }, { name: 'White rice (cooked)', detail: '180 g · 234 kcal' }, { name: 'Mixed veg', detail: '150 g · 53 kcal' } ] },
  { title: 'Meal 3', detail: 'Includes Dinner · 563 kcal · 43 g protein', items: [
    { name: 'Salmon fillet (cooked)', detail: '150 g · 312 kcal' }, { name: 'Sweet potato (baked)', detail: '180 g · 207 kcal' }, { name: 'Broccoli', detail: '130 g · 44 kcal' } ] },
];
export const EMPTY_MEAL_TITLES = ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'];

// DiaryScreen render: Water row and tools.
export const WATER_TARGET_L = '3.0';
export const TOOLS = {
  builder: { label: 'Meal builder', detail: 'Build a day or week from your targets.' },
  bank: { label: 'Higher-calorie day', detail: 'Plan one for this week. Your weekly total stays the same.' },
};

// Per 100 g from src/lib/food/curatedFoods.js: F('Chicken breast fillet (cooked)', 165, 31, 0, 3.6).
export const CHICKEN = { name: 'Chicken breast fillet (cooked)', kcal: 165, protein: 31, carbs: 0, fat: 3.6, grams: 160, source: 'Volyume' };
// The foods the persona logged at Meal 2 (render), shown as recents. Source tag: all are curated staples ('Volyume' in FoodRow SOURCE_LABEL).
export const RECENTS = [
  { name: 'Chicken breast fillet (cooked)', meta: '160 g · 264 kcal · Volyume', macros: '50 P · 0 C · 6 F' },
  { name: 'White rice (cooked)', meta: '180 g · 234 kcal · Volyume', macros: '5 P · 50 C · 1 F' },
  { name: 'Mixed veg', meta: '150 g · 53 kcal · Volyume', macros: '4 P · 9 C · 1 F' },
];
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
