/**
 * The one allergen check every way of logging food goes through (LOC-1207, register F-260).
 *
 * LOC-1024 built the match and used it in food search only. The barcode scan, the one-tap usual and
 * yesterday chips, the hour's meal suggestion, My meals, My recipes and the food detail sheet wrote
 * to the diary without asking. Each of those now calls `confirmAllergenBeforeLogging` (a single food
 * or a group of foods, resolved from their refs) and logs only when it resolves true. It never says a
 * food is safe: no match means the name does not mention the allergen. Pure matching lives in
 * allergenMatch.js; this file adds the ask and the ref lookup.
 */
import { appAlert } from '../../components/AppAlert';
import { logError } from '../errorLog';
import { ensurePackTagsLoaded } from './packAllergenStore';
import { allergenHits, allergenHitDetails, allergenMatchesIn, allergenGroupConfirmCopy } from './allergenMatch';
import { resolveFoodRefs } from './sources/localCache';
import { getRecipeWithIngredients, getFoodEntriesForDay } from './db';

/** The person's allergen tags from their profile, [] when none are set. */
const NO_TAGS = Object.freeze([]); // one shared empty list, so a store selector returns a stable value
export function allergenTagsOf(profile) {
  return Array.isArray(profile?.mealPlanExcludeTags) ? profile.mealPlanExcludeTags : NO_TAGS;
}

/**
 * Foods for a list of `{ foodRef, name? }` items. A ref the library cannot resolve still carries its stored
 * name, so a deleted food is still matched on the name it was saved with.
 */
export async function foodsForItems(userId, items) {
  const list = (items ?? []).filter((it) => it && (it.foodRef || it.food_ref));
  const refs = list.map((it) => it.foodRef ?? it.food_ref);
  let map = new Map();
  try { map = await resolveFoodRefs(userId, refs); } catch (e) { logError('allergenGuard.resolve', e, { count: refs.length }); }
  const foods = list.map((it) => {
    const ref = it.foodRef ?? it.food_ref;
    const found = map.get(String(ref));
    return { ...(found ?? {}), food_ref: ref, name: found?.name ?? it.name ?? null, brand: found?.brand ?? it.brand ?? null };
  });
  return expandRecipeFoods(userId, foods);
}

/**
 * A `recipe:<id>` food carries its allergens in its ingredients: return `foods` plus each recipe's
 * ingredients (one level; the recipe builder does not nest recipes), so every path, single food or
 * group, checks a recipe the same way as My recipes.
 */
export async function expandRecipeFoods(userId, foods) {
  const out = [...foods];
  for (const f of foods) {
    const ref = String(f?.food_ref ?? '');
    if (!ref.startsWith('recipe:')) continue;
    try {
      const full = await getRecipeWithIngredients(userId, ref.slice('recipe:'.length));
      const inner = (full?.ingredients ?? []).filter((i) => i?.food_ref && !String(i.food_ref).startsWith('recipe:'));
      if (inner.length) {
        const innerMap = await resolveFoodRefs(userId, inner.map((i) => i.food_ref));
        for (const i of inner) {
          const hit = innerMap.get(String(i.food_ref));
          out.push({ ...(hit ?? {}), food_ref: i.food_ref, name: hit?.name ?? null, brand: hit?.brand ?? null });
        }
      }
    } catch (e) { logError('allergenGuard.recipe', e, { ref }); }
  }
  return out;
}

/**
 * The allergen tags (of `tags`) a food matches, by its own name or, for a recipe, its ingredients.
 * The food detail sheet uses it for its warning line.
 */
export async function allergenHitsForFood(userId, food, tags) {
  if (!food || !Array.isArray(tags) || tags.length === 0) return [];
  await ensurePackTagsLoaded(); // F5-5: stored pack tags must be in before the check
  const expanded = await expandRecipeFoods(userId, [food]);
  return Array.from(new Set(expanded.flatMap((f) => allergenHits(f, tags))));
}

/**
 * Ask before logging when any of `foods` matches an allergen in `tags`. Resolves true to go on.
 * `groupName` names a saved meal, recipe or day-part so the copy says what is being added.
 */
export function confirmAllergenBeforeLogging(foods, tags, { groupName = null } = {}) {
  const list = Array.isArray(foods) ? foods : [foods];
  const matches = allergenMatchesIn(list, tags);
  if (matches.length === 0) return Promise.resolve(true);
  const copy = allergenGroupConfirmCopy(matches, groupName);
  return new Promise((resolve) => {
    appAlert(copy.title, copy.message, [
      { text: copy.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: copy.confirm, onPress: () => resolve(true) },
    ], { onDismiss: () => resolve(false) });
  });
}

/**
 * The one guard for a single food (or typed lines) that is already resolved: a recipe food is expanded
 * into its ingredients first, so a recipe is asked about the same on every path.
 */
export async function confirmFoodBeforeLogging(userId, foods, tags, opts) {
  if (!Array.isArray(tags) || tags.length === 0) return true;
  const list = Array.isArray(foods) ? foods : [foods];
  await ensurePackTagsLoaded(); // F5-5: a check right after launch must already see stored pack tags
  return confirmAllergenBeforeLogging(await expandRecipeFoods(userId, list), tags, opts);
}

/** Resolve `items` then confirm: the form the group paths (saved meal, recipe, copied meal) use. */
export async function confirmItemsBeforeLogging(userId, items, tags, opts) {
  if (!Array.isArray(tags) || tags.length === 0) return true;
  await ensurePackTagsLoaded(); // F5-5
  return confirmAllergenBeforeLogging(await foodsForItems(userId, items), tags, opts);
}

/**
 * Marking planned meals as eaten turns plan rows into logged food (confirmPlannedDay). The plan was
 * filtered by curated tags only when it was built, so ask here too. `mealSlot` null checks the whole day.
 * Each day in `dates` is read; one ask covers them all.
 */
export async function confirmPlannedBeforeEating(userId, dates, tags, { mealSlot = null, groupName = null } = {}) {
  if (!Array.isArray(tags) || tags.length === 0) return true;
  const items = [];
  for (const day of [].concat(dates)) {
    // eslint-disable-next-line no-await-in-loop
    const rows = await getFoodEntriesForDay(userId, day);
    for (const r of rows) {
      if (Number(r.is_planned) === 1 && (!mealSlot || r.meal_slot === mealSlot)) items.push({ foodRef: r.food_ref, name: r.name ?? r.food_name ?? null });
    }
  }
  if (items.length === 0) return true;
  return confirmItemsBeforeLogging(userId, items, tags, { groupName });
}

/**
 * The same check as `allergenHitsForFood`, with where each match came from ('name', 'pack', 'pack_traces'),
 * so the sheet can say "Pack data lists: ..." for pack matches. A recipe's ingredients bring their own pack data.
 */
export async function allergenDetailsForFood(userId, food, tags) {
  if (!food || !Array.isArray(tags) || tags.length === 0) return [];
  await ensurePackTagsLoaded(); // F5-5
  const expanded = await expandRecipeFoods(userId, [food]);
  const seen = new Set();
  const out = [];
  for (const f of expanded) {
    for (const d of allergenHitDetails(f, tags)) {
      const k = `${d.tag}|${d.source}`;
      if (!seen.has(k)) { seen.add(k); out.push(d); }
    }
  }
  return out;
}
