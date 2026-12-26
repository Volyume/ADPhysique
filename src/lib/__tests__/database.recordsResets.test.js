// 2026-12-26 (diary order): food_entries.sort_index was appended (a nullable column), so every offset from the head
// below moved by one again (the same mechanical +1 re-anchor).
// 2026-12-22 (tracker sync): one migration (three new local tables, inert against these fixtures) was appended, so every
// last-N window and user_version offset below moved by one again (the same mechanical +1 re-anchor).
/**
 * database.recordsResets.test.js - LOC-970 (LOC-960 piece 2): the personal-
 * record reset markers on the user's body profile row.
 *
 * BEHAVIOURAL, real SQLite (node:sqlite) through the REAL init path, the same
 * harness as database.planFacts.test.js. It pins:
 *  - the local migration adds `user_body_profile.records_resets` TEXT,
 *    nullable, exactly once; a pre-migration database upgrades with the
 *    existing profile row reading NULL and nothing else moving; running it
 *    twice changes nothing and throws on neither run; the step carries the
 *    standard header note (purpose, applied locally/remotely, safe to re-run,
 *    rollback) and names migrate_205;
 *  - getRecordsResets/saveRecordsResets round-trip a value, bump the row's
 *    updated_at (so the profile pushes) and leave every other profile field
 *    exactly as it was;
 *  - a failed or empty read is EMPTY, never a throw; a save with no profile
 *    row writes nothing (a bare row would outrank the real profile on pull);
 *  - saving a reset NEVER touches workout_sets (row count and contents);
 *  - the cloud applier carries the column: a cloud object restores it on a
 *    fresh device, a newer cloud object replaces it, a cloud NULL clears it, a
 *    cloud row WITHOUT the key (migrate_205 not applied) never clears it, and a
 *    stale cloud row changes nothing.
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

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const {
  db,
  runMigrations,
  CURRENT_SCHEMA_VERSION,
  saveUserBodyProfile,
  getUserBodyProfile,
  getRecordsResets,
  saveRecordsResets,
  insertOrUpdateUserBodyProfileFromCloud,
} = require('../database');
const { withExerciseReset, withAllReset, EMPTY_RECORDS_RESETS } = require('../recordsResets');

const U = 'user-records-resets-1';
const U_NO_PROFILE = 'user-records-resets-none';
const iso = (ms) => new Date(ms).toISOString();
const T_OLD = 1735000000000;
const T_NEW = 1735000900000;
const MARK_A = 1734000000000;
const MARK_B = 1734500000000;

let conn;
beforeAll(async () => {
  conn = await db();
});

function adaptRaw(raw) {
  return {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
  };
}

// A database one step before the records-resets migration: the profile table
// as it was, plus the stand-ins the (later-numbered) earlier steps ALTER.
function preMigrationDb() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('CREATE TABLE user_body_profile (id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE, sex TEXT, updated_at INTEGER)');
  raw.prepare('INSERT INTO user_body_profile (id, user_id, sex, updated_at) VALUES (?, ?, ?, ?)').run('bp-old', 'u-old', 'male', 111);
  // The lift targets step, two after this one, ALTERs and stamps this table.
  raw.exec('CREATE TABLE exercise_goals (id TEXT PRIMARY KEY, created_at INTEGER, achieved_at INTEGER)');
  raw.exec('CREATE TABLE food_entries (id TEXT PRIMARY KEY)'); // the sort_index step ALTERs this table
  return raw;
}

// The records-resets step is followed by two later steps (the tracker sync
// tables, then lift targets), so a database one step before it is three back.
const BEFORE_RECORDS_RESETS = CURRENT_SCHEMA_VERSION - 5;

describe('the local migration', () => {
  test('a fresh install has user_body_profile.records_resets as a nullable TEXT column', async () => {
    const cols = await conn.getAllAsync('PRAGMA table_info(user_body_profile)');
    const matches = cols.filter((c) => c.name === 'records_resets');
    expect(matches).toHaveLength(1);
    expect(String(matches[0].type).toUpperCase()).toBe('TEXT');
    expect(matches[0].notnull).toBe(0);
    expect(matches[0].dflt_value).toBeNull();
  });

  test('is its own additive schema version, once, with the header note the schema rules require', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'database.js'), 'utf8');
    const op = "'ALTER TABLE user_body_profile ADD COLUMN records_resets TEXT'";
    expect(src.split(op).length - 1).toBe(1);
    // One entry, one additive ALTER. The entry straight after it is the tracker sync tables.
    expect(src).toMatch(/\[\s*'ALTER TABLE user_body_profile ADD COLUMN records_resets TEXT',\s*\],\s*(?:\/\/[^\n]*\n\s*)*\[\s*`CREATE TABLE IF NOT EXISTS tracker_samples \(/);
    const header = src.slice(src.indexOf(op) - 2400, src.indexOf(op));
    for (const word of ['Purpose', 'Applied locally', 'Applied remotely', 'Safe to re-run', 'Rollback', 'migrate_205']) {
      expect(header).toContain(word);
    }
  });

  test('a pre-migration database upgrades: the existing row reads NULL and nothing else moves', async () => {
    const raw = preMigrationDb();
    raw.exec(`PRAGMA user_version = ${BEFORE_RECORDS_RESETS}`);
    await runMigrations(adaptRaw(raw));

    expect(raw.prepare('SELECT * FROM user_body_profile WHERE id = ?').get('bp-old'))
      .toEqual({ id: 'bp-old', user_id: 'u-old', sex: 'male', updated_at: 111, records_resets: null, scoff_score_at: null });
    expect(raw.prepare('PRAGMA user_version').get().user_version).toBe(CURRENT_SCHEMA_VERSION);
  });

  test('is idempotent: a second run changes nothing and throws on neither run', async () => {
    const raw = preMigrationDb();
    raw.exec(`PRAGMA user_version = ${BEFORE_RECORDS_RESETS}`);
    await runMigrations(adaptRaw(raw));
    raw.prepare('UPDATE user_body_profile SET records_resets = ? WHERE id = ?').run('{"all":5,"byExercise":{}}', 'bp-old');
    const before = raw.prepare('SELECT * FROM user_body_profile WHERE id = ?').get('bp-old');

    raw.exec(`PRAGMA user_version = ${BEFORE_RECORDS_RESETS}`);
    await expect(runMigrations(adaptRaw(raw))).resolves.not.toThrow();

    expect(raw.prepare('SELECT * FROM user_body_profile WHERE id = ?').get('bp-old')).toEqual(before);
    expect(raw.prepare('PRAGMA user_version').get().user_version).toBe(CURRENT_SCHEMA_VERSION);
  });
});

describe('getRecordsResets / saveRecordsResets', () => {
  beforeAll(async () => {
    await saveUserBodyProfile(U, {
      sex: 'female', dateOfBirth: '1990-01-01', heightCm: 170, experienceLevel: 'intermediate',
      trainingAgeYears: 4, primaryGoal: 'muscle', gdprConsented: true, scoffScore: 1,
    });
  });

  test('a profile that never reset reads EMPTY', async () => {
    expect(await getRecordsResets(U)).toEqual(EMPTY_RECORDS_RESETS);
  });

  test('EMPTY with no user, an unknown user, or no signed-in session (never a throw)', async () => {
    expect(await getRecordsResets()).toEqual({ all: null, byExercise: {} });
    expect(await getRecordsResets('nobody')).toEqual({ all: null, byExercise: {} });
    expect(await saveRecordsResets(withAllReset(EMPTY_RECORDS_RESETS, MARK_A))).toEqual({ all: null, byExercise: {} });
  });

  test('a value round-trips, is stored as JSON text, and bumps updated_at', async () => {
    const before = (await getUserBodyProfile(U)).updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    const value = withExerciseReset(withAllReset(EMPTY_RECORDS_RESETS, MARK_A), 'squat', MARK_B);

    const saved = await saveRecordsResets(value, U);

    expect(saved).toEqual({ all: MARK_A, byExercise: { squat: MARK_B } });
    expect(await getRecordsResets(U)).toEqual(saved);
    const row = await getUserBodyProfile(U);
    expect(typeof row.recordsResets).toBe('string');
    expect(JSON.parse(row.recordsResets)).toEqual(saved);
    expect(row.updatedAt).toBeGreaterThan(before);
  });

  test('every other profile field is left exactly as it was', async () => {
    const before = await getUserBodyProfile(U);
    await saveRecordsResets(withExerciseReset(EMPTY_RECORDS_RESETS, 'bench', MARK_B), U);
    const after = await getUserBodyProfile(U);
    const strip = ({ updatedAt, recordsResets, ...rest }) => rest; // eslint-disable-line no-unused-vars
    expect(strip(after)).toEqual(strip(before));
  });

  test('a later ordinary profile save does not wipe the markers', async () => {
    await saveRecordsResets(withAllReset(EMPTY_RECORDS_RESETS, MARK_A), U);
    await saveUserBodyProfile(U, { heightCm: 171 });
    expect(await getRecordsResets(U)).toEqual({ all: MARK_A, byExercise: {} });
  });

  test('saving nothing clears the column to NULL', async () => {
    await saveRecordsResets(withAllReset(EMPTY_RECORDS_RESETS, MARK_A), U);
    const saved = await saveRecordsResets(EMPTY_RECORDS_RESETS, U);
    expect(saved).toEqual({ all: null, byExercise: {} });
    const raw = await conn.getFirstAsync('SELECT records_resets FROM user_body_profile WHERE user_id = ?', [U]);
    expect(raw.records_resets).toBeNull();
  });

  test('unreadable stored text reads EMPTY, not a throw', async () => {
    await conn.runAsync('UPDATE user_body_profile SET records_resets = ? WHERE user_id = ?', ['{not json', U]);
    await expect(getRecordsResets(U)).resolves.toEqual({ all: null, byExercise: {} });
  });

  test('with no profile row nothing is written and the stored (empty) value is returned', async () => {
    const out = await saveRecordsResets(withAllReset(EMPTY_RECORDS_RESETS, MARK_A), U_NO_PROFILE);
    expect(out).toEqual({ all: null, byExercise: {} });
    const row = await conn.getFirstAsync('SELECT id FROM user_body_profile WHERE user_id = ?', [U_NO_PROFILE]);
    expect(row).toBeNull();
  });

  test('a reset never touches workout_sets (row count and every row unchanged)', async () => {
    await conn.runAsync(
      'INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, weight, actual_reps, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['set-1', U, 'w-1', 'squat', 100, 5, 1000],
    );
    await conn.runAsync(
      'INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, weight, actual_reps, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['set-2', U, 'w-1', 'bench', 80, 8, 1001],
    );
    const snapshot = async () => conn.getAllAsync('SELECT * FROM workout_sets ORDER BY id');
    const before = await snapshot();
    expect(before.length).toBeGreaterThanOrEqual(2);

    await saveRecordsResets(withAllReset(EMPTY_RECORDS_RESETS, Date.now()), U);
    await saveRecordsResets(withExerciseReset(EMPTY_RECORDS_RESETS, 'squat', Date.now()), U);
    await saveRecordsResets(EMPTY_RECORDS_RESETS, U);

    expect(await snapshot()).toEqual(before);
  });
});

describe('source guard: the reset helpers never reach the workout tables', () => {
  test('getRecordsResets and saveRecordsResets name only user_body_profile', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'database.js'), 'utf8');
    const start = src.indexOf('export async function getRecordsResets');
    const end = src.indexOf('export async function clearWorkoutHistory');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    expect(body).not.toMatch(/workout_sets|workouts\b|DELETE FROM/i);
    expect(body).toMatch(/UPDATE user_body_profile SET records_resets = \?, updated_at = \? WHERE user_id = \?/);
  });
});

describe('the cloud applier carries records_resets', () => {
  const CLOUD = (updatedMs, extra = {}) => ({ updated_at: iso(updatedMs), sex: 'male', gdpr_consented: true, ...extra });
  const U_PULL = 'user-records-resets-pull';

  test('a fresh device (no local row) restores the cloud object', async () => {
    await insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(T_OLD, {
      records_resets: { all: MARK_A, byExercise: { squat: MARK_B } },
    }));
    expect(await getRecordsResets(U_PULL)).toEqual({ all: MARK_A, byExercise: { squat: MARK_B } });
  });

  test('a newer cloud object replaces the local one', async () => {
    await insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(T_NEW, {
      records_resets: { all: null, byExercise: { bench: MARK_B } },
    }));
    expect(await getRecordsResets(U_PULL)).toEqual({ all: null, byExercise: { bench: MARK_B } });
  });

  test('a stale cloud row (older than the local profile) changes nothing', async () => {
    await insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(T_OLD, {
      records_resets: { all: MARK_A, byExercise: {} },
    }));
    expect(await getRecordsResets(U_PULL)).toEqual({ all: null, byExercise: { bench: MARK_B } });
  });

  test('a cloud row WITHOUT the key (migrate_205 not applied) never clears a local marker', async () => {
    const newest = T_NEW + 5000;
    await insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(newest));
    expect(await getRecordsResets(U_PULL)).toEqual({ all: null, byExercise: { bench: MARK_B } });
    // The rest of the row still applied (updated_at took the cloud's time).
    expect((await getUserBodyProfile(U_PULL)).updatedAt).toBe(newest);
  });

  test('a newer cloud NULL (the other device cleared its markers) clears the local ones', async () => {
    await insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(T_NEW + 9000, { records_resets: null }));
    expect(await getRecordsResets(U_PULL)).toEqual({ all: null, byExercise: {} });
  });

  test('malformed cloud JSON reads as no markers and does not throw', async () => {
    await expect(insertOrUpdateUserBodyProfileFromCloud(U_PULL, CLOUD(T_NEW + 20000, { records_resets: '{nope' })))
      .resolves.toBeUndefined();
    expect(await getRecordsResets(U_PULL)).toEqual({ all: null, byExercise: {} });
  });
});
