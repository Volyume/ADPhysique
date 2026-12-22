/**
 * food/mealSuggest.js
 *
 * Rule-based meal suggestions (no LLM). Given the macros remaining for
 * the day, rank the user's foods + saved meals by how well they fill the
 * gap, protein-first without blowing the calorie budget. Pure and
 * deterministic so it's fully unit-testable; the screen layer gathers and
 * normalises the candidate foods (favourites, frequents, recents, custom,
 * database) and saved meals, then calls rankSuggestions.
 *
 * Candidate shapes (normalised by the caller):
 *   food: { foodRef, name, kcal100, protein100, carbs100, fat100 }
 *   meal: { id, name, kind?, itemCount, items?, totals: { kcal, protein, carbs, fat }, macrosAt? }
 *         totals are ONE portion; `macrosAt(factor)` is given by a caller whose
 *         log rounds in its own way (own recipes and saved meals).
 *   targets/consumed: { kcal, protein, carbs, fat }
 */
import { resolveComponent } from './curatedFoods';
import { kitchenRound } from './gramSolve';

/** The sizes a whole meal or recipe can be suggested at. */
export const PORTION_FACTORS = Object.freeze([0.5, 0.75, 1, 1.25, 1.5, 2]);

const SIZE_WORDS = Object.freeze({
  0.5: ['Half a', ''],
  0.75: ['Three quarters of a', ''],
  1.25: ['One and a quarter', 's'],
  1.5: ['One and a half', 's'],
  2: ['Two', 's'],
});

/** A size in plain words ("One and a half portions"); null for one, or a size the list never offers. */
export function portionWords(factor, unit = 'portion') {
  const words = SIZE_WORDS[factor];
  return words ? `${words[0]} ${unit}${words[1]}` : null;
}

const round = (n) => Math.round(n);
const round1 = (n) => Math.round(n * 10) / 10;
const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);

/**
 * One meal's share of the remaining macros. Suggestions portion to what's
 * left divided by how many meals are still to come, so a pick fills a
 * single meal rather than the whole rest of the day. mealsLeft floors at 1.
 */
export function perMealMacros(remaining, mealsLeft) {
  const m = Math.max(1, Math.floor(num(mealsLeft)) || 1);
  return {
    kcal: num(remaining.kcal) / m,
    protein: num(remaining.protein) / m,
    carbs: num(remaining.carbs) / m,
    fat: num(remaining.fat) / m,
  };
}

/**
 * How many meals are still to come today: the planned meals per day
 * minus the distinct slots already logged, floored at 1 (you always
 * have at least the one you're logging now). Drives perMealMacros so a
 * suggestion fills one meal's share of what's left, not the whole day.
 */
export function mealsLeftToday(mealsPerDay, loggedSlots) {
  const per = Math.max(1, Math.floor(num(mealsPerDay)) || 0);
  const done = Array.isArray(loggedSlots) ? new Set(loggedSlots.filter(Boolean)).size : 0;
  return Math.max(1, per - done);
}

/**
 * Is a candidate appropriate for the meal slot being logged? A meal tags
 * the slots it suits (e.g. ['breakfast'] or ['lunch','dinner']). 'any' or
 * no tags means it fits any slot (so oats won't be offered at dinner, but
 * a chicken/rice bowl can be lunch or dinner). No slot requested = all pass.
 *
 * Two slot forms are accepted:
 *  - a STRING ('breakfast', 'lunch', ... or the diary's 'meal_N'). Bare
 *    numbered slots pass everything: the diary's flexible meal model carries
 *    no food character and ranking falls back to macro fit.
 *  - an ARRAY of allowed kinds (meal-plan rethink 2026-06-12): the PLAN's
 *    numbered slots keep their numbered labels but carry a position-derived
 *    character (Meal 1 places a breakfast meal; the final meal is a cooked
 *    main). A candidate passes when any of its tags is allowed. Untagged
 *    candidates pass here too; callers that need positive evidence (the
 *    assembler's greedy fill) check for tags themselves.
 */
