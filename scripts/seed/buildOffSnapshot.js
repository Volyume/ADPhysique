#!/usr/bin/env node
/**
 * buildOffSnapshot.js
 *
 * Generates assets/seed/off_uk_snapshot.dat from OpenFoodFacts.
 * Bundled into the APK; imported into the local foods cache by
 * src/lib/food/seed.js on first launch.
 *
 * Strategy: stream OpenFoodFacts' nightly CSV export, keep the UK rows.
 *
 *   The export (about 1.6 GB gzipped, 14 GB open) is downloaded once,
 *   unzipped as it arrives and never written to disk. Only lines naming
 *   the UK country tag are decoded, so the run is limited by the download,
 *   not by the size of the table.
 *
 *   Why not the search API (used until December 2026): OpenFoodFacts now
 *   answers page 11 onwards of any search with 401 (sign-in required) and
 *   refuses many ordinary anonymous searches with 503. Every one of the 54
 *   category and brand queries stopped at its tenth page after about 80
 *   seconds of retries, so the job could not finish in its hour. The refusal
 *   page itself tells bots to use the bulk exports, which is what this does.
 *
 *   Why not the JSONL export (tried in May 2026, about 1% usable rows): its
 *   products hold their figures under `nutrition.aggregated_set`, and the
 *   old `nutriments` per-100 g keys are empty. The CSV export has them.
 *
 *   What ships: every usable UK row is counted, then the MAX_BUNDLE_ROWS
 *   most scanned in the UK are written, most scanned first. The cap holds
 *   the app download size, the first-launch import time, and the size of the
 *   cloud delta every phone pulls (uploadOffToSupabase.js reads this file).
 *
 *   Options (for a local check on a sample; the workflow passes none):
 *     --input <file or url>  read this .csv.gz instead of the live export
 *     --out <file>           write here instead of assets/seed
 *     --sample               accept a cut-short file and skip the size floors
 *
 * .dat extension keeps Metro treating the file as a binary asset
 * (numeric registry id for Asset.fromModule) rather than inlining
 * the parsed JSON into the JS bundle. See metro.config.js.
 *
 * Source: openfoodfacts.org nightly CSV export, ODbL 1.0.
 *
 * MN-1 micronutrients (item 16 data spike / D26 data-enhancement,
 * 2026-07-10): the search API's `fields=...,nutriments` projection already
 * returns the FULL nutriments hash for a matched product (verified live --
 * requesting only `code,product_name,brands,nutriments` still returns every
 * vitamin/mineral key OFF holds for that product, not just the ones named in
 * `fields`), so no request-shape change was needed to reach this data --
 * only `toRow()` below gained a mapping step.
 *
 * OFF UNIT QUIRK (verified against live product JSON, not assumed): every
 * mass-based nutriment's `_100g` (and `_value`/`_serving`) field is stored in
 * PLAIN GRAMS internally, regardless of the nutrient's natural display unit.
 * E.g. a Kellogg's Corn Flakes product (barcode 3159470000120) reports
 * `"iron_100g": 0.008` (= 8 mg) and `"vitamin-d_100g": 0.0000084` (= 8.4 µg);
 * a Twix bar (5900951313592) reports `"pantothenic-acid_100g": 0.000113`
 * (= 0.113 mg). The taxonomy's documented "display unit" for each nutrient
 * (mg or µg, see openfoodfacts-server's taxonomies/nutrients.txt) is NOT the
 * unit the API value is expressed in -- it always comes back in grams, so
 * every mapped field here needs the ×1000 (mg) or ×1,000,000 (µg) conversion
 * in OFF_MICRO_FIELDS applied before it matches micronutrients.js's mg/µg
 * columns.
 *
 * OFF ZERO-VS-UNKNOWN (judgement call, evidence-based): unlike CoFID (a
 * curated government dataset with explicit "Tr"/"N" markers for trace/
 * not-measured), OFF is crowdsourced/bulk-imported and has no such marker --
 * every value is a bare number. Concrete proof that a literal 0 cannot be
 * trusted as a genuine measurement: the same Twix product (5900951313592)
 * reports `"sodium_100g": 0` alongside `"salt_100g": 0.4` -- physically
 * inconsistent, since sodium ~= salt / 2.5, so a real value would be ~0.16 g
 * (160 mg), not 0. That product also carries `"iron_100g": 0`,
 * `"vitamin-a_100g": 0`, `"zinc_100g": 0` etc. alongside genuinely nonzero
 * `"calcium_100g": 0.035731`, `"potassium_100g": 0.075285` and
 * `"pantothenic-acid_100g": 0.000113` on the SAME product -- consistent with
 * an edit-form default of 0 surviving for fields the contributor never
 * touched, not a declared zero. Per the app's "unknown, never 0" honesty
 * mandate (micronutrients.js header), and because a false zero is worse than
 * a missing value for a health-adjacent nutrient calculation, this builder
 * treats a literal 0 (or any non-finite/negative reading) for any of the 27
 * micronutrient fields as unknown (null) -- NEVER as a verified zero. This
 * is stricter than the treatment of OFF's core macro fields (kcal/protein/
 * carbs/fat/fibre/sodium/sugar), which are left exactly as before (a
 * pre-existing, out-of-scope behaviour -- see task report) because those are
 * the mandatory UK/EU label fields, cross-checked by Nutri-Score computation
 * and therefore far less likely to be silently defaulted.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { Readable } = require('node:stream');

const EXPORT_URL = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const USER_AGENT = 'Volyume-Snapshot-Builder/4.0 (https://volyume.app)';
const UK_TAG = 'en:united-kingdom';
const OUT_PATH = path.resolve(__dirname, '..', '..', 'assets', 'seed', 'off_uk_snapshot.dat');

// About the row count the app has shipped since July 2026 (see header).
const MAX_BUNDLE_ROWS = 26500;

// Floors under a full run. This job commits to main and uploads to production,
// so an export that changed shape must fail here, not replace good data.
// (December 2026: about 203,000 UK products, roughly three quarters usable.)
const MIN_UK_PRODUCTS = 120000;
const MIN_USABLE_ROWS = 80000;

const MAX_ATTEMPTS = 2;
const ATTEMPT_LIMIT_MS = 10 * 60 * 1000;
const STALL_LIMIT_MS = 60 * 1000;

// Columns the build cannot do without. A missing one fails the run.
const REQUIRED_COLUMNS = [
  'code', 'product_name', 'generic_name', 'brands', 'countries_tags', 'categories_tags',
  'serving_size', 'serving_quantity', 'unique_scans_n', 'popularity_tags',
  'energy_100g', 'energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g',
  'fiber_100g', 'sodium_100g', 'sugars_100g', 'calcium_100g', 'iron_100g', 'vitamin-c_100g',
];

// MN-1 (item 16 data spike, 2026-07-10) -- OFF nutriment key -> one of the 27
// columns in `src/lib/food/micronutrients.js` (`MICRO_COLUMNS`). This is a
// plain Node CLI (no Metro/Babel), so, like scripts/seed/buildCofidSnapshot.js,
// it cannot `import` that ES module directly; `scripts/seed/__tests__/
// buildOffSnapshot.test.js` cross-checks this list's `column` values against
// the canonical MICRO_COLUMNS so the two cannot silently drift.
//
// Every OFF key here was confirmed against openfoodfacts-server's
// taxonomies/nutrients.txt (canonical nutrient IDs) AND against real product
// JSON pulled live during this spike (see header comment). `unit` drives the
// grams -> mg/µg conversion in `microConvert()` (OFF always stores the raw
// `_100g` value in grams, see header).
const OFF_MICRO_FIELDS = [
  // Vitamins (13)
  {
    column: 'vit_a_100g', offKey: 'vitamin-a', unit: 'µg',
    note: 'LIMITATION: openfoodfacts-server\'s nutrients taxonomy glosses '
      + '"vitamin-a" with "(Retinol)" in several languages (de/es/pt/fr), '
      + 'i.e. this is raw retinol, NOT the Retinol Equivalent (RE) CoFID '
      + 'supplies. The app\'s 800 µg NRV is an RE reference value, so '
      + 'OFF-sourced vitamin A will read systematically LOW for '
      + 'carotene-rich plant foods (carrots, leafy greens, sweet potato) '
      + 'versus their CoFID-sourced equivalents. A source-format '
      + 'limitation, not a mapping bug -- flagged for the founder, matches '
      + 'the spirit of CoFID\'s own documented vitamin-K1/niacin caveats.',
  },
  { column: 'vit_d_100g', offKey: 'vitamin-d', unit: 'µg', note: 'Direct match.' },
  { column: 'vit_e_100g', offKey: 'vitamin-e', unit: 'mg', note: 'Direct match.' },
  { column: 'vit_k_100g', offKey: 'vitamin-k', unit: 'µg', note: 'OFF does not split K1/K2 in its taxonomy (unlike CoFID\'s explicit K1-only column) -- mapped as-is, whatever total the source declares.' },
  { column: 'vit_c_100g', offKey: 'vitamin-c', unit: 'mg', note: 'Direct match.' },
  { column: 'thiamin_100g', offKey: 'vitamin-b1', unit: 'mg', note: 'Direct match.' },
  { column: 'riboflavin_100g', offKey: 'vitamin-b2', unit: 'mg', note: 'Direct match.' },
  {
    column: 'niacin_100g', offKey: 'vitamin-pp', unit: 'mg',
    note: 'LIMITATION: OFF\'s "vitamin-pp" taxonomy entry (aliases: '
      + '"Vitamin B3/PP (Niacin)") is plain niacin, with no niacin-equivalent '
      + '(NE, preformed niacin + tryptophan/60) variant published anywhere '
      + 'in the taxonomy -- unlike CoFID, which supplies NE directly. The '
      + 'app\'s 16 mg NRV is conventionally an NE reference, so OFF-sourced '
      + 'niacin can read slightly low versus its CoFID-sourced equivalent. '
      + 'Source-format limitation, not fixable from this field.',
  },
  { column: 'vit_b6_100g', offKey: 'vitamin-b6', unit: 'mg', note: 'Direct match.' },
  { column: 'folate_100g', offKey: 'folates', unit: 'µg', note: 'OFF\'s taxonomy ID is "folates" (not "vitamin-b9", which is a synonym in the taxonomy but not the live nutriment key) -- verified against real product JSON.' },
  { column: 'vit_b12_100g', offKey: 'vitamin-b12', unit: 'µg', note: 'Direct match.' },
  { column: 'biotin_100g', offKey: 'biotin', unit: 'µg', note: 'Direct match.' },
  { column: 'pantothenic_100g', offKey: 'pantothenic-acid', unit: 'mg', note: 'Direct match.' },
  // Minerals (14). Sodium is already tracked separately (sodium_100g,
  // pre-existing, out of MN-1's 27-nutrient scope) -- not touched here.
  { column: 'potassium_100g', offKey: 'potassium', unit: 'mg', note: 'Direct match.' },
  { column: 'chloride_100g', offKey: 'chloride', unit: 'mg', note: 'Direct match.' },
  { column: 'calcium_100g', offKey: 'calcium', unit: 'mg', note: 'Direct match.' },
  { column: 'phosphorus_100g', offKey: 'phosphorus', unit: 'mg', note: 'Direct match.' },
  { column: 'magnesium_100g', offKey: 'magnesium', unit: 'mg', note: 'Direct match.' },
  { column: 'iron_100g', offKey: 'iron', unit: 'mg', note: 'Direct match.' },
  { column: 'zinc_100g', offKey: 'zinc', unit: 'mg', note: 'Direct match.' },
  { column: 'copper_100g', offKey: 'copper', unit: 'mg', note: 'Direct match.' },
  { column: 'manganese_100g', offKey: 'manganese', unit: 'mg', note: 'Direct match.' },
  { column: 'fluoride_100g', offKey: 'fluoride', unit: 'mg', note: 'OFF\'s taxonomy defines this field (unlike CoFID, which never publishes fluoride at all) -- real-world coverage is expected to be extremely low; measured honestly below, not assumed.' },
  { column: 'selenium_100g', offKey: 'selenium', unit: 'µg', note: 'Direct match.' },
  { column: 'chromium_100g', offKey: 'chromium', unit: 'µg', note: 'OFF\'s taxonomy defines this field (unlike CoFID) -- coverage expected to be extremely low; measured, not assumed.' },
  { column: 'molybdenum_100g', offKey: 'molybdenum', unit: 'µg', note: 'OFF\'s taxonomy defines this field (unlike CoFID) -- coverage expected to be extremely low; measured, not assumed.' },
  { column: 'iodine_100g', offKey: 'iodine', unit: 'µg', note: 'Direct match.' },
];

function log(...args) { console.log('[off-snapshot]', ...args); }
function warn(...args) { console.warn('[off-snapshot]', ...args); }
function err(...args) { console.error('[off-snapshot]', ...args); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function num(v) {
  if (v == null) return null;
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}

// grams -> mg/µg, per the header's OFF-always-stores-grams finding. Rounded
// to 4dp: enough precision at both the mg scale (e.g. calcium) and the µg
// scale (e.g. biotin) while clearing binary floating-point noise the ×1000/
// ×1e6 multiply introduces.
function microConvert(grams, unit) {
  const factor = unit === 'µg' ? 1e6 : 1000;
  return Math.round(grams * factor * 10000) / 10000;
}

// A raw OFF micronutrient reading, honest per the header's zero-vs-unknown
// policy: null/non-finite/zero/negative all resolve to null (unknown),
// never 0. Only a genuinely positive reading converts.
function microRaw(n, offKey, per100) {
  const raw = num(n[`${offKey}_100g`]) ?? (per100 ? num(n[`${offKey}_value`]) : null);
  return (raw == null || raw <= 0) ? null : raw;
}

/**
 * Map a product's `nutriments` hash onto the 27 MICRO_COLUMNS, per
 * OFF_MICRO_FIELDS. `per100` mirrors toRow()'s own per-100g/`_value`
 * fallback logic so a product tagged `nutrition_data_per: '100g'` is read
 * identically for micronutrients and macros.
 */
