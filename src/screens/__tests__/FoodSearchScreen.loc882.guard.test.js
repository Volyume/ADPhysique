/**
 * LOC-882 D3 and D4 (R143, R241), pinned in the source because layout and the route are not mounted here.
 *  D3: the Add food sheet header is the approved large LEFT title with the close cross at the right, and the
 *      search field is outlined on paper (not grey-filled), per nutrition-search-default.
 *  D4: the meal name in the sheet is the name the diary draws: an old Breakfast/Lunch/Dinner key folds into its
 *      numbered card (foldedMealSlot), so "Meal 2" in the diary is never "Add to Lunch" here.
 */
const fs = require('fs');
const path = require('path');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
const search = read('screens', 'FoodSearchScreen.js');

describe('Add food sheet matches the approved frame (D3, R143)', () => {
  test('the header asks for the left-aligned title and the search field for the outlined look', () => {
    expect(search).toMatch(/<ModalHeader[\s\S]*?titleAlign="left"/);
    expect(search).toMatch(/<SearchBar[\s\S]*?\boutlined\b[\s\S]*?\/>/);
  });

  test('ScreenHeader draws the left variant as a large page title with no rule under it', () => {
    const header = read('components', 'ScreenHeader.js');
    expect(header).toMatch(/titleAlign === 'left'/);
    expect(header).toMatch(/designRole\('pageTitle'/);
    expect(header).toMatch(/sheetHeaderLeft:\s*\{(?![^}]*borderBottomWidth)/);
  });

  test('SearchBar outlined swaps the grey fill for the page background', () => {
    const bar = read('components', 'SearchBar.js');
    expect(bar).toMatch(/outlined \? t\.colors\.background : t\.colors\.inputBg/);
  });
});

describe('the sheet names the meal as the diary does (D4, R241)', () => {
  test('every meal name in the screen goes through the folded label', () => {
    expect(search).toMatch(/foldedMealSlot/);
    expect(search).toMatch(/const slotName = useCallback\(\(key\) => mealSlotLabel\(foldedMealSlot\(key, prefMeals\)\)/);
    const uses = search.split('\n').filter((l) => /mealSlotLabel\(/.test(l) && !/^import/.test(l));
    expect(uses).toHaveLength(1); // only slotName itself
  });

  test('the meals-per-day preference is read whether or not the route names a meal', () => {
    expect(search).not.toMatch(/if \(routeMealSlot\) return undefined;\s*\n\s*let active = true;\s*\n\s*AsyncStorage/);
  });

  test('foldedMealSlot folds the old names into the numbered cards the diary draws', () => {
    const { foldedMealSlot, mealSlotLabel } = require('../../lib/food/mealSlots');
    expect(mealSlotLabel(foldedMealSlot('lunch', 4))).toBe('Meal 2');
    expect(mealSlotLabel(foldedMealSlot('meal_3', 4))).toBe('Meal 3');
  });
});
