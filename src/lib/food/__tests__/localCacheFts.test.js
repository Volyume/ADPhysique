/**
 * E3 search: end-to-end pins for the FTS5 local search, run against a REAL
 * SQLite (node:sqlite, Node 22) with the REAL index DDL
 * (database.ensureFoodSearchIndex) and the REAL query module
 * (localCache.searchLocalByName). What must hold:
 *   - partial multi-word queries hit ("chick brea" -> Chicken Breast);
 *   - brand terms match (the LIKE path never searched brand);
 *   - user text can never be parsed as FTS syntax (operators are quoted out);
 *   - customs rank first, soft-deleted and other users' customs never appear;
 *   - rank stays 0 for an exact name-prefix match (the waterfall's
 *     local-confidence signal);
 *   - the triggers keep the index live across INSERT / UPDATE / DELETE;
 *   - with no FTS tables the LIKE fallback answers (pre-E3 behaviour);
 *   - the whole DDL is re-runnable (additive + idempotent).
 */

let mockHandle;
jest.mock('../../database', () => {
  const actual = jest.requireActual('../../database');
  return { ...actual, db: jest.fn(async () => mockHandle) };
});

const { DatabaseSync } = require('node:sqlite');
const { ensureFoodSearchIndex } = require('../../database');
const { searchLocalByName, toFtsMatch } = require('../sources/localCache');

// expo-sqlite-shaped adapter over node:sqlite.
function adapt(raw) {
  return {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
  };
}

function freshDb() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`CREATE TABLE foods (
    id TEXT PRIMARY KEY, source TEXT, source_id TEXT, barcode_ean TEXT,
    name TEXT, brand TEXT, serving_g REAL, serving_label TEXT,
    kcal_100g REAL, protein_100g REAL, carbs_100g REAL, fat_100g REAL,
    fibre_100g REAL, sodium_100g REAL, sugar_100g REAL,
    verified INTEGER DEFAULT 0, fetched_at INTEGER, created_at INTEGER, updated_at INTEGER)`);
  raw.exec(`CREATE TABLE custom_foods (
    id TEXT PRIMARY KEY, user_id TEXT, name TEXT, brand TEXT,
    serving_g REAL, serving_label TEXT,
    kcal_100g REAL, protein_100g REAL, carbs_100g REAL, fat_100g REAL,
    fibre_100g REAL, sodium_100g REAL, sugar_100g REAL,
    barcode_ean TEXT, portions_json TEXT, deleted_at INTEGER, created_at INTEGER, updated_at INTEGER)`);
  return raw;
}

function seedFood(raw, id, name, brand = null, verified = 0) {
  raw.prepare(
    `INSERT INTO foods (id, source, name, brand, kcal_100g, verified) VALUES (?, 'off', ?, ?, 100, ?)`
  ).run(id, name, brand, verified);
}

function seedCustom(raw, id, userId, name, deletedAt = null) {
  raw.prepare(
    `INSERT INTO custom_foods (id, user_id, name, kcal_100g, deleted_at) VALUES (?, ?, ?, 100, ?)`
  ).run(id, userId, name, deletedAt);
}

async function buildIndexed() {
  const raw = freshDb();
  seedFood(raw, 'f1', 'Chicken Breast', null, 1);
  seedFood(raw, 'f2', 'Greek Yoghurt', 'Fage');
  seedFood(raw, 'f3', 'Wholemeal Bread', 'Hovis');
  seedCustom(raw, 'c1', 'u1', 'My Protein Shake');
  seedCustom(raw, 'c2', 'u1', 'Old Chicken Thing', Date.now()); // soft-deleted
  seedCustom(raw, 'c3', 'u2', 'Chicken Curry Batch');           // another user
  mockHandle = adapt(raw);
  await ensureFoodSearchIndex(mockHandle);
  return raw;
}

afterEach(() => { mockHandle = null; });

describe('toFtsMatch', () => {
  test('words become quoted prefix tokens', () => {
    expect(toFtsMatch('chick brea')).toBe('"chick"* "brea"*');
  });
  test('FTS operators and quotes are neutralised, never syntax', () => {
    expect(toFtsMatch('bread" OR x')).toBe('"bread"* "or"* "x"*');
    expect(toFtsMatch('a-b NEAR(c)')).toBe('"a"* "b"* "near"* "c"*');
  });
  test('nothing tokenisable is null', () => {
    expect(toFtsMatch('  "!  ')).toBeNull();
    expect(toFtsMatch('')).toBeNull();
  });
});

