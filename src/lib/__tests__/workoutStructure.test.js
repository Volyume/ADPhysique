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
 * update for every structural change, like any routine the lifter owns;
 * library, sample and other people's routines never.
 */
import {
  routineBaseline, finishedStructure, servedSetCounts, compareWorkoutStructure, updateAvailability,
  addedRepRange, buildRoutineUpdate, buildNewRoutine, describeStructureChanges, describeStructureChangeItems, excludeChanges,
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

describe('Add set and Remove set where the app served another count than the routine holds (24 Dec 2026)', () => {
  // The routine holds 3 bench sets. `served` is what the app put on screen before the lifter touched it.
  const benchSets = ({ served, delta, logged = 0 }) => {
    const baseline = routineBaseline(ROWS);
    const finished = finishedStructure({
      slots: SLOTS, baseline, workingLogged: { bench: logged }, adjustments: { bench: delta }, servedSets: served == null ? {} : { r1: served },
    });
    return { sets: finished[0].sets, changed: compareWorkoutStructure(baseline, finished).changed };
  };

  test.each([
    ['served 2, one added: back to the routine', { served: 2, delta: 1, logged: 3 }, 3],
    ['served 2, two added: one more than the routine', { served: 2, delta: 2, logged: 4 }, 4],
    ['served 1, one added: still short of the routine', { served: 1, delta: 1, logged: 2 }, 3],
    ['served 4, one removed: back to the routine', { served: 4, delta: -1, logged: 3 }, 3],
    ['served 4, two removed: one fewer than the routine', { served: 4, delta: -2, logged: 2 }, 2],
    ['served 5, one removed: still above the routine', { served: 5, delta: -1, logged: 3 }, 3],
    ['served 2, one removed: the lifter took one off', { served: 2, delta: -1, logged: 1 }, 2],
    ['served 4, one added: the lifter put one on', { served: 4, delta: 1, logged: 4 }, 4],
    ['served 3 (the routine), one added', { served: 3, delta: 1, logged: 4 }, 4],
    ['no served count given, one added', { delta: 1, logged: 4 }, 4],
    ['served 2, untouched', { served: 2, delta: 0, logged: 2 }, 3],
    ['served 4, untouched, all logged: the app added it', { served: 4, delta: 0, logged: 4 }, 3],
    ['served 4, untouched, logged past what was served', { served: 4, delta: 0, logged: 5 }, 5],
    ['served 5, one removed, the rest logged', { served: 5, delta: -1, logged: 4 }, 3],
  ])('%s', (_name, input, sets) => {
    expect(benchSets(input)).toEqual({ sets, changed: sets !== 3 });
  });

  test('servedSetCounts: the allocation, else the routine; a session adjustment; the lower of that and the readiness trim', () => {
    const s = (id, ex, sets, extra) => ({ exercise: { id: ex }, routineExercise: { id, recommendedSets: sets }, ...extra });
    const slots = [s('r1', 'bench', 3), s('r2', 'row', 3), s('r3', 'fly', 3)];
    expect(servedSetCounts({ slots })).toEqual({ r1: 3, r2: 3, r3: 3 });
    const sessionAdjustments = [{ exerciseId: 'row', setDelta: 1, adjustedSets: 4 }, { exerciseId: 'fly', setDelta: 1, adjustedSets: 4, reverted: true }];
    expect(servedSetCounts({ slots, allocation: { bench: 5 }, sessionAdjustments })).toEqual({ r1: 5, r2: 4, r3: 3 });
    expect(servedSetCounts({ slots, allocation: { bench: 5 }, sessionAdjustments, ease: (n) => n - 1 })).toEqual({ r1: 4, r2: 2, r3: 2 });
    // An exercise added in the workout has no planned count, so none is given.
    expect(servedSetCounts({ slots: [{ exercise: { id: 'curl' }, routineExercise: { id: 'new' } }], ease: (n) => n })).toEqual({});
  });

  test('servedSetCounts: a swap part-way was served its two slots together', () => {
    const closed = { exercise: { id: 'bench' }, routineExercise: { id: 'r1', recommendedSets: 1 }, _ownSets: true };
    const added = { exercise: { id: 'dbbench' }, routineExercise: { id: 'n1', recommendedSets: 1 }, _ownSets: true, _swappedFrom: 'r1' };
    const joined = { ...added, routineExercise: { ...added.routineExercise, id: 'r1' } };
    // Below par served 2: one bench, then swapped, one left; the set added back makes the routine's 3.
    const servedSets = servedSetCounts({ slots: [joined], liveSlots: [closed, added], ease: (n) => n - 1 });
    expect(servedSets).toEqual({ r1: 2 });
    const baseline = routineBaseline([ROWS[0]]);
    expect(finishedStructure({ slots: [joined], baseline, adjustments: { dbbench: 1 }, workingLogged: { dbbench: 2 }, servedSets })[0].sets).toBe(3);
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
  test('a programme routine is offered an update for every kind of change', () => {
    const prog = { userId: 'u1', programmeId: 'p1' };
    // swap
    expect(mk(prog, [slot('r1', 'dbbench'), SLOTS[1], SLOTS[2]]).canUpdate).toBe(true);
    // removal
    expect(mk(prog, SLOTS.slice(0, 2)).canUpdate).toBe(true);
    // addition
    expect(mk(prog, [...SLOTS, slot(null, 'curl')]).canUpdate).toBe(true);
    // reorder
    expect(mk(prog, [SLOTS[1], SLOTS[0], SLOTS[2]]).canUpdate).toBe(true);
    // set count
    const { baseline } = run();
    const cmp = compareWorkoutStructure(baseline, finishedStructure({ slots: SLOTS, baseline, adjustments: { bench: 1 } }));
    expect(cmp.kinds.setCount).toBe(true);
    expect(updateAvailability({ routine: prog, userId: 'u1', comparison: cmp, original: baseline }).canUpdate).toBe(true);
  });
  test('a programme routine that is not the lifter\'s, or is a library copy, is still never offered', () => {
    expect(mk({ userId: 'someone', programmeId: 'p1' }, SLOTS.slice(0, 2)).canUpdate).toBe(false);
    expect(mk({ userId: 'u1', programmeId: 'p1', isLibrary: 1 }, SLOTS.slice(0, 2)).canUpdate).toBe(false);
  });
  test('removing a superset member is not offered', () => {
    const rows = [row('r1', 'bench', { supersetGroupId: 'g' }), row('r2', 'row', { supersetGroupId: 'g' }), row('r3', 'fly')];
    expect(mk(own, [SLOTS[1], SLOTS[2]], rows).canUpdate).toBe(false);
    expect(mk({ ...own, programmeId: 'p1' }, [SLOTS[1], SLOTS[2]], rows).canUpdate).toBe(false);
  });
});

describe('describeStructureChanges: the changes in plain words', () => {
  const NAMES = { bench: 'Bench press', row: 'Barbell row', fly: 'Cable fly', dbbench: 'Dumbbell bench', curl: 'Curl' };
  const nameOf = (id) => NAMES[id];
  const words = (slots, adjustments = {}, workingLogged = {}) => {
    const { finished, cmp } = run({ slots, adjustments, workingLogged });
    return describeStructureChanges(cmp, { finished, nameOf });
  };
  test('added, removed, swapped, set count and order each read as one plain line', () => {
    expect(words([...SLOTS, slot(null, 'curl')], {}, { curl: 3 })).toEqual(['Added Curl']);
    expect(words(SLOTS.slice(0, 2))).toEqual(['Removed Cable fly']);
    expect(words([slot('r1', 'dbbench'), SLOTS[1], SLOTS[2]])).toEqual(['Swapped Bench press for Dumbbell bench']);
    expect(words(SLOTS, { bench: 1 })).toEqual(['Bench press: 3 sets to 4']);
    expect(words(SLOTS, { bench: -2 })).toEqual(['Bench press: 3 sets to 1']);
    expect(words([SLOTS[1], SLOTS[0], SLOTS[2]])).toEqual(['New exercise order']);
  });
  test('one set reads as singular, and no change reads as nothing', () => {
    const { baseline, finished } = run({ rows: [row('r1', 'bench', { recommendedSets: 1 })], slots: [SLOTS[0]], adjustments: { bench: 1 } });
    const cmp = compareWorkoutStructure(baseline, finished);
    expect(describeStructureChanges(cmp, { finished, nameOf })).toEqual(['Bench press: 1 set to 2']);
    expect(words(SLOTS)).toEqual([]);
  });
  test('uses no em dash', () => {
    expect(words([SLOTS[1], slot('r1', 'dbbench')]).join(' ')).not.toMatch(/\u2014/);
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

  test('a programme routine gets the same ops for add, remove, set count and reorder', () => {
    const baseline = routineBaseline(ROWS);
    const finished = finishedStructure({
      slots: [slot('r2', 'row'), slot('r1', 'bench'), slot(null, 'curl')],
      baseline, workingLogged: { curl: 4 }, adjustments: { bench: 1 },
    });
    const kinds = buildRoutineUpdate(baseline, finished).map((o) => o.op).sort();
    expect(kinds).toEqual(['add', 'order', 'remove', 'sets']);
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

describe('excludeChanges: a blocked change is left out of the update', () => {
  const baseline = routineBaseline(ROWS);
  const { comparison, finished } = (() => {
    const f = finishedStructure({ slots: [slot('r1', 'bench'), slot('r2', 'row'), slot(null, 'curl')], baseline, adjustments: { bench: 1 }, workingLogged: { curl: 3 } });
    return { finished: f, comparison: compareWorkoutStructure(baseline, f) };
  })();
  const byKind = (k) => comparison.changes.filter((c) => c.kind === k);

  test('describeStructureChangeItems pairs each line with its change and keeps the lines', () => {
    const items = describeStructureChangeItems(comparison, { finished, nameOf: (id) => id });
    expect(items.map((i) => i.line)).toEqual(describeStructureChanges(comparison, { finished, nameOf: (id) => id }));
    expect(items.map((i) => i.change.kind)).toEqual(comparison.changes.map((c) => c.kind));
  });
  test('a blocked removal keeps the row, a blocked set count keeps the old count, a blocked addition is dropped', () => {
    const kept = excludeChanges(baseline, finished, [...byKind('removed'), ...byKind('setCount'), ...byKind('added')]);
    expect(kept.map((f) => [f.rowId, f.exerciseId, f.sets])).toEqual([['r1', 'bench', 3], ['r2', 'row', 3], ['r3', 'fly', 3]]);
    expect(compareWorkoutStructure(baseline, kept).changed).toBe(false);
    expect(buildRoutineUpdate(baseline, kept)).toEqual([]);
  });
  test('only the blocked change goes; the others stay in the update', () => {
    const kept = excludeChanges(baseline, finished, byKind('removed'));
    const ops = buildRoutineUpdate(baseline, kept);
    expect(ops.some((o) => o.op === 'remove')).toBe(false);
    expect(ops.some((o) => o.op === 'sets' && o.rowId === 'r1' && o.sets === 4)).toBe(true);
    expect(ops.some((o) => o.op === 'add' && o.exerciseId === 'curl')).toBe(true);
  });
});

describe('an exercise added in the workout is saved as the logger showed it (25 Dec 2026)', () => {
  const added = (over = {}) => ({ exercise: { id: 'wide' }, routineExercise: null, _userAdded: true, ...over });
  const setsOf = (entry, input = {}) => finishedStructure({ slots: [entry], baseline: [], ...input })[0].sets;
  test('sets: what was logged, else the count it opened with, else the default', () => {
    const opened = added({ _lastSets: { exerciseId: 'wide', count: 1 } });
    expect(setsOf(opened, { workingLogged: { wide: 2 } })).toBe(2);
    expect(setsOf(opened)).toBe(1);
    expect(setsOf(opened, { adjustments: { wide: 1 } })).toBe(2);
    expect(setsOf(added())).toBe(3);
  });
  test('reps: one range for the logger and the saved routine', () => {
    const ex = { defaultRepMin: 6, defaultRepMax: 10 };
    expect(addedRepRange(ex)).toEqual({ repsMin: 6, repsMax: 10 });
    expect(addedRepRange(null)).toEqual({ repsMin: 6, repsMax: 12 });
    const add = buildRoutineUpdate([], [{ rowId: null, exerciseId: 'wide', sets: 1 }], { exerciseDefaults: { wide: ex } }).find((o) => o.op === 'add');
    expect(add).toMatchObject({ sets: 1, ...addedRepRange(ex) });
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toContain('repsMin: ownRange?.repsMin ?? routineExercise?.recommendedRepsMin,');
    expect(src).toContain('? addedRepRange(exercise) : null;');
  });
});
