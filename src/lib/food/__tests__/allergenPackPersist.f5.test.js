/**
 * F5-5 (N-032): pack allergen tags survive an app restart. Product facts only (barcode -> FSA-14 keys).
 * A restart is simulated with jest.isolateModules (fresh in-memory map) over the AsyncStorage mock that
 * still holds the stored blob. Pins: persisted tags warn after a restart, a corrupt blob is ignored,
 * merge never removes, the cap drops the oldest, writes are debounced, and a confirm issued the instant
 * after a cold start still asks for a persisted barcode.
 */
const mockAlert = jest.fn();
jest.mock('../../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
jest.mock('../sources/localCache', () => ({ resolveFoodRefs: jest.fn(async () => new Map()) }));
jest.mock('../db', () => ({ getRecipeWithIngredients: jest.fn(async () => null), getFoodEntriesForDay: jest.fn(async () => []) }));
jest.mock('../../errorLog', () => ({ logError: jest.fn() }));

const STORAGE_MODULE = require('@react-native-async-storage/async-storage');
const AsyncStorage = STORAGE_MODULE.default;
const KEY = '@volyume_pack_allergen_tags_v1';
const BAR = { food_ref: 'global:abc', source: 'off', source_id: '5012345678900', barcode_ean: '5012345678900', name: 'Chocolate bar' };

// A fresh app launch: new module instances, the same AsyncStorage contents.
function coldStart() {
  let m;
  jest.isolateModules(() => {
    // the same storage survives the restart; every other module is new
    jest.doMock('@react-native-async-storage/async-storage', () => STORAGE_MODULE);
    m = { match: require('../allergenMatch'), store: require('../packAllergenStore'), guard: require('../allergenGuard') };
  });
  return m;
}

beforeEach(async () => { jest.useRealTimers(); mockAlert.mockClear(); await AsyncStorage.clear(); AsyncStorage.getItem.mockClear(); AsyncStorage.setItem.mockClear(); });

test('tags fetched in one launch are written once and warn after a restart', async () => {
  const a = coldStart();
  await a.store.ensurePackTagsLoaded();
  a.match.rememberPackAllergens('5012345678900', ['milk'], ['nuts']);
  a.match.rememberPackAllergens('5012345678900', ['milk'], ['nuts']);
  await a.store._flushPackTagsNow();
  expect(JSON.parse(await AsyncStorage.getItem(KEY))).toEqual([['5012345678900', { allergens: ['milk'], traces: ['nuts'] }]]);

  const b = coldStart();
  await b.store.ensurePackTagsLoaded();
  expect(b.match.allergenHitDetails(BAR, ['milk', 'nuts'])).toEqual([{ tag: 'milk', source: 'pack' }, { tag: 'nuts', source: 'pack_traces' }]);
});

test('the blob holds product facts only', async () => {
  const a = coldStart();
  await a.store.ensurePackTagsLoaded();
  a.match.rememberPackAllergens('111', ['eggs'], []);
  await a.store._flushPackTagsNow();
  const raw = await AsyncStorage.getItem(KEY);
  expect(raw).not.toMatch(/user|email|profile|diary|mealPlanExcludeTags/i);
});

test('a corrupt or wrong-shaped blob is ignored and never throws; names still match', async () => {
  for (const raw of ['{not json', '"text"', '{"a":1}', '[["x", null], [5, {}], ["1", {"allergens":["banana"]}]]']) {
    // eslint-disable-next-line no-await-in-loop
    await AsyncStorage.setItem(KEY, raw);
    const m = coldStart();
    // eslint-disable-next-line no-await-in-loop
    await expect(m.store.ensurePackTagsLoaded()).resolves.toBeUndefined();
    expect(m.match.exportPackEntries()).toEqual([]);
    expect(m.match.allergenHits({ name: 'Whole milk' }, ['milk'])).toEqual(['milk']);
  }
});

test('a failed read falls back to empty and a failed write is swallowed', async () => {
  AsyncStorage.getItem.mockImplementationOnce(() => Promise.reject(new Error('disk')));
  const m = coldStart();
  await expect(m.store.ensurePackTagsLoaded()).resolves.toBeUndefined();
  AsyncStorage.setItem.mockImplementationOnce(() => Promise.reject(new Error('full')));
  m.match.rememberPackAllergens('9', ['fish'], []);
  await expect(m.store._flushPackTagsNow()).resolves.toBeUndefined();
});

test('merge never removes: a later fetch with fewer tags, in this launch or the next, keeps the stored ones', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['111', { allergens: ['milk'], traces: ['nuts'] }]]));
  const m = coldStart();
  m.match.rememberPackAllergens('111', ['eggs'], []); // fetched before the load finished
  await m.store.ensurePackTagsLoaded();
  const e = Object.fromEntries(m.match.exportPackEntries());
  expect(e['111'].allergens.sort()).toEqual(['eggs', 'milk']);
  expect(e['111'].traces).toEqual(['nuts']);
  await m.store._flushPackTagsNow();
  const next = coldStart();
  await next.store.ensurePackTagsLoaded();
  expect(Object.fromEntries(next.match.exportPackEntries())['111'].allergens.sort()).toEqual(['eggs', 'milk']);
});

