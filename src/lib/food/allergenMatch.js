/**
 * Allergen match for food search and logging (LOC-1024, register F-260).
 *
 * The person's allergens (Dietary needs, `userProfile.mealPlanExcludeTags`, the FSA-14 tags in
 * foodRoles.js) used to steer only suggestions and meal plans: a typed search listed every food
 * and logging one gave no warning. This module answers "does this food match an allergen the
 * person set?" so search can hide those foods (with a way to show them) and logging can ask
 * first.
 *
 * What it reads, and what it does not claim. A food carries allergen data in only one place:
 * the curated staples (foodRoles.js TAGS, `curated:<key>` refs). Barcode, live and custom foods
 * have no allergen field in the local database, so for them the only evidence is the food's own
 * NAME and BRAND. A name match is a reason to warn, never a reason to say a food is safe: no
 * match means "the name does not mention it", and the copy that uses this says to read the
 * label. The keyword table below is deliberately wide (cheese reads as milk, tahini as sesame)
 * because a false warning costs a tap and a missed one costs more. Pure: no I/O.
 */
import { tagsOf, ALLERGENS } from './foodRoles';

// Whole-word patterns per FSA allergen tag. Plurals are covered by the optional `s`/`es`.
const KEYWORDS = Object.freeze({
  celery: ['celery', 'celeriac'],
  cereals_gluten: ['wheat', 'barley', 'rye', 'spelt', 'bread', 'bagel', 'pasta', 'spaghetti', 'noodle', 'couscous', 'flour', 'seitan', 'oat', 'oats', 'porridge', 'granola', 'muesli', 'cracker', 'biscuit', 'cereal', 'wrap', 'tortilla', 'pizza', 'pastry', 'croissant'],
  crustaceans: ['prawn', 'shrimp', 'crab', 'lobster', 'crayfish', 'langoustine'],
  eggs: ['egg', 'mayonnaise', 'mayo', 'omelette', 'meringue'],
  fish: ['fish', 'salmon', 'tuna', 'cod', 'haddock', 'mackerel', 'sardine', 'anchovy', 'anchovies', 'trout', 'herring', 'pollock', 'sea bass', 'kipper'],
  lupin: ['lupin', 'lupine'],
  milk: ['milk', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'yoghurt', 'yogurt', 'butter', 'cream', 'whey', 'casein', 'custard', 'ice cream', 'latte', 'cappuccino', 'skyr', 'kefir', 'halloumi', 'feta', 'ricotta', 'paneer'],
  molluscs: ['mussel', 'oyster', 'squid', 'calamari', 'clam', 'scallop', 'octopus', 'whelk', 'snail'],
  mustard: ['mustard'],
  nuts: ['almond', 'hazelnut', 'walnut', 'cashew', 'pecan', 'pistachio', 'brazil nut', 'macadamia', 'nut', 'nuts', 'praline', 'marzipan', 'nutella'],
  peanuts: ['peanut', 'groundnut'],
  sesame: ['sesame', 'tahini', 'hummus', 'houmous'],
  soya: ['soy', 'soya', 'soybean', 'tofu', 'edamame', 'tempeh', 'miso'],
  sulphites: ['sulphite', 'sulfite', 'sulphur dioxide'],
});

const PATTERNS = Object.freeze(Object.fromEntries(Object.entries(KEYWORDS).map(([tag, words]) => [
  tag,
  new RegExp(`(^|[^a-z])(${words.map((w) => w.replace(/ /g, '[ -]?')).join('|')})(e?s)?($|[^a-z])`, 'i'),
])));

const LABEL = Object.freeze(Object.fromEntries(ALLERGENS.map((a) => [a.tag, a.label])));

/** The tags of `excludeTags` that this food matches: curated tags first, then the name and brand. */
export function allergenHits(food, excludeTags) {
  if (!food || !Array.isArray(excludeTags) || excludeTags.length === 0) return [];
  const ref = typeof food.food_ref === 'string' ? food.food_ref : '';
  const curated = ref.startsWith('curated:') ? tagsOf(ref.slice('curated:'.length)) : [];
  const text = `${food.name ?? ''} ${food.brand ?? ''}`;
  return excludeTags.filter((tag) => curated.includes(tag) || (PATTERNS[tag] ? PATTERNS[tag].test(text) : false));
}

/** UK labels for the hit tags, lower case where the label is a plain noun ("milk", "tree nuts"). */
export function allergenHitLabels(hits) {
  return (hits ?? []).map((tag) => {
    const label = LABEL[tag] ?? tag;
    return label.charAt(0).toLowerCase() + label.slice(1);
  });
}

function joinLabels(labels) {
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** The one line a row shows under its name. Says what the match is based on, never that the food is safe. */
export function allergenRowLine(hits) {
  const labels = allergenHitLabels(hits);
  return labels.length ? `Name suggests ${joinLabels(labels)}, which you set as an allergen` : null;
}

/** The ask before logging a match. */
export function allergenConfirmCopy(food, hits) {
  const labels = joinLabels(allergenHitLabels(hits));
  return {
    title: 'Check the label first',
    message: `${food?.name ?? 'This food'} may contain ${labels}, which you set under Dietary needs. This is based on the food's name, so read the label before you eat it.`,
    cancel: 'Do not add',
    confirm: 'Add anyway',
  };
}

/** Split rows into those to show and those matching an allergen. Order is kept. */
export function splitByAllergen(rows, excludeTags) {
  const shown = [];
  const hidden = [];
  for (const row of rows ?? []) {
    (allergenHits(row, excludeTags).length ? hidden : shown).push(row);
  }
  return { shown, hidden };
}

export const ALLERGEN_SEARCH_NOTE_FILTERED = 'Search hides foods whose name matches an allergen you set under Dietary needs. It reads names only, so always check the label.';
export const ALLERGEN_SEARCH_NOTE_PLAIN = 'Search shows every food it finds. Set allergens under Dietary needs and search will hide foods whose name matches them. Always check the label.';

/**
 * The foods in a group (a saved meal, a recipe's ingredients, yesterday's meal) that match an allergen,
 * each with its hit tags. Empty when nothing matches. LOC-1207 (F-260).
 */
export function allergenMatchesIn(foods, excludeTags) {
  const out = [];
  for (const food of foods ?? []) {
    const hits = allergenHits(food, excludeTags);
    if (hits.length) out.push({ food, hits });
  }
  return out;
}

/** The ask before logging a group. One match uses the single-food wording; several name each food and its allergen. */
export function allergenGroupConfirmCopy(matches, groupName) {
  if (matches.length === 1 && !groupName) return allergenConfirmCopy(matches[0].food, matches[0].hits);
  const lines = matches.map((m) => `${m.food?.name ?? 'A food'} (${joinLabels(allergenHitLabels(m.hits))})`);
  const subject = groupName ? `${groupName} has ` : 'This has ';
  return {
    title: 'Check the labels first',
    message: `${subject}${matches.length === 1 ? 'a food' : 'foods'} that may contain an allergen you set under Dietary needs: ${joinLabels(lines)}. This is based on the names, so read the labels before you eat it.`,
    cancel: 'Do not add',
    confirm: 'Add anyway',
  };
}
