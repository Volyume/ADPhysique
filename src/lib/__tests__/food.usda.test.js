/**
 * Tests for the USDA FoodData Central source + normaliser.
 */
import { normaliseUsdaFood } from '../food/normalisers/usdaToFood';

// F-259: the source calls our usda-proxy edge function, never USDA directly.
const mockInvoke = jest.fn();
jest.mock('../supabase', () => ({
  getSupabaseClient: () => ({ functions: { invoke: (...a) => mockInvoke(...a) } }),
}));
jest.mock('../errorLog', () => ({ logWarn: jest.fn(), logError: jest.fn(), logInfo: jest.fn() }));
import { searchUsda, lookupBarcodeUsda } from '../food/sources/usda';

describe('normaliseUsdaFood', () => {
  test('returns null on missing food', () => {
    expect(normaliseUsdaFood(null)).toBeNull();
  });

  test('returns null when core macros are missing', () => {
    expect(normaliseUsdaFood({
      fdcId: 1, description: 'X',
      foodNutrients: [{ nutrientId: 1008, value: 100 }], // kcal only
    })).toBeNull();
  });

  test('normalises a Foundation food', () => {
    const r = normaliseUsdaFood({
      fdcId: 12345,
      description: 'Egg, whole, raw',
      foodNutrients: [
        { nutrientId: 1008, value: 143 },
        { nutrientId: 1003, value: 12.6 },
        { nutrientId: 1005, value: 0.7 },
        { nutrientId: 1004, value: 9.5 },
        { nutrientId: 1079, value: 0 },
      ],
    });
    expect(r).toMatchObject({
      food_ref: 'usda:12345',
      source: 'usda',
      name: 'Egg, whole, raw',
      kcal_100g: 143,
      protein_100g: 12.6,
      carbs_100g: 0.7,
      fat_100g: 9.5,
      fibre_100g: 0,
    });
  });

  test('keeps a millilitre serving size for beverages (D-5), instead of dropping to 100', () => {
    const r = normaliseUsdaFood({
      fdcId: 7, description: 'Cola',
      servingSize: 330, servingSizeUnit: 'ml',
      foodNutrients: [
        { nutrientNumber: '208', value: 42 },
        { nutrientNumber: '203', value: 0 },
        { nutrientNumber: '205', value: 10.6 },
        { nutrientNumber: '204', value: 0 },
      ],
    });
    expect(r.serving_g).toBe(330); // was 100 before the fix
    expect(r.kcal_100g).toBe(42);  // per-100g density untouched
  });

  test('still falls back to 100 for a non-mass serving unit (e.g. "cup")', () => {
    const r = normaliseUsdaFood({
      fdcId: 8, description: 'Soup',
      servingSize: 1, servingSizeUnit: 'cup',
      foodNutrients: [
        { nutrientNumber: '208', value: 50 },
        { nutrientNumber: '203', value: 2 },
        { nutrientNumber: '205', value: 6 },
        { nutrientNumber: '204', value: 1 },
      ],
    });
    expect(r.serving_g).toBe(100);
  });

  test('scans past a non-finite duplicate row to the row carrying the real value (D1 #4)', () => {
    const r = normaliseUsdaFood({
      fdcId: 1010,
      description: 'Branded item with duplicate kcal rows',
      foodNutrients: [
        { nutrientNumber: '208' },              // kcal row with no value (non-finite)
        { nutrientNumber: '208', value: 250 },  // duplicate kcal row carrying the real value
        { nutrientNumber: '203', value: 8 },
        { nutrientNumber: '205', value: 30 },
        { nutrientNumber: '204', value: 5 },
      ],
    });
    expect(r).not.toBeNull();
    expect(r.kcal_100g).toBe(250);
  });

  test('normalises a Branded food via nutrientNumber', () => {
    const r = normaliseUsdaFood({
      fdcId: 99,
      description: 'Brand X Cereal',
      brandOwner: 'Acme',
      gtinUpc: '0123456789012',
      servingSize: 30,
      servingSizeUnit: 'g',
      foodNutrients: [
        { nutrientNumber: '208', value: 380 },
        { nutrientNumber: '203', value: 7 },
        { nutrientNumber: '205', value: 80 },
        { nutrientNumber: '204', value: 3 },
      ],
    });
    expect(r).toMatchObject({
      food_ref: 'usda:99',
      brand: 'Acme',
      barcode_ean: '0123456789012',
      serving_g: 30,
      kcal_100g: 380,
    });
  });
});

