/**
 * F5 (N-032): allergen warnings also read the pack's own Open Food Facts allergen and traces data.
 * Rule one, pinned here: this may only ever ADD warnings. The table maps OFF tags onto FSA-14 keys, pack
 * hits are handled like name hits (search hiding, the confirm step), a food with no pack tags behaves as
 * before (see allergenBaseline.f5.test.js), and nothing says a food is safe or checked.
 */
const mockAlert = jest.fn();
jest.mock('../../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
jest.mock('../sources/localCache', () => ({
  resolveFoodRefs: jest.fn(async (_u, refs) => new Map(refs.map((r) => [r, mockRows[r] ?? null]))),
}));
jest.mock('../db', () => ({
  getRecipeWithIngredients: jest.fn(async (_u, id) => (id === 'r1' ? { id: 'r1', ingredients: [{ food_ref: 'global:bar' }] } : null)),
  getFoodEntriesForDay: jest.fn(async () => []),
}));
jest.mock('../../errorLog', () => ({ logError: jest.fn() }));
const mockRows = { 'global:bar': { food_ref: 'global:bar', name: 'Chocolate bar', barcode_ean: '5012345678900', source: 'off' } };

import {
  OFF_ALLERGEN_MAP, mapOffAllergenTags, allergenHits, allergenHitDetails, allergenWarningLines, allergenWarningText,
  allergenConfirmCopy, allergenGroupConfirmCopy, allergenMatchesIn, splitByAllergen, rememberPackAllergens, _clearPackAllergens,
  ALLERGEN_SEARCH_NOTE_FILTERED,
} from '../allergenMatch';
import { allergenDetailsForFood, confirmFoodBeforeLogging } from '../allergenGuard';
import { ALLERGEN_TAGS } from '../foodRoles';
import { searchOff, lookupBarcodeOff } from '../sources/liveOff';

beforeEach(() => { _clearPackAllergens(); mockAlert.mockClear(); });

describe('mapOffAllergenTags (F5-1)', () => {
  test('every value in the table is an FSA-14 key, and every FSA-14 key is reachable', () => {
    for (const v of Object.values(OFF_ALLERGEN_MAP)) expect(ALLERGEN_TAGS).toContain(v);
    expect(new Set(Object.values(OFF_ALLERGEN_MAP))).toEqual(new Set(ALLERGEN_TAGS));
  });
  test('maps the usual tags', () => {
    expect(mapOffAllergenTags(['en:milk', 'en:nuts', 'en:gluten'])).toEqual(['milk', 'nuts', 'cereals_gluten']);
    expect(mapOffAllergenTags(['en:sesame-seeds', 'en:soybeans', 'en:sulphur-dioxide-and-sulphites'])).toEqual(['sesame', 'soya', 'sulphites']);
  });
  test('unknown tags and other languages are ignored; repeats and junk are harmless', () => {
    expect(mapOffAllergenTags(['fr:lait', 'de:milch', 'en:banana', 'milk', 'en:milk', 'en:milk', null, 7])).toEqual(['milk']);
    expect(mapOffAllergenTags(undefined)).toEqual([]);
    expect(mapOffAllergenTags('en:milk')).toEqual([]);
  });
});

describe('union and source (F5-2)', () => {
  const bar = { food_ref: 'off:1', name: 'Chocolate bar', pack_allergens: ['milk'], pack_traces: ['nuts', 'milk'] };
  test('a scanned "Chocolate bar" with en:milk warns a milk-avoiding person, marked as pack data', () => {
    expect(allergenHits(bar, ['milk'])).toEqual(['milk']);
    expect(allergenHitDetails(bar, ['milk'])).toEqual([{ tag: 'milk', source: 'pack' }]);
  });
  test('traces are marked as traces, and a tag the pack lists is not repeated as a trace', () => {
    expect(allergenHitDetails(bar, ['nuts'])).toEqual([{ tag: 'nuts', source: 'pack_traces' }]);
  });
  test('name and pack both show: the name match keeps its own source', () => {
    const f = { food_ref: 'off:2', name: 'Milk chocolate', pack_allergens: ['milk', 'soya'] };
    expect(allergenHitDetails(f, ['milk', 'soya'])).toEqual([{ tag: 'milk', source: 'name' }, { tag: 'milk', source: 'pack' }, { tag: 'soya', source: 'pack' }]);
    expect(allergenHits(f, ['milk', 'soya'])).toEqual(['milk', 'soya']);
  });
  test('the pack never adds a hit for an allergen the person did not set', () => {
    expect(allergenHits(bar, ['fish'])).toEqual([]);
    expect(allergenHits(bar, [])).toEqual([]);
    expect(allergenHitDetails(bar, undefined)).toEqual([]);
  });
  test('a pack that lists nothing says nothing: no hit, and never a "safe" claim', () => {
    const none = { food_ref: 'off:3', name: 'Rice cakes', pack_allergens: [], pack_traces: [] };
    expect(allergenHits(none, ALLERGEN_TAGS)).toEqual([]);
    expect(allergenWarningLines([])).toEqual([]);
    expect(allergenWarningText([])).toBeNull();
  });
  test('search hides a pack match like a name match, and keeps the order of the rest', () => {
    const rows = [{ food_ref: 'a', name: 'Rice' }, bar, { food_ref: 'c', name: 'Whole milk' }, { food_ref: 'd', name: 'Apple' }];
    const { shown, hidden } = splitByAllergen(rows, ['milk']);
    expect(shown.map((f) => f.name)).toEqual(['Rice', 'Apple']);
    expect(hidden.map((f) => f.name)).toEqual(['Chocolate bar', 'Whole milk']);
  });
  test('the confirm step treats a pack match like a name match, and its copy says pack data may be incomplete', async () => {
    const p = confirmFoodBeforeLogging('u1', bar, ['milk']);
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = mockAlert.mock.calls[0];
    expect(title).toBe('Check the label first');
    expect(message).toContain('Chocolate bar may contain milk');
    expect(message).toContain('pack data, which can be incomplete');
    expect(message).not.toMatch(/\bsafe\b|free from|checked/i);
    expect(buttons.map((b) => b.text)).toEqual(['Do not add', 'Add anyway']);
    buttons[1].onPress();
    await expect(p).resolves.toBe(true);
  });
  test('a name-only match keeps the old confirm copy word for word', () => {
    expect(allergenConfirmCopy({ name: 'Cheddar' }, ['milk']).message).toBe("Cheddar may contain milk, which you set under Dietary needs. This is based on the food's name, so read the label before you eat it.");
    expect(allergenGroupConfirmCopy(allergenMatchesIn([{ name: 'Cheddar' }], ['milk']), 'Lunch').message).toContain('This is based on the names, so read the labels');
  });
  test('a group with a pack match says so', () => {
    const copy = allergenGroupConfirmCopy(allergenMatchesIn([bar, { name: 'Apple' }], ['milk']), 'Lunch');
    expect(copy.message).toContain('based on the names and pack data, which can be incomplete');
  });
  test('without allergens set nothing is asked and nothing is hidden (F5-4)', async () => {
    await expect(confirmFoodBeforeLogging('u1', bar, [])).resolves.toBe(true);
    expect(mockAlert).not.toHaveBeenCalled();
    expect(splitByAllergen([bar], []).hidden).toEqual([]);
    expect(allergenMatchesIn([bar], [])).toEqual([]);
  });
});

describe('warning lines (F5-3)', () => {
  test('pack and traces wording, and the existing name line unchanged', () => {
    expect(allergenWarningLines([{ tag: 'milk', source: 'pack' }, { tag: 'nuts', source: 'pack' }])).toEqual(['Pack data lists: milk, tree nuts.']);
    expect(allergenWarningLines([{ tag: 'nuts', source: 'pack_traces' }])).toEqual(['Pack data says it may contain: tree nuts.']);
    expect(allergenWarningLines([{ tag: 'milk', source: 'name' }])).toEqual(['Name suggests milk, which you set as an allergen']);
  });
  test('all three can show together, as one tidy string on a list row', () => {
    const d = [{ tag: 'milk', source: 'name' }, { tag: 'milk', source: 'pack' }, { tag: 'peanuts', source: 'pack_traces' }];
    expect(allergenWarningLines(d)).toHaveLength(3);
    expect(allergenWarningText(d)).toBe('Name suggests milk, which you set as an allergen. Pack data lists: milk. Pack data says it may contain: peanuts.');
  });
  test('a name-only food gives exactly the old single line', () => {
    expect(allergenWarningText([{ tag: 'milk', source: 'name' }])).toBe('Name suggests milk, which you set as an allergen');
  });
  test('the note is one constant and says names and pack data, which can be incomplete', () => {
    expect(ALLERGEN_SEARCH_NOTE_FILTERED).toContain('It reads names and pack data, which can be incomplete, so always check the label.');
    expect(ALLERGEN_SEARCH_NOTE_FILTERED).not.toContain('names only');
  });
});

describe('where pack data comes from', () => {
  afterEach(() => { global.fetch = undefined; });
  const product = { code: '5012345678900', product_name: 'Chocolate bar', brands: 'Acme', nutriments: { 'energy-kcal_100g': 500, proteins_100g: 6, carbohydrates_100g: 55, fat_100g: 28 }, allergens_tags: ['en:milk', 'fr:lait', 'en:banana'], traces_tags: ['en:nuts'] };

  test('a barcode lookup carries the mapped tags on the row', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ status: 1, product }) }));
    const row = await lookupBarcodeOff('5012345678900');
    expect(row.pack_allergens).toEqual(['milk']);
    expect(row.pack_traces).toEqual(['nuts']);
    expect(allergenHits(row, ['milk', 'nuts'])).toEqual(['milk', 'nuts']);
  });

  test('a search asks for the two extra fields on the same request, and no extra request is made', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ products: [product] }) }));
    const rows = await searchOff('chocolate');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toContain('allergens_tags,traces_tags');
    expect(rows[0].pack_allergens).toEqual(['milk']);
  });

  test('a cached copy of the same barcode, read later in the session, still warns (in memory only)', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ status: 1, product }) }));
    await lookupBarcodeOff('5012345678900');
    const cached = { food_ref: 'global:abc', source: 'off', source_id: '5012345678900', barcode_ean: '5012345678900', name: 'Chocolate bar' };
    expect(allergenHits(cached, ['milk'])).toEqual(['milk']);
    _clearPackAllergens(); // a new session: no pack tags, name only, exactly as before
    expect(allergenHits(cached, ['milk'])).toEqual([]);
  });

  test('a product with no tags leaves the row and the session store without warnings', async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ status: 1, product: { ...product, allergens_tags: undefined, traces_tags: [] } }) }));
    const row = await lookupBarcodeOff('5012345678900');
    expect(row.pack_allergens).toEqual([]);
    expect(allergenHits({ ...row, name: 'Rice' }, ALLERGEN_TAGS)).toEqual([]);
  });

  test('remembering never loses a warning: a later fetch with fewer tags keeps the earlier ones', () => {
    rememberPackAllergens('111', ['milk'], []);
    rememberPackAllergens('111', [], ['nuts']);
    expect(allergenHits({ food_ref: 'off:111', name: 'Thing' }, ['milk', 'nuts'])).toEqual(['milk', 'nuts']);
  });
});

describe('recipes still expand into ingredients and pick up pack hits (F5-2)', () => {
  test('a recipe whose ingredient is a scanned bar with en:milk warns for milk, marked as pack data', async () => {
    rememberPackAllergens('5012345678900', ['milk'], ['nuts']);
    const d = await allergenDetailsForFood('u1', { food_ref: 'recipe:r1', name: 'Traybake' }, ['milk', 'nuts', 'fish']);
    expect(d).toEqual(expect.arrayContaining([{ tag: 'milk', source: 'pack' }, { tag: 'nuts', source: 'pack_traces' }]));
    expect(d.some((x) => x.tag === 'fish')).toBe(false);
  });
  test('the recipe path asks before logging, like a name match', async () => {
    rememberPackAllergens('5012345678900', ['milk'], []);
    const p = confirmFoodBeforeLogging('u1', { food_ref: 'recipe:r1', name: 'Traybake' }, ['milk']);
    await new Promise((r) => setImmediate(r));
    expect(mockAlert).toHaveBeenCalledTimes(1);
    mockAlert.mock.calls[0][2][0].onPress();
    await expect(p).resolves.toBe(false);
  });
});