function microValuesFromNutriments(n, per100) {
  const out = {};
  for (const f of OFF_MICRO_FIELDS) {
    const raw = microRaw(n, f.offKey, per100);
    out[f.column] = raw == null ? null : microConvert(raw, f.unit);
  }
  return out;
}

function toRow(product) {
  if (!product) return null;
  const n = product.nutriments || {};
  // Try _100g first (normalised). Fall back to _value when the
  // product is tagged nutrition_data_per='100g'. Derive kcal via
  // Atwater (4P + 4C + 9F) if macros present but kcal missing.
  const per100 = product.nutrition_data_per === '100g' || !product.nutrition_data_per;
  const valueOf = (key100, keyValue) => num(n[key100]) ?? (per100 ? num(n[keyValue]) : null);
  const protein = valueOf('proteins_100g', 'proteins_value');
  const carbs = valueOf('carbohydrates_100g', 'carbohydrates_value');
  const fat = valueOf('fat_100g', 'fat_value');
  let kcal = valueOf('energy-kcal_100g', 'energy-kcal_value');
  if (kcal == null) {
    const kj = valueOf('energy_100g', 'energy_value');
    if (kj != null) kcal = kj / 4.184;
  }
  if (kcal == null && protein != null && carbs != null && fat != null) {
    kcal = (protein * 4) + (carbs * 4) + (fat * 9);
  }
  const row = {
    ean: product.code || null,
    name: product.product_name || product.product_name_en || product.generic_name || null,
    brand: product.brands || null,
    serving_g: num(product.serving_quantity),
    serving_label: product.serving_size || null,
    kcal_100g: kcal,
    protein_100g: protein,
    carbs_100g: carbs,
    fat_100g: fat,
    fibre_100g: valueOf('fiber_100g', 'fiber_value'),
    sodium_100g: valueOf('sodium_100g', 'sodium_value'),
    sugar_100g: valueOf('sugars_100g', 'sugars_value'),
    ...microValuesFromNutriments(n, per100),
  };
  if (!row.ean || !row.name) return null;
  if (row.kcal_100g == null || row.protein_100g == null
      || row.carbs_100g == null || row.fat_100g == null) {
    return null;
  }
  return row;
}

