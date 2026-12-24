import {
  fillSuggestions, fitsEquipment, isCloseSwap, orderLibrary, ruledOutLine, swapReasonLine, topSetOf,
} from '../swapSheet';

const bench = { id: 'b', name: 'Barbell Bench Press', primaryMuscle: 'chest', movementPattern: 'horizontal_push', equipmentCategory: 'barbell' };
const dumbbell = { ...bench, id: 'd', name: 'Dumbbell Bench Press', equipmentCategory: 'dumbbell' };
const fly = { id: 'f', name: 'Cable Fly', primaryMuscle: 'chest', movementPattern: 'fly', equipmentCategory: 'cable' };
const close = { ...bench, id: 'c', name: 'Close-Grip Bench Press', primaryMuscle: 'triceps' };
const row = { id: 'r', name: 'Seal Row', primaryMuscle: 'back', movementPattern: 'horizontal_pull', equipmentCategory: 'barbell' };
const as = (exercise, more = {}) => ({ exercise, ...more });

describe('why a swap is offered, in plain words', () => {
  test('muscle, movement and the equipment only where it changes', () => {
    expect(swapReasonLine(bench, dumbbell)).toBe('Same muscle, same movement · Dumbbell');
    expect(swapReasonLine(bench, fly)).toBe('Same muscle, different movement · Cable');
    expect(swapReasonLine(bench, close)).toBe('Same movement, more for your triceps');
  });
  test('the first row says why it is first, and a flagged movement it leaves out is named', () => {
    expect(swapReasonLine(bench, dumbbell, { lead: 'Closest match' })).toBe('Closest match: same muscle, same movement · Dumbbell');
    expect(swapReasonLine(bench, fly, { avoids: 'overhead work' })).toMatch(/ · no overhead work$/);
  });
  test('the reason a plan rules one out is one clause', () => {
    expect(ruledOutLine('With this change a heavier exercise would come after a lighter one, and the same movement would be in one session twice.'))
      .toBe('Your plan rules this out: a heavier exercise would come after a lighter one');
    expect(ruledOutLine('With this change the plan has no checks for this exercise.')).toBe('Your plan cannot check this one');
    expect(ruledOutLine(null)).toBeNull();
  });
});

describe('order', () => {
  test('a match the plan blocks does not cost a place: the next good one takes it', () => {
    const allowed = jest.fn((e) => e.id !== 'd');
    const out = fillSuggestions({ original: bench, offered: [as(dumbbell)], wide: [as(dumbbell), as(fly), as(close)], allowed, limit: 2 });
    expect(out.map((c) => c.exercise.id)).toEqual(['f', 'c']);
    expect(allowed).toHaveBeenCalledTimes(3);
  });
  test('the check is not asked once the list is full', () => {
    const allowed = jest.fn(() => true);
    fillSuggestions({ original: bench, wide: [as(dumbbell), as(fly), as(close)], allowed, limit: 1 });
    expect(allowed).toHaveBeenCalledTimes(1);
  });
  test('a row is no swap for a press, unless the person chose it here before', () => {
    expect(isCloseSwap(bench, row)).toBe(false);
    expect(fillSuggestions({ original: bench, offered: [as(row)] })).toEqual([]);
    expect(fillSuggestions({ original: bench, offered: [as(row, { personal: { tag: 'Last used here' } })] })).toHaveLength(1);
  });
  test('the library: the same muscle closest first, then the rest by name', () => {
    expect(orderLibrary([as(fly, { sameMuscle: true }), as(dumbbell, { sameMuscle: true }), as(row), as(close)]).map((e) => e.id)).toEqual(['f', 'd', 'c', 'r']);
  });
});

test('equipment follows the swap engine: an untagged exercise always fits', () => {
  expect(fitsEquipment({ equipmentProfiles: '["full_gym"]' }, 'dumbbells_only')).toBe(false);
  expect(fitsEquipment({ equipmentProfiles: '["full_gym"]' }, 'full_gym')).toBe(true);
  expect(fitsEquipment({}, 'dumbbells_only')).toBe(true);
  expect(fitsEquipment({ equipmentProfiles: '["full_gym"]' }, null)).toBe(true);
});

test('last time is the heaviest working set, never a warm-up', () => {
  expect(topSetOf([{ weight: 100, reps: 5, setType: 'warmup' }, { weight: 60, actualReps: 8 }, { weight: 60, actualReps: 10 }])).toEqual({ weight: 60, reps: 10 });
  expect(topSetOf([])).toBeNull();
});
