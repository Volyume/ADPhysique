/**
 * Regression gate for §15 item 10: canonical food-logging tap count.
 *
 * This guards the number of user taps required to log a food into the diary
 * from the diary screen. The canonical path is:
 *   TAP #1: Tap "Add food" button in MealSection (on DiaryScreen)
 *   TAP #2: Tap a food row (on FoodSearchScreen) -> opens FoodDetailSheet
 *   TAP #3: Tap the "Add to <meal>" button (on FoodDetailSheet) -> logs the entry
 *
 * BASELINE: 3 taps (documented below at line ~62, TAP_BUDGET constant).
 *
 * If a future diary redesign changes the tap path, this test will fail,
 * forcing an explicit founder decision on whether the new count is
 * intentional or a regression. This is an INTERNAL benchmark, not a
 * user-facing feature — it pins implementation structure only.
 *
 * Source-level guard (regex): verification that each of the three tap points
 * exists and is wired as expected, using the same pattern as
 * DiaryScreen.daySwipe.guard.test.js.
 *
 * A raising of TAP_BUDGET requires a structured founder decision made
 * IN ADVANCE (per CLAUDE.md §4: "Multiple approaches → present them.
 * Anything bigger than a one-liner → plan first, wait for 'go'").
 *
 * L05-D1/D6 (design-usability audit 2026-07-09): re-confirmed by the
 * write-affordance build. TAP #1 is unchanged (the "Add food" button, its
 * addFoodButton style and onPress={onAdd} wiring); the new per-row edit
 * chevron and the DiaryScreen doc comment on the unused onSavedMeals/onScan/
 * onQuickAdd props do not touch any regex this file matches.
 *
 * RE-POINTED (D230 R4, food level-up 2026-10-16): TAP #1 is now the house
 * `Button` titled "Add food" (variant secondary, the search glyph, full
 * width at the 48 dp target) instead of a hand-rolled TouchableOpacity. It
 * is the same one tap with the same onPress wiring into onAdd, so the TAP #1
 * regexes below follow the new control and TAP_BUDGET stays 3; TAP #2 and
 * TAP #3 are untouched. D230 R1 also puts this button on every meal card of
 * an empty day (EmptyDiary's own "Add food" is retired), so the path is the
 * same three taps on every day.
 */
import fs from 'fs';
import path from 'path';

const DIARY_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'DiaryScreen.js'),
  'utf8',
);

const MEAL_SECTION_SRC = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'food', 'MealSection.js'),
  'utf8',
);

const FOOD_SEARCH_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'FoodSearchScreen.js'),
  'utf8',
);

const FOOD_DETAIL_SHEET_SRC = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'food', 'FoodDetailSheet.js'),
  'utf8',
);

// TAP_BUDGET: canonical baseline for logging a food from DiaryScreen.
// Raising this value requires an explicit founder decision (see CLAUDE.md §4).
const TAP_BUDGET = 3;

