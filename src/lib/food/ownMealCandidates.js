/**
 * food/ownMealCandidates.js
 *
 * The person's own recipes and saved meals as candidates for the add screen's
 * suggestion list (mealSuggest.suggestScaledMeal). One portion is one serving
 * of a recipe, or a saved meal as stored. Each candidate carries how it reads
 * and what it writes at a given size, worked out by the same maths a manual
 * log uses: a recipe as applyRecipeToDiary writes it, a saved meal as its
 * sheet writes it (scaleDrafts).
 *
 * A recipe or meal holding a food the person has ruled out is left out: the
 * same predicate the curated candidates pass, plus a match of the food's name
 * or pack data against their allergens, since their own foods carry no tags.
 * A recipe with an ingredient that no longer resolves is left out too: it cannot
 * be judged, and its figures would be short. When the foods cannot be read,
 * nothing is offered.
 */
import { listRecipes, listSavedMeals, getRecipeWithIngredients, getMealRefsLastLogged } from './db';
import { resolveFoodRefs } from './sources/localCache';
import { foodRefExcluded } from './foodRoles';
import { allergenHits } from './allergenMatch';
import { ensurePackTagsLoaded } from './packAllergenStore';
import { scaleMacros } from './macros';
import { draftsFromItems, draftMacros, draftTotals, draftsToEntries, scaleDrafts } from './savedMealItems';
import { splitRecipeNotes } from './recipeMethod';
import { logError } from '../errorLog';

/** The most of each kind offered, the most recently used or changed first. */
export const OWN_MEALS_CAP = 12;

async function read(fn, what) {
  try {
    return (await fn()) ?? [];
  } catch (e) {
    logError('ownMealCandidates.read', e, { what });
    return [];
  }
}

function latest(rows, prefix, used) {
  const at = (r) => Math.max(Number(r.updated_at) || 0, used.get(`${prefix}${r.id}`) || 0);
  return [...rows].sort((a, b) => at(b) - at(a)).slice(0, OWN_MEALS_CAP);
}

function recipeCandidate(recipe, ingredients, foods) {
  const ref = `recipe:${recipe.id}`;
  const food = foods.get(ref);
  // No serving weight: applyRecipeToDiary would write nothing.
  if (!food || !(Number(food.serving_g) > 0)) return null;
  const servings = Math.max(Number(recipe.total_servings) || 1, 0.01);
  const gramsAt = (factor) => Math.round(food.serving_g * factor * 10) / 10;
  const macrosAt = (factor) => {
    const m = scaleMacros(food, gramsAt(factor));
    return { kcal: m.kcal, protein: m.proteinG, carbs: m.carbsG, fat: m.fatG };
  };
  const totals = macrosAt(1);
  if (!(totals.kcal > 0)) return null;
  return {
    id: recipe.id,
    kind: 'recipe',
    name: recipe.name,
    itemCount: ingredients.length,
    totals,
    macrosAt,
    steps: splitRecipeNotes(recipe.notes).steps,
    askItems: [{ foodRef: ref, name: recipe.name }],
    itemsAt: (factor) => ingredients.map((ing, i) => {
      const found = foods.get(String(ing.food_ref));
      const grams = ((Number(ing.quantity_g) || 0) * factor) / servings;
      return {
        key: `${ref}-${i}`,
        foodRef: ing.food_ref,
        name: found?.name ?? 'Food',
        quantityG: Math.max(1, Math.round(grams)),
        kcal: Math.round(((Number(found?.kcal_100g) || 0) * grams) / 100),
      };
    }),
    // The plate's row shape, for a log made with other foods still waiting.
    rowAt: (factor) => ({
      food: { food_ref: ref, name: recipe.name },
      quantityG: gramsAt(factor),
      ...scaleMacros(food, gramsAt(factor)),
    }),
  };
}

