/**
 * Owner, at the gym on 4.7.1 (24 Dec 2026): "When you 'swap' an exercise it leaves the existing exercise in and adds the
 * new one on the end". A swap never appends: with nothing logged the slot takes the new exercise; with sets logged the
 * old exercise closes at them and the new one follows it with the sets still to do.
 */
import { swapInList, joinSwappedSlots } from '../loggerSlots';
import { swapExerciseInSlot, missedExercises, classifyFinish } from '../workoutHelpers';
import { finishedStructure, compareWorkoutStructure } from '../workoutStructure';

const set = (id) => ({ id, weight: 60, actualReps: 8, setType: 'straight' });
const slot = (id, sets = [], over = {}) => ({
  exercise: { id, name: id }, routineExercise: { id: `row-${id}`, recommendedSets: 4, recommendedRepsMin: 8 }, sets, ...over,
});
const swap = (list, index, workingLogged, over = {}) => swapInList(list, index, {
  exercise: { id: 'new', name: 'new' },
  routineExercise: { ...list[index].routineExercise, exerciseId: 'new' },
  loggedSets: list[index].sets, workingLogged, plannedSets: 4, newSlotId: 'row-new', swapInSlot: swapExerciseInSlot, ...over,
});
const ids = (list) => list.map((e) => e.exercise.id);

test.each([0, 2, 3])('mid-workout, nothing logged on slot %i: replaced in place, same row and planned sets', (i) => {
  const list = [slot('a', i === 0 ? [] : [set('1')]), slot('b', [set('2')]), slot('c'), slot('d')];
  const out = swap(list, i, 0);
  const want = ['a', 'b', 'c', 'd'];
  want[i] = 'new';
  expect(ids(out.list)).toEqual(want);
  expect(out.index).toBe(i);
  expect(out.split).toBe(false);
  expect(out.list[i].routineExercise).toMatchObject({ id: `row-${list[i].exercise.id}`, recommendedSets: 4 });
});

test('sets already logged: they stay under the old exercise, closed, and the new one follows with the rest', () => {
  const list = [slot('a', [set('1')]), slot('b', [set('2'), set('3')]), slot('c')];
  const out = swap(list, 1, 2);
  expect(ids(out.list)).toEqual(['a', 'b', 'new', 'c']);
  expect(out.index).toBe(2);
  expect(out.list[1].sets).toHaveLength(2);
  expect(out.list[1].routineExercise).toMatchObject({ id: 'row-b', recommendedSets: 2 });
  expect(out.list[2].routineExercise).toMatchObject({ id: 'row-new', recommendedSets: 2, recommendedRepsMin: 8 });
  expect(out.list[2].sets).toEqual([]);
  expect(missedExercises(out.list).map((m) => m.id)).toEqual(['new', 'c']);
  expect(classifyFinish(out.list).performed.map((e) => e.exercise.id)).toEqual(['a', 'b']);
});

test('every planned set done, then a swap: the new exercise still has one set to do', () => {
  expect(swap([slot('a', [set('1')])], 0, 4).list[1].routineExercise.recommendedSets).toBe(1);
});

test('a blank workout has no plan row: the same order, nothing thrown', () => {
  const out = swap([slot('a', [set('1')], { routineExercise: null }), slot('b')], 0, 1, { routineExercise: null });
  expect(ids(out.list)).toEqual(['a', 'new', 'b']);
});

test('a superset member is replaced in its slot, so the pair keeps its two members', () => {
  const list = [slot('a', [set('1')], { supersetGroupId: 'g' }), slot('b', [], { supersetGroupId: 'g' })];
  const out = swap(list, 0, 1);
  expect(ids(out.list)).toEqual(['new', 'b']);
  expect(out.list[0].swappedOutSets[0].sets).toHaveLength(1);
});

test('the finish prompt reads a split, and a chain of them, as one swapped row', () => {
  const list = [slot('a', [set('1')]), slot('b')];
  const once = swap(list, 0, 1).list;
  const twice = swapInList(once.map((e, i) => (i === 1 ? { ...e, sets: [set('9')] } : e)), 1, {
    exercise: { id: 'third' }, routineExercise: once[1].routineExercise, workingLogged: 1, plannedSets: 3, newSlotId: 'row-third', swapInSlot: swapExerciseInSlot,
  }).list;
  expect(ids(twice)).toEqual(['a', 'new', 'third', 'b']);
  const joined = joinSwappedSlots(twice);
  expect(joined.map((e) => [e.exercise.id, e.routineExercise.id])).toEqual([['third', 'row-a'], ['b', 'row-b']]);
  const baseline = [{ rowId: 'row-a', exerciseId: 'a', sets: 4 }, { rowId: 'row-b', exerciseId: 'b', sets: 4 }];
  const { kinds } = compareWorkoutStructure(baseline, finishedStructure({ slots: joined, baseline }));
  expect(kinds).toMatchObject({ swapped: true, added: false, removed: false, setCount: false });
});