export function slotMatches(candidateSlots, slot) {
  if (!slot) return true;
  if (Array.isArray(slot)) {
    if (!slot.length) return true;
    if (!Array.isArray(candidateSlots) || candidateSlots.length === 0) return true;
    return candidateSlots.includes('any') || slot.some((k) => candidateSlots.includes(k));
  }
  if (/^meal_\d+$/.test(slot)) return true;
  if (!Array.isArray(candidateSlots) || candidateSlots.length === 0) return true;
  return candidateSlots.includes(slot) || candidateSlots.includes('any');
}

/**
 * Macros still to eat today: target minus consumed, floored at 0 (you
 * can't "need" a negative amount).
 */
export function remainingMacros(targets, consumed) {
  const t = targets || {};
  const c = consumed || {};
  const sub = (a, b) => Math.max(0, num(a) - num(b));
  return {
    kcal: sub(t.kcal, c.kcal),
    protein: sub(t.protein, c.protein),
    carbs: sub(t.carbs, c.carbs),
    fat: sub(t.fat, c.fat),
  };
}

/**
 * How well a set of macros fits what's left. Protein-first: reward
 * filling the remaining protein (0..1), penalise overshooting the
 * remaining calories. Higher is better; can go negative on a big
 * overshoot so calorie-bombs sink below modest protein hits.
 *
 * Fat alignment (C/F split, report-grounded 2026-06-16): the curated library
 * carries a deliberate lean→balanced fat spread (per the UK bodybuilder research
 * report: "cuts lean on cod/white fish/chicken breast"; the macro skeleton keeps
 * a "small fat" that changes by composition). Selection previously ignored fat
 * entirely, so a day could stack lean meals and drift well under the engine's
 * fat target. We now nudge towards a candidate whose fat sits near this slot's
 * fat share. Bidirectional (both under- and over-fat are penalised), capped, and
 * weighted BELOW protein and overshoot so protein-first and the calorie band
 * stay dominant — no meal data and no target maths change.
 */
export function fitScore(remaining, macros) {
  const proteinTarget = Math.max(num(remaining.protein), 1);
  const proteinFill = Math.min(num(macros.protein), num(remaining.protein)) / proteinTarget;
  const kcalBudget = Math.max(num(remaining.kcal), 1);
  const kcalOver = Math.max(0, num(macros.kcal) - num(remaining.kcal));
  const overshoot = kcalOver / kcalBudget;
  const fatShare = Math.max(num(remaining.fat), 1);
  const fatMiss = Math.min(Math.abs(num(macros.fat) - num(remaining.fat)) / fatShare, 2);
  return proteinFill - 0.6 * overshoot - 0.30 * fatMiss;
}

/**
 * Suggest a single food at the quantity that best fills the gap. Targets
 * the remaining protein (the macro people most often chase), falling back
 * to calories for low-protein foods. Quantity is clamped to a sane
 * serving range and rounded to 5g. Returns null for a food with no usable
 * macros.
 */
export function suggestFood(remaining, food, { minG = 20, maxG = 400, maxKcal = null } = {}) {
  if (!food || !food.foodRef) return null;
  const p100 = num(food.protein100);
  const k100 = num(food.kcal100);
  if (p100 <= 0 && k100 <= 0) return null;

  let grams;
  if (p100 > 0 && remaining.protein > 0) {
    grams = (remaining.protein / p100) * 100;
  } else if (k100 > 0 && remaining.kcal > 0) {
    grams = (remaining.kcal / k100) * 100;
  } else {
    grams = 100;
  }
  grams = Math.round(Math.min(Math.max(grams, minG), maxG) / 5) * 5;
  // Nothing may pass what is left of the day: cap the weight, or drop the food.
  if (k100 > 0 && Number.isFinite(maxKcal)) {
    const cap = Math.floor(((Math.max(0, maxKcal) / k100) * 100) / 5) * 5;
    if (cap < minG) return null;
    grams = Math.min(grams, cap);
  }

  const f = grams / 100;
  const macros = {
    kcal: round(k100 * f),
    protein: round1(p100 * f),
    carbs: round1(num(food.carbs100) * f),
    fat: round1(num(food.fat100) * f),
  };
  return {
    kind: 'food',
    foodRef: food.foodRef,
    name: food.name,
    quantityG: grams,
    macros,
    score: fitScore(remaining, macros),
  };
}

