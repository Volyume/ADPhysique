/**
 * L05-D1/D6 (design-usability audit 2026-07-09): re-confirmed by the
 * write-affordance build. The single quiet "Add food" action stays exactly
 * as pinned below - MealSection now also adds a decorative chevron to each
 * logged row (clearer edit affordance, entries.map block) and the DiaryScreen
 * call site keeps a doc comment on why onSavedMeals/onScan/onQuickAdd stay
 * wired-but-unused. Neither change touches anything this file asserts.
 *
 * RE-POINTED (D230 R4, food level-up 2026-10-16): the one quiet "Add food"
 * CTA is now the house Button (variant secondary: the base surface, the
 * border, an ink label and an ink search glyph, at the 48 dp target)
 * instead of a hand-rolled TouchableOpacity that restyled itself to look
 * like one. The truths pinned are the same: one centred add-food action,
 * the search glyph in ink (never amber), a full touch target, no icon pile
 * and none of the retired saved / barcode / quick-add buttons.
 */
import fs from 'fs';
import path from 'path';

const MEAL_SECTION = fs.readFileSync(
  path.join(__dirname, '..', 'food', 'MealSection.js'),
  'utf8',
);
const CURATED_MEAL_SHEET = fs.readFileSync(
  path.join(__dirname, '..', 'food', 'CuratedMealSheet.js'),
  'utf8',
);

describe('Eat meal-card polish', () => {
  test('empty meal cards keep one centred add-food CTA without an icon pile', () => {
    // 2026-07-10 (CP-10 stage 4 batch C, theming): the call sites now carry
    // a live-theme override alongside the frozen style/colour (array form,
    // `t.colors.X` for the icon prop), so the pins match that form instead
    // of the bare `styles.X`/`colors.X` references. Same call sites, same
    // frozen style objects underneath, still asserted below.
    // RE-POINTED (LOC-865 piece 8, F-265): ONE shared text action, titled "Add food", with the plus glyph, beside
    // the meal name on its own row (the approved Diary); never a full-width pill, never an icon pile.
    // RE-POINTED (kit pass on the tab roots): the same one action is now the kit's compact outlined button.
    expect(MEAL_SECTION).toMatch(/<Button\s+variant="tertiary"\s+size="sm"\s+fullWidth=\{false\}\s+title="Add"\s+icon="add"/);
    expect((MEAL_SECTION.match(/title="Add"/g) || []).length).toBe(1);
    expect(MEAL_SECTION).toContain('accessibilityLabel={`Add food to ${slot.label}`}');
    expect(MEAL_SECTION).toContain('style={styles.addFood}');
    // RE-ANCHORED (founder ruling, 26 Dec 2026): the rows have no chevron column, so "Add" ends on the card's own right edge; a meal
    // with food has one "Add food" on its last line instead.
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): "Add" fills the header's height, so its label sits level with the meal's name.
    expect(MEAL_SECTION).toContain("addFood: { flexShrink: 0, alignSelf: 'stretch' }");
    expect((MEAL_SECTION.match(/title="Add food"/g) || []).length).toBe(1);
    expect(MEAL_SECTION).not.toContain('style={styles.shortcutButton}');
    expect(MEAL_SECTION).not.toContain('accessibilityLabel={`Add saved meal to ${slot.label}`}');
    expect(MEAL_SECTION).not.toContain('accessibilityLabel={`Scan barcode for ${slot.label}`}');
    expect(MEAL_SECTION).not.toContain('accessibilityLabel={`Quick add to ${slot.label}`}');
    expect(MEAL_SECTION).not.toContain('Nothing logged yet.');
    expect(MEAL_SECTION).not.toContain('<Text style={styles.actionButtonText}>Saved</Text>');
    expect(MEAL_SECTION).not.toContain('<Text style={styles.actionButtonText}>Barcode</Text>');
    expect(MEAL_SECTION).not.toContain('<Text style={styles.actionButtonText}>Quick add</Text>');
    expect(MEAL_SECTION).not.toContain('addFoodText: { ...type.label, color: colors.onPrimary }');
  });

  test('curated meal sheet says it adds to the diary, not Log Meal 4 style copy', () => {
    // RE-POINTED under LOC-399 (P1-07): the hyphen join became the one middle-dot join (joinDot).
    expect(CURATED_MEAL_SHEET).toContain("joinDot('Adds to your diary'");
    // RE-POINTED (22 Dec 2026): the add is the sheet's one primary kit Button, named for the meal it adds to.
    // RE-ANCHORED (founder ruling 26 Dec 2026: flat diary by default, grouping optional): through the one helper, "Add" when no meal is shown.
    expect(CURATED_MEAL_SHEET).toContain('title={addTitle(mealLabel)}');
    expect(CURATED_MEAL_SHEET).toContain('accessibilityLabel={`Add ${meal.name}${toMeal(mealLabel)}`}');
    expect(CURATED_MEAL_SHEET).not.toContain('Log meal</Text>');
    expect(CURATED_MEAL_SHEET).not.toContain('accessibilityLabel={`Log ${meal.name}`}');
  });
});