// MN-1 coverage measurement (item 16 data spike, 2026-07-10): how many of
// the retained rows carry a value for each of the 27 tracked micronutrients,
// plus the median nutrients-with-data per food. Shared between the snapshot
// build and its test suite so the numbers reported to the founder and the
// numbers pinned in tests can never silently diverge.
function measureMicronutrientCoverage(rows) {
  const coverage = {};
  for (const f of OFF_MICRO_FIELDS) coverage[f.column] = 0;
  const perFoodCounts = [];
  for (const row of rows) {
    let rowCount = 0;
    for (const f of OFF_MICRO_FIELDS) {
      if (row[f.column] != null) { coverage[f.column]++; rowCount++; }
    }
    perFoodCounts.push(rowCount);
  }
  perFoodCounts.sort((a, b) => a - b);
  const medianPerFood = perFoodCounts.length
    ? perFoodCounts[Math.floor(perFoodCounts.length / 2)]
    : 0;
  return { coverage, medianPerFood };
}

// One line of the CSV export -> the product shape toRow() reads. The export is
// tab separated with no quoting. An empty cell is "not recorded", never 0.
function productFromRecord(record, columns) {
  const nutriments = {};
  for (const [name, i] of columns.nutrients) {
    if (record[i] !== '' && record[i] != null) nutriments[name] = record[i];
  }
  // The export names folate `vitamin-b9`; the API (and OFF_MICRO_FIELDS) `folates`.
  if (nutriments.folates_100g == null && nutriments['vitamin-b9_100g'] != null) {
    nutriments.folates_100g = nutriments['vitamin-b9_100g'];
  }
  const cell = (name) => record[columns.index[name]] || null;
  return {
    code: cell('code'),
    product_name: cell('product_name'),
    generic_name: cell('generic_name'),
    brands: cell('brands'),
    serving_quantity: cell('serving_quantity'),
    serving_size: cell('serving_size'),
    nutriments,
  };
}