/**
 * Score a saved meal by its fixed totals (no quantity choice).
 */
export function suggestMeal(remaining, meal) {
  if (!meal || !meal.id) return null;
  const macros = {
    kcal: round(num(meal.totals?.kcal)),
    protein: round1(num(meal.totals?.protein)),
    carbs: round1(num(meal.totals?.carbs)),
    fat: round1(num(meal.totals?.fat)),
  };
  return {
    kind: 'meal',
    id: meal.id,
    name: meal.name,
    itemCount: meal.itemCount,
    macros,
    score: fitScore(remaining, macros),
  };
}

const sumItems = (items) => (items || []).reduce((t, it) => ({
  kcal: t.kcal + num(it?.kcal),
  protein: t.protein + num(it?.proteinG),
  carbs: t.carbs + num(it?.carbsG),
  fat: t.fat + num(it?.fatG),
}), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

const isCuratedItems = (items) => Array.isArray(items) && items.length > 0
  && items.every((it) => String(it?.foodRef ?? '').startsWith('curated:'));

/**
 * A curated meal's foods at `factor` portions: each weight on the kitchen
 * scale's step (at least 1 g) with its figures from the food table, which is
 * what logging it writes. One portion is the library's own weights, untouched.
 */
export function scaleCuratedItems(items, factor) {
  if (factor === 1) return items || [];
  return (items || [])
    .map((it) => resolveComponent(
      String(it.foodRef).slice('curated:'.length),
      Math.max(1, kitchenRound(num(it.quantityG) * factor)),
    ))
    .filter(Boolean);
}

/** A meal's figures at `factor` portions, rounded as the rest of this file rounds. */
function sizedMacros(meal, factor) {
  let totals;
  let k = 1;
  if (typeof meal.macrosAt === 'function') {
    totals = meal.macrosAt(factor);
  } else if (factor !== 1 && isCuratedItems(meal.items)) {
    totals = sumItems(scaleCuratedItems(meal.items, factor));
  } else {
    totals = meal.totals ?? sumItems(meal.items);
    k = factor;
  }
  return {
    kcal: round(num(totals?.kcal) * k),
    protein: round1(num(totals?.protein) * k),
    carbs: round1(num(totals?.carbs) * k),
    fat: round1(num(totals?.fat) * k),
  };
}

/**
 * Size a whole meal or recipe: every factor is scored with fitScore against
 * `target` (one meal's share) and the best one wins, the size nearer one
 * portion on a tie. A size is only offered when its energy stays within
 * `maxKcal`, what is left (suggestFood is capped the same way). When no size fits, the meal is not suggested (null).
 */
export function suggestScaledMeal(meal, target, { factors = PORTION_FACTORS, maxKcal = target?.kcal } = {}) {
  if (!meal || !meal.id) return null;
  let best = null;
  for (const factor of factors) {
    const macros = sizedMacros(meal, factor);
    if (macros.kcal > num(maxKcal)) continue;
    const score = fitScore(target, macros);
    if (!best || score > best.score
      || (score === best.score && Math.abs(factor - 1) < Math.abs(best.factor - 1))) {
      best = { factor, macros, score };
    }
  }
  return best ? { ...meal, kind: meal.kind ?? 'meal', ...best } : null;
}

// One row per dish: a meal is one dish whether it is from the library, a recipe
// or a saved meal, and the person's own version is the one kept.
function dedupeByDish(rows) {
  const nameOf = (s) => (s.name || '').trim().toLowerCase();
  const isOwn = (s) => s.kind !== 'meal' && s.kind !== 'food';
  // The person's own meals and recipes are never hidden, even when two share a name.
  const ownNames = new Set(rows.filter(isOwn).map(nameOf));
  const seen = new Set();
  const out = [];
  for (const s of rows) {
    if (isOwn(s)) { out.push(s); continue; }
    const key = `${s.kind}:${nameOf(s)}`;
    if (seen.has(key)) continue;
    if (s.kind === 'meal' && ownNames.has(nameOf(s))) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

// The list when the day's figures are withheld (calm mode, an open ED flag, a
// positive screening score): nothing is sized, ranked or dropped by what is
// left. Whole meals at one portion and foods at their own serving, taken in turn
// from the person's meals, the library and their foods, in the order given.
function unsizedSuggestions({ savedMeals, foods, slot }) {
  const meals = savedMeals
    .filter((meal) => meal?.id && slotMatches(meal.slots, slot))
    .map((meal) => ({ ...meal, kind: meal.kind ?? 'meal', factor: 1, macros: sizedMacros(meal, 1) }));
  const singles = foods
    .filter((food) => food?.foodRef && slotMatches(food.slots, slot)
      && (num(food.kcal100) > 0 || num(food.protein100) > 0))
    .map((food) => {
      const grams = num(food.servingG) > 0 ? Math.round(num(food.servingG)) : 100;
      const f = grams / 100;
      return {
        kind: 'food',
        foodRef: food.foodRef,
        name: food.name,
        quantityG: grams,
        macros: {
          kcal: round(num(food.kcal100) * f),
          protein: round1(num(food.protein100) * f),
          carbs: round1(num(food.carbs100) * f),
          fat: round1(num(food.fat100) * f),
        },
      };
    });
  const turns = [meals.filter((m) => m.kind !== 'meal'), meals.filter((m) => m.kind === 'meal'), singles];
  const out = [];
  for (let i = 0; turns.some((list) => i < list.length); i += 1) {
    for (const list of turns) if (i < list.length) out.push(list[i]);
  }
  return out;
}

/**
 * Rank meals + foods by fit, best first, de-duped by name, capped at
 * `limit`. Scoring targets ONE meal's share of the day (remaining /
 * mealsLeft), and meals are filtered to the slot being logged so a pick
 * is both right-sized and right-timed (breakfast meals at breakfast).
 *
 * Returns { remaining, perMeal, suggestions }. When there's nothing
 * meaningful left to eat (under ~50 kcal and ~5g protein, e.g. already at
 * or over target) it returns no suggestions rather than padding the day.
 *
 * @param slot      meal slot being logged ('breakfast'|'lunch'|...) or null
 * @param mealsLeft how many meals remain today (default 1 = target whole remainder)
 * @param sizeMeals size each meal to fit (suggestScaledMeal); false for a
 *                  caller that shows no size and logs one portion
 * @param maxKcal   a tighter figure for what is left, when the caller shows one
 * @param withheld  the day's figures are withheld: see unsizedSuggestions
 */
export function rankSuggestions({ targets, consumed, savedMeals = [], foods = [], slot = null, mealsLeft = 1, limit = 8, sizeMeals = true, maxKcal = null, withheld = false } = {}) {
  const remaining = remainingMacros(targets, consumed);
  if (withheld) {
    const suggestions = dedupeByDish(unsizedSuggestions({ savedMeals, foods, slot })).slice(0, limit);
    return { remaining, perMeal: perMealMacros(remaining, mealsLeft), suggestions };
  }
  if (remaining.kcal < 50 && remaining.protein < 5) {
    return { remaining, perMeal: perMealMacros(remaining, mealsLeft), suggestions: [] };
  }

  // Score against a single meal's share, not the whole day's remainder.
  const perMeal = perMealMacros(remaining, mealsLeft);

  // A sized meal may not pass what is left of the day.
  const kcalLeft = Number.isFinite(maxKcal) ? Math.min(remaining.kcal, maxKcal) : remaining.kcal;

  const scored = [];
  for (const meal of savedMeals) {
    if (!slotMatches(meal?.slots, slot)) continue;
    const s = sizeMeals
      ? suggestScaledMeal(meal, perMeal, { maxKcal: kcalLeft })
      : suggestMeal(perMeal, meal);
    if (s) scored.push(s);
  }
  for (const food of foods) {
    if (!slotMatches(food?.slots, slot)) continue;
    const s = suggestFood(perMeal, food, { maxKcal: kcalLeft });
    if (s) scored.push(s);
  }

  scored.sort((a, b) => b.score - a.score);

  const deduped = dedupeByDish(scored);
  return { remaining, perMeal, suggestions: deduped.slice(0, limit) };
}
