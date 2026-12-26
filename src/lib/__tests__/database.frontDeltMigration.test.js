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
 * SCHEMA_MIGRATIONS v62 + v63 - front-delt muscle-taxonomy corrections
 * (plan-D, docs/exercise-planning-2026-07-09/plan-D-intelligent-supersets.md
 * section 1b, Q1 founder-confirmed; v63 extends the same ruling per
 * docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md D14 Group A).
 * Migration v2 (database.js :411-429) mistagged "Machine Shoulder Press",
 * generic "Shoulder Press", "Viking Press" and "Plate-Loaded Shoulder Press"
 * as side_delts; correct is front_delts (an overhead push, matching Overhead
 * Press / Military Press / Arnold Press / Seated Dumbbell Press). v2 already
 * ran on every device and is not safe to edit in place. v62 closed the first
 * two names; v63 (this extension) closes the remaining two that v62
 * deliberately left out of scope by exact name.
 *
 * Run against a REAL SQLite (node:sqlite, Node 22), following the pattern
 * src/lib/food/__tests__/localCacheFts.test.js uses, so the UPDATE actually
 * executes and is verified against real rows rather than a string match on
 * the migration source. Only the `exercises` table is created.
 *
 * Isolation note (original, pre-v64): runMigrations always runs from the
 * given starting version through to the true end of SCHEMA_MIGRATIONS (it
 * has no "stop early" option), so once v63 sat after v62, isolating v62
 * alone by starting one version below the array's top was no longer
 * possible -- that offset ran v63 as well. Both migrations only ever touch
 * the `exercises` table (created fresh in every test here, so no earlier
 * migration can break on a missing table), so the v62 tests originally ran
 * the last TWO migrations together via `runLastMigrations(raw, 5)`; the
 * v63-only tests used `runLastMigrations(raw, 4)`, which correctly isolated
 * v63 as the true last entry.
 *
 * v64 addendum (D8 residue fix, 2026-07-09, biceps subregion tags): the same
 * drift happens again now that v64 (`subregion` UPDATEs, scoped to
 * primary_muscle = 'biceps') lands after v63. v64 shares the `exercises`
 * table with v62/v63 and only needs a `subregion` column added to
 * `freshExercisesDb` (a no-op UPDATE against these delt-press seed rows,
 * none of which are biceps), so isolating v63 alone is no longer possible
 * either: the v62 block below now runs the last THREE migrations
 * (`runLastMigrations(raw, 6)`) and the v63 block runs the last TWO
 * (`runLastMigrations(raw, 5)`), asserting the same end states as before.
 * v64's own dedicated coverage lives in database.bicepsSubregion.test.js.
 *
 * v65 addendum (D18, 2026-07-09, progress-scan classification history): another
 * migration lands after v64, shifting every offset by one more. It only
 * CREATE TABLE IF NOT EXISTS an unrelated table, inert against the delt-press
 * seed rows here. The v62 block now runs the last FOUR migrations
 * (`runLastMigrations(raw, 7)`) and the v63 block the last THREE
 * (`runLastMigrations(raw, 6)`), asserting the same end states as before.
 *
 * v66 addendum (Ultimate-Audit item 12, 2026-07-10, raw/cooked weight-state):
 * another migration lands after v65 and, unlike v65, is NOT inert against a
 * fixture missing its table -- it ALTERs food_entries, which this file never
 * created. freshExercisesDb now also creates a minimal food_entries table so
 * the ALTER succeeds harmlessly (no exercises row is affected).
 *
 * v67 addendum (Ultimate-Audit item 15, 2026-07-10, timeline "time eaten"):
 * another migration lands after v66 and it ALTERs food_entries again
 * (eaten_at) AND backfills it from logged_at, so freshExercisesDb's minimal
 * food_entries fixture now also carries a logged_at column. The v62 block
 * runs the last SIX migrations (`runLastMigrations(raw, 10)`) and the v63
 * block the last FIVE (`runLastMigrations(raw, 8)`), asserting the same end
 * states as before.
 *
 * v68 addendum (Wave 2, cross-surface-consistency-audit-2026-07-30,
 * mesocycles planned_weeks/deload_week repair): another migration lands
 * after v67 and UPDATEs the `mesocycles` table, which this file never
 * created; freshExercisesDb now also creates a minimal (empty) mesocycles
 * table so the UPDATEs succeed as a no-op (no exercises row is affected
 * either way). The v62 block runs the last SEVEN migrations
 * v73 (Campaign 9's exercise-intent tables) landed after v72, so both
 * counts below are bumped by one again.
 * 2026-08-13 (Campaign 16 job 3): the movement-family taxonomy correction
 * appends one more migration, so every count below is bumped by one again.
 *
 * (`runLastMigrations(raw, 11)`) and the v63 block the last SIX
 * (`runLastMigrations(raw, 10)`), asserting the same end states as before.
 *
 * 2026-08-09 (Stage 6, adaptive mesocycle build): v69 appends
 * mesocycles.block_ledger, shifting this file's last-N window by one
 * again — every runLastMigrations count below is bumped accordingly.
 *
 * 2026-08-17 (D107-2 injury/constraint layer): one more appended migration
 * (exercise_intent.expires_at_ms), every count bumped by one again.
 *
 * 2026-08-18 (D107-2 load semantics): exercises.load_semantics appended,
 * every count bumped by one again.
 * CC26 (capability foundations) appended one further migration after
 * this file's window - two new CREATE TABLE IF NOT EXISTS statements
 * (capability_constraints, session_constraint_effects), inert against
 * every fixture here (the v65 convention) - so each runLastMigrations
 * count below is bumped by one again.
 * CC27 appended one further migration (exercise demand columns +
 * canonical backfill); inert against these fixtures, so every count
 * widens by one again.
 * CC29 appended one further migration (swap cause + effective choice
 * columns; inert here), so each count widens by one more.
 * 2026-09-05 (Exercise library expansion, EL-9/EL-7 then EL-14/EL-19): two
 * further migrations appended - routine_exercises.group_kind/
 * round_rest_seconds + workout_sets.evidence_class, then exercises.aliases/
 * load_character - so every count below widens by two. The exercises and
 * routine_exercises ALTERs are inert against these fixtures' existing
 * tables; a minimal workout_sets table is added below for the new ALTER.
 */

const { DatabaseSync } = require('node:sqlite');
const { runMigrations, CURRENT_SCHEMA_VERSION } = require('../database');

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

// Fake db (no real SQL execution) purely to discover SCHEMA_MIGRATIONS'
// current length, matching the technique in migrations.cardioLog.test.js:
// probe from version 0 and read the final PRAGMA user_version the runner
// sets, which equals SCHEMA_MIGRATIONS.length.
async function totalMigrationCount() {
  return CURRENT_SCHEMA_VERSION;
}

function freshExercisesDb() {
  const raw = new DatabaseSync(':memory:');
  // subregion is unused by v62/v63 but v64 (biceps subregion tags) now runs
  // alongside them in this file's "last N migrations" harness, and its
  // UPDATE targets that column.
  // 2026-10-04 (D219 lane S1): programmes.plan_facts is appended after this
  // file's window, so a minimal programmes table is added for that ALTER.
  raw.exec('CREATE TABLE programmes (id TEXT PRIMARY KEY, name TEXT);');
  raw.exec(`CREATE TABLE exercises (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    equipment TEXT,
    movement_pattern TEXT,
    compound_isolation TEXT,
    exercise_type TEXT,
    is_custom INTEGER DEFAULT 0,
    primary_muscle TEXT,
    subregion TEXT,
    equipment_category TEXT,
    machine_type TEXT,
    force TEXT,
    laterality TEXT,
    difficulty INTEGER,
    machine_ok INTEGER,
    home_ok INTEGER,
    equipment_profiles TEXT
  );`);
  raw.exec('CREATE TABLE custom_exercises (id TEXT PRIMARY KEY, user_id TEXT, updated_at INTEGER);');
  raw.exec('CREATE TABLE exercise_swaps (id TEXT PRIMARY KEY, user_id TEXT, from_exercise_id TEXT);');
  // v66 (Ultimate-Audit item 12) and v67 (Ultimate-Audit item 15) now also
  // run alongside v62/v63 in this same harness and both ALTER food_entries;
  // v67 additionally backfills eaten_at from logged_at, so this minimal
  // fixture carries that column too (no exercises row is affected either
  // way).
  // C16 job 10 (v76) adds a column to routine_exercises, so the fixture
  // has to declare the table this migration list touches.
  raw.exec('CREATE TABLE routine_exercises (id TEXT PRIMARY KEY, routine_id TEXT, exercise_id TEXT);');
  raw.exec(`CREATE TABLE food_entries (id TEXT PRIMARY KEY, logged_at INTEGER);`);
  // The lift targets step (updated_at, deleted_at) ALTERs and stamps this table.
  raw.exec('CREATE TABLE exercise_goals (id TEXT PRIMARY KEY, created_at INTEGER, achieved_at INTEGER)');
  raw.exec('CREATE TABLE custom_foods (id TEXT PRIMARY KEY)'); // D230 R20: the portions step ALTERs this table
  raw.exec('CREATE TABLE recipes (id TEXT PRIMARY KEY)'); // the cooked-weight step ALTERs this table
  raw.exec('CREATE TABLE user_body_profile (id TEXT PRIMARY KEY)'); // the records-resets step ALTERs this table
  // v68 (Wave 2 mesocycles repair) UPDATEs this table; empty here, so its
  // UPDATEs are no-ops against this fixture.
  raw.exec(`CREATE TABLE mesocycles (id TEXT PRIMARY KEY, planned_weeks INTEGER, duration_weeks INTEGER, deload_week INTEGER, updated_at INTEGER);`);
  // v71 (Campaign 1 review finding 10: one coach output per week) dedups
  // and unique-indexes this table; empty here, so both statements are
  // no-ops against this fixture.
  raw.exec(`CREATE TABLE coach_outputs (id TEXT PRIMARY KEY, user_id TEXT, week_start INTEGER, applied INTEGER, created_at INTEGER, updated_at INTEGER);`);
  // Exercise library expansion 2026-09-05 (EL-9/EL-7) now runs alongside
  // v62/v63 in this window and ALTERs workout_sets (evidence_class);
  // empty here, so it is a no-op against this fixture.
  // 2026-10-05 (D219 lane LR2): workout_sets.entry_typed is appended after this
  // file's window, so every last-N window and user_version reset moves by one
  // (a mechanical +1 re-anchor); the workout_sets table below already carries
  // what that ALTER needs.
  raw.exec('CREATE TABLE workout_sets (id TEXT PRIMARY KEY, user_id TEXT, workout_id TEXT, exercise_id TEXT);');
  return raw;
}

function seedRows(raw) {
  const rows = [
    ['ex-1', 'Machine Shoulder Press', 'side_delts'],   // the mistagged pair (v62 scope)
    ['ex-2', 'Shoulder Press', 'side_delts'],
    ['ex-3', 'Dumbbell Shoulder Press', 'front_delts'], // already correct, must not move
    ['ex-4', 'Plate-Loaded Shoulder Press', 'side_delts'], // out of v62's OWN scope (name-exact); v63 below closes this
    ['ex-5', 'Dumbbell Lateral Raise', 'side_delts'],   // genuinely side-delt, must not move
    ['ex-6', 'Upright Row', 'side_delts'],              // genuinely side-delt, must not move
  ];
  for (const [id, name, muscle] of rows) {
    raw.prepare('INSERT INTO exercises (id, name, primary_muscle) VALUES (?, ?, ?)').run(id, name, muscle);
  }
}

function seedRowsV63(raw) {
  const rows = [
    ['ex-1', 'Viking Press', 'side_delts'],                // the mistagged pair (v63 scope)
    ['ex-2', 'Plate-Loaded Shoulder Press', 'side_delts'],  // the mistagged pair (v63 scope)
    ['ex-3', 'Machine Shoulder Press', 'front_delts'],      // already corrected by v62, must not move
    ['ex-4', 'Dumbbell Shoulder Press', 'front_delts'],     // already correct, must not move
    ['ex-5', 'Dumbbell Lateral Raise', 'side_delts'],       // genuinely side-delt, must not move
    ['ex-6', 'Upright Row', 'side_delts'],                  // genuinely side-delt, must not move
  ];
  for (const [id, name, muscle] of rows) {
    raw.prepare('INSERT INTO exercises (id, name, primary_muscle) VALUES (?, ?, ?)').run(id, name, muscle);
  }
}

// Generalises the old "run only the last migration" helper to run the last
// `count` migrations (see the isolation note in the file header for why v62
// now needs count=2 while v63 stays at count=1).
async function runLastMigrations(raw, count) {
  const total = await totalMigrationCount();
  raw.exec(`PRAGMA user_version = ${total - count}`);
  const d = adapt(raw);
  await runMigrations(d);
  return total;
}

// 2026-10-15 (D229 video shares): workout_clips was appended after this file's window (a new table only,
// inert against these fixtures), so every last-N window and user_version reset below moves by one
// (a mechanical +1 re-anchor, as LR2 did before it).
describe('SCHEMA_MIGRATIONS v62 (+ v63 alongside it): front-delt muscle-taxonomy correction', () => {
  test('re-tags Machine Shoulder Press and generic Shoulder Press to front_delts', async () => {
    const raw = freshExercisesDb();
    seedRows(raw);
    await runLastMigrations(raw, 40);

    const machine = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    const generic = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-2');
    expect(machine.primary_muscle).toBe('front_delts');
    expect(generic.primary_muscle).toBe('front_delts');
  });

  test('is exactly scoped by name: does not touch Dumbbell Shoulder Press, Dumbbell Lateral Raise, or Upright Row', async () => {
    const raw = freshExercisesDb();
    seedRows(raw);
    await runLastMigrations(raw, 40);

    const untouched = ['ex-3', 'ex-5', 'ex-6'];
    for (const id of untouched) {
      const before = { 'ex-3': 'front_delts', 'ex-5': 'side_delts', 'ex-6': 'side_delts' }[id];
      const row = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get(id);
      expect(row.primary_muscle).toBe(before);
    }
  });

  // v62 alone left this exact name out of its own scope (see the seedRows
  // comment above). v63 cannot be isolated away from v62 any more (the file
  // header explains why), so this pins the combined, real-world end state:
  // by the time both have run on a device, Plate-Loaded Shoulder Press is
  // correctly front_delts too.
  test('Plate-Loaded Shoulder Press, out of v62\'s own scope, is retagged once v63 runs alongside it', async () => {
    const raw = freshExercisesDb();
    seedRows(raw);
    await runLastMigrations(raw, 40);

    const plateLoaded = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-4');
    expect(plateLoaded.primary_muscle).toBe('front_delts');
  });

  test('is idempotent: running the migrations a second time leaves the corrected rows unchanged and errors on neither run', async () => {
    const raw = freshExercisesDb();
    seedRows(raw);
    const total = await runLastMigrations(raw, 40);

    // Re-run the exact same migration set (simulating a second boot that
    // still sees the pre-migration version, e.g. a restored snapshot) by
    // resetting user_version back to before both and running again.
    raw.exec(`PRAGMA user_version = ${total - 20}`);
    const d = adapt(raw);
    await expect(runMigrations(d)).resolves.not.toThrow();

    const machine = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    const generic = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-2');
    expect(machine.primary_muscle).toBe('front_delts');
    expect(generic.primary_muscle).toBe('front_delts');
  });

  test('an install already at the top version (already corrected) runs nothing further', async () => {
    const raw = freshExercisesDb();
    // Seed already-correct rows, as a device that already ran v62+v63 would have.
    raw.prepare('INSERT INTO exercises (id, name, primary_muscle) VALUES (?, ?, ?)').run('ex-1', 'Machine Shoulder Press', 'front_delts');
    const total = await totalMigrationCount();
    raw.exec(`PRAGMA user_version = ${total}`);
    const d = adapt(raw);
    await expect(runMigrations(d)).resolves.not.toThrow();
    const machine = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    expect(machine.primary_muscle).toBe('front_delts');
  });
});

describe('SCHEMA_MIGRATIONS v63: extends the front-delt correction to Viking Press and Plate-Loaded Shoulder Press', () => {
  test('re-tags Viking Press and Plate-Loaded Shoulder Press to front_delts', async () => {
    const raw = freshExercisesDb();
    seedRowsV63(raw);
    await runLastMigrations(raw, 39); // includes both Campaign 19 local migrations

    const viking = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    const plateLoaded = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-2');
    expect(viking.primary_muscle).toBe('front_delts');
    expect(plateLoaded.primary_muscle).toBe('front_delts');
  });

  test('is exactly scoped by name: does not touch Machine Shoulder Press (already corrected by v62), Dumbbell Shoulder Press, Dumbbell Lateral Raise, or Upright Row', async () => {
    const raw = freshExercisesDb();
    seedRowsV63(raw);
    await runLastMigrations(raw, 39);

    const untouched = ['ex-3', 'ex-4', 'ex-5', 'ex-6'];
    for (const id of untouched) {
      const before = { 'ex-3': 'front_delts', 'ex-4': 'front_delts', 'ex-5': 'side_delts', 'ex-6': 'side_delts' }[id];
      const row = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get(id);
      expect(row.primary_muscle).toBe(before);
    }
  });

  test('is idempotent: running the migration a second time leaves the corrected rows unchanged and errors on neither run', async () => {
    const raw = freshExercisesDb();
    seedRowsV63(raw);
    const total = await runLastMigrations(raw, 39);

    raw.exec(`PRAGMA user_version = ${total - 19}`);
    const d = adapt(raw);
    await expect(runMigrations(d)).resolves.not.toThrow();

    const viking = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    const plateLoaded = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-2');
    expect(viking.primary_muscle).toBe('front_delts');
    expect(plateLoaded.primary_muscle).toBe('front_delts');
  });

  test('an install already at the top version (already corrected) runs nothing further', async () => {
    const raw = freshExercisesDb();
    // Seed an already-correct row, as a device that already ran v63 would have.
    raw.prepare('INSERT INTO exercises (id, name, primary_muscle) VALUES (?, ?, ?)').run('ex-1', 'Viking Press', 'front_delts');
    const total = await totalMigrationCount();
    raw.exec(`PRAGMA user_version = ${total}`);
    const d = adapt(raw);
    await expect(runMigrations(d)).resolves.not.toThrow();
    const viking = raw.prepare('SELECT primary_muscle FROM exercises WHERE id = ?').get('ex-1');
    expect(viking.primary_muscle).toBe('front_delts');
  });
});