function readHeader(line) {
  const names = line.replace(/\r$/, '').split('\t');
  const index = Object.fromEntries(names.map((n, i) => [n, i]));
  const missing = REQUIRED_COLUMNS.filter((c) => index[c] == null);
  if (missing.length) throw new Error(`export is missing columns: ${missing.join(', ')}`);
  return { index, count: names.length, nutrients: names.map((n, i) => [n, i]).filter(([n]) => n.endsWith('_100g')) };
}

// Figures no food can have: pure fat is 900 kcal per 100 g, and 100 g holds at
// most 100 g of anything. The small margins allow for rounding on labels.
function isPlausible(row) {
  const macros = [row.protein_100g, row.carbs_100g, row.fat_100g];
  if (row.kcal_100g < 0 || row.kcal_100g > 930) return false;
  if (macros.some((m) => m < 0 || m > 100)) return false;
  return macros[0] + macros[1] + macros[2] <= 110;
}

// Calories that cannot belong to the row's own protein, carbs and fat (porridge
// oats at 825 kcal, a crumble at 71). Wide on purpose: carbs may be sweeteners
// or fibre that carry few calories, fibre adds some, and alcohol is not a macro,
// so drinks tagged as alcoholic are not judged.
function caloriesDisagree(row, categoriesTags) {
  if (String(categoriesTags || '').includes('alcoholic-beverages')) return false;
  const least = (row.protein_100g * 4) + (row.fat_100g * 9);
  const most = least + (row.carbs_100g * 4) + ((row.fibre_100g ?? 0) * 2);
  return row.kcal_100g > (most * 1.3) + 50 || row.kcal_100g < (least * 0.7) - 30;
}

