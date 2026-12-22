/**
 * food/curatedMealActions.js
 *
 * What every surface that offers a curated meal to the person shares: which
 * meals may be offered (their diet, avoid list, allergens and "don't suggest"
 * foods), the allergen question before one is logged, and keeping one as a
 * recipe of their own. Used by the add screen's Suggested tab
 * (FoodSearchScreen) and the recipe ideas on MyRecipesScreen, so the two can
 * never disagree about what is safe to offer.
 */
import { CURATED_MEALS, mealItems, getCuratedCandidates } from './curatedMeals';
import { getMealMethod } from './mealMethods';
import { joinRecipeNotes } from './recipeMethod';
import { withDoNotSuggest } from './mealPlanService';
import { confirmItemsBeforeLogging } from './allergenGuard';
import { createRecipe, deleteRecipe, listRecipes, setRecipeIngredients } from './db';
import { audit } from '../observability';

/** The diet and exclusions handed to getCuratedCandidates. */
export function curatedCandidateFilters(userProfile, dislikeRefs) {
  return {
    diet: userProfile?.dietPreference ?? 'omnivore',
    ...withDoNotSuggest(
      {
        excludeFoodKeys: userProfile?.mealPlanExcludeFoods,
        excludeTags: userProfile?.mealPlanExcludeTags,
      },
      [...(dislikeRefs ?? [])],
    ),
  };
}

/** The choices over the recipe ideas. Around training counts as a snack. */
export const IDEA_FILTERS = Object.freeze([
  { value: 'all', label: 'All', slots: null },
  { value: 'breakfast', label: 'Breakfast', slots: ['breakfast'] },
  { value: 'main', label: 'Lunch and dinner', slots: ['lunch', 'dinner'] },
  { value: 'snack', label: 'Snacks', slots: ['snack', 'preworkout', 'postworkout'] },
]);

/**
 * The recipe ideas for one person and one filter: every curated meal they may
 * be offered, as getCuratedCandidates shapes it, with its macros as `macros`
 * (what CuratedMealSheet reads) and its method.
 */
export function curatedIdeas({ userProfile, dislikeRefs, filter = 'all' } = {}) {
  const slots = IDEA_FILTERS.find((f) => f.value === filter)?.slots ?? null;
  return getCuratedCandidates(curatedCandidateFilters(userProfile, dislikeRefs))
    .filter((meal) => !slots || meal.slots.some((s) => slots.includes(s)))
    .map((meal) => ({ ...meal, macros: meal.totals, method: getMealMethod(meal.id) }));
}

/**
 * The step every "add this meal to my diary" takes before it writes: the usage
 * record, then the allergen question (LOC-1207, F-260). Resolves true to go on.
 */
export function confirmCuratedMeal(userId, meal, { mealSlot, allergenTags }) {
  audit('food.suggestMeal', { mealId: meal.id, mealSlot, itemCount: meal.itemCount });
  const def = CURATED_MEALS.find((m) => m.id === meal.id);
  return confirmItemsBeforeLogging(userId, def ? mealItems(def) : [], allergenTags, { groupName: meal.name });
}

/**
 * Keep a curated meal as one of the person's own recipes: one serving, its foods
 * at the grams shown (the same `curated:<key>` refs the diary logs), and its
 * method at the end of the notes. A recipe of the same name is never doubled.
 * @returns {Promise<'saved'|'exists'>}
 */
export async function saveCuratedMealAsRecipe(userId, mealId) {
  const meal = CURATED_MEALS.find((m) => m.id === mealId);
  if (!meal) throw new Error('saveCuratedMealAsRecipe: unknown meal');
  const wanted = meal.name.trim().toLowerCase();
  const existing = await listRecipes(userId);
  if ((existing ?? []).some((r) => String(r.name ?? '').trim().toLowerCase() === wanted)) return 'exists';
  const id = await createRecipe(userId, {
    name: meal.name,
    totalServings: 1,
    notes: joinRecipeNotes({ notes: '', steps: getMealMethod(mealId)?.steps }) || null,
  });
  try {
    await setRecipeIngredients(userId, id, mealItems(meal).map((it) => ({ food_ref: it.foodRef, quantity_g: it.quantityG })));
  } catch (e) {
    // A recipe with no ingredients cannot be logged, so none is left behind.
    await deleteRecipe(userId, id).catch(() => { /* the failure below is the one reported */ });
    throw e;
  }
  return 'saved';
}