function savedMealCandidate(meal, foods) {
  const drafts = draftsFromItems(meal.items);
  if (!drafts.length) return null;
  const totals = draftTotals(drafts);
  if (!(totals.kcal > 0) && !(totals.protein > 0)) return null;
  return {
    id: meal.id,
    kind: 'saved',
    name: meal.name,
    itemCount: drafts.length,
    totals,
    macrosAt: (factor) => draftTotals(scaleDrafts(drafts, factor)),
    askItems: drafts.map((d) => ({ foodRef: d.foodRef, name: d.name })),
    itemsAt: (factor) => scaleDrafts(drafts, factor).map((d) => ({
      key: d.key,
      foodRef: d.foodRef,
      name: foods.get(d.foodRef)?.name ?? d.name,
      fixed: d.fixed,
      quantityG: d.quantityG,
      kcal: draftMacros(d).kcal,
    })),
    entriesAt: (factor, where) => draftsToEntries(scaleDrafts(drafts, factor), where),
  };
}

/**
 * @param {string} userId
 * @param {{ excludeFoodKeys?: string[], excludeTags?: string[] }} exclude
 *        the curated candidates' own filters (curatedCandidateFilters)
 * @returns {Promise<object[]>} candidates for rankSuggestions' `savedMeals`
 */
export async function loadOwnMealCandidates(userId, exclude = {}) {
  if (!userId) return [];
  const [allRecipes, allMeals, recency] = await Promise.all([
    read(() => listRecipes(userId), 'recipes'),
    read(() => listSavedMeals(userId), 'savedMeals'),
    read(() => getMealRefsLastLogged(userId), 'recency'),
  ]);
  if (!allRecipes.length && !allMeals.length) return [];
  const used = new Map(recency.map((r) => [r.food_ref, Number(r.last_logged_at) || 0]));
  const recipes = latest(allRecipes, 'recipe:', used);
  const meals = latest(allMeals, 'meal:', used);
  const tags = Array.isArray(exclude.excludeTags) ? exclude.excludeTags : [];

  try {
    // Every recipe on offer, and any recipe a saved meal holds, by its foods.
    const recipeIds = new Set(recipes.map((r) => r.id));
    for (const meal of meals) {
      for (const it of meal.items ?? []) {
        const ref = String(it?.foodRef ?? '');
        if (ref.startsWith('recipe:')) recipeIds.add(ref.slice('recipe:'.length));
      }
    }
    const inside = new Map();
    await Promise.all([...recipeIds].map(async (id) => {
      const full = await getRecipeWithIngredients(userId, id);
      inside.set(id, (full?.ingredients ?? [])
        .filter((i) => i?.food_ref));
    }));
    const refs = [
      ...recipes.map((r) => `recipe:${r.id}`),
      ...meals.flatMap((m) => (m.items ?? []).map((it) => it?.foodRef).filter(Boolean)),
      ...[...inside.values()].flat().map((i) => i.food_ref),
    ];
    const foods = await resolveFoodRefs(userId, refs);
    if (tags.length) await ensurePackTagsLoaded();

    const ruledOut = (ref, storedName) => {
      if (foodRefExcluded(ref, exclude)) return true;
      if (!tags.length) return false;
      const found = foods.get(String(ref));
      return allergenHits({ ...(found ?? {}), food_ref: ref, name: found?.name ?? storedName ?? null }, tags).length > 0;
    };
    // An ingredient that does not resolve (or a recipe inside a recipe, which is not looked into).
    const hasUnjudged = (id) => (inside.get(id) ?? [])
      .some((i) => String(i.food_ref).startsWith('recipe:') || !foods.get(String(i.food_ref)));
    const holdsRuledOut = (ref, storedName) => {
      if (ruledOut(ref, storedName)) return true;
      const key = String(ref);
      if (!key.startsWith('recipe:')) {
        // With an allergen set, a food whose pack data cannot be read is not offered. Quick adds have none.
        return tags.length > 0 && !key.startsWith('quick:') && !foods.get(key);
      }
      const id = key.slice('recipe:'.length);
      return !foods.get(key) || hasUnjudged(id) || (inside.get(id) ?? []).some((i) => ruledOut(i.food_ref));
    };

    return [
      ...recipes
        .filter((r) => !holdsRuledOut(`recipe:${r.id}`, r.name))
        .map((r) => recipeCandidate(r, inside.get(r.id) ?? [], foods)),
      ...meals
        .filter((m) => !foodRefExcluded(`meal:${m.id}`, exclude)
          && !(m.items ?? []).some((it) => holdsRuledOut(it?.foodRef, it?.name)))
        .map((m) => savedMealCandidate(m, foods)),
    ].filter(Boolean);
  } catch (e) {
    logError('ownMealCandidates.load', e);
    return [];
  }
}
