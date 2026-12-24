/**
 * Hevy's own date layout is read without the engine's Date.parse (Hermes refuses it), rows that
 * cannot be read are counted, and an import can be taken back without touching anything else.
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
const mockStorage = new Map();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k) => mockStorage.get(k) ?? null,
  setItem: async (k, v) => { mockStorage.set(k, v); },
  removeItem: async (k) => { mockStorage.delete(k); },
}));

const { analyzeImport, parseHevy, parseStrong, runImport } = require('../importExternal');
const { lastImport, rememberImport, undoImport } = require('../importUndo');
const { db } = require('../database');

const U = 'u1';
const row = (over) => ({
  title: 'Push', start_time: '5 Oct 2026, 18:00', end_time: '5 Oct 2026, 19:05', exercise_title: 'Zottman Thing (Machine)', set_index: '0', set_type: 'normal', weight_kg: '40', reps: '8', ...over,
});

describe('reading the file', () => {
  const realParse = Date.parse;
  // Hermes, the phone's engine, does not read Hevy's layout.
  beforeEach(() => { Date.parse = (s) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? realParse(s) : NaN); });
  afterEach(() => { Date.parse = realParse; });

  test("Hevy's own dates are read as local time", () => {
    const { workouts, skippedRows } = parseHevy([row(), row({ start_time: '05 Oct 2026, 18:00', set_index: '1' })]);
    expect(workouts).toHaveLength(1);
    expect(workouts[0].startedAt).toBe(new Date(2026, 9, 5, 18, 0).getTime());
    expect(workouts[0].endedAt).toBe(new Date(2026, 9, 5, 19, 5).getTime());
    expect(skippedRows).toBe(0);
  });

  test('rows with no date or exercise are counted, not lost in silence', () => {
    expect(parseHevy([row(), row({ start_time: 'soon' }), row({ exercise_title: '' })]).skippedRows).toBe(2);
    expect(parseStrong([{ Date: '', 'Exercise Name': 'Squat' }]).skippedRows).toBe(1);
  });

  test('a file in pounds keeps its weights', () => {
    const { weight_kg: _kg, ...lb } = row({ weight_lbs: '225' });
    expect(parseHevy([lb]).workouts[0].sets[0].weightKg).toBe(102.06);
    const strong = { Date: '2026-10-05 18:00:00', 'Workout Name': 'A', 'Exercise Name': 'Squat', 'Set Order': '1', Reps: '5' };
    expect(parseStrong([{ ...strong, Weight: '225', 'Weight Unit': 'lbs' }]).workouts[0].sets[0].weightKg).toBe(102.06);
    expect(parseStrong([{ ...strong, Weight: '100', 'Weight Unit': 'kg' }]).workouts[0].sets[0].weightKg).toBe(100);
  });
});

test('undo removes the imported workouts and unused new exercises, and leaves the person\'s own', async () => {
  const d = await db();
  const now = Date.now();
  await d.runAsync('INSERT INTO workouts (id, user_id, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)', ['own', U, now, now, now]);
  const parsed = parseHevy([row(), row({ start_time: '7 Oct 2026, 18:00', exercise_title: 'Quux Lift', weight_kg: '900' })]);
  const analysis = await analyzeImport(U, parsed);
  expect(analysis.unlikelySets).toBe(1);
  expect(analysis.firstAt).toBe(new Date(2026, 9, 5, 18, 0).getTime());
  const result = await runImport(U, parsed, analysis);
  expect(result.workoutIds).toHaveLength(2);
  await rememberImport(U, { source: 'hevy', result });

  // One created exercise has since been used in a workout of theirs.
  const kept = result.exerciseIds[0];
  await d.runAsync('INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)', ['s1', U, 'own', kept, now, now]);

  expect(await undoImport(U, await lastImport(U))).toEqual({ workouts: 2 });
  expect((await d.getAllAsync('SELECT id FROM workouts WHERE user_id = ?', [U])).map((w) => w.id)).toEqual(['own']);
  const live = await d.getAllAsync('SELECT id FROM exercises WHERE is_custom = 1 AND deleted_at IS NULL');
  expect(live.map((e) => e.id)).toEqual([kept]);
  const ops = await d.getAllAsync("SELECT entity_id FROM pending_sync_ops WHERE op_type = 'workout_delete'");
  expect(ops.map((o) => o.entity_id).sort()).toEqual([...result.workoutIds].sort());
  expect(await lastImport(U)).toBeNull();
  // Brought in again, the exercise the undo removed is new again, not matched to the removed row.
  const again = await analyzeImport(U, parsed);
  expect(again.mappedCount).toBe(1);
  expect([...again._mappedIndex.values()]).toEqual([kept]);
  await runImport(U, parsed, again);
  const orphans = await d.getAllAsync('SELECT s.id FROM workout_sets s LEFT JOIN exercises e ON e.id = s.exercise_id AND e.deleted_at IS NULL WHERE s.deleted_at IS NULL AND e.id IS NULL');
  expect(orphans).toEqual([]);
  expect((await d.getAllAsync('SELECT id FROM workout_sets WHERE deleted_at IS NULL')).length).toBeGreaterThan(1);
});

test('the equipment in brackets picks the right lift', async () => {
  const d = await db();
  const add = (id, name) => d.runAsync('INSERT INTO exercises (id, name, is_custom, created_at, updated_at) VALUES (?, ?, 0, 1, 1)', [id, name]);
  await add('zz-bb', 'Barbell Wobble Press');
  await add('zz-db', 'Dumbbell Wobble Press');
  const a = await analyzeImport(U, parseHevy([row({ exercise_title: 'Wobble Press (Dumbbell)' }), row({ exercise_title: 'Wobble Press (Barbell)' })]));
  expect(a._mappedIndex.get('Wobble Press (Dumbbell)')).toBe('zz-db');
  expect(a._mappedIndex.get('Wobble Press (Barbell)')).toBe('zz-bb');
});

test('the common Hevy names land on the library lift they are, and never on another kit', async () => {
  const { SAME_LIFT } = require('../importExternal');
  const { CORPUS } = require('../exerciseCorpus');
  const live = CORPUS.map((e) => e.name);
  expect(Object.values(SAME_LIFT).filter((n) => !live.includes(n))).toEqual([]);

  const d = await db();
  const rows = await d.getAllAsync('SELECT name FROM exercises');
  let i = 0;
  for (const name of live) {
    if (rows.some((r) => r.name === name)) continue;
    i += 1;
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('INSERT INTO exercises (id, name, is_custom, created_at, updated_at) VALUES (?, ?, 0, 1, 1)', [`corpus-${i}`, name]);
  }
  const want = {
    ...SAME_LIFT,
    'Bench Press (Barbell)': 'Barbell Bench Press',
    'Lateral Raise (Dumbbell)': 'Dumbbell Lateral Raise',
    'Overhead Press (Barbell)': 'Barbell Overhead Press',
  };
  const a = await analyzeImport(U, parseHevy(Object.keys(want).map((t) => row({ exercise_title: t }))));
  const byId = new Map((await d.getAllAsync('SELECT id, name FROM exercises')).map((r) => [r.id, r.name]));
  expect(Object.fromEntries(Object.keys(want).map((t) => [t, byId.get(a._mappedIndex.get(t))]))).toEqual(want);
});

test('an import that added nothing leaves nothing to undo', async () => {
  expect(await rememberImport(U, { source: 'hevy', result: { workoutIds: [], exerciseIds: [] } })).toBeNull();
});
