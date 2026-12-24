/**
 * A workout chosen on Today reverted to "Week complete" about ten seconds
 * later: every re-read of the plan cleared the choice.
 */
import { keepPickedWorkout, pickWorkout } from '../pickedWorkout';

const NOW = new Date(2026, 5, 10, 12).getTime();
const routines = [{ id: 'push', name: 'Push' }, { id: 'legs', name: 'Legs' }];
const pick = pickWorkout({ routine: { id: 'legs' }, total: 2, idx: 1 }, NOW);
const keep = (extra = {}, p = pick) => keepPickedWorkout(p, { routines, workouts: [], nowMs: NOW + 10000, ...extra });

test('the choice stands through a re-read, with the plan\'s own current row', () => {
  expect(keep()).toMatchObject({ idx: 1, total: 2, routine: { id: 'legs', name: 'Legs' }, pickedAt: NOW });
  expect(keep({ routines: [routines[1], routines[0]] })).toMatchObject({ idx: 0 });
  expect(keep({ workouts: [{ isCompleted: 1, startedAt: NOW - 9000, endedAt: NOW - 1 }, { isCompleted: 0, startedAt: NOW + 5 }] })).not.toBeNull();
});

test('it ends once a workout is finished, the day changes, or the plan loses it', () => {
  expect(keep({ workouts: [{ isCompleted: 1, startedAt: NOW - 1, endedAt: NOW + 5000 }] })).toBeNull();
  expect(keep({ nowMs: NOW + 86400000 })).toBeNull();
  expect(keep({ routines: [routines[0]] })).toBeNull();
  expect(keep({}, null)).toBeNull();
  expect(pickWorkout(null)).toBeNull();
});
