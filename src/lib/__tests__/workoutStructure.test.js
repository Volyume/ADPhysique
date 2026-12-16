/**
 * workoutStructure.test.js - brief section 6: the finish-time structure prompt.
 *
 * Pins: a finished workout is compared with its routine on STRUCTURE only
 * (exercises added, removed, swapped, reordered; working-set counts; warm-up
 * and classification layout where the routine stores one). Different weights or
 * reps, logging fewer sets than planned, and constraint-served rows never count.
 * Routine writes carry structure only: a row's rep range, notes, rest and
 * starting weight survive, nothing achieved is written, and a new routine is
 * independent of the original. A coached (programme) routine is offered an
 * update only for swaps; library and sample routines never.
 */
import {
  routineBaseline, finishedStructure, compareWorkoutStructure, updateAvailability,
  buildRoutineUpdate, buildNewRoutine,
} from '../workoutStructure';

const row = (id, exerciseId, extra = {}) => ({
  routineExercise: {
    id, exerciseId, recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12,
    notes: 'tempo', startingWeight: 60, restSeconds: 120, supersetGroupId: null, ...extra,
  },
  exercise: { id: exerciseId },
});
const ROWS = [row('r1', 'bench'), row('r2', 'row'), row('r3', 'fly')];
const slot = (rowId, exerciseId, extra = {}) => ({ exercise: { id: exerciseId }, routineExercise: rowId ? { id: rowId } : null, ...extra });
const SLOTS = [slot('r1', 'bench'), slot('r2', 'row'), slot('r3', 'fly')];

function run({ slots = SLOTS, rows = ROWS, workingLogged = {}, adjustments = {}, layout = null, ignoreRowIds = [] } = {}) {
  const baseline = routineBaseline(rows, { ignoreRowIds });
  const finished = finishedStructure({ slots, baseline, workingLogged, adjustments, layout, ignoreRowIds });
  return { baseline, finished, cmp: compareWorkoutStructure(baseline, finished) };
}

describe('compareWorkoutStructure', () => {
  test('the same workout, whatever weights and reps were lifted, is no change', () => {
    const { cmp } = run({ workingLogged: { bench: 3, row: 3, fly: 3 } });
    expect(cmp.changed).toBe(false);
  });

  test('logging fewer sets than planned is not a change', () => {
    expect(run({ workingLogged: { bench: 1, row: 0, fly: 2 } }).cmp.changed).toBe(false);
  });

  test('an exercise added', () => {
    const { cmp } = run({ slots: [...SLOTS, slot(null, 'curl')], workingLogged: { curl: 2 } });
    expect(cmp.kinds.added).toBe(true);
    expect(cmp.changes.find((c) => c.kind === 'added')).toMatchObject({ exerciseId: 'curl', sets: 2 });
  });

  test('an exercise removed', () => {
    const { cmp } = run({ slots: SLOTS.slice(0, 2) });
    expect(cmp.kinds.removed).toBe(true);
    expect(cmp.kinds.added).toBe(false);
  });

  test('an exercise swapped keeps its slot', () => {
    const { cmp } = run({ slots: [slot('r1', 'dbbench'), SLOTS[1], SLOTS[2]] });
    expect(cmp.kinds.swapped).toBe(true);
    expect(cmp.changes.find((c) => c.kind === 'swapped')).toMatchObject({ fromExerciseId: 'bench', toExerciseId: 'dbbench' });
  });

  test('exercises reordered', () => {
    const { cmp } = run({ slots: [SLOTS[1], SLOTS[0], SLOTS[2]] });
    expect(cmp.kinds.reordered).toBe(true);
    expect(cmp.kinds.added || cmp.kinds.removed).toBe(false);
  });

  test('set count: Add set and Remove set count, and so do working sets logged past the plan', () => {
    expect(run({ adjustments: { bench: 1 } }).cmp.kinds.setCount).toBe(true);
    expect(run({ adjustments: { row: -1 } }).cmp.kinds.setCount).toBe(true);
    const past = run({ workingLogged: { fly: 5 } });
    expect(past.cmp.kinds.setCount).toBe(true);
    expect(past.finished.find((f) => f.exerciseId === 'fly').sets).toBe(5);
  });

  test('warm-up structure and classifications are compared only where the routine stores them', () => {
    const layout = { bench: { warmupSets: 2, setTypes: ['warmup', 'warmup', 'straight'] } };
    expect(run({ layout }).cmp.changed).toBe(false); // the routine has no baseline for them
    const original = [{ rowId: 'r1', exerciseId: 'bench', sets: 3, warmupSets: 0, setTypes: ['straight'] }];
    const finished = [{ rowId: 'r1', exerciseId: 'bench', sets: 3, warmupSets: 2, setTypes: ['warmup', 'straight'] }];
    const cmp = compareWorkoutStructure(original, finished);
    expect(cmp.kinds.warmups).toBe(true);
    expect(cmp.kinds.classifications).toBe(true);
  });

  test('rows served around a limitation are not the lifter\'s change', () => {
    const served = [slot('r1', 'sub', { _capabilityTemp: { fromId: 'bench' } }), SLOTS[1], SLOTS[2]];
    expect(run({ slots: served }).cmp.changed).toBe(false);
    // r2 was omitted by serve: ignored on both sides.
    expect(run({ slots: [SLOTS[0], SLOTS[2]], ignoreRowIds: ['r2'] }).cmp.changed).toBe(false);
  });
});

