/**
 * LOC-1207 (F-260): the allergen check is at the producer of every way of logging food, not only in
 * food search. This suite pins (1) the guard's behaviour against the real allergenMatch (single food,
 * a group, resolved refs, the person's own tags, never "safe") and (2) with source guards, that the
 * scanner route, the usual and yesterday chips, the meal suggestion, the three copy paths, My meals,
 * My recipes, the suggested food and typed lines, and the food detail sheet each go through it.
 */
import fs from 'fs';
import path from 'path';

const mockAlert = jest.fn();
jest.mock('../../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
const mockNames = { 'custom:1': 'Peanut butter', 'recipe:r1': 'Pasta bake', 'off:cheddar': 'Mature cheddar', 'off:pasta': 'Penne', 'off:rice': 'Rice' };
jest.mock('../sources/localCache', () => ({
  resolveFoodRefs: jest.fn(async (_u, refs) => new Map(refs.map((r) => [r, mockNames[r] ? { food_ref: r, name: mockNames[r] } : null]))),
}));
jest.mock('../db', () => ({
  getRecipeWithIngredients: jest.fn(async (_u, id) => (id === 'r1' ? { id: 'r1', ingredients: [{ food_ref: 'off:cheddar' }, { food_ref: 'off:pasta' }] } : null)),
  getFoodEntriesForDay: jest.fn(async (_u, day) => (day === '2026-12-01'
    ? [{ is_planned: 1, meal_slot: 'lunch', food_ref: 'off:cheddar' }, { is_planned: 0, meal_slot: 'dinner', food_ref: 'off:cheddar' }, { is_planned: 1, meal_slot: 'dinner', food_ref: 'off:rice' }]
    : [])),
}));
jest.mock('../../errorLog', () => ({ logError: jest.fn() }));

import {
  confirmAllergenBeforeLogging, confirmFoodBeforeLogging, allergenHitsForFood, confirmItemsBeforeLogging, confirmPlannedBeforeEating, foodsForItems, allergenTagsOf,
} from '../allergenGuard';
import { allergenMatchesIn, allergenGroupConfirmCopy } from '../allergenMatch';

const answer = (index) => {
  const buttons = mockAlert.mock.calls[mockAlert.mock.calls.length - 1][2];
  buttons[index].onPress();
};

beforeEach(() => mockAlert.mockClear());

describe('confirmAllergenBeforeLogging', () => {
  test('no match logs straight away and asks nothing', async () => {
    await expect(confirmAllergenBeforeLogging({ food_ref: 'off:1', name: 'Chicken breast' }, ['milk'])).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('no allergen set asks nothing', async () => {
    await expect(confirmAllergenBeforeLogging({ food_ref: 'off:1', name: 'Cheese' }, [])).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('a match asks, and only "Add anyway" goes on', async () => {
    const p = confirmAllergenBeforeLogging({ food_ref: 'off:1', name: 'Cheddar cheese' }, ['milk']);
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockAlert.mock.calls[0][0]).toBe('Check the label first');
    expect(mockAlert.mock.calls[0][1]).not.toMatch(/safe/i);
    answer(0);
    await expect(p).resolves.toBe(false);
    const q = confirmAllergenBeforeLogging({ food_ref: 'off:1', name: 'Cheddar cheese' }, ['milk']);
    answer(1);
    await expect(q).resolves.toBe(true);
  });

  test('dismissing the ask does not log', async () => {
    const p = confirmAllergenBeforeLogging({ food_ref: 'off:1', name: 'Cheddar cheese' }, ['milk']);
    mockAlert.mock.calls[0][3].onDismiss();
    await expect(p).resolves.toBe(false);
  });

  test('a group names each matching food and the group', async () => {
    const foods = [
      { food_ref: 'off:1', name: 'Wholemeal bread' },
      { food_ref: 'off:2', name: 'Chicken' },
      { food_ref: 'off:3', name: 'Cheddar' },
    ];
    const p = confirmAllergenBeforeLogging(foods, ['cereals_gluten', 'milk'], { groupName: 'Lunch' });
    const msg = mockAlert.mock.calls[0][1];
    expect(msg).toMatch(/^Lunch has foods/);
    expect(msg).toMatch(/Wholemeal bread/);
    expect(msg).toMatch(/Cheddar/);
    expect(msg).not.toMatch(/Chicken/);
    answer(1);
    await expect(p).resolves.toBe(true);
  });
});

describe('refs and the profile', () => {
  test('a ref the library resolves is judged on the resolved name, an unresolved one on its stored name', async () => {
    const foods = await foodsForItems('u1', [{ foodRef: 'custom:1', name: 'x' }, { foodRef: 'off:9', name: 'Tahini dressing' }]);
    expect(foods.map((f) => f.name)).toEqual(['Peanut butter', 'Tahini dressing']);
    expect(allergenMatchesIn(foods, ['peanuts', 'sesame']).map((m) => m.hits)).toEqual([['peanuts'], ['sesame']]);
  });

  test('a saved meal, recipe ingredient list or copied day is checked item by item', async () => {
    const p = confirmItemsBeforeLogging('u1', [{ foodRef: 'curated:oats' }, { food_ref: 'off:5', name: 'Egg mayonnaise' }], ['eggs']);
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    answer(0);
    await expect(p).resolves.toBe(false);
  });

  test('no allergen set never reads the library', async () => {
    await expect(confirmItemsBeforeLogging('u1', [{ foodRef: 'off:5', name: 'Cheese' }], [])).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('tags come from the profile; none gives one stable empty list', () => {
    expect(allergenTagsOf({ mealPlanExcludeTags: ['milk'] })).toEqual(['milk']);
    expect(allergenTagsOf(null)).toBe(allergenTagsOf({}));
  });

  test('one matching food uses the single-food wording when no group is named', () => {
    const m = allergenMatchesIn([{ food_ref: 'off:1', name: 'Cheese' }], ['milk']);
    expect(allergenGroupConfirmCopy(m).title).toBe('Check the label first');
  });
});

describe('a single recipe food is checked by its ingredients (finding: usual chip, Add again, detail sheet)', () => {
  test('a recipe: food holding cheddar asks for milk through the single-food guard', async () => {
    const p = confirmFoodBeforeLogging('u1', { food_ref: 'recipe:r1', name: 'Pasta bake' }, ['milk']);
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    answer(1);
    await expect(p).resolves.toBe(true);
  });
  test('declining writes nothing; a recipe with no match, or no allergen set, does not ask', async () => {
    const p = confirmFoodBeforeLogging('u1', { food_ref: 'recipe:r1', name: 'Pasta bake' }, ['milk']);
    await new Promise((r) => setImmediate(r));
    answer(0);
    await expect(p).resolves.toBe(false);
    mockAlert.mockClear();
    await expect(confirmFoodBeforeLogging('u1', { food_ref: 'recipe:r1', name: 'Pasta bake' }, ['peanuts'])).resolves.toBe(true);
    await expect(confirmFoodBeforeLogging('u1', { food_ref: 'recipe:r1', name: 'Pasta bake' }, [])).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
  });
  test('the sheet line reads a recipe by its ingredients', async () => {
    await expect(allergenHitsForFood('u1', { food_ref: 'recipe:r1', name: 'Pasta bake' }, ['milk'])).resolves.toEqual(['milk']);
    await expect(allergenHitsForFood('u1', { food_ref: 'off:rice', name: 'Rice' }, ['milk'])).resolves.toEqual([]);
  });
  test('food search keeps one producer: no own ask, no allergenHits to decide a log; the sheet resolves recipes', () => {
    const read = (p) => fs.readFileSync(path.join(__dirname, '../../../', p), 'utf8');
    const f = read('screens/FoodSearchScreen.js');
    expect(f).not.toMatch(/allergenConfirmCopy/);
    expect(f).toMatch(/const confirmAllergen = \(food\) => confirmFoodBeforeLogging\(userId, food, allergenTags\)/);
    expect(read('components/food/FoodDetailSheet.js')).toMatch(/allergenDetailsForFood\(userId, food, allergenTags\)/); // Re-pinned 2026-12-20: usability round one (F5: the sheet reads each match's source)
  });
});

describe('every log path goes through the guard (source guard)', () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, '../../../', p), 'utf8');
  const fn = (src, name) => {
    const i = src.indexOf(name);
    expect(i).toBeGreaterThan(-1);
    return src.slice(i, i + 2500);
  };

  test('diary: usual chip, meal suggestion, yesterday chip, copy to today, copy from a day', () => {
    const d = read('screens/DiaryScreen.js');
    expect(fn(d, 'const onLogUsual = useCallback')).toMatch(/confirmFoodBeforeLogging\(userId, food, mealPlanExcludeTags\)/);
    expect(fn(d, 'const onLogMealSuggestion = useCallback')).toMatch(/confirmItemsBeforeLogging/);
    expect(fn(d, 'const copyYesterdaySlot = useCallback')).toMatch(/confirmItemsBeforeLogging/);
    expect(fn(d, 'const doCopySelectedToToday = useCallback')).toMatch(/confirmItemsBeforeLogging/);
    // Re-pinned 2026-12-20: usability round two (F2-1). The whole-day copy now leaves out foods already logged, so the
    // rows checked and the rows copied are the same de-duplicated list (`fresh`); the check still comes first.
    expect(d).toMatch(/confirmItemsBeforeLogging\(userId, fresh, mealPlanExcludeTags\)\)\) return;\s*\n\s*const \{ ids, skipped, copied \} = await copyEntriesToDate\(userId, fresh/);
  });

  test('My meals and My recipes ask before the write', () => {
    const m = read('screens/MyMealsScreen.js');
    expect(m.indexOf('confirmItemsBeforeLogging(userId, asked')).toBeGreaterThan(-1);
    expect(m.indexOf('confirmItemsBeforeLogging(userId, asked')).toBeLessThan(m.indexOf('await logFoodEntries(userId, entries)'));
    const r = read('screens/MyRecipesScreen.js');
    expect(r.indexOf('confirmItemsBeforeLogging(userId, asked')).toBeGreaterThan(-1);
    expect(r.indexOf('confirmItemsBeforeLogging(userId, asked')).toBeLessThan(r.indexOf('await applyRecipeToDiary('));
  });

  test('food search: scan and detail confirm, suggested meal, suggested food, typed lines', () => {
    const f = read('screens/FoodSearchScreen.js');
    expect(fn(f, 'async function confirmLog(')).toMatch(/confirmAllergen\(food\)/);
    // RE-POINTED (recipe ideas): a suggested meal and a recipe idea ask through one shared step.
    expect(fn(f, 'async function logCuratedMeal(')).toMatch(/confirmCuratedMeal/);
    expect(fn(read('lib/food/curatedMealActions.js'), 'function confirmCuratedMeal(')).toMatch(/confirmItemsBeforeLogging/);
    // Every "+", a suggested food's too, is this one write.
    expect(fn(f, 'async function quickLogFood(')).toMatch(/confirmAllergen\(food\)/);
    expect(fn(f, 'async function addLineReview(')).toMatch(/confirmFoodBeforeLogging/);
    // The scan lands on this screen's detail sheet, whose save is confirmLog above; it never writes itself.
    expect(read('screens/ScanBarcodeScreen.js')).toMatch(/navigation\.replace\('FoodSearch', \{\s*mealSlot, entryDate, scannedFood: food/);
    expect(read('screens/ScanBarcodeScreen.js')).not.toMatch(/logFoodEntr/);
  });

  test('the food detail sheet says when the food matches an allergen the person set', () => {
    const s = read('components/food/FoodDetailSheet.js');
    // Re-pinned 2026-12-20: usability round one (F5, N-032: the name line plus the pack lines).
    expect(s).toMatch(/allergenWarningLines\(all\)/);
    expect(s).toMatch(/allergenHitDetails\(food, allergenTags\), \.\.\.recipeHits/);
    expect(s).toMatch(/testID="food-sheet-allergen"/);
  });

  test('My meals claims the tap before the allergen lookup, so a double tap writes once', () => {
    const m = read('screens/MyMealsScreen.js');
    const claim = m.indexOf('loggingRef.current = meal.id');
    expect(claim).toBeGreaterThan(-1);
    expect(claim).toBeLessThan(m.indexOf('await confirmItemsBeforeLogging(userId, asked'));
    expect(m).toMatch(/if \(!go\) \{\s*loggingRef\.current = null;/);
  });

  test('planned meals marked eaten ask first: day, one meal and the weekly check-in', () => {
    const d = read('screens/DiaryScreen.js');
    expect(fn(d, 'const handleConfirmPlanned = useCallback')).toMatch(/confirmPlannedBeforeEating[\s\S]*confirmPlannedDay/);
    expect(fn(d, 'const handleConfirmPlannedSlot = useCallback')).toMatch(/confirmPlannedBeforeEating[\s\S]*confirmPlannedDay/);
    expect(fn(read('screens/WeeklyCheckInScreen.js'), 'const handleConfirmPlannedWeek = useCallback')).toMatch(/confirmPlannedBeforeEating[\s\S]*confirmPlannedDay/);
  });

  test('sweep: every screen and component that writes food to the diary is guarded or named as exempt with a reason', () => {
    const writer = /logFoodEntries?\(|applyRecipeToDiary\(|applyCuratedMealToDiary\(|applySavedMealToDiary\(|copyEntriesToDate\(|confirmPlannedDay\(|confirmPlannedEntry\(|importHistoryFlow/;
    // Each exemption writes nothing new that the person did not themselves type, scan into their own food,
    // import as history, or already log (an edit of an existing entry).
    const exempt = {
      'AddCustomFoodScreen.js': 'the person\'s own food, typed or read from their label',
      'ImportHistorySheet.js': 'imports the person\'s past history from a file; not a new log',
      'SettingsDataScreen.js': 'opens the history import; not a new log',
      'DiaryScreen.js': 'guarded per path above; the edit sheet changes an entry already in the diary',
    };
    const found = [];
    for (const dir of ['screens', 'components']) {
      const root = path.join(__dirname, '../../../', dir);
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
        const f = path.join(d, e.name);
        if (e.isDirectory()) { if (e.name !== '__tests__') walk(f); return; }
        if (!e.name.endsWith('.js')) return;
        const src = fs.readFileSync(f, 'utf8');
        if (writer.test(src)) found.push([e.name, src]);
      });
      walk(root);
    }
    for (const [name, src] of found) {
      if (exempt[name] && name !== 'DiaryScreen.js') continue; // reasons above
      expect([name, /allergenGuard|confirmAllergen/.test(src)]).toEqual([name, true]);
    }
  });
});

describe('recipes and planned meals (review findings 2 and 3)', () => {
  test('a recipe ref is expanded into its ingredients, so the cheese in a recipe asks for milk', async () => {
    const foods = await foodsForItems('u1', [{ foodRef: 'recipe:r1' }]);
    expect(foods.map((f) => f.name)).toEqual(['Pasta bake', 'Mature cheddar', 'Penne']);
    mockAlert.mockClear();
    const p = confirmItemsBeforeLogging('u1', [{ foodRef: 'recipe:r1' }], ['milk'], { groupName: 'Pasta bake' });
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    answer(0);
    await expect(p).resolves.toBe(false);
  });

  test('marking planned meals eaten asks only for planned rows in the chosen meal', async () => {
    const p = confirmPlannedBeforeEating('u1', ['2026-12-01'], ['milk'], { mealSlot: 'lunch' });
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    answer(1);
    await expect(p).resolves.toBe(true);
    mockAlert.mockClear();
    // dinner has one planned row (rice) and one eaten cheddar row: only the planned row counts
    await expect(confirmPlannedBeforeEating('u1', '2026-12-01', ['milk'], { mealSlot: 'dinner' })).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
    await expect(confirmPlannedBeforeEating('u1', '2026-12-01', [], {})).resolves.toBe(true);
  });
});

describe('planned confirm claims the tap (double tap shows one ask)', () => {
  test('all three DiaryScreen planned confirms (the day, a meal, one food) take and release one shared claim', () => {
    const d = fs.readFileSync(path.join(__dirname, '../../../screens/DiaryScreen.js'), 'utf8');
    expect(d.match(/confirmingPlannedRef\.current = true/g)).toHaveLength(3);
    expect(d.match(/confirmingPlannedRef\.current = false/g)).toHaveLength(3);
  });
});