// How often the UK scans it: the smallest "top N in GB" list the product was in
// over the last three years, then its scans. Lower sorts first.
function ukRank(popularityTags, now = new Date()) {
  const oldest = now.getUTCFullYear() - 2;
  let best = Infinity;
  for (const m of String(popularityTags || '').matchAll(/top-(\d+)-gb-scans-(\d{4})/g)) {
    if (Number(m[2]) >= oldest) best = Math.min(best, Number(m[1]));
  }
  return best;
}

function byUkUse(a, b) {
  if (a.rank !== b.rank) return a.rank < b.rank ? -1 : 1;
  if (a.scans !== b.scans) return b.scans - a.scans;
  return a.row.ean < b.row.ean ? -1 : 1;
}

// Unknowns are left out rather than written as 27 nulls a row; every reader
// (seed.js, uploadOffToSupabase.js) takes a missing key as unknown.
function compactRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (v == null) continue;
    out[k] = typeof v === 'number' ? Math.round(v * 10000) / 10000 : v;
  }
  return out;
}

function newStats() {
  return {
    ukProducts: 0, noName: 0, noNutrition: 0, partNutrition: 0, impossible: 0, caloriesDisagree: 0, badBarcode: 0, duplicate: 0, badLine: 0,
  };
}

// Sort one UK line into kept or a named drop reason.
function takeRecord(record, columns, state) {
  const { stats, seen, kept } = state;
  if (record.length !== columns.count) { stats.badLine++; return; }
  if (!record[columns.index.countries_tags].split(',').includes(UK_TAG)) return;
  stats.ukProducts++;
  const product = productFromRecord(record, columns);
  if (!product.product_name && !product.generic_name) { stats.noName++; return; }
  const row = toRow(product);
  if (!row) {
    const n = product.nutriments;
    const any = ['energy_100g', 'energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g'].some((k) => n[k] != null);
    stats[any ? 'partNutrition' : 'noNutrition']++;
    return;
  }
  if (!/^(\d{8}|\d{12,14})$/.test(row.ean)) { stats.badBarcode++; return; }
  if (!isPlausible(row)) { stats.impossible++; return; }
  if (caloriesDisagree(row, record[columns.index.categories_tags])) { stats.caloriesDisagree++; return; }
  if (seen.has(row.ean)) { stats.duplicate++; return; }
  seen.add(row.ean);
  kept.push({
    row: compactRow(row),
    rank: ukRank(record[columns.index.popularity_tags]),
    scans: num(record[columns.index.unique_scans_n]) ?? 0,
  });
}

