/**
 * LOC-877 piece 20a, p2, F-005 (owner decision 11 Dec 2026): "a full CSV
 * export (workouts, food, weight) exists". One file, three sections, every
 * section over the person's whole history. Fails on the old workout-only row.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', '..', '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache/', EncodingType: { UTF8: 'utf8' }, writeAsStringAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn().mockResolvedValue(true), shareAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const mockWorkout = jest.fn();
const mockWeights = jest.fn();
const mockEntries = jest.fn();
const mockWater = jest.fn();
// The other sections have their own tests (export.ownData.test.js); here they are empty.
const mockOwn = jest.fn();
jest.mock('../database', () => ({
  buildWorkoutCSV: (...a) => mockWorkout(...a),
  getAllMorningWeightsForExport: (...a) => mockWeights(...a),
  getOwnDataForExport: (...a) => mockOwn(...a),
}));
jest.mock('../food/db', () => ({
  getFoodEntriesForRange: (...a) => mockEntries(...a),
  getAllWaterDays: (...a) => mockWater(...a),
}));
jest.mock('../food/sources/localCache', () => ({ resolveFoodRef: jest.fn().mockResolvedValue({ name: 'Oats', brand: 'Co' }) }));

const FileSystem = require('expo-file-system/legacy');
const Sharing = require('expo-sharing');
const { buildWeightCsv, joinSections, buildFullExport, exportEverythingCsv } = require('../fullExport');

const WORKOUT_CSV = 'date,time,routine\n2026-12-01,07:00,Push';

beforeEach(() => {
  jest.clearAllMocks();
  mockOwn.mockResolvedValue({});
  mockWorkout.mockResolvedValue({ csv: WORKOUT_CSV, rowCount: 1 });
  mockWeights.mockResolvedValue([{ loggedAt: new Date(2026, 11, 2, 7, 5).getTime(), weightKg: 80, notes: '=cmd' }]);
  mockEntries.mockResolvedValue([{ entry_date: '2026-12-02', meal_slot: 'breakfast', food_ref: 'f1', quantity_g: 50, kcal: 190, protein_g: 7, carbs_g: 33, fat_g: 3 }]);
  mockWater.mockResolvedValue([{ entry_date: '2026-12-02', ml: 500 }]);
});

describe('buildWeightCsv', () => {
  test('local date and time, kg and lb, formula-injection safe', () => {
    const csv = buildWeightCsv([{ loggedAt: new Date(2026, 11, 2, 7, 5).getTime(), weightKg: 80, notes: '=cmd' }]);
    expect(csv.split('\n')).toEqual([
      'date,time,weight_kg,weight_lb,note',
      "2026-12-02,07:05,80.00,176.4,'=cmd",
    ]);
  });
  test('skips rows without a usable time or weight', () => {
    expect(buildWeightCsv([{ loggedAt: NaN, weightKg: 80 }, { loggedAt: 1, weightKg: 'x' }]).split('\n')).toHaveLength(1);
  });
});

describe('buildFullExport', () => {
  test('one body with the three sections, each with its own header, over all history', async () => {
    const { body, counts, total } = await buildFullExport('u1');
    expect(mockEntries).toHaveBeenCalledWith('u1', '0000-01-01', '9999-12-31');
    expect(body).toContain('Workouts (one row per set)\n' + WORKOUT_CSV);
    expect(body).toMatch(/Food and water \(one row per entry\)\ndate,meal,food,brand,quantity_g,kcal,protein_g,carbs_g,fat_g,fibre_g,water_ml,note\n2026-12-02,breakfast,Oats,Co,50,190/);
    expect(body).toMatch(/Morning weights\ndate,time,weight_kg,weight_lb,note\n2026-12-02,07:05,80\.00/);
    expect(body).toContain('2026-12-02,water,Water');
    expect(counts).toEqual({ workouts: 1, food: 2, weight: 1 });
    expect(total).toBe(4);
  });
  test('joinSections separates sections with a blank row', () => {
    expect(joinSections([{ title: 'A', csv: 'h\n1' }, { title: 'B', csv: 'h' }])).toBe('A\nh\n1\n\nB\nh');
  });
});

describe('exportEverythingCsv', () => {
  test('writes one file and shares it once', async () => {
    const res = await exportEverythingCsv('u1');
    expect(res.shared).toBe(true);
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledTimes(1);
    expect(FileSystem.writeAsStringAsync.mock.calls[0][0]).toMatch(/^file:\/\/\/cache\/volyume_everything_\d{8}\.csv$/);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });
  test('nothing logged anywhere: nothing written, nothing shared', async () => {
    mockWorkout.mockResolvedValue({ csv: 'h', rowCount: 0 });
    mockWeights.mockResolvedValue([]);
    mockEntries.mockResolvedValue([]);
    mockWater.mockResolvedValue([]);
    const res = await exportEverythingCsv('u1');
    expect(res.total).toBe(0);
    expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});

describe('tape measurements in the file', () => {
  const useAppStore = require('../../store/useAppStore').default;
  test.each([['st', 'waist_in', ',32.5,'], ['kg', 'waist_cm', ',82.6,']])(
    'a person with only measurements still gets a file, in their unit (%s)',
    async (bodyWeightUnits, header, figure) => {
      useAppStore.setState({ bodyWeightUnits });
      mockWorkout.mockResolvedValue({ csv: 'h', rowCount: 0 });
      mockWeights.mockResolvedValue([]);
      mockEntries.mockResolvedValue([]);
      mockWater.mockResolvedValue([]);
      mockOwn.mockResolvedValue({ measurements: [{ logged_at: new Date(2026, 11, 2, 7, 5).getTime(), waist_cm: 82.55 }] });
      const res = await exportEverythingCsv('u1');
      expect(res.total).toBe(1);
      const body = FileSystem.writeAsStringAsync.mock.calls[0][1];
      expect(body).toContain('Body measurements and body fat\n');
      expect(body).toContain(header);
      expect(body).toContain(figure);
    },
  );
});

describe('wiring', () => {
  test('Settings > Your data row exports everything, not workouts only', () => {
    const src = read('src', 'screens', 'SettingsDataScreen.js');
    expect(src).toMatch(/label=\{busyData === 'export' \? 'Exporting\.\.\.' : 'Export everything \(CSV\)'\}/);
    expect(src).toMatch(/exportEverythingCsv\(user\.id\)/);
    expect(src).not.toMatch(/Workout sets only/);
  });
  test('the weight reader skips deleted rows, the sync reader keeps them', () => {
    const db = read('src', 'lib', 'database.js');
    expect(db).toMatch(/getAllMorningWeightsForExport[\s\S]{0,260}deleted_at IS NULL ORDER BY logged_at ASC/);
  });
});
