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
 *
 * F5 / N-032: a packaged food from Open Food Facts also carries the pack's own allergen and traces
 * data. It is read here as a SECOND source of warnings, added to the name match and never replacing it:
 * a food is warned about when the name matches OR the pack lists the allergen. Pack data can only add
 * a warning. A pack that lists nothing says nothing, and nothing here ever calls a food safe or checked.
 */
import { tagsOf, ALLERGENS, ALLERGEN_TAGS } from './foodRoles';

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

// Open Food Facts `allergens_tags` / `traces_tags` ("en:milk") onto the FSA-14 keys of foodRoles.js. Only
// the English-language taxonomy is read ("en:"); any other prefix, and any tag not in this table, is
// ignored, so an unknown tag can never produce a warning or hide one.
export const OFF_ALLERGEN_MAP = Object.freeze({
  'en:celery': 'celery',
  'en:gluten': 'cereals_gluten',
  'en:crustaceans': 'crustaceans',
  'en:eggs': 'eggs',
  'en:fish': 'fish',
  'en:lupin': 'lupin',
  'en:milk': 'milk',
  'en:molluscs': 'molluscs',
  'en:mustard': 'mustard',
  'en:nuts': 'nuts',
  'en:peanuts': 'peanuts',
  'en:sesame-seeds': 'sesame',
  'en:soybeans': 'soya',
  'en:sulphur-dioxide-and-sulphites': 'sulphites',
});

