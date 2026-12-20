/**
 * seedRoutines.trimRefresh.test.js - lane E4-5 (2026-12-20).
 *
 * The library plans were trimmed to the engine's per-session cap. Existing
 * installs hold the old shape in their is_library rows, so a one-time refresh
 * brings those LIBRARY rows to the template. Runs against the REAL database
 * module on in-memory SQLite, as the repair pass is tested.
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
const mockStore = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k) => (k in mockStore ? mockStore[k] : null)),
  setItem: jest.fn(async (k, v) => { mockStore[k] = v; }),
  removeItem: jest.fn(async (k) => { delete mockStore[k]; }),
}));

const fs = require('fs');
const path = require('path');
const {
  db, createProgramme, createRoutine, addExerciseToRoutine, getRoutineExercisesWithDetails, insertExerciseWithId,
  getRoutinesForPlan, copyPlanFromLibrary,
} = require('../database');
const {
  refreshLibraryPlansToTemplate, runLibraryTrimRefresh, LIBRARY_PLANS, LIBRARY_TRIM_REFRESH_PLANS,
} = require('../seedRoutines');
const { PROTECTED_PROGRAMME_IDS } = require('../structure/release');

const NAME = 'Test Plan A';
const OTHER = 'Test Plan B';
const def = (name, sets) => ({ name, sets, repsMin: 8, repsMax: 12, rest: 60, notes: name });
const TEMPLATE = (name) => ({
  name, description: 'x', tags: 'test', difficulty: 0,
  workouts: [{ name: 'Day A', exercises: [def('Ex One', 5), def('Ex Two', 2), def('Ex Four', 3)] }],
});
const byName = {};

async function seedOld(planName, userId = 'library', isLibrary = 1) {
  const prog = await createProgramme(userId, planName, 'x', isLibrary, 'test', null, 0);
  const routine = await createRoutine(userId, 'Day A', null, null, isLibrary, null, prog.id, true);
  // Old shape: Ex One 8 sets, Ex Two 4 sets, Ex Three 3 sets (gone from the template), no Ex Four.
  await addExerciseToRoutine(routine.id, 'ex1', 0, 8, 12, 'n', 8, null, 60, null, true);
  await addExerciseToRoutine(routine.id, 'ex2', 1, 8, 12, 'n', 4, null, 60, null, true);
  await addExerciseToRoutine(routine.id, 'ex3', 2, 8, 12, 'n', 3, null, 60, null, true);
  return { prog, routine };
}
const shape = async (routineId) => (await getRoutineExercisesWithDetails(routineId))
  .map((r) => r.routineExercise).sort((a, b) => a.orderInRoutine - b.orderInRoutine)
  .map((r) => [r.exerciseId, r.recommendedSets, r.orderInRoutine]);
const dump = async (routineId) => JSON.stringify((await getRoutineExercisesWithDetails(routineId)).map((r) => r.routineExercise));

beforeAll(async () => {
  await db();
  for (const [id, n] of [['ex1', 'Ex One'], ['ex2', 'Ex Two'], ['ex3', 'Ex Three'], ['ex4', 'Ex Four']]) {
    await insertExerciseWithId(id, { name: n, primaryMuscle: 'chest', equipment: 'barbell' });
    byName[n] = { id, name: n };
  }
});

test('an old-shape library plan is brought to the template, a user copy and the protected programme are not touched, a second run changes nothing', async () => {
  const lib = await seedOld(NAME);
  const copy = await copyPlanFromLibrary(lib.prog.id, 'user-1'); // deep copy made BEFORE the refresh
  const copyRoutines = await getRoutinesForPlan(copy.id);
  const copyBefore = await dump(copyRoutines[0].id);
  const protectedId = PROTECTED_PROGRAMME_IDS[0];
  const d = await db();
  await d.runAsync('INSERT INTO programmes (id, user_id, name, is_library, created_at, updated_at) VALUES (?, ?, ?, 1, 1, 1)', [protectedId, 'library', NAME, ]);
  await d.runAsync('INSERT INTO routines (id, user_id, name, is_library, programme_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, 1, 1)', ['prot-routine', 'library', 'Day A', protectedId]);
  await addExerciseToRoutine('prot-routine', 'ex1', 0, 8, 12, 'n', 8, null, 60, null, true);
  const protBefore = await dump('prot-routine');

  const existing = [{ id: lib.prog.id, name: NAME, isLibrary: 1 }, { id: protectedId, name: NAME, isLibrary: 1 }, { id: copy.id, name: NAME, isLibrary: 0 }];
  const res = await refreshLibraryPlansToTemplate([TEMPLATE(NAME)], existing, byName, [NAME]);
  expect(res).toEqual({ refreshed: 1, absent: 0, failed: 0 });

  // Library routine now equals the template (Ex Three tombstoned, Ex Four added, sets and order as template).
  expect(await shape(lib.routine.id)).toEqual([['ex1', 5, 0], ['ex2', 2, 1], ['ex4', 3, 2]]);
  expect(await dump(copyRoutines[0].id)).toBe(copyBefore);
  expect(await dump('prot-routine')).toBe(protBefore);

  const once = await dump(lib.routine.id);
  const again = await refreshLibraryPlansToTemplate([TEMPLATE(NAME)], existing, byName, [NAME]);
  expect(again).toEqual({ refreshed: 1, absent: 0, failed: 0 });
  expect(await dump(lib.routine.id)).toBe(once);
});

test('a plan not on the list is never touched, a listed plan absent from the device counts as absent', async () => {
  const lib = await seedOld(OTHER);
  const before = await dump(lib.routine.id);
  const res = await refreshLibraryPlansToTemplate([TEMPLATE(OTHER), TEMPLATE('Not here')], [{ id: lib.prog.id, name: OTHER, isLibrary: 1 }], byName, ['Not here']);
  expect(res).toEqual({ refreshed: 0, absent: 1, failed: 0 });
  expect(await dump(lib.routine.id)).toBe(before);
});

test('a failure on one plan is logged, the other plan is still refreshed, and the marker stays unset', async () => {
  const good = await seedOld('Good Plan');
  const bad = await seedOld('Bad Plan');
  const badTemplate = { ...TEMPLATE('Bad Plan'), workouts: [{ name: 'Day A', exercises: [def('Ex One', 5), def('Missing Lift', 3)] }] };
  const existing = [{ id: good.prog.id, name: 'Good Plan', isLibrary: 1 }, { id: bad.prog.id, name: 'Bad Plan', isLibrary: 1 }];
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  delete mockStore['@volyume_library_trim_refresh_e4_v1'];
  await runLibraryTrimRefresh(existing, byName, [TEMPLATE('Good Plan'), badTemplate], ['Good Plan', 'Bad Plan']);
  expect(await shape(good.routine.id)).toEqual([['ex1', 5, 0], ['ex2', 2, 1], ['ex4', 3, 2]]);
  expect(mockStore['@volyume_library_trim_refresh_e4_v1']).toBeUndefined();
  // Retry with the lift resolvable: every listed plan refreshed, marker set, and a later run is skipped.
  byName['Missing Lift'] = byName['Ex Four'];
  await runLibraryTrimRefresh(existing, byName, [TEMPLATE('Good Plan'), badTemplate], ['Good Plan', 'Bad Plan']);
  expect(mockStore['@volyume_library_trim_refresh_e4_v1']).toBe('1');
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('@volyume_library_trim_refresh_e4_v1', '1');
});

test('the refresh list is exactly the plans whose template the trim changed (pre-lane snapshot)', () => {
  const before = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'seedRoutines.preTrim.fixture.json'), 'utf8'));
  const changed = [];
  for (const p of LIBRARY_PLANS) {
    const old = before[p.name];
    if (!old) continue;
    const now = p.workouts.map((w) => ({ name: w.name, exercises: w.exercises.map((x) => [x.name, x.sets]) }));
    if (JSON.stringify(now) !== JSON.stringify(old)) changed.push(p.name);
  }
  expect([...LIBRARY_TRIM_REFRESH_PLANS].sort()).toEqual(changed.sort());
  for (const n of LIBRARY_TRIM_REFRESH_PLANS) expect(LIBRARY_PLANS.some((p) => p.name === n)).toBe(true);
});

test('no listed template repeats an exercise inside one workout (the refresh matches by exercise)', () => {
  for (const p of LIBRARY_PLANS.filter((q) => LIBRARY_TRIM_REFRESH_PLANS.includes(q.name))) {
    for (const w of p.workouts) {
      const names = w.exercises.map((x) => x.name);
      expect(new Set(names).size).toBe(names.length);
    }
  }
});

test('a moved exercise is added to the receiver library routine once, and repair after the refresh adds nothing', async () => {
  const { repairLibraryPlans } = require('../seedRoutines');
  const prog = await createProgramme('library', 'Move Plan', 'x', 1, 'test', null, 0);
  const a = await createRoutine('library', 'Day A', null, null, 1, null, prog.id, true);
  const b = await createRoutine('library', 'Day B', null, null, 1, null, prog.id, true);
  await addExerciseToRoutine(a.id, 'ex1', 0, 8, 12, 'n', 5, null, 60, null, true);
  await addExerciseToRoutine(a.id, 'ex4', 1, 8, 12, 'n', 4, null, 60, null, true); // old shape: still in Day A
  await addExerciseToRoutine(b.id, 'ex2', 0, 8, 12, 'n', 3, null, 60, null, true);
  const tpl = { name: 'Move Plan', description: 'x', tags: 'test', difficulty: 0, workouts: [
    { name: 'Day A', exercises: [def('Ex One', 5)] },
    { name: 'Day B', exercises: [def('Ex Two', 3), def('Ex Four', 3)] },
  ] };
  const existing = [{ id: prog.id, name: 'Move Plan', isLibrary: 1 }];
  expect(await refreshLibraryPlansToTemplate([tpl], existing, byName, ['Move Plan'])).toEqual({ refreshed: 1, absent: 0, failed: 0 });
  expect(await shape(a.id)).toEqual([['ex1', 5, 0]]);
  expect(await shape(b.id)).toEqual([['ex2', 3, 0], ['ex4', 3, 1]]);
  expect(await repairLibraryPlans([tpl], existing, byName)).toEqual({ added: 0, stillMissing: 0 });
  await refreshLibraryPlansToTemplate([tpl], existing, byName, ['Move Plan']);
  expect(await shape(b.id)).toEqual([['ex2', 3, 0], ['ex4', 3, 1]]);
});
