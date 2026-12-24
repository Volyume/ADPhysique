/**
 * "Export everything (CSV)" also carries the person's other records
 * (lib/ownDataExport.js). Real SQLite through the real database.js, so every
 * section's SQL is checked against the schema the app actually builds.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => { await fn(); },
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: jest.fn(), syncMorningWeight: jest.fn(() => Promise.resolve()) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../notifications/standDown', () => ({
  standDownMeal: jest.fn(() => Promise.resolve(false)),
  standDownWeighIn: jest.fn(() => Promise.resolve()),
}));
jest.mock('../notifications/scheduler', () => ({
  schedulePlannedMealConfirm: () => Promise.resolve(),
  relayMealRemindersFromPrefs: () => Promise.resolve(),
}));

const dbm = require('../database');

const { OWN_DATA_SECTIONS, buildOwnDataSections, ownDataFoodRefs } = require('../ownDataExport');

const U = 'u-export';
const T = new Date(2026, 11, 2, 7, 5).getTime();

async function run(sql, params) {
  const d = await dbm.db();
  await d.runAsync(sql, params);
}

beforeAll(async () => {
  await dbm.db();
  await run(
    `INSERT INTO body_metric_log (id, user_id, logged_at, weight_kg, body_fat_percent, body_fat_source, waist_cm, notes, created_at)
     VALUES ('m1', ?, ?, 80, 18.5, 'dexa', 82.55, '=cmd', ?)`,
    [U, T, T],
  );
  await run(
    `INSERT INTO body_metric_log (id, user_id, logged_at, waist_cm, created_at, deleted_at) VALUES ('m2', ?, ?, 99, ?, ?)`,
    [U, T, T, T],
  );
  await run(`INSERT INTO body_metric_log (id, user_id, logged_at, waist_cm, created_at) VALUES ('m3', 'someone-else', ?, 70, ?)`, [T, T]);
  await run(`INSERT INTO daily_steps (user_id, entry_date, steps, source, updated_at) VALUES (?, '2026-12-02', 9000, 'manual', ?)`, [U, T]);
  await run(
    `INSERT INTO saved_meals (id, user_id, name, items_json, created_at, updated_at) VALUES ('s1', ?, 'Usual', ?, ?, ?)`,
    [U, JSON.stringify([{ foodRef: 'f1', name: 'Oats', quantityG: 50, kcal: 190 }]), T, T],
  );
});

describe('readOwnData', () => {
  test('every section reads from the real schema, the person\'s live rows only', async () => {
    const data = await dbm.getOwnDataForExport(U);
    expect(Object.keys(data)).toEqual(OWN_DATA_SECTIONS.map((s) => s.key));
    expect(data.measurements.map((r) => r.id)).toEqual(['m1']);
    expect(data.steps).toHaveLength(1);
    expect(data.savedMeals).toEqual([expect.objectContaining({ meal: 'Usual', name: 'Oats' })]);
    expect(ownDataFoodRefs(data)).toEqual([]);
  });
  test('refuses to read without a signed-in person', async () => {
    await expect(dbm.getOwnDataForExport(null)).rejects.toThrow();
  });
});

describe('buildOwnDataSections', () => {
  test('measurements in inches name the unit in every header, one decimal', async () => {
    const data = await dbm.getOwnDataForExport(U);
    const [measurements] = buildOwnDataSections(data, { lengthUnit: 'in' });
    expect(measurements.title).toBe('Body measurements and body fat');
    const [header, row] = measurements.csv.split('\n');
    expect(header).toBe('date,time,weight_kg,weight_lb,body_fat_percent,body_fat_source,chest_in,shoulders_in,arm_in,forearm_in,waist_in,hips_in,thigh_in,hamstring_in,calf_in,note');
    expect(row).toBe("2026-12-02,07:05,80.00,176.4,18.5,dexa,,,,,32.5,,,,,'=cmd");
  });
  test('centimetres for a kg user; empty sections are left out, measurements always prints', async () => {
    const data = await dbm.getOwnDataForExport(U);
    const sections = buildOwnDataSections(data, { lengthUnit: 'cm' });
    expect(sections.map((s) => s.key)).toEqual(['measurements', 'steps', 'savedMeals']);
    expect(sections[0].csv).toContain('waist_cm');
    expect(sections[0].csv).toContain(',82.6,');
  });
  test('with nothing recorded, only the measurements header prints', () => {
    const sections = buildOwnDataSections({}, { lengthUnit: 'cm' });
    expect(sections.map((s) => [s.key, s.count])).toEqual([['measurements', 0]]);
  });
  test('the headers of every section are distinct names', () => {
    for (const s of OWN_DATA_SECTIONS) {
      const names = s.columns({ lengthUnit: 'cm' }, []).map(([h]) => h);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});