describe('searchUsda / lookupBarcodeUsda (through the proxy)', () => {
  beforeEach(() => { mockInvoke.mockReset(); });

  test('search asks the proxy, with no key in the request, and never calls fetch', async () => {
    global.fetch = jest.fn();
    mockInvoke.mockResolvedValue({ data: { foods: [] }, error: null });
    await searchUsda('apple', 5);
    expect(mockInvoke).toHaveBeenCalledWith('usda-proxy', { body: { op: 'search', query: 'apple', limit: 5 }, region: 'eu-west-1' });
    expect(global.fetch).not.toHaveBeenCalled();
    global.fetch = undefined;
  });

  test('an empty query asks nothing', async () => {
    expect(await searchUsda('   ')).toEqual([]);
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  test('search returns rows on hit', async () => {
    mockInvoke.mockResolvedValue({
      error: null,
      data: {
        foods: [{
          fdcId: 1, description: 'Apple',
          foodNutrients: [
            { nutrientId: 1008, value: 52 },
            { nutrientId: 1003, value: 0.3 },
            { nutrientId: 1005, value: 14 },
            { nutrientId: 1004, value: 0.2 },
          ],
        }],
      },
    });
    const rows = await searchUsda('apple', 5);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Apple');
  });

  test('a proxy error, a throw and no data all give an empty result', async () => {
    mockInvoke.mockResolvedValueOnce({ data: null, error: new Error('404') });
    expect(await searchUsda('apple')).toEqual([]);
    mockInvoke.mockRejectedValueOnce(new Error('net'));
    expect(await searchUsda('apple')).toEqual([]);
    mockInvoke.mockResolvedValueOnce({ data: null, error: null });
    expect(await searchUsda('apple')).toEqual([]);
  });

  test('barcode returns null when the proxy fails', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('not deployed') });
    expect(await lookupBarcodeUsda('0123456789012')).toBeNull();
  });
});

// Food data-layer audit 2026-10-16, item 9: the barcode lookup is a full-text
// SEARCH, so a hit is accepted only when its gtinUpc IS the scanned code
// (leading zeros ignored). Before, the first hit was taken whatever it was.
describe('lookupBarcodeUsda: only a hit whose GTIN is the scanned code (audit item 9)', () => {
  beforeEach(() => { mockInvoke.mockReset(); });
  const food = (gtinUpc, description) => ({
    fdcId: 7, description, gtinUpc,
    foodNutrients: [
      { nutrientId: 1008, value: 52 }, { nutrientId: 1003, value: 0.3 },
      { nutrientId: 1005, value: 14 }, { nutrientId: 1004, value: 0.2 },
    ],
  });
  const respond = (foods) => {
    mockInvoke.mockResolvedValue({ data: { foods }, error: null });
  };

  test('a first hit with another GTIN is refused', async () => {
    respond([food('099999999999', 'Something else')]);
    expect(await lookupBarcodeUsda('012345678905')).toBeNull();
  });

  test('a hit with no GTIN is refused', async () => {
    respond([food(undefined, 'No code')]);
    expect(await lookupBarcodeUsda('012345678905')).toBeNull();
  });

  test('the matching hit is taken even when it is not first, leading zeros ignored (UPC-A vs EAN-13)', async () => {
    respond([food('099999999999', 'Something else'), food('12345678905', 'The scanned one')]);
    const r = await lookupBarcodeUsda('0012345678905');
    expect(r.name).toBe('The scanned one');
  });

  test('normaliseGtin drops non-digits and leading zeros', () => {
    const { normaliseGtin } = require('../food/sources/usda');
    expect(normaliseGtin('0012345678905')).toBe('12345678905');
    expect(normaliseGtin(' 012345678905 ')).toBe('12345678905');
    expect(normaliseGtin('')).toBe('');
    expect(normaliseGtin(null)).toBe('');
  });
});
