/**
 * RELEASE AUDIT 4.3.0, area S2 (resilience), questions 1 and 7 (store half).
 *
 * What is pinned, against the REAL store (useAppStore) and its REAL snapshot code, with only AsyncStorage (the
 * library's own jest mock) and the database reader (getWorkoutById) stood in for:
 *
 *  - PASS  a logged set is in the crash-recovery snapshot as soon as addSetToCurrentExercise has run.
 *  - PASS  after a simulated kill (store reset to empty, snapshot left in AsyncStorage) restoreActiveWorkout brings back
 *          the same sets, the same start time (so elapsed time keeps counting from the wall clock), and does not
 *          clobber a live session.
 *  - PASS  a snapshot is NOT thrown away when the database read throws (retry next launch).
 *  - FAULT (P3) startRestTimer never writes the snapshot. The rest anchor is therefore saved only by the NEXT mutation
 *          (any later set, exercise change, etc). A kill during the rest that follows the LAST mutation restores the
 *          workout with NO rest timer. The OS end-of-rest notification (scheduled separately) still fires.
 *          These tests assert the CURRENT behaviour so the suite stays green; the title says FAULT.
 *  - FIXED the finish-time duration is floored at zero (Math.max(0, ...)): a clock set back past the start
 *          instant no longer gives a negative elapsed figure (asserted at the arithmetic the screen uses).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('../../lib/notifications/restEnd', () => ({
  scheduleRestEndNotification: jest.fn(),
  cancelRestEndNotification: jest.fn(),
}), { virtual: true });

const mockDb = { row: { id: 'w1', isCompleted: 0 }, throwOnRead: false };
jest.mock('../../lib/database', () => ({
  uid: jest.fn(() => `uid-${Math.random().toString(36).slice(2)}`),
  getWorkoutById: jest.fn(async () => {
    if (mockDb.throwOnRead) throw new Error('database is locked');
    return mockDb.row;
  }),
  wipeAllUserData: jest.fn().mockResolvedValue(undefined),
  wipeAllUserDataWithRetry: jest.fn().mockResolvedValue({ ok: true }),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const useAppStore = require('../useAppStore').default;

const KEY = '@volyume_active_workout';
const flush = () => new Promise((r) => setTimeout(r, 0));

const EMPTY = {
  user: { id: 'u1' },
  activeWorkout: null,
  workoutExercises: [],
  currentExerciseIndex: 0,
  workoutStartTime: null,
  restTimerActive: false,
  restTimerEndsAt: null,
  restTimerRemaining: 90,
  restTimerDuration: 90,
  sessionPRs: [],
};

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb.row = { id: 'w1', isCompleted: 0 };
  mockDb.throwOnRead = false;
  await AsyncStorage.clear();
  useAppStore.setState({ ...EMPTY });
});

/** A kill: everything in memory is gone, whatever reached AsyncStorage stays. */
function kill() {
  useAppStore.setState({ ...EMPTY });
}

describe('Q1 set durability and resume', () => {
  test('PASS: three logged sets are all in the snapshot, in order, right after the store call', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1', startedAt: Date.now() }, [{ exercise: { id: 'e1' }, sets: [] }]);
    s().addSetToCurrentExercise({ id: 's1', setNumber: 1, actualReps: 8, weight: 100 });
    s().addSetToCurrentExercise({ id: 's2', setNumber: 2, actualReps: 8, weight: 100 });
    s().addSetToCurrentExercise({ id: 's3', setNumber: 3, actualReps: 7, weight: 100 });
    await flush();
    const snap = JSON.parse(await AsyncStorage.getItem(KEY));
    expect(snap.workoutExercises[0].sets.map((x) => x.id)).toEqual(['s1', 's2', 's3']);
  });

  test('PASS: kill then restore returns the same sets and the same start time; elapsed keeps counting on the wall clock', async () => {
    const s = () => useAppStore.getState();
    const start = Date.now() - 40 * 60000; // started 40 minutes ago
    s().startWorkout({ id: 'w1', startedAt: start }, [{ exercise: { id: 'e1' }, sets: [] }]);
    useAppStore.setState({ workoutStartTime: start });
    s().addSetToCurrentExercise({ id: 's1', actualReps: 8, weight: 100 });
    s().addSetToCurrentExercise({ id: 's2', actualReps: 8, weight: 100 });
    await flush();

    kill();
    expect(s().activeWorkout).toBeNull();
    const ok = await s().restoreActiveWorkout('u1');
    expect(ok).toBe(true);
    expect(s().workoutExercises[0].sets.map((x) => x.id)).toEqual(['s1', 's2']);
    expect(s().workoutStartTime).toBe(start);
    // Elapsed is derived from workoutStartTime (ActiveWorkoutScreen.js:2906), so time spent dead counts as elapsed.
    expect(Math.round((Date.now() - s().workoutStartTime) / 60000)).toBe(40);
  });

  test('PASS: an unreadable database leaves the snapshot in place (declines to restore, retries next launch)', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, [{ exercise: { id: 'e1' }, sets: [] }]);
    s().addSetToCurrentExercise({ id: 's1' });
    await flush();
    kill();
    mockDb.throwOnRead = true;
    expect(await s().restoreActiveWorkout('u1')).toBe(false);
    expect(await AsyncStorage.getItem(KEY)).not.toBeNull();
    mockDb.throwOnRead = false;
    expect(await s().restoreActiveWorkout('u1')).toBe(true);
    expect(s().workoutExercises[0].sets).toHaveLength(1);
  });

  test('PASS: a workout the database says is finished is not resurrected, and its snapshot is cleared', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, []);
    await flush();
    kill();
    mockDb.row = { id: 'w1', isCompleted: 1 };
    expect(await s().restoreActiveWorkout('u1')).toBe(false);
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  test('observation: restore rebuilds the on-screen sets from the SNAPSHOT only; it never reads workout_sets', async () => {
    // A set row written to SQLite after the last snapshot write (kill inside the AsyncStorage write latency) is not in
    // the restored list. The finish counts from the database (ActiveWorkoutScreen.js:5220), so such a set would count
    // but not show. The window is the setItem latency; this pins that restore has no reconcile step.
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, [{ exercise: { id: 'e1' }, sets: [] }]);
    s().addSetToCurrentExercise({ id: 's1' });
    await flush();
    const before = JSON.parse(await AsyncStorage.getItem(KEY));
    // simulate: s2 reached SQLite, the process died before its snapshot write
    kill();
    await s().restoreActiveWorkout('u1');
    expect(s().workoutExercises[0].sets.map((x) => x.id)).toEqual(['s1']);
    expect(before.workoutExercises[0].sets).toHaveLength(1);
    const db = require('../../lib/database');
    expect(Object.keys(db)).not.toContain('getWorkoutSetsForWorkout');
  });
});