/** The app's FSA-14 keys for a list of Open Food Facts tags, unknown and non-"en:" tags dropped, no repeats. */
export function mapOffAllergenTags(offTags) {
  if (!Array.isArray(offTags)) return [];
  const out = [];
  for (const raw of offTags) {
    if (typeof raw !== 'string') continue;
    const key = OFF_ALLERGEN_MAP[raw.trim().toLowerCase()];
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

// Pack data for foods fetched live, keyed by barcode. The foods table has no JSON or extra column and this
// work adds none: packAllergenStore.js keeps this map in AsyncStorage (product facts only) and loads it back
// after a restart. Tags are only ever merged in (never removed), so a later fetch cannot lose a warning.
const PACK_BY_EAN = new Map();
const PACK_MAX = 2000;
let packVersion = 0;
const packListeners = new Set();

function notifyPack(kind) {
  packVersion += 1;
  for (const fn of Array.from(packListeners)) { try { fn(kind); } catch (_e) { /* a listener never breaks a check */ } }
}

/** Listen for pack-data changes: fn('write') for a new fetch, fn('load') for tags read back from storage. */
export function subscribePackTags(fn) { packListeners.add(fn); return () => packListeners.delete(fn); }
/** Changes whenever pack data changes, so a screen can re-check its rows. */
export function getPackTagsVersion() { return packVersion; }

function putPack(key, a, t) {
  const prev = PACK_BY_EAN.get(key);
  const merged = {
    allergens: Array.from(new Set([...(prev?.allergens ?? []), ...a])),
    traces: Array.from(new Set([...(prev?.traces ?? []), ...t])),
  };
  PACK_BY_EAN.delete(key); // re-set so the map's order is oldest-written first
  PACK_BY_EAN.set(key, merged);
  while (PACK_BY_EAN.size > PACK_MAX) PACK_BY_EAN.delete(PACK_BY_EAN.keys().next().value);
}

const validKeys = (list) => (Array.isArray(list) ? list.filter((k) => typeof k === 'string' && ALLERGEN_TAGS.includes(k)) : []);

/** Remember the pack data for a barcode. Empty data is not stored. Merge-only. */
export function rememberPackAllergens(ean, allergens, traces) {
  const key = ean == null ? '' : String(ean);
  const a = Array.isArray(allergens) ? allergens : [];
  const t = Array.isArray(traces) ? traces : [];
  if (!key || (a.length === 0 && t.length === 0)) return;
  putPack(key, a, t);
  notifyPack('write');
}

/** Merge entries read back from storage UNDER anything fetched since launch (which stays newest). Bad entries are skipped. */
export function mergePersistedPack(entries) {
  if (!Array.isArray(entries)) return;
  const current = Array.from(PACK_BY_EAN.entries());
  PACK_BY_EAN.clear();
  for (const e of entries) {
    if (!Array.isArray(e) || typeof e[0] !== 'string' || !e[0] || !e[1] || typeof e[1] !== 'object') continue;
    const a = validKeys(e[1].allergens);
    const t = validKeys(e[1].traces);
    if (a.length || t.length) putPack(e[0], a, t);
  }
  for (const [k, v] of current) putPack(k, v.allergens, v.traces);
  notifyPack('load');
}

/** The map as `[ean, { allergens, traces }]`, oldest written first, for storage. */
export function exportPackEntries() { return Array.from(PACK_BY_EAN.entries()); }

/** Test hook: forget the pack data held in memory. */
export function _clearPackAllergens() { PACK_BY_EAN.clear(); packVersion = 0; }

/** The pack data for a food: its own fields plus anything remembered for its barcode this session. */
export function packDataOf(food) {
  const ref = typeof food?.food_ref === 'string' ? food.food_ref : '';
  const keys = [food?.barcode_ean, ref.startsWith('off:') ? ref.slice(4) : null, food?.source === 'off' || food?.source === 'off_live' ? food?.source_id : null];
  let allergens = Array.isArray(food?.pack_allergens) ? food.pack_allergens : [];
  let traces = Array.isArray(food?.pack_traces) ? food.pack_traces : [];
  for (const k of keys) {
    const hit = k != null ? PACK_BY_EAN.get(String(k)) : null;
    if (hit) { allergens = [...allergens, ...hit.allergens]; traces = [...traces, ...hit.traces]; }
  }
  return { allergens, traces };
}

/**
 * Each match with where it came from: `{ tag, source }`, source 'name' (curated tags, name, brand),
 * 'pack' (the pack lists it) or 'pack_traces' (the pack says it may contain it). A tag the pack lists is
 * not repeated as a trace. Tags follow the order of `excludeTags`; a tag can appear under more than one source.
 */
export function allergenHitDetails(food, excludeTags) {
  if (!food || !Array.isArray(excludeTags) || excludeTags.length === 0) return [];
  const ref = typeof food.food_ref === 'string' ? food.food_ref : '';
  const curated = ref.startsWith('curated:') ? tagsOf(ref.slice('curated:'.length)) : [];
  const text = `${food.name ?? ''} ${food.brand ?? ''}`;
  const pack = packDataOf(food);
  const out = [];
  for (const tag of excludeTags) {
    const byName = curated.includes(tag) || (PATTERNS[tag] ? PATTERNS[tag].test(text) : false);
    const byPack = pack.allergens.includes(tag);
    const byTraces = !byPack && pack.traces.includes(tag);
    if (byName) out.push({ tag, source: 'name' });
    if (byPack) out.push({ tag, source: 'pack' });
    if (byTraces) out.push({ tag, source: 'pack_traces' });
  }
  return out;
}

/**
 * The tags of `excludeTags` that this food matches: curated tags and the name and brand (as always), plus
 * what the pack lists or says it may contain. Same shape and order as before; `allergenHitDetails` has the source.
 */
export function allergenHits(food, excludeTags) {
  const out = [];
  for (const d of allergenHitDetails(food, excludeTags)) if (!out.includes(d.tag)) out.push(d.tag);
  return out;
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

const detailTags = (details, source) => (details ?? []).filter((d) => d.source === source).map((d) => d.tag);

/**
 * The warning lines for a food: the existing name line, then "Pack data lists: milk, nuts." and
 * "Pack data says it may contain: nuts." when the pack gave them. Any can show together; [] when none apply.
 */
export function allergenWarningLines(details) {
  const lines = [];
  const name = allergenRowLine(detailTags(details, 'name'));
  if (name) lines.push(name);
  const pack = allergenHitLabels(detailTags(details, 'pack'));
  if (pack.length) lines.push(`Pack data lists: ${pack.join(', ')}.`);
  const traces = allergenHitLabels(detailTags(details, 'pack_traces'));
  if (traces.length) lines.push(`Pack data says it may contain: ${traces.join(', ')}.`);
  return lines;
}

/** The warning lines as the one string a list row shows (a name-only food gives exactly the old line). */
export function allergenWarningText(details) {
  const lines = allergenWarningLines(details);
  if (lines.length <= 1) return lines[0] ?? null;
  return lines.map((l, i) => (i < lines.length - 1 && !l.endsWith('.') ? `${l}.` : l)).join(' ');
}

/** The ask before logging a match. `basis` says what the match rests on; the default is the name alone, as before. */
export function allergenConfirmCopy(food, hits, basis = 'name') {
  const labels = joinLabels(allergenHitLabels(hits));
  const because = basis === 'pack' ? "the food's name or its pack data, which can be incomplete" : "the food's name";
  return {
    title: 'Check the label first',
    message: `${food?.name ?? 'This food'} may contain ${labels}, which you set under Dietary needs. This is based on ${because}, so read the label before you eat it.`,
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

export const ALLERGEN_SEARCH_NOTE_FILTERED = 'Search hides foods whose name or pack data matches an allergen you set under Dietary needs. It reads names and pack data, which can be incomplete, so always check the label.';
export const ALLERGEN_SEARCH_NOTE_PLAIN = 'Search shows every food it finds. Set allergens under Dietary needs and search will hide foods whose name matches them. Always check the label.';

/**
 * The foods in a group (a saved meal, a recipe's ingredients, yesterday's meal) that match an allergen,
 * each with its hit tags. Empty when nothing matches. LOC-1207 (F-260).
 */
export function allergenMatchesIn(foods, excludeTags) {
  const out = [];
  for (const food of foods ?? []) {
    const details = allergenHitDetails(food, excludeTags);
    if (details.length) out.push({ food, hits: allergenHits(food, excludeTags), viaPack: details.some((d) => d.source !== 'name') });
  }
  return out;
}

/** The ask before logging a group. One match uses the single-food wording; several name each food and its allergen. */
export function allergenGroupConfirmCopy(matches, groupName) {
  const viaPack = matches.some((m) => m.viaPack);
  if (matches.length === 1 && !groupName) return allergenConfirmCopy(matches[0].food, matches[0].hits, viaPack ? 'pack' : 'name');
  const lines = matches.map((m) => `${m.food?.name ?? 'A food'} (${joinLabels(allergenHitLabels(m.hits))})`);
  const subject = groupName ? `${groupName} has ` : 'This has ';
  return {
    title: 'Check the labels first',
    message: `${subject}${matches.length === 1 ? 'a food' : 'foods'} that may contain an allergen you set under Dietary needs: ${joinLabels(lines)}. This is based on the names${viaPack ? ' and pack data, which can be incomplete' : ''}, so read the labels before you eat it.`,
    cancel: 'Do not add',
    confirm: 'Add anyway',
  };
}
