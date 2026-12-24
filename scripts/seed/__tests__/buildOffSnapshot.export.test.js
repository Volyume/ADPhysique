/**
 * The OFF snapshot build reads the nightly CSV export (2026-12-24). Pins: only
 * UK rows with a name, energy and all three macros are kept; impossible figures
 * go; micronutrients (folate under its export name) come through; most scanned
 * in the UK comes first; and a cut-short or reshaped export fails the run
 * instead of replacing good data.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const {
  readExport, REQUIRED_COLUMNS, isPlausible, caloriesDisagree, ukRank, compactRow,
} = require('../buildOffSnapshot');

const COLUMNS = [...REQUIRED_COLUMNS, 'origins_tags', 'vitamin-b9_100g'];
const GOOD = {
  code: '5000000000001', product_name: 'Porridge oats', countries_tags: 'en:france,en:united-kingdom',
  'energy-kcal_100g': '370', proteins_100g: '11', carbohydrates_100g: '60', fat_100g: '8',
};
const line = (cells, columns = COLUMNS) => columns.map((c) => cells[c] ?? '').join('\t');

let dir;
beforeAll(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'off-export-')); });
afterAll(() => { fs.rmSync(dir, { recursive: true, force: true }); });

function write(rows, { columns = COLUMNS, cut = 0 } = {}) {
  const gz = zlib.gzipSync([columns.join('\t'), ...rows.map((r) => line(r, columns))].join('\n'));
  const file = path.join(dir, `${Math.random().toString(36).slice(2)}.csv.gz`);
  fs.writeFileSync(file, cut ? gz.subarray(0, gz.length - cut) : gz);
  return file;
}

test('keeps usable UK rows and names the reason for every one it drops', async () => {
  const { kept, stats } = await readExport(write([
    GOOD,
    { ...GOOD, code: '5000000000002', countries_tags: 'en:france', origins_tags: 'en:united-kingdom' },
    { ...GOOD, code: '5000000000003', product_name: '' },
    { ...GOOD, code: '5000000000004', fat_100g: '' },
    { code: '5000000000005', product_name: 'Empty', countries_tags: 'en:united-kingdom' },
    { ...GOOD, code: '5000000000006', fat_100g: '400' },
    { ...GOOD, code: '5000000000007', 'energy-kcal_100g': '825' },
    { ...GOOD, code: '123' },
    GOOD,
  ]));
  expect(kept.map((k) => k.row.ean)).toEqual(['5000000000001']);
  expect(stats).toEqual({
    ukProducts: 8, noName: 1, noNutrition: 1, partNutrition: 1, impossible: 1,
    caloriesDisagree: 1, badBarcode: 1, duplicate: 1, badLine: 0,
  });
});

test('micronutrients come through in the app units; unknown and zero are left out, a macro zero is kept', async () => {
  const { kept } = await readExport(write([{
    ...GOOD, calcium_100g: '0.12', iron_100g: '0.004', 'vitamin-c_100g': '0', 'vitamin-b9_100g': '0.00002', sugars_100g: '0',
  }]));
  expect(kept[0].row).toMatchObject({ calcium_100g: 120, iron_100g: 4, folate_100g: 20, sugar_100g: 0 });
  expect(kept[0].row).not.toHaveProperty('vit_c_100g');
  expect(kept[0].row).not.toHaveProperty('zinc_100g');
});

test('a cut-short download fails the run, and is allowed only for a local sample', async () => {
  const rows = Array.from({ length: 200 }, (_, i) => ({ ...GOOD, code: String(5000000000001 + i), product_name: `Food ${i * 7919}` }));
  const file = write(rows, { cut: 40 });
  await expect(readExport(file)).rejects.toThrow();
  await expect(readExport(file, { sample: true })).resolves.toMatchObject({ truncated: true });
});

test('an export without a column the build needs fails the run', async () => {
  await expect(readExport(write([GOOD], { columns: COLUMNS.filter((c) => c !== 'proteins_100g') })))
    .rejects.toThrow('missing columns: proteins_100g');
});

test('UK rank is the best GB list of the last three years', () => {
  const now = new Date('2026-12-24T00:00:00Z');
  expect(ukRank('top-50000-gb-scans-2025,top-1000-gb-scans-2024,top-10-fr-scans-2026', now)).toBe(1000);
  expect(ukRank('top-100-gb-scans-2020', now)).toBe(Infinity);
  expect(ukRank('', now)).toBe(Infinity);
});

test('sweeteners, fibre and alcohol are not mistaken for wrong calories', () => {
  const row = (kcal, p, c, f, fibre) => ({ kcal_100g: kcal, protein_100g: p, carbs_100g: c, fat_100g: f, fibre_100g: fibre });
  expect(caloriesDisagree(row(240, 0, 99, 0))).toBe(false); // polyol sweets
  expect(caloriesDisagree(row(230, 0, 0, 0), 'en:beverages,en:alcoholic-beverages')).toBe(false);
  expect(caloriesDisagree(row(71, 4.8, 60, 23))).toBe(true);
  expect(isPlausible(row(900, 0, 0, 100))).toBe(true);
  expect(isPlausible(row(3700, 11, 60, 8))).toBe(false);
});

test('compactRow leaves out unknowns, keeps zero and trims float noise', () => {
  expect(compactRow({ name: 'A', brand: null, fat_100g: 0, kcal_100g: 376.666666666 })).toEqual({ name: 'A', fat_100g: 0, kcal_100g: 376.6667 });
});