/**
 * Read the unzipped export as it arrives. Only lines containing the UK tag are
 * turned into text; the rest are skipped as bytes, which is what keeps a 14 GB
 * table to seconds of work.
 */
function createLineReader(onHeader, onLine) {
  const tag = Buffer.from(UK_TAG);
  let carry = null;
  let sawHeader = false;
  return {
    push(chunk) {
      let buf = carry ? Buffer.concat([carry, chunk]) : chunk;
      const end = buf.lastIndexOf(10);
      if (end < 0) { carry = buf; return; }
      carry = end + 1 < buf.length ? Buffer.from(buf.subarray(end + 1)) : null;
      buf = buf.subarray(0, end + 1);
      let pos = 0;
      if (!sawHeader) {
        pos = buf.indexOf(10) + 1;
        sawHeader = true;
        onHeader(buf.toString('utf8', 0, pos - 1));
      }
      for (;;) {
        const hit = buf.indexOf(tag, pos);
        if (hit < 0) return;
        const from = buf.lastIndexOf(10, hit) + 1;
        const to = buf.indexOf(10, hit);
        onLine(buf.toString('utf8', from, to).replace(/\r$/, ''));
        pos = to + 1;
      }
    },
    finish() { if (carry) this.push(Buffer.from('\n')); },
  };
}

async function openInput(input, signal) {
  if (!/^https?:/.test(input)) return fs.createReadStream(input, { highWaterMark: 1 << 20 });
  const res = await fetch(input, { headers: { 'User-Agent': USER_AGENT }, signal });
  if (!res.ok || !res.body) throw new Error(`export download returned ${res.status}`);
  log(`downloading ${(Number(res.headers.get('content-length')) / 1e6).toFixed(0)} MB, last modified ${res.headers.get('last-modified')}`);
  return Readable.fromWeb(res.body);
}

async function readExport(input, { sample = false } = {}) {
  const state = { stats: newStats(), seen: new Set(), kept: [] };
  let columns = null;
  const reader = createLineReader(
    (line) => { columns = readHeader(line); },
    (line) => takeRecord(line.split('\t'), columns, state),
  );
  const ctrl = new AbortController();
  const total = setTimeout(() => ctrl.abort(new Error('export took too long')), ATTEMPT_LIMIT_MS);
  let stall = null;
  const alive = () => {
    clearTimeout(stall);
    stall = setTimeout(() => ctrl.abort(new Error('export download stalled')), STALL_LIMIT_MS);
  };
  let bytes = 0;
  let truncated = false;
  const gunzip = zlib.createGunzip({ chunkSize: 1 << 20 });
  try {
    alive();
    const source = await openInput(input, ctrl.signal);
    source.on('error', (e) => gunzip.destroy(e));
    ctrl.signal.addEventListener('abort', () => { source.destroy(); gunzip.destroy(ctrl.signal.reason); });
    source.pipe(gunzip);
    for await (const chunk of gunzip) {
      alive();
      bytes += chunk.length;
      reader.push(chunk);
    }
    reader.finish();
  } catch (e) {
    // A cut-short download must never pass for the whole table.
    if (!sample || e.code !== 'Z_BUF_ERROR') throw e;
    truncated = true;
  } finally {
    clearTimeout(total);
    clearTimeout(stall);
  }
  if (!columns) throw new Error('export was empty');
  return { ...state, bytes, truncated };
}