test('a write is never sent before the stored map has been read (no overwrite of what is stored)', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['111', { allergens: ['milk'], traces: [] }]]));
  const m = coldStart();
  m.match.rememberPackAllergens('222', ['fish'], []);
  await m.store._flushPackTagsNow();
  const stored = Object.fromEntries(JSON.parse(await AsyncStorage.getItem(KEY)));
  expect(Object.keys(stored).sort()).toEqual(['111', '222']);
});

test('the cap is 2,000 barcodes and the oldest written is dropped first', () => {
  const m = coldStart();
  for (let i = 0; i < 2002; i += 1) m.match.rememberPackAllergens(`b${i}`, ['milk'], []);
  const keys = m.match.exportPackEntries().map((e) => e[0]);
  expect(keys).toHaveLength(2000);
  expect(keys[0]).toBe('b2');
  expect(keys).not.toContain('b0');
  m.match.rememberPackAllergens('b2', ['milk'], []); // re-written: now the newest
  expect(m.match.exportPackEntries().pop()[0]).toBe('b2');
});

test('writes are debounced: a burst is one write', async () => {
  jest.useFakeTimers();
  const m = coldStart();
  await m.store.ensurePackTagsLoaded();
  for (let i = 0; i < 10; i += 1) m.match.rememberPackAllergens(`x${i}`, ['milk'], []);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(2000);
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

test('load notifies, so a screen can re-check its rows (version changes when stored tags arrive)', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['5012345678900', { allergens: ['milk'], traces: [] }]]));
  const m = coldStart();
  const seen = [];
  const before = m.match.getPackTagsVersion();
  m.match.subscribePackTags((k) => seen.push(k));
  expect(m.match.allergenHits(BAR, ['milk'])).toEqual([]); // not loaded yet: this is why rows subscribe
  await m.store.ensurePackTagsLoaded();
  expect(seen).toContain('load');
  expect(m.match.getPackTagsVersion()).toBeGreaterThan(before);
  expect(m.match.allergenHits(BAR, ['milk'])).toEqual(['milk']);
});

test('cold start: a confirm issued immediately still asks for a persisted barcode', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['5012345678900', { allergens: ['milk'], traces: [] }]]));
  const m = coldStart(); // nothing awaited: the read has not resolved
  const p = m.guard.confirmFoodBeforeLogging('u1', BAR, ['milk']);
  for (let i = 0; i < 20; i += 1) await Promise.resolve(); // eslint-disable-line no-await-in-loop
  await new Promise((r) => setImmediate(r));
  expect(mockAlert).toHaveBeenCalledTimes(1);
  expect(mockAlert.mock.calls[0][1]).toContain('Chocolate bar may contain milk');
  mockAlert.mock.calls[0][2][0].onPress();
  await expect(p).resolves.toBe(false);
});

test('the item and detail paths also wait for the load', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['5012345678900', { allergens: ['milk'], traces: [] }]]));
  const m = coldStart();
  await expect(m.guard.allergenDetailsForFood('u1', BAR, ['milk'])).resolves.toEqual([{ tag: 'milk', source: 'pack' }]);
  const m2 = coldStart();
  await expect(m2.guard.allergenHitsForFood('u1', BAR, ['milk'])).resolves.toEqual(['milk']);
});

test('foods with no pack tags are unchanged by loading (name only, as the baseline suite pins)', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([['999', { allergens: ['fish'], traces: [] }]]));
  const m = coldStart();
  await m.store.ensurePackTagsLoaded();
  expect(m.match.allergenHits({ food_ref: 'off:1', name: 'Rice' }, ['milk', 'fish'])).toEqual([]);
  expect(m.match.allergenHits({ food_ref: 'off:2', name: 'Cheddar' }, ['milk', 'fish'])).toEqual(['milk']);
});