describe('updateAvailability', () => {
  const mk = (routine, slots, rows = ROWS) => {
    const { baseline, cmp } = run({ slots, rows });
    return updateAvailability({ routine, userId: 'u1', comparison: cmp, original: baseline });
  };
  const own = { userId: 'u1', programmeId: null };

  test('a blank workout has nothing to update', () => {
    expect(updateAvailability({ routine: null, userId: 'u1', comparison: { kinds: {}, changes: [] } }).canUpdate).toBe(false);
  });
  test('the lifter\'s own routine can be updated', () => {
    expect(mk(own, SLOTS.slice(0, 2)).canUpdate).toBe(true);
  });
  test('library, sample and other people\'s routines never', () => {
    expect(mk({ ...own, isLibrary: 1 }, SLOTS.slice(0, 2)).canUpdate).toBe(false);
    expect(mk({ ...own, isSample: 1 }, SLOTS.slice(0, 2)).canUpdate).toBe(false);
    expect(mk({ userId: 'someone', programmeId: null }, SLOTS.slice(0, 2)).canUpdate).toBe(false);
  });
  test('a programme routine is offered an update for swaps only', () => {
    const prog = { userId: 'u1', programmeId: 'p1' };
    expect(mk(prog, [slot('r1', 'dbbench'), SLOTS[1], SLOTS[2]]).canUpdate).toBe(true);
    expect(mk(prog, SLOTS.slice(0, 2)).canUpdate).toBe(false);
    expect(mk(prog, [...SLOTS, slot(null, 'curl')]).canUpdate).toBe(false);
    expect(mk(prog, [SLOTS[1], SLOTS[0], SLOTS[2]]).canUpdate).toBe(false);
  });
  test('removing a superset member is not offered', () => {
    const rows = [row('r1', 'bench', { supersetGroupId: 'g' }), row('r2', 'row', { supersetGroupId: 'g' }), row('r3', 'fly')];
    expect(mk(own, [SLOTS[1], SLOTS[2]], rows).canUpdate).toBe(false);
  });
});