describe('searchLocalByName over the real FTS index', () => {
  test('partial multi-word query hits: "chick brea" finds Chicken Breast', async () => {
    await buildIndexed();
    const rows = await searchLocalByName('u1', 'chick brea');
    expect(rows.map((r) => r.name)).toEqual(['Chicken Breast']);
    // Not a literal name prefix ("chicken " continues after "chick"), so the
    // waterfall's rank signal stays 1 — token matching widens RECALL without
    // inflating the local-confidence score.
    expect(rows[0].rank).toBe(1);
  });

  test('a literal name-prefix query keeps rank 0 (the strong local signal)', async () => {
    await buildIndexed();
    const rows = await searchLocalByName('u1', 'chicken b');
    expect(rows[0].name).toBe('Chicken Breast');
    expect(rows[0].rank).toBe(0);
  });

  test('brand terms match (new under FTS; LIKE never searched brand)', async () => {
    await buildIndexed();
    const rows = await searchLocalByName('u1', 'fage');
    expect(rows.map((r) => r.name)).toEqual(['Greek Yoghurt']);
    expect(rows[0].rank).toBe(1); // not a name prefix
  });

  test("the user's own custom food ranks before globals", async () => {
    await buildIndexed();
    const rows = await searchLocalByName('u1', 'protein');
    expect(rows[0].food_ref).toBe('custom:c1');
  });

  test('soft-deleted and other-user customs never appear', async () => {
    await buildIndexed();
    const rows = await searchLocalByName('u1', 'chicken');
    const refs = rows.map((r) => r.food_ref);
    expect(refs).toContain('global:f1');
    expect(refs).not.toContain('custom:c2');
    expect(refs).not.toContain('custom:c3');
  });

  test('hostile query text neither throws nor leaks operators', async () => {
    await buildIndexed();
    await expect(searchLocalByName('u1', 'bread" OR 1 NEAR( -x ^y')).resolves.toBeTruthy();
  });

  test('rows carry the full food shape including sodium and sugar columns', async () => {
    await buildIndexed();
    const [row] = await searchLocalByName('u1', 'yoghurt');
    for (const key of ['food_ref', 'source', 'name', 'brand', 'serving_g', 'kcal_100g', 'sodium_100g', 'sugar_100g', 'rank']) {
      expect(row).toHaveProperty(key);
    }
  });

  test('triggers keep the index live: insert, rename, delete', async () => {
    const raw = await buildIndexed();
    seedFood(raw, 'f9', 'Porridge Oats');
    expect((await searchLocalByName('u1', 'porridge')).map((r) => r.name)).toEqual(['Porridge Oats']);

    raw.prepare(`UPDATE foods SET name = 'Jumbo Oats' WHERE id = 'f9'`).run();
    expect(await searchLocalByName('u1', 'porridge')).toEqual([]);
    expect((await searchLocalByName('u1', 'jumbo')).map((r) => r.name)).toEqual(['Jumbo Oats']);

    raw.prepare(`DELETE FROM foods WHERE id = 'f9'`).run();
    expect(await searchLocalByName('u1', 'jumbo')).toEqual([]);
  });

  test('the DDL is idempotent: running ensureFoodSearchIndex twice is safe', async () => {
    await buildIndexed();
    await expect(ensureFoodSearchIndex(mockHandle)).resolves.toBeUndefined();
    const rows = await searchLocalByName('u1', 'chicken breast');
    expect(rows.map((r) => r.name)).toEqual(['Chicken Breast']); // no duplicates
  });

  test('a sync-style upsert (ON CONFLICT DO UPDATE) keeps the index exact — REPLACE corruption cannot recur', async () => {
    // E3 review: INSERT OR REPLACE deletes the old row WITHOUT firing the
    // FTS delete trigger (recursive_triggers is off) and moves the rowid,
    // orphaning the old name's tokens. The sync pull now uses a true upsert;
    // this pins, on real SQLite with the real DDL, that an upsert rename
    // updates the index (old name gone, new name found, no phantom row) —
    // and that the sync code never reverts to REPLACE.
    const raw = await buildIndexed();
    raw.prepare(
      `INSERT INTO custom_foods (id, user_id, name, kcal_100g) VALUES ('c1', 'u1', 'Renamed Shake', 100)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name`
    ).run();
    expect(await searchLocalByName('u1', 'protein')).toEqual([]);
    expect((await searchLocalByName('u1', 'renamed')).map((r) => r.food_ref)).toEqual(['custom:c1']);

    const fs = require('fs');
    const path = require('path');
    const dbSrc = fs.readFileSync(path.resolve(__dirname, '../db.js'), 'utf8');
    expect(dbSrc).not.toMatch(/INSERT OR REPLACE INTO custom_foods/);
    expect(dbSrc).toMatch(/INSERT INTO custom_foods \([\s\S]{0,600}ON CONFLICT\(id\) DO UPDATE SET/);
  });

  test('accented names are found by an unaccented query, and case never matters (D25 FTS5 review)', async () => {
    const raw = freshDb();
    seedFood(raw, 'f10', 'Crème Brûlée Yoghurt');
    seedFood(raw, 'f11', 'Jalapeño Poppers', 'Señor Snacks');
    mockHandle = adapt(raw);
    await ensureFoodSearchIndex(mockHandle);

    // unicode61 folds diacritics and case at index-build time, so a plain
    // ASCII, lower-case query still finds the accented name.
    expect((await searchLocalByName('u1', 'creme brulee')).map((r) => r.name))
      .toEqual(['Crème Brûlée Yoghurt']);
    expect((await searchLocalByName('u1', 'jalapeno')).map((r) => r.name))
      .toEqual(['Jalapeño Poppers']);
    // Brand search inherits the same folding.
    expect((await searchLocalByName('u1', 'senor')).map((r) => r.name))
      .toEqual(['Jalapeño Poppers']);

    // Case is irrelevant on either side of the match: an upper-case, accented
    // query still finds the row (query text is lower-cased before reaching
    // FTS, and the index itself is case-insensitive regardless).
    expect((await searchLocalByName('u1', 'JALAPEÑO')).map((r) => r.name))
      .toEqual(['Jalapeño Poppers']);
    expect((await searchLocalByName('u1', 'CHICKEN')).map((r) => r.name)).toEqual([]);
  });

  test('the sign-out wipe rebuilds the index so the next account inherits no tokens', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../database.js'), 'utf8');
    const wipeAt = src.indexOf('export async function wipeAllUserData');
    const wipeBody = src.slice(wipeAt, src.indexOf('\nexport ', wipeAt + 1));
    expect(wipeBody).toMatch(/custom_foods_fts\(custom_foods_fts\) VALUES\('rebuild'\)/);
  });

  test('the migration swallows ONLY a missing FTS5 module; other errors rethrow and retry', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../database.js'), 'utf8');
    const at = src.indexOf('export async function ensureFoodSearchIndex');
    const body = src.slice(at, src.indexOf('\nexport ', at + 1));
    expect(body).toMatch(/msg\.includes\('no such module'\) \|\| msg\.includes\('fts5'\)/);
    expect(body).toMatch(/throw e;/);
  });

  test('without the FTS tables the LIKE fallback answers (pre-E3 behaviour)', async () => {
    const raw = freshDb();
    seedFood(raw, 'f1', 'Chicken Breast');
    mockHandle = adapt(raw); // NO ensureFoodSearchIndex
    const rows = await searchLocalByName('u1', 'chicken');
    expect(rows.map((r) => r.name)).toEqual(['Chicken Breast']);
    // Multi-word partials are exactly the LIKE ceiling E3 lifts: they miss.
    expect(await searchLocalByName('u1', 'chick brea')).toEqual([]);
  });
});

