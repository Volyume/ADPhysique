/**
 * A failed read at launch must never cost the workout in progress: it is not
 * "nothing saved", and a new start must not overwrite the saved one.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('../../lib/database', () => ({
  uid: jest.fn(() => `uid-${Math.random().toString(36).slice(2)}`),
  getWorkoutById: jest.fn(),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const db = require('../../lib/database');
let useAppStore = require('../useAppStore').default;

const KEY = '@volyume_active_workout';
const flush = () => new Promise((r) => setTimeout(r, 0));
const snapA = {
  userId: 'u1',
  workout: { id: 'A' },
  workoutExercises: [{ exercise: { id: 'e1' }, routineExercise: { id: 'r1' }, sets: [{ id: 's1' }] }],
  currentExerciseIndex: 0,
  workoutStartTime: 1000,
  savedAt: 2000,
};
const reset = () => useAppStore.setState({
  user: { id: 'u1' }, activeWorkout: null, workoutExercises: [], currentExerciseIndex: 0, workoutStartTime: null,
});
// A new process: fresh store module, same device storage and database.
const relaunch = () => {
  jest.isolateModules(() => { useAppStore = require('../useAppStore').default; });
  reset();
};
const savedIds = async () => {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(KEY));
  const pairs = await AsyncStorage.multiGet(keys);
  return pairs.map(([, v]) => JSON.parse(v).workout.id).sort();
};
const restore = () => useAppStore.getState().restoreActiveWorkout('u1');
const down = () => db.getWorkoutById.mockRejectedValue(new Error('database not open'));
const up = () => db.getWorkoutById.mockImplementation(async (id) => ({ id, isCompleted: 0 }));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  relaunch();
  up();
  await AsyncStorage.setItem(KEY, JSON.stringify(snapA));
});

test('the audit claim: after one failed read A is not treated as absent and stays saved', async () => {
  db.getWorkoutById.mockRejectedValueOnce(new Error('database not open'));
  const restored = await restore();
  if (!restored) useAppStore.getState().startWorkout({ id: 'B' }, []);
  await flush();
  expect(await savedIds()).toContain('A');
});

test('nothing saved: no retry, no notice, a start uses the main key', async () => {
  await AsyncStorage.clear();
  expect(await restore()).toBe(false);
  expect(db.getWorkoutById).not.toHaveBeenCalled();
  expect(useAppStore.getState().savedWorkoutUnread).toBe(false);
  useAppStore.getState().startWorkout({ id: 'B' }, []);
  await flush();
  expect(JSON.parse(await AsyncStorage.getItem(KEY)).workout.id).toBe('B');
});

test('a good read restores A from the main key on the first attempt', async () => {
  expect(await restore()).toBe(true);
  expect(db.getWorkoutById).toHaveBeenCalledTimes(1);
  expect(useAppStore.getState().activeWorkout.id).toBe('A');
  expect(useAppStore.getState().workoutExercises[0].sets[0].id).toBe('s1');
  useAppStore.getState().endWorkout();
  await flush();
  expect(await savedIds()).toEqual([]);
});

test.each(['database', 'storage', 'key list'])('one failed %s read is retried quietly and recovers A', async (which) => {
  if (which === 'database') db.getWorkoutById.mockRejectedValueOnce(new Error('not open'));
  else AsyncStorage[which === 'storage' ? 'getItem' : 'getAllKeys'].mockRejectedValueOnce(new Error('read error'));
  expect(await restore()).toBe(true);
  expect(useAppStore.getState().activeWorkout.id).toBe('A');
  expect(useAppStore.getState().savedWorkoutUnread).toBe(false);
});

test('unreadable after every retry: flagged, B saved beside A, A returns once B has ended', async () => {
  down();
  expect(await restore()).toBe(false);
  expect(useAppStore.getState().savedWorkoutUnread).toBe(true);
  useAppStore.getState().startWorkout({ id: 'B' }, [{ exercise: { id: 'e2' }, sets: [] }]);
  useAppStore.getState().addSetToCurrentExercise({ id: 's2' });
  await flush();
  expect(await savedIds()).toEqual(['A', 'B']);

  // Next launch: B, the newer one, is back; A is still there.
  relaunch();
  up();
  expect(await restore()).toBe(true);
  expect(useAppStore.getState().activeWorkout.id).toBe('B');
  expect(useAppStore.getState().savedWorkoutWaiting).toBe(true);
  useAppStore.getState().endWorkout();
  await flush();
  expect(await savedIds()).toEqual(['A']);
  expect(await restore()).toBe(true);
  expect(useAppStore.getState().activeWorkout.id).toBe('A');
});

test('a start made while the restore is still reading does not overwrite A', async () => {
  const pending = restore();
  useAppStore.getState().startWorkout({ id: 'B' }, []);
  expect(await pending).toBe(false);
  await flush();
  expect(await savedIds()).toEqual(['A', 'B']);
});

test('ending a session when the main key is unread leaves A in place', async () => {
  down();
  await restore();
  useAppStore.getState().startWorkout({ id: 'B' }, []);
  useAppStore.getState().endWorkout();
  useAppStore.getState().endWorkout();
  await flush();
  expect(await savedIds()).toEqual(['A']);
});