function parseArgs(argv) {
  const after = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : null);
  return {
    input: after('--input') || EXPORT_URL,
    outPath: after('--out') || OUT_PATH,
    sample: argv.includes('--sample'),
  };
}

async function main() {
  const t0 = Date.now();
  const { input, outPath, sample } = parseArgs(process.argv.slice(2));
  if (sample && path.resolve(outPath) === OUT_PATH) throw new Error('--sample needs --out: a sample must not replace the shipped file');
  log(`reading ${input}`);

  let result;
  for (let attempt = 1; ; attempt++) {
    try {
      result = await readExport(input, { sample });
      break;
    } catch (e) {
      warn(`attempt ${attempt} of ${MAX_ATTEMPTS} failed: ${e.message}`);
      if (attempt >= MAX_ATTEMPTS) throw e;
      await sleep(15000);
    }
  }
  const { stats, kept, bytes, truncated } = result;
  log(`read ${(bytes / 1e9).toFixed(2)} GB in ${((Date.now() - t0) / 1000).toFixed(1)}s${truncated ? ' (cut-short sample)' : ''}`);
  log(`UK products ${stats.ukProducts}, usable ${kept.length}. Dropped: ${JSON.stringify(stats)}`);
  if (!sample && (stats.ukProducts < MIN_UK_PRODUCTS || kept.length < MIN_USABLE_ROWS)) {
    throw new Error(`too few rows (${stats.ukProducts} UK, ${kept.length} usable); the export may have changed. Nothing written.`);
  }

  const rows = kept.sort(byUkUse).slice(0, MAX_BUNDLE_ROWS).map((k) => k.row);
  const { coverage, medianPerFood } = measureMicronutrientCoverage(rows);
  const out = {
    _meta: {
      format: 'off-uk-snapshot',
      version: 5,
      generatedAt: new Date().toISOString(),
      rowCount: rows.length,
      source: 'openfoodfacts.org nightly CSV export, UK products, most scanned in the UK first',
      sourceLicense: 'Open Database License (ODbL) 1.0',
      buildMs: Date.now() - t0,
      usableUkRows: kept.length,
      ukStats: stats,
      micronutrientCoverage: coverage,
      micronutrientCoverageNote: 'Count of rows (out of rowCount) carrying a value per column. '
        + 'A literal 0 in the source is treated as unknown (see file header), never as data.',
      medianMicronutrientsWithDataPerFood: medianPerFood,
      totalTrackedNutrients: OFF_MICRO_FIELDS.length,
    },
    rows,
  };

  const json = JSON.stringify(out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, json);
  const mb = (n) => (n / 1024 / 1024).toFixed(2);
  log(`wrote ${rows.length} rows to ${outPath}: ${mb(Buffer.byteLength(json))} MB, ${mb(zlib.gzipSync(json).length)} MB compressed`);
  log(`median micronutrients-with-data per food: ${medianPerFood} / ${OFF_MICRO_FIELDS.length}`);
  for (const f of OFF_MICRO_FIELDS) {
    const pct = rows.length ? ((coverage[f.column] / rows.length) * 100).toFixed(2) : '0.00';
    log(`  ${f.column}: ${coverage[f.column]}/${rows.length} (${pct}%)`);
  }
  log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

if (require.main === module) {
  main().catch((e) => {
    err('fatal:', e.message);
    err(e.stack);
    process.exit(1);
  });
}

module.exports = {
  num,
  toRow,
  microConvert,
  microRaw,
  microValuesFromNutriments,
  measureMicronutrientCoverage,
  OFF_MICRO_FIELDS,
  REQUIRED_COLUMNS,
  MAX_BUNDLE_ROWS,
  isPlausible,
  caloriesDisagree,
  ukRank,
  compactRow,
  readExport,
};
