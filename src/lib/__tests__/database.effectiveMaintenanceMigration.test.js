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
// CC27 appended one further migration (exercise demand columns + canonical
// backfill; inert here), so both offsets widen by one more.
// CC29 appended one further migration (swap cause + effective choice
// columns; inert here), so the window widens by one more.
const { DatabaseSync } = require('node:sqlite');
const { runMigrations, CURRENT_SCHEMA_VERSION } = require('../database');

jest.mock('expo-sqlite');

function adapt(raw) {
  return {
    execAsync: async sql => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionAsync: async fn => fn(),
    isInTransactionSync: () => false,
  };
}

async function migrationCount() {
  return CURRENT_SCHEMA_VERSION;
}

// CC26 (capability foundations) appended one further migration (two new
// CREATE TABLE IF NOT EXISTS, inert against this fixture), so every
// `total - N` offset below widens by one again.
// D107-2 (2026-08-17) appended two migrations (exercise_intent.expires_at_ms,
// then exercises.load_semantics) after the two Campaign 19 migrations this
// file targets, so each window below widens by two to keep testing the SAME
// migrations; the widened window now also runs those ALTERs, so the fixture
// carries minimal exercise_intent and exercises tables for them to land on
// (the mesocycles precedent in database.bicepsSubregion.test.js). The
// load-semantics backfill itself is best-effort by design and no-ops here.
// 2026-09-05 (Exercise library expansion, EL-9/EL-7 then EL-14/EL-19): two
// further migrations appended - routine_exercises.group_kind/
// round_rest_seconds + workout_sets.evidence_class, then exercises.aliases/
// load_character - so each `total - N` offset below widens by two more to
// keep testing the SAME Campaign 19 migrations. The exercises ALTER is
// inert against this fixture's exercises table; minimal routine_exercises
// and workout_sets tables are added below for the new ALTERs on tables
// this fixture never created.
function withExerciseIntent(raw) {
  // 2026-10-04 (D219 lane S1): programmes.plan_facts is appended after this
  // file's window, so a minimal programmes table is added for that ALTER.
  raw.exec('CREATE TABLE programmes (id TEXT PRIMARY KEY, name TEXT);');
  raw.exec(`CREATE TABLE exercise_intent (
    id TEXT PRIMARY KEY, user_id TEXT, exercise_id TEXT, kind TEXT,
    scope_mesocycle_id TEXT, reason TEXT,
    created_at INTEGER, updated_at INTEGER, deleted_at INTEGER
  )`);
  raw.exec(`CREATE TABLE exercises (
    id TEXT PRIMARY KEY, name TEXT, primary_muscle TEXT, equipment TEXT,
    movement_pattern TEXT, compound_isolation TEXT, exercise_type TEXT,
    is_custom INTEGER, equipment_category TEXT
  )`);
  raw.exec('CREATE TABLE custom_exercises (id TEXT PRIMARY KEY, name TEXT)');
  raw.exec('CREATE TABLE exercise_swaps (id TEXT PRIMARY KEY)');
  raw.exec('CREATE TABLE routine_exercises (id TEXT PRIMARY KEY, routine_id TEXT, exercise_id TEXT)');
  // 2026-10-05 (D219 lane LR2): workout_sets.entry_typed is appended after this
  // file's window, so every last-N window and user_version reset moves by one
  // (a mechanical +1 re-anchor); the workout_sets table below already carries
  // what that ALTER needs.
  raw.exec('CREATE TABLE food_entries (id TEXT PRIMARY KEY)'); // D230 R20: the note step ALTERs this table
  // The lift targets step (updated_at, deleted_at) ALTERs and stamps this table.
  raw.exec('CREATE TABLE exercise_goals (id TEXT PRIMARY KEY, created_at INTEGER, achieved_at INTEGER)');
  raw.exec('CREATE TABLE custom_foods (id TEXT PRIMARY KEY)'); // D230 R20: the portions step ALTERs this table
  raw.exec('CREATE TABLE recipes (id TEXT PRIMARY KEY)'); // the cooked-weight step ALTERs this table
  raw.exec('CREATE TABLE user_body_profile (id TEXT PRIMARY KEY)'); // the records-resets step ALTERs this table
  raw.exec('CREATE TABLE workout_sets (id TEXT PRIMARY KEY, user_id TEXT, workout_id TEXT, exercise_id TEXT)');
  return raw;
}

// 2026-10-15 (D229 video shares): workout_clips was appended after this file's window (a new table only,
// inert against these fixtures), so every last-N window and user_version reset below moves by one
// (a mechanical +1 re-anchor, as LR2 did before it).
test('Campaign 19 local migrations create the one-row memo and revalidation marker', async () => {
  const raw = withExerciseIntent(new DatabaseSync(':memory:'));
  const total = await migrationCount();
  raw.exec(`PRAGMA user_version = ${total - 23}`);
  await runMigrations(adapt(raw));

  const columns = raw.prepare('PRAGMA table_info(effective_maintenance_memos)').all();
  const byName = new Map(columns.map(column => [column.name, column]));
  expect(byName.get('user_id').pk).toBe(1);
  expect(byName.get('cumulative_residual_kcal').notnull).toBe(1);
  expect(byName.get('evidence_signature').notnull).toBe(1);
  expect(byName.get('version_key').notnull).toBe(1);
  expect(byName.get('revalidation_started_at').notnull).toBe(0);
  expect(byName.get('revalidation_context_signature').notnull).toBe(0);
  expect(raw.prepare('PRAGMA user_version').get().user_version).toBe(total);
});

test('a database already at baseline Campaign 19 v80 upgrades additively', async () => {
  const raw = withExerciseIntent(new DatabaseSync(':memory:'));
  const total = await migrationCount();
  raw.exec(`CREATE TABLE effective_maintenance_memos (
    user_id TEXT PRIMARY KEY,
    cumulative_residual_kcal INTEGER NOT NULL,
    formula_prior_kcal_at_derivation INTEGER NOT NULL,
    effective_maintenance_kcal_at_derivation INTEGER NOT NULL,
    evidence_signature TEXT NOT NULL,
    version_key TEXT NOT NULL
  )`);
  raw.exec(`PRAGMA user_version = ${total - 22}`);
  await runMigrations(adapt(raw));

  const names = raw.prepare('PRAGMA table_info(effective_maintenance_memos)').all()
    .map(column => column.name);
  expect(names).toEqual(expect.arrayContaining([
    'revalidation_started_at', 'revalidation_context_signature',
  ]));
  expect(raw.prepare('PRAGMA user_version').get().user_version).toBe(total);
});
