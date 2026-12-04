/**
 * F-007 (LOC-868): a corrected finished session must run record detection again
 * and push through the sync layer idempotently, or records and a second device
 * go out of step.
 *
 * What this pins, on the real functions (no stand-ins for the code under test):
 *  1. Records are not stored. `pastWorkoutPRs` works them out from the stored
 *     sets every time a session is opened, so correcting a set moves the record
 *     with it: a record that the correction removes disappears, and a set
 *     corrected upward becomes the record.
 *  2. The workout summary reads records that way on every open (source guard),
 *     so no stored flag can disagree with the corrected set.
 *  3. `syncWorkout` re-upserts the workout row and every set of it, keyed on
 *     the same (user_id, id), carrying the corrected value, and pushing twice
 *     writes the same keys again (an upsert, never a second row).
 *  4. The bulk pusher's skip rule keeps a completed workout whose `updated_at`
 *     is at or past the push watermark, so a correction that bumps the workout
 *     row is pushed again and one that does not is the one thing that would be
 *     missed (the comment at sync.js "A completed workout is immutable" is why
 *     a future edit screen must bump `workouts.updated_at`; asserted here).
 *
 * Limit, stated plainly: there is no edit screen yet (a finished session is
 * immutable in the app today; the edit feature is register row F-228, not this
 * piece), so this is the contract such a screen must meet, tested at the
 * functions it would call.
 */
const mockWorkout = { id: 'w1', userId: 'u1', isCompleted: true, updatedAt: '2026-11-20T10:00:00.000Z', startedAt: 1, endedAt: 2 };
let mockSets = [];
const mockEmpty = jest.fn(async () => []);

jest.mock('../database', () => new Proxy({
  __esModule: true,
  getWorkoutById: jest.fn(async () => mockWorkout),
  getWorkoutSetsForWorkout: jest.fn(async () => mockSets),
}, {
  get(target, property) {
    if (property in target) return target[property];
    target[property] = mockEmpty;
    return target[property];
  },
}));

const mockUpserts = [];
const mockSupabase = {
  from: jest.fn((table) => ({
    upsert: jest.fn(async (rows, options) => {
      mockUpserts.push({ table, rows: Array.isArray(rows) ? rows : [rows], options });
      return { error: null };
    }),
  })),
};
jest.mock('../supabase', () => ({
  getSupabaseClient: () => mockSupabase,
  hasLiveSession: jest.fn(async () => true),
}));
jest.mock('../food/db', () => ({ getAllFoodSwapsSince: jest.fn(async () => []) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  getAllKeys: jest.fn(async () => []),
  multiGet: jest.fn(async () => []),
  multiSet: jest.fn(async () => undefined),
}));

const fs = require('fs');
const path = require('path');
const { pastWorkoutPRs } = require('../pastWorkoutPRs');
const { syncWorkout } = require('../sync');

const EX = { bench: { id: 'bench', name: 'Bench Press', exerciseType: 'weight_reps' } };
const prior = { bench: [{ id: 'old', exerciseId: 'bench', weight: 100, actualReps: 5, setType: 'straight', createdAt: 10 }] };
const set = (weight, reps = 5) => ({ id: 's1', workoutId: 'w1', exerciseId: 'bench', weight, actualReps: reps, setType: 'straight', createdAt: 1000, setNumber: 1 });

describe('F-007: record detection follows a corrected set', () => {
  test('a set corrected so it no longer beats the old best loses its record', () => {
    expect(pastWorkoutPRs({ sets: [set(105)], priorSetsByExercise: prior, exerciseById: EX })).toHaveLength(1);
    expect(pastWorkoutPRs({ sets: [set(95)], priorSetsByExercise: prior, exerciseById: EX })).toEqual([]);
  });

  test('a set corrected upward becomes the record, with the corrected figure', () => {
    expect(pastWorkoutPRs({ sets: [set(95)], priorSetsByExercise: prior, exerciseById: EX })).toEqual([]);
    const prs = pastWorkoutPRs({ sets: [set(110)], priorSetsByExercise: prior, exerciseById: EX });
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ exerciseId: 'bench', weight: 110 });
  });

  test('the same corrected sets give the same records twice (deterministic, no stored flag)', () => {
    const args = { sets: [set(110)], priorSetsByExercise: prior, exerciseById: EX };
    expect(pastWorkoutPRs(args)).toEqual(pastWorkoutPRs(args));
  });

  test('the summary reads records from the stored sets on every open, not from a saved flag', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'WorkoutSummaryScreen.js'), 'utf8');
    expect(src).toMatch(/pastWorkoutPRs\(/);
    expect(src).toMatch(/getAllCompletedSetsForExercise|priorSetsByExercise/);
  });
});

describe('F-007: a corrected session pushes through the sync layer idempotently', () => {
  beforeEach(() => { mockUpserts.length = 0; mockSets = [set(110)]; });

  test('the workout row and the corrected set are upserted on their own keys', async () => {
    await syncWorkout('u1', 'w1');
    const tables = mockUpserts.map((u) => u.table);
    expect(tables).toContain('workouts');
    expect(tables).toContain('workout_sets');
    const setUpsert = mockUpserts.find((u) => u.table === 'workout_sets');
    expect(setUpsert.options).toMatchObject({ onConflict: 'user_id,id' });
    expect(setUpsert.rows).toHaveLength(1);
    expect(setUpsert.rows[0]).toMatchObject({ id: 's1', user_id: 'u1', weight: 110 });
  });

  test('pushing the same corrected session twice writes the same keys again, never a second row', async () => {
    await syncWorkout('u1', 'w1');
    await syncWorkout('u1', 'w1');
    const sets = mockUpserts.filter((u) => u.table === 'workout_sets');
    expect(sets).toHaveLength(2);
    expect(sets[0].rows.map((r) => r.id)).toEqual(sets[1].rows.map((r) => r.id));
    expect(sets[0].options).toEqual(sets[1].options);
    const workouts = mockUpserts.filter((u) => u.table === 'workouts');
    expect(workouts[0].rows.map((r) => r.id)).toEqual(workouts[1].rows.map((r) => r.id));
  });

  test('a second correction pushes the new value over the old one under the same key', async () => {
    await syncWorkout('u1', 'w1');
    mockSets = [set(112.5)];
    await syncWorkout('u1', 'w1');
    const sets = mockUpserts.filter((u) => u.table === 'workout_sets');
    expect(sets[0].rows[0]).toMatchObject({ id: 's1', weight: 110 });
    expect(sets[1].rows[0]).toMatchObject({ id: 's1', weight: 112.5 });
  });
});

describe('F-007: the bulk pusher keeps a corrected workout', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sync.js'), 'utf8');

  test('it skips only completed workouts whose updated_at is BELOW the push watermark', () => {
    // A correction must bump workouts.updated_at (updateWorkout does); then the
    // boundary rule (>=) re-includes it. Pinning the rule pins the contract.
    expect(src).toMatch(/completedAll\.filter\(w => timeToMs\(w\.updatedAt\) >= workoutsWm\)/);
  });

  test('a set-only edit does not schedule a sync by itself, so a correction must bump the workout row and push', () => {
    const db = fs.readFileSync(path.join(__dirname, '..', 'database.js'), 'utf8');
    const body = db.slice(db.indexOf('export async function updateWorkoutSet'), db.indexOf('export async function deleteWorkoutSet'));
    expect(body).not.toMatch(/_scheduleSync|syncWorkout/);
    // and the workout row writer is the one that stamps updated_at
    expect(db).toMatch(/export async function updateWorkout\(/);
  });
});
