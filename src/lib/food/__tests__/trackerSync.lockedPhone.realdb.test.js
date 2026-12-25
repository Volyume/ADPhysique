/**
 * Tracker sync when Apple Health cannot be read: a locked phone is expected and
 * silent, any other failure is reported with its codes, and neither touches
 * what already synced. The real database, sync and error log.
 */
jest.mock('../../dbCrypto', () => {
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
jest.mock('../../sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../notifications/standDown', () => ({ standDownMeal: jest.fn(() => Promise.resolve()) }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../sentry', () => ({ captureWarning: jest.fn(), captureError: jest.fn(), addBreadcrumb: jest.fn() }));
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true, default: { getState: () => ({ healthConsent: true }) },
}));
jest.mock('../importHistoryFlow', () => ({
  readMealsPerDay: async () => 4,
  readImportedDays: async () => new Set(),
  recordImportedDays: async () => {},
}));
jest.mock('../trackerSync/shared', () => ({
  ownership: async () => ({ who: 'mine', tracker: 'cronometer' }),
  claim: async () => true,
  readMarks: async () => new Map(),
  setMarks: async () => {},
  isLocalAccount: () => true,
}));
const mockModule = {
  getStatus: jest.fn(async () => ({ available: true, hasAccess: null, backgroundAccess: null })),
  setBackgroundEnabled: jest.fn(async () => true),
  readChanges: jest.fn(),
};
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => mockModule }));

const dbm = require('../../database');
const food = require('../db');
const { __raw: raw } = require('../../dbCrypto');
const sentry = require('../../sentry');
const { _resetSentryThrottleForTests } = require('../../errorLog');
const store = require('../trackerSync/store');
const { runSync } = require('../trackerSync/reconcile');
const { getTrackerSyncState } = require('../trackerSync');
const { localDayKey } = require('../../dayKey');

const U = 'u1';
const NOON = new Date().setHours(12, 0, 0, 0);
const TODAY = localDayKey(NOON);
const nativeError = (code, message) => Object.assign(new Error(message), { code });
// The released module's shape, then the current one.
const LOCKED = [
  ['ERR_TRACKER_READ', 'Protected health data is inaccessible'],
  ['ERR_TRACKER_LOCKED', '[com.apple.healthkit:6] Les donnees sont inaccessibles'],
];
const run = () => runSync(U, { reason: 'launch', fresh: true });
const snapshot = async () => ({
  state: await store.getState(U),
  samples: raw.prepare('SELECT * FROM tracker_samples').all(),
  links: raw.prepare('SELECT * FROM tracker_links').all(),
  entries: raw.prepare('SELECT * FROM food_entries').all(),
  day: await food.getRollupForDay(U, TODAY),
});

beforeAll(async () => {
  await dbm.db();
  await store.startState(U, NOON);
  await store.saveState(U, { tracker: 'cronometer' });
  mockModule.readChanges.mockResolvedValueOnce({
    cursor: 'c1',
    reset: true,
    deletedIds: [],
    upserts: [{
      id: 's1', sourceId: 'com.cronometer.app', sourceName: 'Cronometer', startMs: NOON,
      kcal: 700, proteinG: 40, carbsG: 60, fatG: 20, mealType: null, name: null, offsetMin: null,
    }],
  });
  expect(await run()).toMatchObject({ status: 'ok', added: 1 });
});
beforeEach(async () => {
  sentry.captureWarning.mockClear();
  _resetSentryThrottleForTests();
  await store.saveState(U, { last_error: null });
});

test.each(LOCKED)('a locked phone (%s) is not reported and changes nothing', async (code, message) => {
  const before = await snapshot();
  expect(before.day.kcal_total).toBe(700);
  mockModule.readChanges.mockRejectedValueOnce(nativeError(code, message));
  expect(await run()).toEqual({ status: 'locked' });
  expect(await snapshot()).toEqual(before);
  expect(sentry.captureWarning).not.toHaveBeenCalled();
  expect((await getTrackerSyncState(U)).lastError).toBeNull();
});

test('after a real failure, a locked attempt no longer shows as failed and keeps the every-day check', async () => {
  await store.saveState(U, { last_error: 'apply_failed' });
  const before = await snapshot();
  mockModule.readChanges.mockRejectedValueOnce(nativeError(...LOCKED[1]));
  await run();
  expect(await snapshot()).toEqual({ ...before, state: { ...before.state, last_error: 'pending' } });
  expect((await getTrackerSyncState(U)).lastError).toBeNull();
});

test('the next read after a locked one picks up from the same cursor', async () => {
  mockModule.readChanges.mockRejectedValueOnce(nativeError(...LOCKED[0]));
  await run();
  mockModule.readChanges.mockResolvedValueOnce({ cursor: 'c2', reset: false, upserts: [], deletedIds: [] });
  expect(await run()).toMatchObject({ status: 'ok' });
  expect(mockModule.readChanges).toHaveBeenLastCalledWith('c1', expect.any(Number));
  expect((await store.getState(U)).cursor).toBe('c2');
});

test.each([
  ['Apple', 'ERR_TRACKER_READ', '[com.apple.healthkit:5] private words 700',
    { errorDomain: 'com.apple.healthkit', errorCode: '5' }],
  ['Android', 'ERR_UNEXPECTED', 'Rejected. Caused by: java.lang.SecurityException: private words 700',
    { errorDomain: 'java.lang.SecurityException', errorCode: null }],
])('a real %s read failure is reported by code and changes nothing synced', async (_, code, message, detail) => {
  const before = await snapshot();
  mockModule.readChanges.mockRejectedValueOnce(nativeError(code, message));
  expect(await run()).toEqual({ status: 'error', error: 'read_failed' });
  const after = await snapshot();
  expect(after).toEqual({ ...before, state: { ...before.state, last_error: 'read_failed' } });
  expect((await getTrackerSyncState(U)).lastError).toBe('read_failed');
  expect(sentry.captureWarning).toHaveBeenCalledWith('sync failed', {
    scope: 'food.trackerSync',
    extra: { context: { code: 'read_failed', reason: 'launch', nativeCode: code, ...detail } },
  });
  expect(JSON.stringify(sentry.captureWarning.mock.calls)).not.toMatch(/private words/);
});
