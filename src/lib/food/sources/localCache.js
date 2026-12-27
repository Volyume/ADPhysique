/**
 * Local SQLite cache source for the food waterfall.
 *
 * Step 1 of the lookup waterfall: search foods + custom_foods in the
 * client SQLite cache. Latency target: <50ms. Hits when the user has
 * previously logged the food, when another device has synced it down,
 * or when the bundled OFF / CoFID snapshot loaded on first run.
 *
 * Locked in FOOD_DATA_STRATEGY_LOCKED.md.
 */
import { db } from '../../database';
import { CURATED_FOODS } from '../curatedFoods';
import { microSqlColumns } from '../micronutrients';
import { normaliseCookedWeight } from '../recipeWeight';
import { barcodeVariants } from '../scanRead';

// The columns every search/lookup row carries. sodium_100g / sugar_100g ride
// along for the food-detail display rows (gap #16 sugars, E4 sodium):
// display-only; scaleSugarG/scaleSodiumMg treat null as "no data".
const FOOD_COL_LIST = [
  'serving_g', 'serving_label',
  'kcal_100g', 'protein_100g', 'carbs_100g', 'fat_100g', 'fibre_100g',
  'sodium_100g', 'sugar_100g',
];
const FOOD_COLS = FOOD_COL_LIST.join(', ');
const foodColsAs = (alias) => FOOD_COL_LIST.map((c) => `${alias}.${c}`).join(', ');
// custom_foods rows also carry portions_json (D230 R20), the second and third
// named portions, so every surface that opens a custom food (search, barcode,
// the diary's edit and list reads) offers them, not only the More tab. The
// `foods` table has no such column, so the global queries keep FOOD_COL_LIST.
const CUSTOM_FOOD_COL_LIST = [...FOOD_COL_LIST, 'portions_json'];
const CUSTOM_FOOD_COLS = CUSTOM_FOOD_COL_LIST.join(', ');
const customFoodColsAs = (alias) => CUSTOM_FOOD_COL_LIST.map((c) => `${alias}.${c}`).join(', ');

/**
 * Build an FTS5 MATCH expression from free text (E3): each word becomes a
 * quoted prefix token, so "chick brea" finds "Chicken Breast" and the porter
 * tokenizer's stemming covers inflections on whole words. Quoting neutralises
 * every FTS operator (AND/OR/NEAR/^/-), so user text can never be parsed as
 * query syntax. Returns null when nothing tokenisable remains.
 */