describe('buildRoutineUpdate: structure only', () => {
  test('writes the swap, the set count, the removal, the add and the order, and nothing else', () => {
    const baseline = routineBaseline(ROWS);
    const finished = finishedStructure({
      slots: [slot('r2', 'row'), slot('r1', 'dbbench'), slot(null, 'curl')],
      baseline, workingLogged: { curl: 4 }, adjustments: { dbbench: 1 },
    });
    const ops = buildRoutineUpdate(baseline, finished, { exerciseDefaults: { curl: { defaultRepMin: 10, defaultRepMax: 15 } } });
    expect(ops.filter((o) => o.op === 'remove')).toEqual([{ op: 'remove', rowId: 'r3' }]);
    expect(ops.find((o) => o.op === 'swap')).toMatchObject({ rowId: 'r1', toExerciseId: 'dbbench' });
    expect(ops.find((o) => o.op === 'sets')).toEqual({ op: 'sets', rowId: 'r1', sets: 4 });
    expect(ops.find((o) => o.op === 'add')).toMatchObject({ exerciseId: 'curl', sets: 4, repsMin: 10, repsMax: 15 });
    expect(ops.find((o) => o.op === 'order').sequence.map((s) => s.rowId ?? 'new')).toEqual(['r2', 'r1', 'new']);
  });

  test('the prescription is preserved: 9 reps against 8 to 12 writes no rep, weight, note or rest', () => {
    const baseline = routineBaseline(ROWS);
    const finished = finishedStructure({ slots: SLOTS.slice(0, 2), baseline, workingLogged: { bench: 3 } });
    const ops = buildRoutineUpdate(baseline, finished);
    expect(ops).toEqual([{ op: 'remove', rowId: 'r3' }, { op: 'order', sequence: [{ rowId: 'r1' }, { rowId: 'r2' }] }]);
    expect(JSON.stringify(ops)).not.toMatch(/reps|weight|rest|notes/i);
  });

  test('no change writes nothing', () => {
    const baseline = routineBaseline(ROWS);
    expect(buildRoutineUpdate(baseline, finishedStructure({ slots: SLOTS, baseline }))).toEqual([]);
  });
});

describe('buildNewRoutine: independent and prescription-preserving', () => {
  test('keeps each kept row\'s prescription and takes the finished set count', () => {
    const baseline = routineBaseline(ROWS);
    const finished = finishedStructure({ slots: [SLOTS[0], slot('r2', 'dbrow'), slot(null, 'curl')], baseline, workingLogged: { curl: 2 }, adjustments: { bench: 1 } });
    const made = buildNewRoutine(ROWS, finished, { name: '  Push B  ', exerciseDefaults: { curl: { defaultRepMin: 10, defaultRepMax: 15 } } });
    expect(made.name).toBe('Push B');
    expect(made.entries[0]).toMatchObject({ exerciseId: 'bench', sets: 4, repsMin: 8, repsMax: 12, notes: 'tempo', startingWeight: 60, restSeconds: 120 });
    // swapped: the slot's rep range stays, the old exercise's load does not
    expect(made.entries[1]).toMatchObject({ exerciseId: 'dbrow', repsMin: 8, repsMax: 12, startingWeight: null });
    expect(made.entries[2]).toMatchObject({ exerciseId: 'curl', sets: 2, repsMin: 10, repsMax: 15, startingWeight: null });
  });

  test('is not linked to the original: no source routine, no programme, fresh group ids', () => {
    const rows = [row('r1', 'bench', { supersetGroupId: 'g' }), row('r2', 'row', { supersetGroupId: 'g' })];
    const baseline = routineBaseline(rows);
    const finished = finishedStructure({ slots: [slot('r1', 'bench'), slot('r2', 'row')], baseline });
    let n = 0;
    const made = buildNewRoutine(rows, finished, { name: 'x', newGroupId: () => `new-${++n}` });
    expect(made.entries.map((e) => e.supersetGroupId)).toEqual(['new-1', 'new-1']);
    expect(made).not.toHaveProperty('sourceRoutineId');
    expect(made).not.toHaveProperty('programmeId');
  });

  test('a blank workout becomes a routine from the exercises done', () => {
    const finished = finishedStructure({ slots: [slot(null, 'squat'), slot(null, 'rdl')], workingLogged: { squat: 5, rdl: 3 } });
    const made = buildNewRoutine([], finished, { name: 'Legs' });
    expect(made.entries.map((e) => [e.exerciseId, e.sets])).toEqual([['squat', 5], ['rdl', 3]]);
  });
});
