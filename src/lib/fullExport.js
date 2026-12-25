/**
 * One "Export everything (CSV)" file: workouts, food and weight (F-005, owner
 * decision 11 Dec 2026: "a full CSV export (workouts, food, weight) exists"),
 * then the person's other records (lib/ownDataExport.js).
 *
 * One file on purpose. The native share sheet takes a single file, and
 * handing several over in a row is unreliable on Android. Each section is a
 * title row, then its own header row, so it opens as stacked tables in
 * a spreadsheet; a blank row separates them. Every section reuses the
 * builder the single-purpose export already uses (formula-injection safe,
 * local dates), over ALL of the person's history.
 *
 * Reads local data only. Withholds nothing: it is the person's own data,
 * and export is a GDPR portability route, not a coaching surface.
 */
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { csvEscape, buildDiaryCsv, buildFoodLookup } from './food/csvExport';
import { logError } from './errorLog';
import { buildOwnDataSections, ownDataFoodRefs } from './ownDataExport';
import { lengthUnitFor } from './units';

export const WEIGHT_CSV_HEADERS = ['date', 'time', 'weight_kg', 'weight_lb', 'note'];

const KG_TO_LB = 2.2046226218;

function pad2(n) { return String(n).padStart(2, '0'); }

/**
 * Pure. rows: [{ loggedAt (epoch ms), weightKg, notes }] -> CSV string with a
 * header row. Local date and time, like the workout export.
 */
export function buildWeightCsv(rows) {
  const lines = [WEIGHT_CSV_HEADERS.join(',')];
  for (const r of rows || []) {
    const at = new Date(Number(r.loggedAt));
    if (!Number.isFinite(at.getTime())) continue;
    const kg = Number(r.weightKg);
    if (!Number.isFinite(kg)) continue;
    const date = `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())}`;
    const time = `${pad2(at.getHours())}:${pad2(at.getMinutes())}`;
    lines.push([date, time, kg.toFixed(2), (kg * KG_TO_LB).toFixed(1), r.notes ?? ''].map(csvEscape).join(','));
  }
  return lines.join('\n');
}

function rowCountOf(csv) {
  return Math.max(0, String(csv).split('\n').length - 1);
}

/**
 * Pure. sections: [{ title, csv }] -> one file body. A section with no rows
 * still shows its header, so the file says plainly what was empty.
 */
export function joinSections(sections) {
  return sections
    .map(({ title, csv }) => `${csvEscape(title)}\n${csv}`)
    .join('\n\n');
}

/** The person's app profile as saved on this phone, for the answers kept only there (ownDataExport.js). */
async function savedProfileFor(userId) {
  try {
    return JSON.parse(await AsyncStorage.getItem(`@volyume_user_profile_${userId}`));
  } catch (e) { logError('fullExport.profile', e, { userId }); return null; }
}

/**
 * Reads every section for one person.
 * @returns {Promise<{ body: string, counts: { workouts: number, food: number, weight: number }, total: number }>}
 *   `counts` also carries one entry per other section that has rows.
 */
export async function buildFullExport(userId) {
  // Lazy requires: the pure builders above load without the database.
  // eslint-disable-next-line global-require
  const { buildWorkoutCSV, getAllMorningWeightsForExport, getOwnDataForExport } = require('./database');
  // eslint-disable-next-line global-require
  const { getFoodEntriesForRange, getAllWaterDays } = require('./food/db');

  const workouts = await buildWorkoutCSV(userId);
  const entries = await getFoodEntriesForRange(userId, '0000-01-01', '9999-12-31');
  const lookup = entries.length ? await buildFoodLookup(userId, entries) : new Map();
  let water = [];
  try { water = await getAllWaterDays(userId); } catch (e) { logError('fullExport.water', e, { userId }); }
  const foodCsv = buildDiaryCsv(entries, lookup, water);
  const weights = await getAllMorningWeightsForExport(userId);
  const weightCsv = buildWeightCsv(weights);

  const own = await getOwnDataForExport(userId);
  const refs = ownDataFoodRefs(own);
  const foodLookup = refs.length ? await buildFoodLookup(userId, refs) : new Map();
  // Tape measurements and height in the person's own unit (the store's body
  // unit, as on screen).
  const sections = buildOwnDataSections(own, { lengthUnit: lengthUnitFor(), foodLookup, userProfile: await savedProfileFor(userId) });

  const counts = {
    workouts: workouts.rowCount ?? 0,
    food: rowCountOf(foodCsv),
    weight: weights.length,
  };
  const body = joinSections([
    { title: 'Workouts (one row per set)', csv: workouts.csv },
    { title: 'Food and water (one row per entry)', csv: foodCsv },
    { title: 'Morning weights', csv: weightCsv },
    ...sections,
  ]);
  for (const s of sections) if (s.count) counts[s.key] = s.count;
  return { body, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

/**
 * Builds, writes to the cache directory and opens the share sheet.
 * @returns {Promise<{ total: number, counts?: object, shared?: boolean }>}
 */
export async function exportEverythingCsv(userId) {
  const { body, counts, total } = await buildFullExport(userId);
  if (total === 0) return { total: 0 };
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const fileUri = `${FileSystem.cacheDirectory}volyume_everything_${date}.csv`;
  await FileSystem.writeAsStringAsync(fileUri, body, { encoding: FileSystem.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) return { total, counts, shared: false };
  await Sharing.shareAsync(fileUri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export everything',
    UTI: 'public.comma-separated-values-text',
  });
  return { total, counts, shared: true };
}

// Every file the app writes to the cache folder that holds a person's own
// data: the full export, the food diary export (lib/food/csvExport.js), the
// before/after progress image (BeforeAfterShareSheet.js) and the coach report
// (lib/coachReport.js). A new writer of
// personal data to the cache adds its name here.
const OWN_EXPORT_NAMES = [
  /^volyume_everything_\d{8}\.csv$/,
  /^volyume_diary_[\w-]+\.csv$/,
  /^volyume-progress-[\w-]+\.png$/,
  /^volyume_coach_report_[\d-]+\.pdf$/,
];

// expo-print writes every PDF it makes here, under a random name.
const PRINT_DIR = 'Print/';

/**
 * Deletes every export the app wrote to the cache folder, so a previous
 * account's diary, weights, injuries and progress photos do not outlive sign-out,
 * account switch or account deletion. Best effort: never throws, deletes only
 * our own file names (OWN_EXPORT_NAMES) and the PDFs expo-print left behind.
 */
export async function clearExportedFiles() {
  try {
    const names = await FileSystem.readDirectoryAsync(FileSystem.cacheDirectory);
    await Promise.all((names || [])
      .filter((n) => OWN_EXPORT_NAMES.some((re) => re.test(n)))
      .map((n) => FileSystem.deleteAsync(`${FileSystem.cacheDirectory}${n}`, { idempotent: true }).catch(() => {})));
  } catch (_) { /* cache folder unreadable: nothing to clear */ }
  await clearPrintedFiles();
}

/** Deletes the PDFs expo-print left behind: one it made for an export that was interrupted keeps its random name. */
export async function clearPrintedFiles() {
  try {
    const dir = `${FileSystem.cacheDirectory}${PRINT_DIR}`;
    const pdfs = await FileSystem.readDirectoryAsync(dir);
    await Promise.all((pdfs || [])
      .filter((n) => /\.pdf$/i.test(n))
      .map((n) => FileSystem.deleteAsync(`${dir}${n}`, { idempotent: true }).catch(() => {})));
  } catch (_) { /* no Print folder: no PDF was made */ }
}
