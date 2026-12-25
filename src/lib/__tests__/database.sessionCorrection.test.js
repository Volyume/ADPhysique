/**
 * LOC-1091 (F-228, F-172): the SQL contract of the three database changes the session correction needs. The
 * expo-sqlite mock is a shape stub (no real SQL engine), so, as database.deleteExercise.test.js does, this pins the
 * statements and parameters.
 *  - createCompletedWorkout stores a finished session on the day it happened and links it to NO block or week, so a
 *    past session cannot move the plan's position;
 *  - createWorkoutSet stamps a set at the time it is given (a set of a past session is stamped inside its day) and
 *    says now for every caller that gives none;
 *  - shiftWorkoutSetTimes moves every set of one workout by the same distance and bumps updated_at for the push;
 *  - updateWorkout can move started_at (the date correction).
 */
jest.mock('expo-sqlite');

const {
  db, createCompletedWorkout, createWorkoutSet, shiftWorkoutSetTimes, updateWorkout,
} = require('../database');

let conn;
beforeEach(async () => {
  conn = await db();
  conn.runAsync.mockReset();
  conn.runAsync.mockResolvedValue({ changes: 3, lastInsertRowId: 0 });
  conn.getFirstAsync.mockReset();
});

const DAY = 86_400_000;

describe('createCompletedWorkout', () => {
  test('inserts a finished workout on its day with no mesocycle and no week', async () => {
    const start = Date.UTC(2026, 10, 3, 9, 0, 0);
    const w = await createCompletedWorkout('u1', { startedAt: start, durationMinutes: 50, notes: 'Hotel gym', setCount: 9, totalVolume: 4200, name: 'Bench Press' });
    const [sql, params] = conn.runAsync.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO workouts/);
    expect(sql).toMatch(/routine_id, mesocycle_id, mesocycle_week_id/);
    expect(sql).toMatch(/VALUES \(\?, \?, NULL, NULL, NULL, \?, \?, \?, \?, \?, \?, \?, 1, \?, \?\)/);
    expect(params[2]).toBe(start); // started_at
    expect(params[3]).toBe(start + 50 * 60000); // ended_at, so the workout's day is the start day
    expect(w).toMatchObject({ startedAt: start, endedAt: start + 50 * 60000, isCompleted: 1, notes: 'Hotel gym' });
    // it never reads the active block
    expect(conn.getFirstAsync).not.toHaveBeenCalled();
  });
  test('refuses no user or no start time', async () => {
    await expect(createCompletedWorkout('', { startedAt: 1 })).rejects.toThrow();
    await expect(createCompletedWorkout('u1', {})).rejects.toThrow();
  });
});

describe('createWorkoutSet stamps', () => {
  const base = { userId: 'u1', workoutId: 'w1', exerciseId: 'e1', exerciseName: 'Bench', setNumber: 1, actualReps: 5, weight: 80 };
  test('the given time as created_at', async () => {
    const at = Date.UTC(2026, 9, 1, 12, 0, 0);
    const out = await createWorkoutSet({ ...base, createdAt: at });
    const params = conn.runAsync.mock.calls.find((c) => /INSERT INTO workout_sets/.test(c[0]))[1];
    expect(params[params.length - 2]).toBe(at);
    expect(out.createdAt).toBe(at);
  });
  test('now when none is given, as every existing caller gets', async () => {
    const before = Date.now();
    const out = await createWorkoutSet(base);
    expect(out.createdAt).toBeGreaterThanOrEqual(before);
  });
});

describe('shiftWorkoutSetTimes', () => {
  test('moves every set of one workout and bumps updated_at', async () => {
    const n = await shiftWorkoutSetTimes('w1', -2 * DAY);
    const [sql, params] = conn.runAsync.mock.calls[0];
    expect(sql).toMatch(/UPDATE workout_sets SET created_at = created_at \+ \?, updated_at = \? WHERE workout_id = \?/);
    expect(params[0]).toBe(-2 * DAY);
    expect(params[2]).toBe('w1');
    expect(n).toBe(3);
  });
  test('writes nothing for no move', async () => {
    expect(await shiftWorkoutSetTimes('w1', 0)).toBe(0);
    expect(await shiftWorkoutSetTimes('', 5)).toBe(0);
    expect(conn.runAsync).not.toHaveBeenCalled();
  });
});

describe('updateWorkout can correct the date', () => {
  test('started_at and ended_at are written together', async () => {
    await updateWorkout('w1', { startedAt: 1000, endedAt: 2000 });
    const [sql, params] = conn.runAsync.mock.calls[0];
    expect(sql).toMatch(/UPDATE workouts SET started_at = \?, ended_at = \?/);
    expect(params.slice(0, 2)).toEqual([1000, 2000]);
  });

  // 25 Dec 2026: "Use planned targets instead" clears the readiness answer. Without the column in the update map the
  // clear was dropped, and the workout still counted as eased on purpose.
  test('the readiness answer can be cleared', async () => {
    await updateWorkout('w1', { preWorkoutIntent: null });
    const [sql, params] = conn.runAsync.mock.calls[0];
    expect(sql).toMatch(/UPDATE workouts SET pre_workout_intent = \?/);
    expect(params[0]).toBeNull();
  });
});
