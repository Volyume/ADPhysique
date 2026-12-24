/**
 * A workout chosen on Today reverted to "Week complete" about ten seconds
 * later: every re-read of the plan cleared the choice.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { keepPickedWorkout, pickWorkout, restorePickedWorkout, savePickedWorkout } from '../pickedWorkout';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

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

describe('across a restart', () => {
  const restore = (extra = {}, userId = 'u1') => restorePickedWorkout(userId, { routines, workouts: [], nowMs: NOW + 10000, ...extra });
  beforeEach(async () => { await AsyncStorage.clear(); await savePickedWorkout('u1', pick); });

  test('the choice comes back with the time it was made, for that person only', async () => {
    expect(await restore()).toMatchObject({ idx: 1, total: 2, routine: { name: 'Legs' }, pickedAt: NOW });
    expect(await restore({}, 'u2')).toBeNull();
  });

  test.each([
    ['a workout was finished', { workouts: [{ isCompleted: 1, startedAt: NOW - 1, endedAt: NOW + 5000 }] }],
    ['the day changed', { nowMs: NOW + 86400000 }],
    ['the plan lost it', { routines: [routines[0]] }],
  ])('it is removed for good once %s', async (_why, change) => {
    expect(await restore(change)).toBeNull();
    expect(await restore()).toBeNull();
  });

  test('going back to the plan\'s own workout removes it', async () => {
    await savePickedWorkout('u1', null);
    expect(await restore()).toBeNull();
  });
});
