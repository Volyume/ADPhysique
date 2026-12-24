/**
 * The kept exercise note (exercise_user_notes), against real SQLite and an
 * in-memory cloud:
 *  - one note per exercise per person, read back wherever the exercise comes up;
 *  - a removed note stays removed after a sync, and the removal travels;
 *  - an edit made here and not yet pushed is not reverted by a pull;
 *  - an edit made on another phone is not overwritten by this phone's old copy
 *    (the push runs before the pull);
 *  - two phones that each wrote a note for one exercise end with one row.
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
    withTransactionAsync: async (fn) => { await fn(); },
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('@react-native-async-storage/async-storage', () => {
  const mock = require('@react-native-async-storage/async-storage/jest/async-storage-mock');
  return { __esModule: true, default: mock.default ?? mock };
});
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockMarkDataPulled = jest.fn();
jest.mock('../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ healthConsent: true, user: { id: 'u' }, markDataPulled: mockMarkDataPulled }) },
}));

// The cloud: tables of rows, with the filters these paths use.
const mockCloud = { tables: {}, offline: false, failTable: null, onRead: null };
jest.mock('../supabase', () => {
  const from = (table) => {
    const filters = [];
    let op = { kind: 'select' };
    let page = [0, 999]; // PostgREST never returns more than 1,000 rows
    const run = () => {
      if (mockCloud.offline) throw new Error('Network request failed');
      if (mockCloud.failTable === table) return { data: null, error: { message: mockCloud.failMessage ?? 'boom' } };
      if (op.kind === 'select') mockCloud.onRead?.(table);
      const all = mockCloud.tables[table] ?? (mockCloud.tables[table] = []);
      const hit = all.filter((r) => filters.every((f) => f(r)));
      if (op.kind === 'delete') mockCloud.tables[table] = all.filter((r) => !hit.includes(r));
      if (op.kind === 'update') hit.forEach((r) => Object.assign(r, op.patch));
      if (op.kind === 'upsert') {
        // The table's own rules: one row per id, one per (user, exercise), and the last write lands whatever its age.
        const sent = [].concat(op.rows);
        if (sent.some((r) => all.some((o) => o.id !== r.id && o.exercise_id && o.exercise_id === r.exercise_id && o.user_id === r.user_id))) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
        }
        for (const row of sent) {
          const old = all.find((r) => r.id === row.id);
          if (old) Object.assign(old, row); else all.push({ ...row });
        }
      }
      return { data: op.kind === 'select' ? hit.slice(page[0], page[1] + 1).map((r) => ({ ...r })) : null, error: null };
    };
    const q = new Proxy({}, {
      get: (_t, name) => {
        if (name === 'then') return (ok, bad) => Promise.resolve().then(run).then(ok, bad);
        return (a, b) => {
          if (name === 'delete') op = { kind: 'delete' };
          if (name === 'update') op = { kind: 'update', patch: a };
          if (name === 'upsert') op = { kind: 'upsert', rows: a };
          if (name === 'eq') filters.push((r) => r[a] === b);
          if (name === 'in') filters.push((r) => b.includes(r[a]));
          if (name === 'gte') filters.push((r) => Date.parse(r[a]) >= Date.parse(b));
          if (name === 'lte') filters.push((r) => r[a] != null && Date.parse(r[a]) <= Date.parse(b));
          if (name === 'range') page = [a, b];
          if (name === 'is') filters.push((r) => (r[a] ?? null) === b);
          return q;
        };
      },
    });
    return q;
  };
  return { getSupabaseClient: () => ({ from }), hasLiveSession: async () => true };
});

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const dbm = require('../database');
const { pullFromCloud, bulkUploadLocalData, cancelScheduledSync } = require('../sync');

const U = 'u';
const EX = 'exercise-1';
const iso = (ms) => new Date(ms).toISOString();
const cloud = () => mockCloud.tables.exercise_user_notes ?? [];
const sync = async () => { await bulkUploadLocalData(U, U); await pullFromCloud(U); };
let raw;
let clock;

beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });
beforeEach(async () => {
  await AsyncStorage.clear();
  raw.prepare('DELETE FROM exercise_user_notes').run();
  Object.assign(mockCloud, { offline: false, failTable: null, onRead: null, tables: {} });
  // Each write lands at its own time.
  clock = Date.now() - 3600e3;
  jest.spyOn(Date, 'now').mockImplementation(() => { clock += 1000; return clock; });
});
afterEach(() => { cancelScheduledSync(); jest.restoreAllMocks(); });

describe('on this phone', () => {
  test('saves, edits and removes one note for the exercise', async () => {
    expect(await dbm.getExerciseUserNote(U, EX)).toBeNull();
    await dbm.saveExerciseUserNote(U, EX, 'Seat 4');
    await dbm.saveExerciseUserNote(U, EX, 'Seat 4, pin 7');
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 4, pin 7');
    expect(await dbm.getExerciseUserNote(U, 'exercise-2')).toBeNull();
    expect(await dbm.getExerciseUserNote('someone-else', EX)).toBeNull();
    await dbm.deleteExerciseUserNote(U, EX);
    expect(await dbm.getExerciseUserNote(U, EX)).toBeNull();
    await dbm.saveExerciseUserNote(U, EX, 'Seat 5');
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 5');
  });
});

describe('across phones', () => {
  test('a removed note stays removed after the next sync, and the removal reaches the cloud', async () => {
    await dbm.saveExerciseUserNote(U, EX, 'Seat 4');
    await sync();
    expect(cloud()).toHaveLength(1);
    await dbm.deleteExerciseUserNote(U, EX);
    await sync();
    expect(await dbm.getExerciseUserNote(U, EX)).toBeNull();
    expect(cloud()[0].note).toBe('');
  });

  test('a pull does not revert an edit that has not been pushed', async () => {
    await dbm.saveExerciseUserNote(U, EX, 'Seat 4');
    await sync();
    await dbm.saveExerciseUserNote(U, EX, 'Seat 5');
    await pullFromCloud(U);
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 5');
  });

  test('an edit from another phone lands here and is not overwritten by this phone\'s old copy', async () => {
    await dbm.saveExerciseUserNote(U, EX, 'Seat 4');
    await sync();
    Object.assign(cloud()[0], { note: 'Seat 6', updated_at: iso(Date.now()) });
    await sync();
    expect(cloud()[0].note).toBe('Seat 6');
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 6');
    // What came from the cloud is not sent back over a later edit either.
    Object.assign(cloud()[0], { note: 'Seat 7', updated_at: iso(Date.now()) });
    await sync();
    expect(cloud()[0].note).toBe('Seat 7');
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 7');
  });

  test('two phones each wrote a first note: the newer words win, on one row, and reach the cloud', async () => {
    mockCloud.tables.exercise_user_notes = [{ id: 'other-phone', user_id: U, exercise_id: EX, note: 'Seat 4', created_at: iso(Date.now()), updated_at: iso(Date.now()) }];
    await dbm.saveExerciseUserNote(U, EX, 'Seat 5');
    await sync();
    await sync();
    expect(await dbm.getExerciseUserNote(U, EX)).toBe('Seat 5');
    expect(cloud().map((r) => [r.id, r.note])).toEqual([['other-phone', 'Seat 5']]);
  });
});
