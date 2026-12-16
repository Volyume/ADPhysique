/**
 * routineStructureSave.js + routineVersionSnapshot.js: updating a routine from
 * a finished workout (coached or not), keeping the previous version, and
 * restoring it.
 *
 * An in-memory routine stands in for the database functions. Pins: each change
 * type goes through the function the plan screen uses (and, on a programme
 * routine, the structure gate with the finish choice as consent); the previous
 * version is stored before the first write and replaced by a later update;
 * restore returns the exact previous structure and clears the snapshot; keep
 * clears it; the start line shows only until the routine is next started.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const mockStore = { rows: [], programmeId: null, log: [], nextId: 100 };
const sorted = () => [...mockStore.rows].sort((a, b) => a.orderInRoutine - b.orderInRoutine);

jest.mock('../database', () => ({
  getRoutineById: jest.fn(async (id) => ({ id, name: 'Push', programmeId: mockStore.programmeId })),
  getRoutineExercisesWithDetails: jest.fn(async () => sorted().map((re) => ({ routineExercise: { ...re }, exercise: { id: re.exerciseId } }))),
  getAllExercises: jest.fn(async () => ['bench', 'row', 'fly', 'dbrow', 'curl'].map((id) => ({ id, name: id, defaultRepMin: 8, defaultRepMax: 12 }))),
  addExerciseToRoutine: jest.fn(async (routineId, exerciseId, order, min = 6, max = 12, notes = null, sets = 3, startingWeight = null, restSeconds = null, supersetGroupId = null, _s, _r, groupKind = null, roundRestSeconds = null) => {
    mockStore.log.push('add');
    const id = `n${mockStore.nextId++}`;
    mockStore.rows.push({ id, routineId, exerciseId, orderInRoutine: order, recommendedSets: sets, recommendedRepsMin: min, recommendedRepsMax: max, notes, startingWeight, restSeconds, supersetGroupId, groupKind, roundRestSeconds });
    return { id };
  }),
  removeExerciseFromRoutine: jest.fn(async (id) => { mockStore.log.push('remove'); mockStore.rows = mockStore.rows.filter((r) => r.id !== id); }),
  updateRoutineExercise: jest.fn(async (id, data) => { mockStore.log.push('update'); Object.assign(mockStore.rows.find((r) => r.id === id), data); }),
  updateRoutineExerciseOrder: jest.fn(async (id, o) => { mockStore.log.push('order'); mockStore.rows.find((r) => r.id === id).orderInRoutine = o; }),
  updateRoutineExerciseExercise: jest.fn(async (id, ex) => { mockStore.log.push('swapRow'); const r = mockStore.rows.find((x) => x.id === id); r.exerciseId = ex; r.startingWeight = null; }),
  recordTypedSetCount: jest.fn(async () => true),
  createRoutine: jest.fn(), runInTransaction: jest.fn(), db: jest.fn(), uid: jest.fn(),
}));
jest.mock('../exercise/swapApply', () => ({
  applyExerciseSwap: jest.fn(async ({ routineExerciseId, toExercise }) => {
    mockStore.log.push('applySwap');
    const r = mockStore.rows.find((x) => x.id === routineExerciseId);
    r.exerciseId = toExercise.id; r.startingWeight = null;
  }),
}));
jest.mock('../structurePlanChange', () => ({
  confirmStructureChange: jest.fn(async () => ({ proceed: true, structure: { verdict: 'confirm' } })),
  saveStructureAdd: jest.fn(async () => ({})),
  saveStructureRemove: jest.fn(async () => ({})),
  keepTypedStructureCount: jest.fn(async () => ({})),
}));
jest.mock('../structure/patterns', () => ({ structureExerciseFromRow: (e) => (e ? { exerciseId: e.id, name: e.name, pattern: 'p' } : null) }));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const db = require('../database');
const plan = require('../structurePlanChange');
const { applyExerciseSwap } = require('../exercise/swapApply');
const { updateRoutineStructure, restorePreviousVersion } = require('../routineStructureSave');
const { routineBaseline, finishedStructure } = require('../workoutStructure');
const snap = require('../routineVersionSnapshot');

const mkRow = (id, exerciseId, order, extra = {}) => ({
  id, routineId: 'rt', exerciseId, orderInRoutine: order, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12,
  notes: 'tempo', startingWeight: 60, restSeconds: 120, supersetGroupId: null, groupKind: null, roundRestSeconds: null, ...extra,
});
const slot = (rowId, exerciseId) => ({ exercise: { id: exerciseId, name: exerciseId }, routineExercise: rowId ? { id: rowId } : null });
const structure = () => sorted().map((r) => ({ ...r }));
const EX = Object.fromEntries(['bench', 'row', 'fly', 'dbrow', 'curl'].map((id) => [id, { id, name: id, defaultRepMin: 8, defaultRepMax: 12 }]));

async function finishWith(slots, { adjustments = {}, workingLogged = {}, programmeId = null, workoutId = 'w1' } = {}) {
  mockStore.programmeId = programmeId;
  const original = routineBaseline(await db.getRoutineExercisesWithDetails('rt'));
  const finished = finishedStructure({ slots, baseline: original, adjustments, workingLogged });
  return updateRoutineStructure({ userId: 'u1', routineId: 'rt', original, finished, exercises: EX, workoutId, changes: ['x'] });
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockStore.rows = [mkRow('r1', 'bench', 0), mkRow('r2', 'row', 1, { supersetGroupId: 'g', groupKind: null }), mkRow('r3', 'fly', 2)];
  mockStore.log = [];
  mockStore.programmeId = null;
});

describe('update on a programme routine goes through the plan screen functions', () => {
  const P = { programmeId: 'p1' };
  test('an added exercise: gate with consent, add row, structure add, typed count for a non-default set count', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row'), slot('r3', 'fly'), slot(null, 'curl')], { ...P, workingLogged: { curl: 4 } });
    expect(plan.confirmStructureChange).toHaveBeenCalledWith('p1', expect.objectContaining({ kind: 'addExercise', routineId: 'rt' }), { consented: true });
    expect(plan.saveStructureAdd).toHaveBeenCalledWith('p1', expect.objectContaining({ routineId: 'rt', sets: 3, routineExerciseId: expect.any(String) }));
    expect(plan.confirmStructureChange).toHaveBeenCalledWith('p1', expect.objectContaining({ kind: 'setSets', count: 4 }), { consented: true });
    expect(db.recordTypedSetCount).toHaveBeenCalledWith('p1', expect.any(String), 4);
    expect(plan.keepTypedStructureCount).toHaveBeenCalled();
    expect(structure().map((r) => r.exerciseId)).toEqual(['bench', 'row', 'fly', 'curl']);
  });
  test('a removed exercise: gate, remove row, structure remove', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row')], P);
    expect(plan.confirmStructureChange).toHaveBeenCalledWith('p1', { kind: 'removeExercise', ref: { routineExerciseId: 'r3' } }, { consented: true });
    expect(plan.saveStructureRemove).toHaveBeenCalledWith('p1', 'r3');
    expect(structure().map((r) => r.id)).toEqual(['r1', 'r2']);
  });
  test('a set count: gate, row update with the count only, recorded as typed', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row'), slot('r3', 'fly')], { ...P, adjustments: { bench: 1 } });
    expect(db.updateRoutineExercise).toHaveBeenCalledWith('r1', { recommendedSets: 4 });
    expect(db.recordTypedSetCount).toHaveBeenCalledWith('p1', 'r1', 4);
    expect(structure()[0]).toMatchObject({ startingWeight: 60, notes: 'tempo', recommendedRepsMin: 8 });
  });
  test('a swap goes through applyExerciseSwap with programme scope', async () => {
    await finishWith([slot('r1', 'dbrow'), slot('r2', 'row'), slot('r3', 'fly')], P);
    expect(applyExerciseSwap).toHaveBeenCalledWith(expect.objectContaining({ scope: 'programme', routineExerciseId: 'r1' }));
  });
  test('a reorder goes through updateRoutineExerciseOrder', async () => {
    await finishWith([slot('r3', 'fly'), slot('r1', 'bench'), slot('r2', 'row')], P);
    expect(structure().map((r) => r.id)).toEqual(['r3', 'r1', 'r2']);
    expect(db.updateRoutineExerciseOrder).toHaveBeenCalled();
  });
  test('a routine with no programme never touches the plan gate for facts', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row')]);
    expect(plan.confirmStructureChange.mock.calls.every(([id]) => id === null)).toBe(true);
  });
});

describe('the previous version', () => {
  test('is stored before the first write, with the date, workout and changes', async () => {
    const before = structure();
    let firstWriteSawSnapshot = null;
    db.removeExerciseFromRoutine.mockImplementationOnce(async (id) => {
      firstWriteSawSnapshot = await snap.loadSnapshot('u1', 'rt');
      mockStore.rows = mockStore.rows.filter((r) => r.id !== id);
    });
    await finishWith([slot('r1', 'bench'), slot('r2', 'row')]);
    expect(firstWriteSawSnapshot).toMatchObject({ routineId: 'rt', workoutId: 'w1', changes: ['x'], startedSince: false });
    expect(firstWriteSawSnapshot.rows).toEqual(before);
    expect(typeof firstWriteSawSnapshot.savedAt).toBe('number');
  });
  test('a later update replaces it: one snapshot per routine', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row')]);
    const afterFirst = structure();
    await finishWith([slot('r1', 'bench')], { workoutId: 'w2' });
    const s = await snap.loadSnapshot('u1', 'rt');
    expect(s.workoutId).toBe('w2');
    expect(s.rows).toEqual(afterFirst);
    expect((await AsyncStorage.getAllKeys()).filter((k) => k.includes('prev_version'))).toHaveLength(1);
  });
  test.each([
    ['add, remove, swap, sets and order together', [slot('r3', 'fly'), slot('r1', 'dbrow'), slot(null, 'curl')], { adjustments: { dbrow: 1 }, workingLogged: { curl: 4 } }],
    ['a removal alone', [slot('r1', 'bench'), slot('r2', 'row')], {}],
    ['a reorder alone', [slot('r3', 'fly'), slot('r1', 'bench'), slot('r2', 'row')], {}],
  ])('restore returns the exact previous structure and clears the snapshot (%s)', async (_n, slots, opts) => {
    const before = structure().map(({ id, ...rest }) => rest);
    await finishWith(slots, { ...opts, programmeId: 'p1' });
    expect(structure().map(({ id, ...rest }) => rest)).not.toEqual(before);
    const res = await restorePreviousVersion({ userId: 'u1', routineId: 'rt' });
    expect(res.restored).toBe(true);
    expect(structure().map(({ id, ...rest }) => rest)).toEqual(before);
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
  });
  test('restore swaps back with the plan row swap, so no preference is logged', async () => {
    await finishWith([slot('r1', 'dbrow'), slot('r2', 'row'), slot('r3', 'fly')], { programmeId: 'p1' });
    applyExerciseSwap.mockClear();
    await restorePreviousVersion({ userId: 'u1', routineId: 'rt' });
    expect(applyExerciseSwap).not.toHaveBeenCalled();
    expect(db.updateRoutineExerciseExercise).toHaveBeenCalledWith('r1', 'bench');
    expect(structure()[0].startingWeight).toBe(60);
  });
  test('restore with no snapshot changes nothing', async () => {
    const before = structure();
    expect((await restorePreviousVersion({ userId: 'u1', routineId: 'rt' })).restored).toBe(false);
    expect(structure()).toEqual(before);
  });
  test('keeping the version clears the snapshot and leaves the routine alone', async () => {
    await finishWith([slot('r1', 'bench'), slot('r2', 'row')]);
    const after = structure();
    await snap.clearSnapshot('u1', 'rt');
    expect(await snap.loadSnapshot('u1', 'rt')).toBeNull();
    expect(structure()).toEqual(after);
  });
});

describe('where the notice shows', () => {
  const s = (extra = {}) => ({ ...snap.buildSnapshot({ routineId: 'rt', rows: [], savedAt: Date.UTC(2026, 11, 16, 12) }), ...extra });
  test('no snapshot: nowhere', () => {
    expect(snap.noticeState(null)).toEqual({ plan: false, startLine: false });
  });
  test('a fresh snapshot: in the plan and on the start line', () => {
    expect(snap.noticeState(s())).toEqual({ plan: true, startLine: true });
  });
  test('once the routine has been started since, the start line goes and the plan notice stays', async () => {
    await snap.saveSnapshot('u1', s());
    await snap.markSnapshotStarted('u1', 'rt');
    expect(snap.noticeState(await snap.loadSnapshot('u1', 'rt'))).toEqual({ plan: true, startLine: false });
  });
  test('marking started with no snapshot writes nothing', async () => {
    await snap.markSnapshotStarted('u1', 'rt');
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
  test('the date reads as day and month', () => {
    expect(snap.updatedOnLabel(s())).toBe('16 Dec');
  });
});