// Emulator pass, 2026-12-23. Typing "chicken" in food search listed chasseur, fricassee, satay and branded slices
// before any plain chicken, because the order under the name-prefix test prefers short names and the plain foods
// are named head first ("Chicken, breast, grilled without skin, meat only"). The names below are real rows from
// the bundled tables (assets/seed/cofid_uk.dat and the OpenFoodFacts snapshot).
describe('the plain food comes before the dishes made with it', () => {
  async function library() {
    const raw = freshDb();
    const rows = [
      ['d1', 'Chicken chasseur, homemade', null, 1],
      ['d2', 'Chicken fricassee, homemade', null, 1],
      ['d3', 'Chicken satay', null, 1],
      ['b1', 'Chicken slices', 'Bernard Matthews', 0],
      ['b2', 'Chicken Noodles', 'Batchelors', 0],
      ['p1', 'Chicken, breast, grilled without skin, meat only', null, 1],
      ['p2', 'Chicken, dark meat, raw', null, 1],
      ['p3', 'Chicken breast/steak, coated, baked', null, 1],
      ['e1', 'Egg fu yung', null, 1],
      ['e2', 'Egg Fried Microwave Rice', 'Taste of', 0],
      ['e3', 'Eggs, chicken, whole, boiled', null, 1],
      ['e4', 'Eggs', 'Asda Just Essentials', 0],
      ['n1', 'Banana bread, homemade', null, 1],
      ['n2', 'Banana Loaf', 'Soreen', 0],
      ['n3', 'Bananas, flesh only', null, 1],
      ['t1', 'Potato cakes, fried in rapeseed oil', null, 1],
      ['t2', 'Potatoes, old, boiled in unsalted water, flesh only', null, 1],
    ];
    for (const [id, name, brand, verified] of rows) seedFood(raw, id, name, brand, verified);
    mockHandle = adapt(raw);
    await ensureFoodSearchIndex(mockHandle);
    return raw;
  }
  const names = async (q) => (await searchLocalByName('u1', q)).map((r) => r.name);

  test('"chicken": the plain chicken rows first, then dishes and branded foods', async () => {
    await library();
    const got = await names('chicken');
    expect(got.slice(0, 2).sort()).toEqual(['Chicken, breast, grilled without skin, meat only', 'Chicken, dark meat, raw']);
    expect(got.indexOf('Chicken chasseur, homemade')).toBeGreaterThan(1);
    expect(got.indexOf('Chicken slices')).toBeGreaterThan(1);
    // Nothing is dropped: every row with the word is still found (eight chicken foods and the chicken egg).
    expect(got).toHaveLength(9);
  });

  test('a plural head counts: "egg" finds "Eggs, ..." and the food named just "Eggs" first', async () => {
    await library();
    const got = await names('egg');
    expect(got.slice(0, 2).sort()).toEqual(['Eggs', 'Eggs, chicken, whole, boiled']);
    expect(got).toContain('Egg fu yung');
  });

  test('"banana" and "potato": the fruit and the vegetable before the loaf and the cakes', async () => {
    await library();
    expect((await names('banana'))[0]).toBe('Bananas, flesh only');
    expect((await names('potato'))[0]).toBe('Potatoes, old, boiled in unsalted water, flesh only');
  });

  test('two words read past the comma: "chicken breast" finds "Chicken, breast, ..." first', async () => {
    await library();
    const got = await names('chicken breast');
    expect(got[0]).toMatch(/^Chicken(, breast, grilled| breast\/steak)/);
    expect(got).toContain('Chicken, breast, grilled without skin, meat only');
    expect(got.indexOf('Chicken, breast, grilled without skin, meat only')).toBeLessThan(2);
  });

  test('a half-typed word changes nothing: "chick" keeps the old order and the old signal', async () => {
    await library();
    const rows = await searchLocalByName('u1', 'chick');
    expect(rows.length).toBe(9);
    // A literal name prefix is rank 0 and nothing else is, so the strong local signal is exactly as before.
    for (const r of rows) expect(r.rank).toBe(/^chick/i.test(r.name) ? 0 : 1);
    // No row is the plain food for a half-typed word, so the name-prefix rows still lead.
    expect(rows[rows.length - 1].name).toBe('Eggs, chicken, whole, boiled');
  });

  test('the rows returned keep their shape (the ordering adds no column) and rank still means name prefix', async () => {
    await library();
    const rows = await searchLocalByName('u1', 'chicken breast');
    const plain = rows.find((r) => r.name === 'Chicken, breast, grilled without skin, meat only');
    expect(plain.rank).toBe(1);
    expect(Object.keys(plain)).not.toContain('head');
  });

  test('the same order without the search index (the LIKE fallback)', async () => {
    const raw = freshDb();
    seedFood(raw, 'd1', 'Chicken chasseur, homemade', null, 1);
    seedFood(raw, 'p1', 'Chicken, dark meat, raw', null, 1);
    mockHandle = adapt(raw); // no index
    expect(await names('chicken')).toEqual(['Chicken, dark meat, raw', 'Chicken chasseur, homemade']);
  });
});

