// 2026-12-26 (diary order): food_entries.sort_index was appended (a nullable column), so every offset from the head
// below moved by one again (the same mechanical +1 re-anchor).
// 2026-12-22 (tracker sync): one migration (three new local tables, inert against these fixtures) was appended, so every
// last-N window and user_version offset below moved by one again (the same mechanical +1 re-anchor).
// 2026-10-16 (D230 R20, custom_foods.portions_json): a nullable column was appended after this file's window (inert against these
// fixtures), so every last-N window and user_version offset below moved by one again (the same mechanical +1 re-anchor).
// 2026-10-16 (D230 R20, food_entries.note): a nullable column was appended after this file's window (inert against these
// fixtures), so every last-N window and user_version offset below moved by one again (the same mechanical +1 re-anchor).
// 2026-10-16 (D229 addendum 15, keep window): workout_clips gained kept_at and kept_reason in a migration appended
// after this file's window (two nullable columns on a table these fixtures never touch), so every last-N
// window and user_version offset below moved by one again (the same mechanical +1 re-anchor as 2026-10-15).
/**
 * Exercise library expansion 2026-09-05, EL-9/EL-7 (database.js
 * SCHEMA_MIGRATIONS tail): two nullable columns on routine_exercises
 * (group_kind, round_rest_seconds) and one on workout_sets
 * (evidence_class). No backfill - every pre-migration row must read as
 * NULL (ordinary superset/no-group; conventional evidence), byte-identical
 * to today.
 *
 * BEHAVIOURAL, real SQLite (node:sqlite), same harness as
 * database.demandMetadataMigration.test.js. Pins:
 *  - a pre-migration database upgrades cleanly with every existing row's
 *    new columns NULL;
 *  - the migration is idempotent (a second run changes nothing and throws
 *    on neither run);
 *  - the columns round-trip a written value (the write functions this
 *    migration exists to support carry them correctly).
 *
 * 2026-09-05 (EL-14/EL-19, appended immediately after this migration):
 * exercises.aliases/load_character now runs alongside this migration in
 * the "last 2" window, so the fixture also carries a minimal exercises
 * table (that ALTER is a no-op against it).
 *
 * 2026-10-04 (D219 lane S1): programmes.plan_facts was appended after both,
 * so the window is the "last 3" and the fixture carries a minimal programmes
 * table for that ALTER (a mechanical +1 re-anchor; nothing else changed).
 *
 * 2026-10-05 (D219 lane LR2): workout_sets.entry_typed was appended after
 * those, so the window is the "last 4" (a mechanical +1 re-anchor again; the
 * fixture's workout_sets table already carries what that ALTER needs).
 */
const { DatabaseSync } = require('node:sqlite');
const { runMigrations, CURRENT_SCHEMA_VERSION } = require('../database');

jest.mock('expo-sqlite');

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

function freshDb() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`CREATE TABLE routine_exercises (
    id TEXT PRIMARY KEY, routine_id TEXT, exercise_id TEXT,
    order_in_routine INTEGER, recommended_sets INTEGER, updated_at INTEGER
  )`);
  raw.exec('CREATE TABLE food_entries (id TEXT PRIMARY KEY)'); // D230 R20: the note step ALTERs this table
  // The lift targets step (updated_at, deleted_at) ALTERs and stamps this table.
  raw.exec('CREATE TABLE exercise_goals (id TEXT PRIMARY KEY, created_at INTEGER, achieved_at INTEGER)');
  raw.exec('CREATE TABLE custom_foods (id TEXT PRIMARY KEY)'); // D230 R20: the portions step ALTERs this table
  raw.exec('CREATE TABLE recipes (id TEXT PRIMARY KEY)'); // the cooked-weight step ALTERs this table
  raw.exec('CREATE TABLE user_body_profile (id TEXT PRIMARY KEY)'); // the records-resets step ALTERs this table
  raw.exec(`CREATE TABLE workout_sets (
    id TEXT PRIMARY KEY, user_id TEXT, workout_id TEXT, exercise_id TEXT,
    set_type TEXT DEFAULT 'straight', updated_at INTEGER
  )`);
  raw.exec(`CREATE TABLE exercises (
    id TEXT PRIMARY KEY, name TEXT, primary_muscle TEXT, equipment TEXT,
    is_custom INTEGER DEFAULT 0
  )`);
  raw.exec('CREATE TABLE programmes (id TEXT PRIMARY KEY, name TEXT)');
  raw.prepare('INSERT INTO routine_exercises (id, routine_id, exercise_id, order_in_routine, recommended_sets, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run('re-1', 'routine-1', 'ex-squat', 0, 3, 111);
  raw.prepare('INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_type, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run('set-1', 'user-1', 'workout-1', 'ex-squat', 'straight', 222);
  return raw;
}

// 2026-10-15 (D229 video shares): workout_clips was appended after this file's window (a new table only,
// inert against these fixtures), so every last-N window and user_version reset below moves by one
// (a mechanical +1 re-anchor, as LR2 did before it).
async function runLast(raw, count) {
  raw.exec(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION - count}`);
  await runMigrations(adapt(raw));
  return CURRENT_SCHEMA_VERSION;
}

test('a pre-migration database upgrades: existing rows read NULL on every new column', async () => {
  const raw = freshDb();
  await runLast(raw, 14);

  const re = raw.prepare('SELECT group_kind, round_rest_seconds, updated_at FROM routine_exercises WHERE id = ?').get('re-1');
  expect(re.group_kind).toBeNull();
  expect(re.round_rest_seconds).toBeNull();
  expect(re.updated_at).toBe(111); // no backfill touches existing rows

  const set = raw.prepare('SELECT evidence_class, updated_at FROM workout_sets WHERE id = ?').get('set-1');
  expect(set.evidence_class).toBeNull();
  expect(set.updated_at).toBe(222);
});

test('is idempotent: a second run changes nothing and errors on neither run', async () => {
  const raw = freshDb();
  const total = await runLast(raw, 14);
  const before = {
    re: raw.prepare('SELECT * FROM routine_exercises WHERE id = ?').get('re-1'),
    set: raw.prepare('SELECT * FROM workout_sets WHERE id = ?').get('set-1'),
  };

  raw.exec(`PRAGMA user_version = ${total - 11}`);
  await expect(runMigrations(adapt(raw))).resolves.not.toThrow();

  expect(raw.prepare('SELECT * FROM routine_exercises WHERE id = ?').get('re-1')).toEqual(before.re);
  expect(raw.prepare('SELECT * FROM workout_sets WHERE id = ?').get('set-1')).toEqual(before.set);
});

test('the new columns round-trip a written value (group_kind/round_rest_seconds/evidence_class)', async () => {
  const raw = freshDb();
  await runLast(raw, 14);

  raw.prepare('UPDATE routine_exercises SET group_kind = ?, round_rest_seconds = ? WHERE id = ?')
    .run('circuit', 90, 're-1');
  raw.prepare('UPDATE workout_sets SET evidence_class = ? WHERE id = ?')
    .run('circuit_ballistic', 'set-1');

  const re = raw.prepare('SELECT group_kind, round_rest_seconds FROM routine_exercises WHERE id = ?').get('re-1');
  expect(re).toEqual({ group_kind: 'circuit', round_rest_seconds: 90 });

  const set = raw.prepare('SELECT evidence_class FROM workout_sets WHERE id = ?').get('set-1');
  expect(set.evidence_class).toBe('circuit_ballistic');
});