export function toFtsMatch(query) {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t.replace(/"/g, '')}"*`).join(' ');
}

/**
 * Search local foods + custom_foods by name (+ brand under FTS). E3: the
 * first attempt is the FTS5 index (word-prefix + porter stemming, bm25
 * relevance); if the index is unavailable (FTS5 not compiled in, or the
 * migration skipped it) the LIKE path below answers exactly as before.
 * Both paths return the same row shape, with `rank` 0 for an exact
 * name-prefix match and 1 otherwise — the waterfall's local-confidence
 * check reads it (see waterfall._localIsStrong).
 *
 * Customs rank first (user's own data), then globals.
 */
export async function searchLocalByName(userId, query, limit = 25) {
  const d = await db();
  const q = (query || '').trim().toLowerCase();
  if (q.length === 0) return [];

  const rows = await _searchByName(d, userId, q, limit);
  return _leadWithStaples(d, q, rows, limit);
}

async function _searchByName(d, userId, q, limit) {
  const match = toFtsMatch(q);
  if (match) {
    try {
      return await _searchFts(d, userId, q, match, limit);
    } catch (_) {
      // No FTS index on this install (or a match-syntax edge): the LIKE
      // fallback below is the complete pre-E3 behaviour.
    }
  }
  return _searchLike(d, userId, q, limit);
}

/**
 * A one-word staple ("chicken", "egg") leads with the generic table rows (emulator pass, 2026-12-23).
 *
 * The name order below cannot do this alone: branded products are literally named "chicken", so they count as the
 * plain food and, being the shortest names, come first; and among the generic rows the shortest are the odd ones
 * ("Chicken, skin, raw", "Potatoes, duchesse"). So up to STAPLE_LEAD unbranded, non-OpenFoodFacts rows headed by
 * the word are put first, everyday forms before the rest. The person's own foods stay above them, the other rows
 * keep their order below, and a query of two or more words is untouched.
 */
const STAPLE_LEAD = 8;
const STAPLE_LESS_USUAL = /meat and skin|with skin, meat|, skin,|skin only|weighed with|corn-fed|stir-fried|fried|roasted in|duchesse|wedges|mashed|homemade|retail|takeaway|\bbake$|, dried$|^(eggs|milk)\b.*\bdried\b|\byolk\b|fat, average|\bcooking\b|stewed|filled|stuffed|^eggs, (duck|quail|turkey)|^eggs, chicken, white/;
const STAPLE_FIRST_CHOICE = /grilled without skin|whole, boiled|meat, average|eating, raw, flesh and skin$|standard, raw|cheddar, english|pasta, white, dried, boiled|beef, mince, raw$/;
const STAPLE_EVERYDAY = /\baverage\b|flesh only|meat only|\bboiled\b/;
function _stapleScore(name) {
  const n = name.toLowerCase();
  return (STAPLE_LESS_USUAL.test(n) ? 10 : 0) - (STAPLE_FIRST_CHOICE.test(n) ? 2 : 0) - (STAPLE_EVERYDAY.test(n) ? 1 : 0);
}

async function _leadWithStaples(d, q, rows, limit) {
  if (/\s/.test(q)) return rows;
  const found = await d.getAllAsync(
    `SELECT
       'global:' || id AS food_ref, source, name, brand,
       ${FOOD_COLS},
       source_id, barcode_ean, fetched_at,
       CASE WHEN lower(name) LIKE ? THEN 0 ELSE 1 END AS rank
     FROM foods
     WHERE (brand IS NULL OR trim(brand) = '') AND COALESCE(source, '') <> 'off'
       AND ${plainFoodFirst('name')} = 0`,
    [`${q}%`, ...plainFoodParams(q)]
  );
  if (found.length === 0) return rows;
  const lead = found
    .map((r) => ({ r, score: _stapleScore(r.name) }))
    .sort((a, b) => a.score - b.score || a.r.name.localeCompare(b.r.name))
    .slice(0, STAPLE_LEAD)
    .map((x) => x.r);
  const leading = new Set(lead.map((r) => r.food_ref));
  const own = rows.filter((r) => r.source === 'custom');
  const rest = rows.filter((r) => r.source !== 'custom' && !leading.has(r.food_ref));
  return [...own, ...lead, ...rest].slice(0, limit);
}

/**
 * The plain food before the dishes made with it (emulator pass, 2026-12-23).
 *
 * The food tables name a plain food head first, then what was done to it: "Chicken, breast, grilled without skin,
 * meat only", "Eggs, chicken, whole, boiled", "Bananas, flesh only". The ordering below this one prefers short
 * names, so "chicken" listed chasseur, fricassee, satay and branded slices before any plain chicken. A row counts
 * as the plain food when its name IS the query (or its simple plural), or starts with the query and a comma, or,
 * for a query of two or more words, reads as the query once the commas are taken out ("chicken breast" finds
 * "Chicken, breast, ..."). Those rows come first; inside each group the existing order stands. It is an ORDER BY
 * term only: `rank` and the columns returned are untouched, so the waterfall's local-confidence check is too.
 */
const NO_MATCH = '\u0000';
export function plainFoodFirst(nameCol) {
  return `CASE WHEN lower(${nameCol}) IN (?, ?, ?)
      OR lower(${nameCol}) LIKE ? OR lower(${nameCol}) LIKE ? OR lower(${nameCol}) LIKE ?
      OR (instr(${nameCol}, ',') > 0 AND replace(lower(${nameCol}), ',', '') LIKE ?)
    THEN 0 ELSE 1 END`;
}
export function plainFoodParams(q) {
  return [q, `${q}s`, `${q}es`, `${q},%`, `${q}s,%`, `${q}es,%`, /\s/.test(q) ? `${q}%` : NO_MATCH];
}

async function _searchFts(d, userId, q, match, limit) {
  const like = `${q}%`;
  const globals = await d.getAllAsync(
    `SELECT
       'global:' || f.id AS food_ref, f.source, f.name, f.brand,
       ${foodColsAs('f')},
       f.source_id, f.barcode_ean, f.fetched_at,
       CASE WHEN lower(f.name) LIKE ? THEN 0 ELSE 1 END AS rank
     FROM foods_fts
     JOIN foods f ON f.rowid = foods_fts.rowid
     WHERE foods_fts MATCH ?
     ORDER BY ${plainFoodFirst('f.name')}, rank, f.verified DESC, bm25(foods_fts)
     LIMIT ?`,
    [like, match, ...plainFoodParams(q), limit]
  );
  const customs = await d.getAllAsync(
    `SELECT
       'custom:' || c.id AS food_ref, 'custom' AS source, c.name, c.brand,
       ${customFoodColsAs('c')},
       CASE WHEN lower(c.name) LIKE ? THEN 0 ELSE 1 END AS rank
     FROM custom_foods_fts
     JOIN custom_foods c ON c.rowid = custom_foods_fts.rowid
     WHERE custom_foods_fts MATCH ? AND c.user_id = ? AND c.deleted_at IS NULL
     ORDER BY rank, bm25(custom_foods_fts)
     LIMIT ?`,
    [like, match, userId, limit]
  );
  return [...customs, ...globals].slice(0, limit);
}

async function _searchLike(d, userId, q, limit) {
  const like = `${q}%`;
  const contains = `%${q}%`;

  // Prefix matches first on both tables, then substring matches.
  const globals = await d.getAllAsync(
    `SELECT
       'global:' || id AS food_ref, source, name, brand,
       ${FOOD_COLS},
       source_id, barcode_ean, fetched_at,
       CASE WHEN lower(name) LIKE ? THEN 0 ELSE 1 END AS rank
     FROM foods
     WHERE lower(name) LIKE ?
     ORDER BY ${plainFoodFirst('name')}, rank, verified DESC, lower(name)
     LIMIT ?`,
    [like, contains, ...plainFoodParams(q), limit]
  );

  const customs = await d.getAllAsync(
    `SELECT
       'custom:' || id AS food_ref, 'custom' AS source, name, brand,
       ${CUSTOM_FOOD_COLS},
       CASE WHEN lower(name) LIKE ? THEN 0 ELSE 1 END AS rank
     FROM custom_foods
     WHERE user_id = ? AND deleted_at IS NULL AND lower(name) LIKE ?
     ORDER BY rank, lower(name)
     LIMIT ?`,
    [like, userId, contains, limit]
  );

  return [...customs, ...globals].slice(0, limit);
}

/**
 * Look up a single food by barcode. Returns the first match or null.
 */
export async function findLocalByBarcode(ean, userId = null) {
  if (!ean) return null;
  const d = await db();
  // The same product may be saved as 12, 13 or 14 digits (or UPC-E) by another phone or source.
  const codes = barcodeVariants(ean);
  const inCodes = codes.map(() => '?').join(', ');

  // Search the user's custom foods first: an item they keyed in
  // themselves beats anything from the shared library, since they
  // chose to override it. Requires barcode_ean to have been written
  // when the custom food was created (Move #1.5 phase 3 onward).
  if (userId) {
    const customRow = await d.getFirstAsync(
      `SELECT
         'custom:' || id AS food_ref, 'custom' AS source, name, brand,
         serving_g, serving_label,
         kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
         sodium_100g, sugar_100g, portions_json
       FROM custom_foods
       WHERE user_id = ? AND barcode_ean IN (${inCodes}) AND deleted_at IS NULL
       ORDER BY updated_at DESC, created_at DESC
       LIMIT 1`,
      [userId, ...codes]
    );
    if (customRow) return customRow;
  }

  // When several library rows share a barcode (e.g. the bundled snapshot plus a
  // promoted live hit, or an OFF + CoFID duplicate), prefer a verified row, then
  // the most macro-complete one, then a stable id tiebreak — instead of the old
  // nondeterministic LIMIT 1 that could surface a half-empty row (food audit D-2).
  const row = await d.getFirstAsync(
    `SELECT
       'global:' || id AS food_ref, source, name, brand,
       serving_g, serving_label,
       kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
       sodium_100g, sugar_100g,
       source_id, barcode_ean, fetched_at
     FROM foods
     WHERE barcode_ean IN (${inCodes})
     ORDER BY verified DESC,
       (protein_100g IS NOT NULL) + (carbs_100g IS NOT NULL) + (fat_100g IS NOT NULL) DESC,
       id ASC
     LIMIT 1`,
    codes
  );
  return row ?? null;
}

/**
 * Resolve a food_ref ('global:<uuid>', 'custom:<uuid>', 'curated:<key>'
 * or 'recipe:<uuid>') to a food-shaped row. Returns null if not found
 * or soft-deleted.
 *
 * Curated refs come from the suggested-meal library (curatedFoods.js).
 * They have no database row, so they are resolved from that static
 * table. Recipe refs are resolved by summing the recipe's ingredients
 * into a per-100g profile so a logged recipe shows as one named line
 * and rescales on edit. Without these the diary falls through to a
 * generic "Food" label.
 */
export async function resolveFoodRef(userId, foodRef) {
  if (!foodRef) return null;
  const [scope, id] = String(foodRef).split(':');
  if (!id) return null;
  if (scope === 'curated') {
    const f = CURATED_FOODS[id];
    if (!f) return null;
    return {
      food_ref: `curated:${id}`,
      source: 'curated',
      name: f.name,
      brand: null,
      // A curated food's one natural unit (the egg, 60 g), when it has one,
      // so every screen opens it the same way (food audit 2026-10-16).
      serving_g: f.servingG ?? null,
      serving_label: f.servingG ? (f.servingLabel ?? null) : null,
      kcal_100g: f.kcal,
      protein_100g: f.protein,
      carbs_100g: f.carbs,
      fat_100g: f.fat,
      fibre_100g: null,
    };
  }
  const d = await db();
  if (scope === 'global') {
    return d.getFirstAsync(
      `SELECT 'global:' || id AS food_ref, source, name, brand,
              serving_g, serving_label,
              kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
              sodium_100g, sugar_100g, ${microSqlColumns},
              source_id, barcode_ean, fetched_at
       FROM foods WHERE id = ? LIMIT 1`,
      [id]
    );
  }
  if (scope === 'custom') {
    return d.getFirstAsync(
      `SELECT 'custom:' || id AS food_ref, 'custom' AS source, name, brand,
              serving_g, serving_label,
              kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
              sodium_100g, sugar_100g, ${microSqlColumns}, portions_json
       FROM custom_foods
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
      [id, userId]
    );
  }
  if (scope === 'recipe') {
    const recipe = await d.getFirstAsync(
      `SELECT name, total_servings, cooked_weight_g FROM recipes
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
      [id, userId]
    );
    if (!recipe) return null;
    const ings = await d.getAllAsync(
      `SELECT food_ref, quantity_g FROM recipe_ingredients
       WHERE recipe_id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId]
    );
    let kcal = 0, protein = 0, carbs = 0, fat = 0, fibre = 0, grams = 0;
    for (const ing of ings || []) {
      const q = Number(ing.quantity_g);
      // Recipes never nest recipes (the builder only adds foods), but
      // guard against it so resolution can never recurse on itself.
      if (!Number.isFinite(q) || q <= 0 || String(ing.food_ref).startsWith('recipe:')) continue;
      const f = await resolveFoodRef(userId, ing.food_ref);
      if (!f) continue;
      const factor = q / 100;
      kcal += (f.kcal_100g ?? 0) * factor;
      protein += (f.protein_100g ?? 0) * factor;
      carbs += (f.carbs_100g ?? 0) * factor;
      fat += (f.fat_100g ?? 0) * factor;
      fibre += (f.fibre_100g ?? 0) * factor;
      grams += q;
    }
    if (grams <= 0) return null;
    return recipeFoodShape(`recipe:${id}`, recipe, { kcal, protein, carbs, fat, fibre, grams });
  }
  return null;
}

