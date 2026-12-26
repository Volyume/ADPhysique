/**
 * releaseAudit.s3.upgradeFromStoreReleases.test.js - 4.3.0 release audit, area S3.
 *
 * What a person updating from a store release must keep, driven through the REAL
 * migration pipeline (runMigrations) on a real SQLite (node:sqlite).
 *
 * Schema versions shipped (PRAGMA user_version, counted from SCHEMA_MIGRATIONS in
 * src/lib/database.js at each version-bump commit):
 *   4.0.0 (4cc478bd) = 97     4.1.0 (e7835aef) = 98     4.2.0 (642ccc0c) = 98
 * The only migration added after 4.0.0 is #98, ADD COLUMN user_body_profile.records_resets TEXT
 * (commit 72b5a7f3, in 4.1.0). 4.3.0 adds none, so 4.2.0 -> 4.3.0 is a no-op step and
 * 4.0.0 -> 4.3.0 is exactly that one additive column.
 * Since then #99 adds the three device-local tracker sync tables (CREATE ... IF NOT EXISTS),
 * which touches no existing table or row.
 * #100 adds exercise_goals.updated_at and deleted_at (Sentry VOLYUME-3R): two nullable
 * columns, so no existing row moves.
 *
 * The aged database is the REAL head schema (captured from a freshly initialised database),
 * stamped back to the old version, with the one later column removed for 4.0.0, and seeded
 * with representative rows.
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
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {} }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { DatabaseSync } = require('node:sqlite');
const { db, runMigrations, CURRENT_SCHEMA_VERSION } = require('../database');
const { __raw: liveRaw } = require('../dbCrypto');

const SCHEMA_4_2_0 = 98;
const SCHEMA_4_0_0 = 97;
const U = 'user-s3-upgrade';

function adapt(raw) {
  return {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
  };
}

let headSchema = [];
beforeAll(async () => {
  await db(); // real fresh-install path
  const order = { table: 0, index: 1, view: 2, trigger: 3 };
  headSchema = liveRaw
    .prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL")
    .all()
    .filter((r) => !String(r.name).startsWith('sqlite_') && !String(r.name).includes('fts'))
    .sort((a, b) => (order[a.type] ?? 9) - (order[b.type] ?? 9));
});

function agedDb(version) {
  const raw = new DatabaseSync(':memory:');
  for (const r of headSchema) raw.exec(r.sql);
  if (version === SCHEMA_4_0_0) raw.exec('ALTER TABLE user_body_profile DROP COLUMN records_resets');
  // Neither store release has the lift-target sync columns or the Wellbeing check's answer time.
  raw.exec('ALTER TABLE user_body_profile DROP COLUMN scoff_score_at');
  raw.exec('ALTER TABLE exercise_goals DROP COLUMN updated_at');
  raw.exec('ALTER TABLE exercise_goals DROP COLUMN deleted_at');
  raw.exec(`PRAGMA user_version = ${version}`);
  return raw;
}

// Insert a row, filling every NOT NULL column that has no default with a type-appropriate value.
function seed(raw, table, overrides) {
  const cols = raw.prepare(`PRAGMA table_info(${table})`).all();
  const row = { ...overrides };
  for (const c of cols) {
    if (c.name in row) continue;
    if (c.notnull && c.dflt_value == null && !c.pk) {
      const t = String(c.type).toUpperCase();
      row[c.name] = t.includes('INT') || t.includes('REAL') || t.includes('NUM') ? 0 : 'x';
    }
  }
  const names = Object.keys(row);
  raw.prepare(`INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`)
    .run(...names.map((n) => row[n]));
}

function seedRepresentative(raw) {
  seed(raw, 'user_body_profile', { id: 'bp-1', user_id: U, sex: 'male', updated_at: 1735000000000 });
  seed(raw, 'workouts', { id: 'w-1', user_id: U, started_at: 1734000000000, is_completed: 1 });
  seed(raw, 'workouts', { id: 'w-live', user_id: U, started_at: 1735000000000, is_completed: 0 });
  seed(raw, 'workout_sets', { id: 's-1', workout_id: 'w-1', user_id: U, exercise_id: 'ex-1', weight: 100, actual_reps: 5 });
  seed(raw, 'workout_sets', { id: 's-2', workout_id: 'w-1', user_id: U, exercise_id: 'ex-1', weight: 45.359, actual_reps: 8 });
  seed(raw, 'food_entries', { id: 'f-1', user_id: U });
  seed(raw, 'morning_weights', { id: 'mw-1', user_id: U });
}

function dump(raw) {
  const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%fts%' ORDER BY name").all();
  const out = {};
  for (const { name } of tables) out[name] = raw.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all();
  return out;
}
const schemaOf = (raw) => raw.prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name").all();
const version = (raw) => raw.prepare('PRAGMA user_version').get().user_version;

describe('S3 schema contract', () => {
  test('head adds four local migrations (tracker sync tables, lift-target sync columns, scoff_score_at, food_entries.sort_index) beyond 4.2.0', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(SCHEMA_4_2_0 + 4);
  });
});

describe('4.2.0 -> current (user_version 98)', () => {
  test('a 4.2.0 database with representative rows keeps every row; only exercise_goals and user_body_profile gain columns', async () => {
    const raw = agedDb(SCHEMA_4_2_0);
    seedRepresentative(raw);
    const rowsBefore = dump(raw);
    const schemaBefore = schemaOf(raw);

    await expect(runMigrations(adapt(raw))).resolves.not.toThrow();

    expect(version(raw)).toBe(CURRENT_SCHEMA_VERSION);
    // A score saved before the answer's time was kept has none.
    expect(dump(raw)).toEqual({ ...rowsBefore, user_body_profile: rowsBefore.user_body_profile.map((r) => ({ ...r, scoff_score_at: null })) });
    const others = (schema) => schema.filter((o) => !['exercise_goals', 'user_body_profile'].includes(o.name));
    expect(others(schemaOf(raw))).toEqual(others(schemaBefore));
    expect(raw.prepare('PRAGMA table_info(exercise_goals)').all().map((c) => c.name).slice(-2))
      .toEqual(['updated_at', 'deleted_at']);
    // the in-progress workout row from 4.2.0 is still open and untouched
    expect(raw.prepare('SELECT is_completed FROM workouts WHERE id = ?').get('w-live').is_completed).toBe(0);
    // stored loads stay kilograms, to the digit
    expect(raw.prepare('SELECT weight FROM workout_sets WHERE id = ?').get('s-2').weight).toBe(45.359);
  });
});

describe('4.0.0 -> current (user_version 97 -> 98)', () => {
  test('every seeded row survives and the new records_resets column reads NULL', async () => {
    const raw = agedDb(SCHEMA_4_0_0);
    expect(raw.prepare('PRAGMA table_info(user_body_profile)').all().some((c) => c.name === 'records_resets')).toBe(false);
    seedRepresentative(raw);
    const before = dump(raw);

    await runMigrations(adapt(raw));

    expect(version(raw)).toBe(CURRENT_SCHEMA_VERSION);
    const after = dump(raw);
    for (const t of Object.keys(before)) {
      if (t === 'user_body_profile') continue;
      expect(after[t]).toEqual(before[t]);
    }
    expect(after.user_body_profile).toHaveLength(1);
    expect(after.user_body_profile[0]).toMatchObject({ id: 'bp-1', user_id: U, sex: 'male', updated_at: 1735000000000, records_resets: null });
    const col = raw.prepare('PRAGMA table_info(user_body_profile)').all().find((c) => c.name === 'records_resets');
    expect(col.notnull).toBe(0);
    expect(col.dflt_value).toBeNull();
  });

  test('re-running from 97 (a launch killed before the version stamp) is harmless', async () => {
    const raw = agedDb(SCHEMA_4_0_0);
    seedRepresentative(raw);
    await runMigrations(adapt(raw));
    raw.prepare('UPDATE user_body_profile SET records_resets = ? WHERE id = ?').run('{"all":5,"byExercise":{}}', 'bp-1');
    const snap = dump(raw);
    raw.exec(`PRAGMA user_version = ${SCHEMA_4_0_0}`);
    await expect(runMigrations(adapt(raw))).resolves.not.toThrow();
    expect(dump(raw)).toEqual(snap);
    expect(version(raw)).toBe(CURRENT_SCHEMA_VERSION);
  });
});
