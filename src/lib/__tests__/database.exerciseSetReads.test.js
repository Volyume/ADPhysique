/**
 * database.exerciseSetReads.test.js - LOC-970 (LOC-960 piece 2): the by-exercise
 * reads behind the exercise detail screen's History and Records.
 *
 * BEHAVIOURAL, real SQLite (node:sqlite) through the real init path, the same
 * harness as database.recordsResets.test.js. It pins that
 * getAllCompletedSetsForExercise and getLastNWorkoutSets leave out a set that
 * arrived as a deleted_at tombstone (a delete made on another device) and the
 * sets of a deleted workout, that getAllCompletedSetsForExercise keeps another
 * account's rows out when it is given the user, and that exerciseIdsFor names
 * the same ids the reads match on. Before the change both reads returned the
 * tombstoned rows and the other account's rows, so a deleted set could hold a
 * personal record.
 */

jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {} }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const {
  db, getAllCompletedSetsForExercise, getLastNWorkoutSets, exerciseIdsFor, getLoggedExerciseIds,
} = require('../database');

const EX = 'ex-bench';
let conn;

async function workout(id, { completed = 1, deletedAt = null, startedAt = 1000 } = {}) {
  await conn.runAsync(
    'INSERT INTO workouts (id, user_id, started_at, is_completed, deleted_at) VALUES (?, ?, ?, ?, ?)',
    [id, 'u1', startedAt, completed, deletedAt],
  );
}
async function setRow(id, workoutId, { userId = 'u1', deletedAt = null, weight = 80, reps = 5, createdAt = 2000 } = {}) {
  await conn.runAsync(
    `INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, set_type, actual_reps, weight, created_at, deleted_at)
     VALUES (?, ?, ?, ?, 1, 'straight', ?, ?, ?, ?)`,
    [id, userId, workoutId, EX, reps, weight, createdAt, deletedAt],
  );
}

beforeAll(async () => {
  conn = await db();
  await workout('w-cur', { completed: 0, startedAt: 9000 });
  await workout('w-a', { startedAt: 1000 });
  await workout('w-b', { startedAt: 2000 });
  await workout('w-gone', { startedAt: 3000, deletedAt: 3500 });
  await setRow('s-live', 'w-a', { weight: 80, createdAt: 1100 });
  await setRow('s-tombstone', 'w-a', { weight: 200, createdAt: 1200, deletedAt: 1500 });
  await setRow('s-other', 'w-b', { userId: 'u2', weight: 300, createdAt: 2100 });
  await setRow('s-mine-b', 'w-b', { weight: 90, createdAt: 2200 });
  await setRow('s-in-gone', 'w-gone', { weight: 400, createdAt: 3100 });
  await setRow('s-current', 'w-cur', { weight: 95, createdAt: 9100 });
});

// Root-cause rule (LOC-970 review): the scoping lives in the reads, so no caller (the logger's card strip and PR
// check, the summary, the detail's Records) can forget it. A signed-in user is read from the store, as
// getRecordsResets does; the unscoped tests below run with none.
describe('the by-exercise reads scope themselves to the signed-in user', () => {
  const { default: useAppStore } = require('../../store/useAppStore');
  const { getPreviousWorkoutSets } = require('../database');
  const before = useAppStore.getState();
  beforeAll(() => { useAppStore.setState({ session: { user: { id: 'u1' } }, user: { id: 'u1' } }); });
  afterAll(() => { useAppStore.setState({ session: before.session, user: before.user }); });

  test('getAllCompletedSetsForExercise with no user argument leaves out the other account', async () => {
    const ids = (await getAllCompletedSetsForExercise(EX, 'w-cur')).map((r) => r.id).sort();
    expect(ids).toEqual(['s-live', 's-mine-b']);
  });

  test('getLastNWorkoutSets and getPreviousWorkoutSets leave out the other account', async () => {
    const flat = (await getLastNWorkoutSets(EX, 'w-cur', 5)).flat().map((r) => r.id).sort();
    expect(flat).toEqual(['s-live', 's-mine-b']);
    const prev = (await getPreviousWorkoutSets(EX, 'w-cur')).map((r) => r.id);
    expect(prev).not.toContain('s-other');
  });

  test('another signed-in account sees only its own set', async () => {
    useAppStore.setState({ session: { user: { id: 'u2' } }, user: { id: 'u2' } });
    try {
      const ids = (await getAllCompletedSetsForExercise(EX, 'w-cur')).map((r) => r.id);
      expect(ids).toEqual(['s-other']);
    } finally {
      useAppStore.setState({ session: { user: { id: 'u1' } }, user: { id: 'u1' } });
    }
  });
});

describe('getAllCompletedSetsForExercise', () => {
  // No signed-in user here: the read is unscoped, as before.
  beforeAll(() => { require('../../store/useAppStore').default.setState({ session: null, user: null }); });
  test('leaves out a tombstoned set and the sets of a deleted workout', async () => {
    const ids = (await getAllCompletedSetsForExercise(EX, 'w-cur')).map((r) => r.id).sort();
    expect(ids).toEqual(['s-live', 's-mine-b', 's-other']);
  });

  test('given the user, keeps another account\'s rows out', async () => {
    const ids = (await getAllCompletedSetsForExercise(EX, 'w-cur', 'u1')).map((r) => r.id).sort();
    expect(ids).toEqual(['s-live', 's-mine-b']);
  });

  test('never returns the current workout', async () => {
    const ids = (await getAllCompletedSetsForExercise(EX, 'w-cur', 'u1')).map((r) => r.id);
    expect(ids).not.toContain('s-current');
  });
});

describe('getLastNWorkoutSets', () => {
  test('leaves out a tombstoned set and a deleted workout', async () => {
    const sessions = await getLastNWorkoutSets(EX, 'w-cur', 5);
    const flat = sessions.flat().map((r) => r.id).sort();
    expect(flat).toEqual(['s-live', 's-mine-b', 's-other']);
  });
});

describe('exerciseIdsFor', () => {
  test('is the exercise itself for an ordinary id', () => {
    expect(exerciseIdsFor(EX)).toEqual([EX]);
  });
});

describe('getLoggedExerciseIds', () => {
  test('lists each exercise once with its set count and newest set, ignoring tombstones and other accounts', async () => {
    const rows = await getLoggedExerciseIds('u1');
    expect(rows).toEqual([{ exerciseId: EX, setCount: 4, lastAt: 9100 }]);
  });

  test('no user, no rows', async () => {
    expect(await getLoggedExerciseIds(null)).toEqual([]);
  });
});