/**
 * A recipe as a food-shaped row, from its summed ingredient totals (the raw
 * weights the builder holds). Founder ruling 2026-10-16 (food audit, "Add
 * cooked weight"): with a cooked weight, the per-100 g figures and the
 * serving are measured against the cooked dish, so grams eaten mean grams of
 * the cooked food. Without one, they stay on the raw weight (unchanged from
 * before, so every entry already logged reads the same) and the row is
 * `servings_only`: the add sheets offer servings and never grams.
 */
export function recipeFoodShape(ref, recipe, { kcal, protein, carbs, fat, fibre, grams }) {
  const servings = Math.max(Number(recipe.total_servings) || 1, 0.01);
  const cooked = normaliseCookedWeight(recipe.cooked_weight_g);
  const basis = cooked ?? grams;
  const per100 = (v) => Math.round((v / basis) * 100 * 10) / 10;
  return {
    food_ref: ref,
    source: 'recipe',
    name: recipe.name,
    brand: null,
    serving_g: Math.round((basis / servings) * 10) / 10,
    serving_label: 'serving',
    servings_only: cooked == null,
    kcal_100g: Math.round((kcal / basis) * 100),
    protein_100g: per100(protein),
    carbs_100g: per100(carbs),
    fat_100g: per100(fat),
    fibre_100g: per100(fibre),
  };
}

