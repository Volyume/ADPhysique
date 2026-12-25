/**
 * A person's own "Log per side" choice survives a cloud pull.
 *
 * WHAT THIS PINS, written to FAIL on the code before it: the choice lives in two
 * saved lists of exercise ids (unilateral.js), and the pull wrote the cloud's
 * whole list over this phone's. A choice not yet sent up (Today's pull to
 * refresh pulls without pushing; a restore pulls the settings twice) was lost,
 * for a custom exercise and for a library one alike. Two phones' choices are now
 * joined exercise by exercise, against what this phone last shared. The same
 * exercise arriving under another id (two phones, one name) keeps its choice,
 * and any other setting changed here and not yet sent is kept too.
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
jest.mock('../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ healthConsent: true, user: { id: 'u' }, markDataPulled: () => {} }) },
}));

const mockCloud = { tables: {}, failTable: null };
jest.mock('../supabase', () => {
  const from = (table) => {
    const filters = [];
    let op = { kind: 'select' };
    let page = [0, 999];
    const run = () => {
      if (mockCloud.failTable === table && op.kind === 'select') return { data: null, error: { message: 'boom' } };
      const all = mockCloud.tables[table] ?? (mockCloud.tables[table] = []);
      if (op.kind === 'upsert') {
        for (const row of [].concat(op.rows)) {
          const same = (r) => (row.key ? r.key === row.key : r.id === row.id);
          const old = all.find(same);
          if (old) Object.assign(old, row); else all.push({ ...row });
        }
        return { data: null, error: null };
      }
      return { data: all.filter((r) => filters.every((f) => f(r))).slice(page[0], page[1] + 1).map((r) => ({ ...r })), error: null };
    };
    const q = new Proxy({}, {
      get: (_t, name) => {
        if (name === 'then') return (ok, bad) => Promise.resolve().then(run).then(ok, bad);
        return (a, b) => {
          if (name === 'upsert') op = { kind: 'upsert', rows: a };
          if (name === 'eq') filters.push((r) => r[a] === b);
          if (name === 'in') filters.push((r) => b.includes(r[a]));
          if (name === 'gte') filters.push((r) => Date.parse(r[a]) >= Date.parse(b));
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

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const dbm = require('../database');
const { pullFromCloud, bulkUploadLocalData, cancelScheduledSync } = require('../sync');
const {
  UNILATERAL_KEY, UNILATERAL_ASKED_KEY, loadUnilateralExercises, loadUnilateralAsked,
  setUnilateralExercise, markUnilateralAsked,
} = require('../unilateral');

const U = 'u';
const iso = (ms) => new Date(ms).toISOString();
let raw;

// The logger's own two writes when the person answers.
const choose = async (id, on) => { await setUnilateralExercise(id, on); await markUnilateralAsked(id); };
const cloudRow = (key) => (mockCloud.tables.user_prefs ?? []).find((r) => r.key === key);
const setCloud = (key, value) => {
  const row = { key, user_id: U, value: typeof value === 'string' ? value : JSON.stringify(value), updated_at: iso(Date.now()) };
  mockCloud.tables.user_prefs = [...(mockCloud.tables.user_prefs ?? []).filter((r) => r.key !== key), row];
};
const here = async () => ({ on: [...await loadUnilateralExercises()].sort(), asked: [...await loadUnilateralAsked()].sort() });
const inCloud = () => ({
  on: JSON.parse(cloudRow(UNILATERAL_KEY)?.value ?? '[]').sort(),
  asked: JSON.parse(cloudRow(UNILATERAL_ASKED_KEY)?.value ?? '[]').sort(),
});

beforeAll(async () => { await dbm.db(); raw = require('../dbCrypto').__raw; });
beforeEach(async () => {
  await AsyncStorage.clear();
  raw.prepare('DELETE FROM exercises').run();
  dbm._invalidateExercisesCache();
  Object.assign(mockCloud, { tables: {}, failTable: null });
});
afterEach(() => cancelScheduledSync());

describe('the per-side choice and a cloud pull', () => {
  test('a choice made since the last sync stays, for a custom and for a library exercise', async () => {
    setCloud(UNILATERAL_KEY, ['lib-on']);
    setCloud(UNILATERAL_ASKED_KEY, ['lib-on']);
    await pullFromCloud(U);
    await choose('custom-1', true); // turned on
    await choose('lib-on', false); // turned off
    await choose('lib-default', false); // the library's own default refused
    await pullFromCloud(U);
    expect(await here()).toEqual({ on: ['custom-1'], asked: ['custom-1', 'lib-default', 'lib-on'] });
    await bulkUploadLocalData(U, U);
    expect(inCloud()).toEqual({ on: ['custom-1'], asked: ['custom-1', 'lib-default', 'lib-on'] });
  });

  test('a choice made before this phone ever synced beats the older list, and the rest of that list still arrives', async () => {
    await choose('custom-1', true);
    await choose('both', false);
    setCloud(UNILATERAL_KEY, ['both', 'theirs']);
    setCloud(UNILATERAL_ASKED_KEY, ['both', 'theirs']);
    await pullFromCloud(U);
    expect(await here()).toEqual({ on: ['custom-1', 'theirs'], asked: ['both', 'custom-1', 'theirs'] });
  });

  test('two phones choosing for different exercises keep both choices, whoever sends second', async () => {
    setCloud(UNILATERAL_KEY, ['a']);
    setCloud(UNILATERAL_ASKED_KEY, ['a']);
    await pullFromCloud(U);
    setCloud(UNILATERAL_KEY, ['theirs']); // the other phone: "a" off, "theirs" on
    setCloud(UNILATERAL_ASKED_KEY, ['a', 'theirs']);
    await choose('mine', true);
    await bulkUploadLocalData(U, U);
    expect(inCloud()).toEqual({ on: ['mine', 'theirs'], asked: ['a', 'mine', 'theirs'] });
    expect(await here()).toEqual(inCloud());
  });

  test('a choice changed on the other phone still arrives here', async () => {
    setCloud(UNILATERAL_KEY, ['a']);
    setCloud(UNILATERAL_ASKED_KEY, ['a']);
    await pullFromCloud(U);
    setCloud(UNILATERAL_KEY, []);
    await pullFromCloud(U);
    expect(await here()).toEqual({ on: [], asked: ['a'] });
  });

  test('when the cloud list cannot be read, nothing is sent over it', async () => {
    setCloud(UNILATERAL_KEY, ['theirs']);
    await choose('mine', true);
    mockCloud.failTable = 'user_prefs';
    await bulkUploadLocalData(U, U);
    mockCloud.failTable = null;
    expect(inCloud().on).toEqual(['theirs']);
    expect((await here()).on).toEqual(['mine']);
  });

  test('the same exercise arriving under another id keeps the choice', async () => {
    const mine = await dbm.insertExercise({ isCustom: true, name: 'Garage Row', primaryMuscle: 'back' });
    await choose(mine.id, true);
    mockCloud.tables.custom_exercises = [{ id: 'their-id', user_id: U, name: 'Garage Row', updated_at: iso(Date.now()), deleted_at: null }];
    await pullFromCloud(U);
    expect(raw.prepare('SELECT id FROM exercises').all().map((r) => r.id)).toEqual(['their-id']);
    expect(await here()).toEqual({ on: ['their-id'], asked: ['their-id'] });
  });
});

describe('any other setting changed here and not yet sent', () => {
  const KEY = '@volyume_meal_labels';
  test('is kept by a pull and sent by the next push; an unchanged one takes the cloud value', async () => {
    setCloud(KEY, 'old');
    await pullFromCloud(U);
    await AsyncStorage.setItem(KEY, 'changed here');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(KEY)).toBe('changed here');
    await bulkUploadLocalData(U, U);
    expect(cloudRow(KEY).value).toBe('changed here');
    setCloud(KEY, 'changed there');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(KEY)).toBe('changed there');
  });

  test('the nutrition figures, which the app writes itself, still take the cloud value', async () => {
    const TARGETS = '@volyume_nutrition_targets';
    setCloud(TARGETS, 'a');
    await pullFromCloud(U);
    await AsyncStorage.setItem(TARGETS, 'b');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(TARGETS)).toBe('a');
  });

  test('the person\'s own place on the energy slider stays, and is sent', async () => {
    const CHOICE = '@volyume_energy_choice';
    setCloud(CHOICE, '{"appliedPosition":0}');
    await pullFromCloud(U);
    await AsyncStorage.setItem(CHOICE, '{"appliedPosition":2}');
    await pullFromCloud(U);
    expect(await AsyncStorage.getItem(CHOICE)).toBe('{"appliedPosition":2}');
    await bulkUploadLocalData(U, U);
    expect(cloudRow(CHOICE).value).toBe('{"appliedPosition":2}');
  });
});