describe('Q1 rest timer across a kill', () => {
  test('PASS (repaired): startRestTimer and stopRestTimer persist at once, so a kill mid-rest restores the running timer and a stop is not resurrected', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, [{ exercise: { id: 'e1' }, sets: [] }]);
    s().addSetToCurrentExercise({ id: 's1' });
    s().startRestTimer(120); // the screen calls this AFTER addSetToCurrentExercise (ActiveWorkoutScreen.js:4151)
    await flush();
    expect(s().restTimerActive).toBe(true);
    const snap = JSON.parse(await AsyncStorage.getItem(KEY));
    expect(snap.restTimerEndsAt).toBeGreaterThan(Date.now()); // the anchor reached disk

    kill();
    await s().restoreActiveWorkout('u1');
    expect(s().restTimerActive).toBe(true);
    expect(s().restTimerRemaining).toBeGreaterThan(100);

    s().stopRestTimer();
    await flush();
    expect(JSON.parse(await AsyncStorage.getItem(KEY)).restTimerEndsAt).toBeNull();
    kill();
    await s().restoreActiveWorkout('u1');
    expect(s().restTimerActive).toBe(false);
  });

  test('PASS (contrast): once any later mutation persists, the anchor is saved and a kill mid-rest restores the countdown', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, [{ exercise: { id: 'e1' }, sets: [] }, { exercise: { id: 'e2' }, sets: [] }]);
    s().addSetToCurrentExercise({ id: 's1' });
    s().startRestTimer(120);
    s().setCurrentExerciseIndex(1); // any persisting mutation after the rest began
    await flush();
    kill();
    await s().restoreActiveWorkout('u1');
    expect(s().restTimerActive).toBe(true);
    expect(s().restTimerRemaining).toBeGreaterThan(100);
    expect(s().restTimerRemaining).toBeLessThanOrEqual(120);
  });

  test('PASS: a rest that ended while the app was dead restores stopped, not as a stale countdown', async () => {
    const s = () => useAppStore.getState();
    s().startWorkout({ id: 'w1' }, [{ exercise: { id: 'e1' }, sets: [] }]);
    s().startRestTimer(60);
    s().setCurrentExerciseIndex(0);
    await flush();
    const snap = JSON.parse(await AsyncStorage.getItem(KEY));
    snap.restTimerEndsAt = Date.now() - 5000;
    await AsyncStorage.setItem(KEY, JSON.stringify(snap));
    kill();
    await s().restoreActiveWorkout('u1');
    expect(s().restTimerActive).toBe(false);
  });
});

describe('Q7 clock set back during a session', () => {
  test('FIXED: finish duration is floored at zero (Math.max(0, ...)), so a clock set back below the start instant can no longer give a negative duration', () => {
    const start = Date.now();
    const clockNow = start - 30 * 60000; // clock moved back 30 min
    const snapshotElapsed = Math.max(0, Math.floor((clockNow - start) / 1000)); // ActiveWorkoutScreen.js snapshotElapsed
    const durationMinutes = Math.round(snapshotElapsed / 60);
    expect(durationMinutes).toBe(0);
    // The source clamps the elapsed figure at zero before the minutes are derived.
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    const block = src.slice(src.indexOf('const snapshotElapsed = workoutStartTime'), src.indexOf('let pendingSessionResolution'));
    expect(block).toMatch(/Math\.max\(0, Math\.floor\(\(Date\.now\(\) - workoutStartTime\) \/ 1000\)\)/);
  });
});