// IN (...) queries are chunked at 200 ids per statement, matching seed.js's
// CHUNK_SIZE -- a single VALUES/IN list of thousands of placeholders is both
// a SQLite param-count risk and, on the add-food/diary screens this batch
// API exists for, always far more than one screen's worth of refs anyway.
const REF_CHUNK_SIZE = 200;
function _chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Batch form of resolveFoodRef (D138 latency ruling): resolves many refs in
 * one query per ref kind (global/custom/recipe -- curated needs no query)
 * instead of the caller looping resolveFoodRef per ref, which was up to 60
 * sequential round-trips on the add-food screen and one per diary row.
 *
 * Every branch mirrors resolveFoodRef's SELECT columns and post-processing
 * exactly (batched via IN (...), chunked at 200 ids -- seed.js's pattern),
 * so a resolved row here is byte-for-byte what resolveFoodRef(userId, ref)
 * would have returned for that ref. Recipe ingredients are resolved via one
 * recursive batch call across every requested recipe (recipes never nest
 * recipes, so this can't cycle) rather than per-ingredient, which also
 * de-duplicates a staple ingredient shared across recipes.
 *
 * Returns a Map<ref, food-shaped-row|null>; an unresolvable/unknown ref
 * (bad shape, soft-deleted, missing id, unrecognised scope) maps to null,
 * exactly as resolveFoodRef would return null for it.
 *
 * @param {string} userId
 * @param {string[]} refs
 * @returns {Promise<Map<string, object|null>>}
 */
export async function resolveFoodRefs(userId, refs) {
  const result = new Map();
  const list = Array.isArray(refs) ? refs : [];
  const uniqueRefs = [...new Set(list.filter((r) => r != null).map((r) => String(r)))];
  if (uniqueRefs.length === 0) return result;

  const globalIds = [];
  const customIds = [];
  const recipeIds = [];

  for (const ref of uniqueRefs) {
    const [scope, id] = ref.split(':');
    if (!id) { result.set(ref, null); continue; }
    if (scope === 'curated') {
      const f = CURATED_FOODS[id];
      result.set(ref, f ? {
        food_ref: `curated:${id}`,
        source: 'curated',
        name: f.name,
        brand: null,
        serving_g: f.servingG ?? null,
        serving_label: f.servingG ? (f.servingLabel ?? null) : null,
        kcal_100g: f.kcal,
        protein_100g: f.protein,
        carbs_100g: f.carbs,
        fat_100g: f.fat,
        fibre_100g: null,
      } : null);
    } else if (scope === 'global') {
      globalIds.push(id);
    } else if (scope === 'custom') {
      customIds.push(id);
    } else if (scope === 'recipe') {
      recipeIds.push(id);
    } else {
      result.set(ref, null);
    }
  }

  if (globalIds.length > 0) {
    const d = await db();
    for (const chunk of _chunk(globalIds, REF_CHUNK_SIZE)) {
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = await d.getAllAsync(
        `SELECT 'global:' || id AS food_ref, source, name, brand,
                serving_g, serving_label,
                kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
                sodium_100g, sugar_100g, ${microSqlColumns},
                source_id, barcode_ean, fetched_at
         FROM foods WHERE id IN (${placeholders})`,
        chunk
      );
      for (const row of rows) result.set(row.food_ref, row);
    }
    for (const id of globalIds) {
      const ref = `global:${id}`;
      if (!result.has(ref)) result.set(ref, null);
    }
  }

  if (customIds.length > 0) {
    const d = await db();
    for (const chunk of _chunk(customIds, REF_CHUNK_SIZE)) {
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = await d.getAllAsync(
        `SELECT 'custom:' || id AS food_ref, 'custom' AS source, name, brand,
                serving_g, serving_label,
                kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g,
                sodium_100g, sugar_100g, ${microSqlColumns}, portions_json
         FROM custom_foods
         WHERE id IN (${placeholders}) AND user_id = ? AND deleted_at IS NULL`,
        [...chunk, userId]
      );
      for (const row of rows) result.set(row.food_ref, row);
    }
    for (const id of customIds) {
      const ref = `custom:${id}`;
      if (!result.has(ref)) result.set(ref, null);
    }
  }

  if (recipeIds.length > 0) {
    await _resolveRecipesBatch(userId, recipeIds, result);
  }

  return result;
}

async function _resolveRecipesBatch(userId, recipeIds, result) {
  const d = await db();

  const recipesById = new Map();
  for (const chunk of _chunk(recipeIds, REF_CHUNK_SIZE)) {
    const placeholders = chunk.map(() => '?').join(', ');
    const rows = await d.getAllAsync(
      `SELECT id, name, total_servings, cooked_weight_g FROM recipes
       WHERE id IN (${placeholders}) AND user_id = ? AND deleted_at IS NULL`,
      [...chunk, userId]
    );
    for (const r of rows) recipesById.set(r.id, r);
  }

  const ingredientsByRecipe = new Map();
  for (const chunk of _chunk(recipeIds, REF_CHUNK_SIZE)) {
    const placeholders = chunk.map(() => '?').join(', ');
    const rows = await d.getAllAsync(
      `SELECT recipe_id, food_ref, quantity_g FROM recipe_ingredients
       WHERE recipe_id IN (${placeholders}) AND user_id = ? AND deleted_at IS NULL`,
      [...chunk, userId]
    );
    for (const row of rows) {
      if (!ingredientsByRecipe.has(row.recipe_id)) ingredientsByRecipe.set(row.recipe_id, []);
      ingredientsByRecipe.get(row.recipe_id).push(row);
    }
  }

  // Every non-recipe ingredient ref across every requested recipe, resolved
  // together in one recursive batch call -- de-dupes a staple shared across
  // recipes and keeps this to one query per ref kind, same as the top level.
  // Recipes never nest recipes (the builder only adds foods), so this can't
  // recurse on itself.
  const allIngredientRefs = [];
  for (const id of recipeIds) {
    for (const ing of ingredientsByRecipe.get(id) || []) {
      const q = Number(ing.quantity_g);
      if (!Number.isFinite(q) || q <= 0 || String(ing.food_ref).startsWith('recipe:')) continue;
      allIngredientRefs.push(ing.food_ref);
    }
  }
  const ingredientFoods = allIngredientRefs.length > 0
    ? await resolveFoodRefs(userId, allIngredientRefs)
    : new Map();

  for (const id of recipeIds) {
    const ref = `recipe:${id}`;
    const recipe = recipesById.get(id);
    if (!recipe) { result.set(ref, null); continue; }
    let kcal = 0, protein = 0, carbs = 0, fat = 0, fibre = 0, grams = 0;
    for (const ing of ingredientsByRecipe.get(id) || []) {
      const q = Number(ing.quantity_g);
      if (!Number.isFinite(q) || q <= 0 || String(ing.food_ref).startsWith('recipe:')) continue;
      const f = ingredientFoods.get(ing.food_ref);
      if (!f) continue;
      const factor = q / 100;
      kcal += (f.kcal_100g ?? 0) * factor;
      protein += (f.protein_100g ?? 0) * factor;
      carbs += (f.carbs_100g ?? 0) * factor;
      fat += (f.fat_100g ?? 0) * factor;
      fibre += (f.fibre_100g ?? 0) * factor;
      grams += q;
    }
    if (grams <= 0) { result.set(ref, null); continue; }
    result.set(ref, recipeFoodShape(ref, recipe, { kcal, protein, carbs, fat, fibre, grams }));
  }
}