describe('DiaryScreen food-logging tap count (§15 item 10)', () => {
  describe(`baseline is TAP_BUDGET = ${TAP_BUDGET}`, () => {
    test('TAP #1: MealSection has a house Button labelled "Add food"', () => {
      // RE-POINTED (LOC-865 piece 8, F-265): "Add food" is the shared quiet text action beside the meal name
      // (`TextAction`, the one Button), no longer a full-width outlined pill. Still exactly ONE tap.
      // RE-POINTED (kit pass on the tab roots): the same action is the kit's compact outlined Button.
      expect(MEAL_SECTION_SRC).toMatch(/import Button from '\.\.\/Button';/);
      expect(MEAL_SECTION_SRC).toMatch(/styles\.addFood\b/);
      // ONE Button element carries the title and the onAdd wiring together.
      // Haptics completion pass (2026-07-10): a haptics.selection() call was
      // added alongside onAdd (neutral navigation into FoodSearchScreen,
      // not a log write); still exactly ONE tap, TAP_BUDGET unaffected, so
      // the regex tolerates the wrap without loosening the tap-count pin.
      expect(MEAL_SECTION_SRC).toMatch(
        /<Button[^>]*?title="Add food"[^>]*?onPress=\{\(\) => \{ (?:haptics\.selection\(\); )?onAdd\?\.\(\); \}\}[^>]*?\/>/,
      );
      expect(MEAL_SECTION_SRC).toMatch(/Add food/);
    });

    test('TAP #1: MealSection.onAdd is connected to DiaryScreen.addFood()', () => {
      expect(MEAL_SECTION_SRC).toMatch(/onAdd/);
      expect(DIARY_SRC).toMatch(/function addFood\(slot\)/);
      expect(DIARY_SRC).toMatch(/<MealSection/);
    });

    test('TAP #2: DiaryScreen.addFood() navigates to FoodSearch screen', () => {
      expect(DIARY_SRC).toMatch(
        /function addFood[\s\S]*?navigation\.navigate\('FoodSearch'/,
      );
      expect(DIARY_SRC).toMatch(/mealSlot.*?entryDate/);
    });

    test('TAP #2: FoodSearchScreen renders food rows with onPress handler', () => {
      expect(FOOD_SEARCH_SRC).toMatch(/FoodRow/);
      expect(FOOD_SEARCH_SRC).toMatch(/onPress=/);
      expect(FOOD_SEARCH_SRC).toMatch(/openPicker/);
    });

    test('TAP #2: Tapping a food row calls openPicker, which opens FoodDetailSheet', () => {
      expect(FOOD_SEARCH_SRC).toMatch(
        /openPicker[\s\S]*?\{[\s\S]*?setPicker/,
      );
      expect(FOOD_SEARCH_SRC).toMatch(/FoodDetailSheet[\s\S]*?food=\{picker/);
    });

    test('TAP #3: FoodDetailSheet has an "Add to <meal>" button wired to handleSave', () => {
      // D230 R5 (food level-up, 2026-10-16): the primary button names the
      // meal it adds to ("Add to Breakfast", through mealSlotLabel) instead
      // of "Add to diary". Still the one press that logs; TAP_BUDGET is
      // unchanged at 3.
      expect(FOOD_DETAIL_SHEET_SRC).toMatch(/`Add to \$\{mealSlotLabel\(mealSlot\)\}`/);
      expect(FOOD_DETAIL_SHEET_SRC).toMatch(/onPress=\{handleSave\}/);
      expect(FOOD_DETAIL_SHEET_SRC).toMatch(/Button/);
    });

    test('TAP #3: handleSave calls onSave with quantity, meal slot, and date', () => {
      expect(FOOD_DETAIL_SHEET_SRC).toMatch(
        /handleSave[\s\S]*?onSave[\s\S]*?quantityG[\s\S]*?mealSlot[\s\S]*?entryDate/,
      );
    });

    test('TAP #3: FoodSearchScreen.confirmLog receives onSave calls and logs the entry', () => {
      expect(FOOD_SEARCH_SRC).toMatch(/confirmLog/);
      expect(FOOD_SEARCH_SRC).toMatch(/logFoodEntry/);
      expect(FOOD_SEARCH_SRC).toMatch(/<FoodDetailSheet[\s\S]*?onSave=\{confirmLog\}/);
    });

    test('TAP #3: confirmLog shows a success toast with Undo, matching other diary log paths', () => {
      expect(FOOD_SEARCH_SRC).toMatch(/toast\.show/);
      expect(FOOD_SEARCH_SRC).toMatch(/added\./);
      expect(FOOD_SEARCH_SRC).toMatch(/variant.*?undo/);
    });
  });

  describe('repeat-food confirmation guard', () => {
    test('Recents, Favourites and Frequents still feed the browse rows', () => {
      expect(FOOD_SEARCH_SRC).toMatch(/lists: \{ recents, favourites: favouriteRows, frequents: frequentRows/);
    });

    test('repeat rows use the same row -> sheet -> confirm contract', () => {
      expect(FOOD_SEARCH_SRC).not.toMatch(/quickLogRelog/);
      expect(FOOD_SEARCH_SRC).toMatch(/onPress=\{\(\) => openPicker\(food\)\}/);
    });
  });

  describe('regression: tap count is immutable', () => {
    test(`TAP_BUDGET remains ${TAP_BUDGET} — raising it requires a founder decision (CLAUDE.md §4)`, () => {
      expect(TAP_BUDGET).toBe(3);
    });

    test('the three tap points exist in source (pins against silent refactor)', () => {
      // This is a summary guard: if any of the above specific tests fail,
      // this will too, but it reads more directly as a single assertion
      // that the full path is wired.
      const hasTap1 = MEAL_SECTION_SRC.includes('Add food') && MEAL_SECTION_SRC.includes('onAdd');
      const hasTap2 = FOOD_SEARCH_SRC.includes('openPicker');
      const hasTap3 = FOOD_DETAIL_SHEET_SRC.includes('onSave');
      expect(hasTap1 && hasTap2 && hasTap3).toBe(true);
    });
  });
});