// Emulator pass, 2026-12-23, second run: on the device branded products named exactly "chicken" still led, then the
// skin rows. The bundled rows are all verified = 0 (seed.js), CoFID rows have no brand, and the names are real.
describe('a one-word staple leads with the generic table rows', () => {
  async function library(extra = []) {
    const raw = freshDb();
    const add = (id, source, name, brand = null) => raw.prepare(
      'INSERT INTO foods (id, source, name, brand, kcal_100g, verified) VALUES (?, ?, ?, ?, 100, 0)'
    ).run(id, source, name, brand);
    add('b1', 'off', 'chicken', 'Tewco');
    add('b2', 'off', 'chicken', 'Aldi');
    add('b3', 'off', 'Chicken', 'Iceland');
    [
      'Chicken, skin, casseroled', 'Chicken, skin, raw', 'Chicken, meat, average, raw',
      'Chicken, breast, grilled without skin, meat only', 'Chicken, breast, grilled, meat and skin',
      'Potatoes, duchesse', 'Potatoes, old, potato wedges, with skin, cooked in sunflower oil, homemade',
      'Potatoes, old, boiled in unsalted water, flesh only',
      'Eggs, chicken, white, boiled', 'Eggs, chicken, whole, boiled', 'Eggs, duck, boiled and salted',
      'Bananas, raw, flesh only, weighed with skin', 'Bananas, flesh only',
      'Bread, garlic and herb, retail', 'Bread, white, average',
      ...extra,
    ].forEach((name, i) => add(`g${i}`, 'cofid', name));
    mockHandle = adapt(raw);
    await ensureFoodSearchIndex(mockHandle);
    return raw;
  }
  const names = async (q, limit) => (await searchLocalByName('u1', q, limit)).map((r) => r.name);

  test('generic rows before branded products named just "chicken", everyday forms before skin', async () => {
    await library();
    const got = await searchLocalByName('u1', 'chicken');
    expect(got.slice(0, 2).map((r) => r.name)).toEqual(['Chicken, breast, grilled without skin, meat only', 'Chicken, meat, average, raw']);
    expect(got.slice(0, 5).every((r) => !r.brand)).toBe(true);
    expect(got.filter((r) => r.brand)).toHaveLength(3);
    expect(got).toHaveLength(10); // five chicken foods, three branded and two chicken eggs: nothing lost, nothing twice
    expect(new Set(got.map((r) => r.food_ref)).size).toBe(got.length);
    expect(got[0].rank).toBe(0);
  });

  test('potato, egg, banana and bread lead with the everyday form', async () => {
    await library();
    expect((await names('potato'))[0]).toBe('Potatoes, old, boiled in unsalted water, flesh only');
    expect((await names('egg'))[0]).toBe('Eggs, chicken, whole, boiled');
    expect((await names('banana'))[0]).toBe('Bananas, flesh only');
    expect((await names('bread'))[0]).toBe('Bread, white, average');
  });

  test('the generic lead is capped, so branded rows still make the list', async () => {
    await library(Array.from({ length: 30 }, (_, i) => `Chicken, leg quarter, roasted, meat only ${i}`));
    const got = await searchLocalByName('u1', 'chicken', 25);
    expect(got).toHaveLength(25);
    expect(got.slice(0, 8).every((r) => !r.brand)).toBe(true);
    expect(got.some((r) => r.brand === 'Tewco')).toBe(true);
  });

  test('the person\'s own food stays first, and two words are not re-ordered', async () => {
    const raw = await library();
    seedCustom(raw, 'c9', 'u1', 'Chicken thighs from the butcher');
    expect((await names('chicken'))[0]).toBe('Chicken thighs from the butcher');
    expect((await names('chicken skin')).sort()).toEqual(['Chicken, breast, grilled without skin, meat only', 'Chicken, breast, grilled, meat and skin', 'Chicken, skin, casseroled', 'Chicken, skin, raw']);
  });
});
