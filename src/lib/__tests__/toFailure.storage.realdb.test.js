/**
 * The "to failure" mark in the real local database (node:sqlite, the real init path): stored with a set, put on and taken
 * off by an edit, exported, carried by a backup and by a cloud pull, and kept by an import. No migration: the column
 * (amrap_reps) has been there since the first schema, here and in the cloud.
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

const {
  db, createWorkoutSet, updateWorkoutSet, getWorkoutSetsForWorkout, insertWorkoutSetFromCloud, buildWorkoutCSV,
} = require('../database');
const { analyzeImport, parseHevy, parseStrong, runImport } = require('../importExternal');
const { draftFromRows, planSetChanges } = require('../sessionCorrection');
const { groupSessionExercises } = require('../sessionReport');
const { summariseExerciseSets } = require('../sessionSetFormat');
const { isToFailure, toFailureFields, carryToFailure } = require('../toFailure');

const U = 'u-fail';
const base = { userId: U, workoutId: 'w1', exerciseId: 'ex1', exerciseName: 'Bench Press', setType: 'straight', actualReps: 8, weight: 60 };

let conn;
beforeAll(async () => { conn = await db(); });
beforeEach(async () => { await conn.runAsync('DELETE FROM workout_sets'); });
const stored = async (w = 'w1') => getWorkoutSetsForWorkout(w);

test('a set is stored with the mark, stays a working set, and is not stored as failed or as AMRAP', async () => {
  await createWorkoutSet({ ...base, ...toFailureFields(true) });
  const [set] = await stored();
  expect(isToFailure(set)).toBe(true);
  expect(set).toMatchObject({ setType: 'straight', failed: 0, isAmrap: 0, actualReps: 8, weight: 60 });
});

test('an edit puts the mark on and takes it off, changes nothing else, and is stamped so the sync carries it', async () => {
  const { id } = await createWorkoutSet({ ...base, entryTyped: 0 });
  await conn.runAsync('UPDATE workout_sets SET updated_at = 1');
  const [before] = await stored();
  await updateWorkoutSet(id, toFailureFields(true));
  const [on] = await stored();
  expect(isToFailure(on)).toBe(true);
  expect(on.updatedAt).toBeGreaterThan(1);
  await updateWorkoutSet(id, toFailureFields(false));
  const [off] = await stored();
  expect(isToFailure(off)).toBe(false);
  expect({ ...off, updatedAt: 1 }).toEqual(before);
});

test('the mark is only ever read on a working set, whatever the row holds', () => {
  expect(isToFailure({ setType: 'straight', amrapReps: 1 })).toBe(true);
  expect(isToFailure({ set_type: 'straight', amrap_reps: 1 })).toBe(true);
  for (const setType of ['warmup', 'dropset', 'myo_reps', 'rest_pause', 'amrap']) expect(isToFailure({ setType, amrapReps: 1 })).toBe(false);
  // an AMRAP set changed back to Working keeps is_amrap; that is not the mark
  expect(isToFailure({ setType: 'straight', isAmrap: 1, amrapReps: null })).toBe(false);
  expect(isToFailure({ setType: 'straight', failed: 1 })).toBe(false);
  expect(isToFailure(null)).toBe(false);
  expect(carryToFailure({ setType: 'straight' })).toEqual({});
});

test('the CSV has a to_failure column, last, so every older column keeps its place', async () => {
  await createWorkoutSet({ ...base, ...toFailureFields(true) });
  await createWorkoutSet({ ...base, setNumber: 2 });
  const [header, ...lines] = (await buildWorkoutCSV(U)).csv.split('\n');
  expect(header).toBe('date,time,routine,programme,exercise,set_n,set_type,weight_kg,weight_lb,reps,rir,rpe,failed,missed_reps,notes,to_failure');
  expect(lines.map((l) => l.split(',').pop()).sort()).toEqual(['0', '1']);
  expect(lines.every((l) => l.split(',')[6] === 'straight' && l.split(',')[12] === '0')).toBe(true);
});

test('a cloud pull brings the mark to a second phone', async () => {
  const cloud = { id: 'c1', workout_id: 'w2', exercise_id: 'ex1', exercise_name: 'Bench Press', set_number: 1, set_type: 'straight', actual_reps: 8, weight: 60, failed: false, is_amrap: false, updated_at: new Date().toISOString() };
  await insertWorkoutSetFromCloud(U, { ...cloud, amrap_reps: 1 });
  await insertWorkoutSetFromCloud(U, { ...cloud, id: 'c2', set_number: 2, amrap_reps: null });
  expect((await stored('w2')).map(isToFailure)).toEqual([true, false]);
});

test('the summary, history and share lines say it in words', async () => {
  await createWorkoutSet(base);
  await createWorkoutSet({ ...base, setNumber: 2, ...toFailureFields(true) });
  const [group] = groupSessionExercises(await stored(), null);
  expect(group.loggedSets.map(isToFailure)).toEqual([false, true]);
  expect(group.workingSetCount).toBe(2);
  expect(summariseExerciseSets(group.loggedSets, { units: 'kg' }).replace(/\s/g, ' ')).toBe('60 kg × 8 · 60 kg × 8 (to failure)');
});

describe('Edit workout', () => {
  test('opening and saving untouched keeps the mark; it can be put on, taken off, and goes with a change of type', async () => {
    await createWorkoutSet({ ...base, ...toFailureFields(true) });
    const rows = await stored();
    const draft = draftFromRows(rows);
    expect(draft.map(isToFailure)).toEqual([true]);
    expect(planSetChanges(rows, { sets: draft }).updates).toEqual([]);
    expect(planSetChanges(rows, { sets: [{ ...draft[0], ...toFailureFields(false) }] }).updates).toEqual([{ id: rows[0].id, fields: { amrapReps: null } }]);
    expect(planSetChanges(rows, { sets: [{ ...draft[0], setType: 'warmup' }] }).updates[0].fields).toMatchObject({ setType: 'warmup', amrapReps: null });
    const plain = rows.map((r) => ({ ...r, amrapReps: null }));
    expect(planSetChanges(plain, { sets: draft }).updates).toEqual([{ id: rows[0].id, fields: { amrapReps: 1 } }]);
  });
});

describe('imports', () => {
  const hevy = (over) => ({ title: 'Push', start_time: '5 Oct 2026, 18:00', end_time: '5 Oct 2026, 19:05', exercise_title: 'Zottman Thing (Machine)', set_index: '0', set_type: 'normal', weight_kg: '40', reps: '8', ...over });
  const strong = (over) => ({ Date: '2026-10-06 18:00:00', 'Workout Name': 'Pull', 'Exercise Name': 'Zottman Thing (Machine)', 'Set Order': '1', Weight: '40', Reps: '8', ...over });

  test('a Hevy failure set is a working set with the mark; its other types are read as before', () => {
    const { workouts } = parseHevy(['normal', 'failure', 'Failure', 'amrap', 'warmup', 'dropset'].map((t, i) => hevy({ set_type: t, set_index: String(i) })));
    expect(workouts[0].sets.map((s) => [s.setType, isToFailure(s)])).toEqual([
      ['straight', false], ['straight', true], ['straight', true], ['amrap', false], ['warmup', false], ['dropset', false],
    ]);
  });

  test('a Strong set tagged F is a working set with the mark, never AMRAP', () => {
    const { workouts } = parseStrong(['1', 'F', '2'].map((o) => strong({ 'Set Order': o })));
    expect(workouts[0].sets.map((s) => [s.setType, isToFailure(s)])).toEqual([['straight', false], ['straight', true], ['straight', false]]);
  });

  test.each([
    ['Hevy', () => parseHevy([hevy(), hevy({ set_type: 'failure', set_index: '1' })])],
    ['Strong', () => parseStrong([strong(), strong({ 'Set Order': 'F' })])],
  ])('%s: the mark reaches the stored rows', async (_n, parse) => {
    const parsed = parse();
    const analysis = await analyzeImport(U, parsed);
    const { workoutIds } = await runImport(U, parsed, analysis);
    const rows = await stored(workoutIds[0]);
    expect(rows.map((r) => [r.setNumber, r.setType, r.failed, isToFailure(r)])).toEqual([[1, 'straight', 0, false], [2, 'straight', 0, true]]);
  });
});
