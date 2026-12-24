/**
 * Bug hunt 2026-12-24 (logger): a set belongs to the slot it was logged for,
 * and undoing a shortened session never takes back work done since.
 */
import {
  appendSetToSlot, entryIndexOfSet, isSameSlot, restoreShortened, slotIndex,
} from '../loggerSlots';

const entry = (slotId, exerciseId, sets = [], extra = {}) => ({
  exercise: { id: exerciseId, restSec: 90 }, routineExercise: { id: slotId, recommendedSets: 4 }, sets, ...extra,
});
const set = (id) => ({ id, weight: 60, actualReps: 8 });

describe('a save that ends after the person moved on', () => {
  const list = [entry('a', 'bench'), entry('b', 'row'), entry('c', 'bench')];

  test('goes to its own slot, also when the exercise appears twice', () => {
    const out = appendSetToSlot(list, { slotId: 'c', exerciseId: 'bench' }, set('s1'));
    expect(out.map((e) => e.sets.length)).toEqual([0, 0, 1]);
  });
  test('follows the slot through a reorder', () => {
    const out = appendSetToSlot([list[1], list[2], list[0]], { slotId: 'a', exerciseId: 'bench' }, set('s1'));
    expect(out[2].sets.map((s) => s.id)).toEqual(['s1']);
  });
  test('is never filed twice, and a removed slot changes nothing', () => {
    const slot = { slotId: 'a', exerciseId: 'bench' };
    const once = appendSetToSlot(list, slot, set('s1'));
    expect(appendSetToSlot(once, slot, set('s1'))[0].sets).toHaveLength(1);
    expect(appendSetToSlot([list[1]], { slotId: 'a', exerciseId: 'bench' }, set('s1'))).toEqual([list[1]]);
  });
  test('stays with the exercise it was done on when the slot was swapped', () => {
    const swapped = [entry('a', 'press')];
    const out = appendSetToSlot(swapped, { slotId: 'a', exerciseId: 'bench', exercise: { id: 'bench' } }, set('s1'));
    expect(out[0].sets).toEqual([]);
    expect(out[0].swappedOutSets).toEqual([{ exercise: { id: 'bench' }, sets: [set('s1')] }]);
  });
  test('isSameSlot and slotIndex tell the slots apart', () => {
    expect(isSameSlot(list[0], { slotId: 'a', exerciseId: 'bench' })).toBe(true);
    expect(isSameSlot(list[2], { slotId: 'a', exerciseId: 'bench' })).toBe(false);
    expect(slotIndex(list, { slotId: 'c', exerciseId: 'bench' })).toBe(2);
    expect(slotIndex(list, { slotId: null, exerciseId: 'row' })).toBe(1);
  });
  test('an edit finds its set wherever it lives', () => {
    const rows = [entry('a', 'bench', [set('s1')]), entry('b', 'row')];
    expect(entryIndexOfSet(rows, 's1', 1)).toBe(0);
    expect(entryIndexOfSet(rows, 'gone', 1)).toBe(-1);
  });
});

describe('Undo shortening', () => {
  const before = [entry('a', 'bench'), entry('b', 'row'), entry('c', 'curl')];
  const shortened = before.map((e, i) => (i === 2
    ? { ...e, _timeCrunchSkipped: true }
    : { ...e, exercise: { ...e.exercise, restSec: 63 }, routineExercise: { ...e.routineExercise, recommendedSets: 2 } }));

  test('gives back the exercises, sets and rest it took', () => {
    expect(restoreShortened(shortened, before)).toEqual(before);
  });
  test('keeps the sets logged since, a swap, an addition, a removal and the order', () => {
    const live = [
      entry('new', 'dip', [set('s3')]),
      { ...shortened[1], sets: [set('s2')] },
      { ...shortened[0], exercise: { id: 'press', restSec: 120 }, sets: [set('s1')] },
    ];
    const out = restoreShortened(live, before);
    expect(out.map((e) => e.routineExercise.id)).toEqual(['new', 'b', 'a']);
    expect(out.map((e) => e.sets.map((s) => s.id))).toEqual([['s3'], ['s2'], ['s1']]);
    expect(out[2].exercise).toEqual({ id: 'press', restSec: 120 });
    expect(out[1].exercise.restSec).toBe(90);
    expect(out[1].routineExercise.recommendedSets).toBe(4);
  });
});
