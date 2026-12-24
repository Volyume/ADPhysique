/** The sign-in restore says what it is doing only on a phone with none of the person's data, and never calls a failed one complete. */
const mockStorage = new Map();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k) => mockStorage.get(k) ?? null,
    setItem: async (k, v) => { mockStorage.set(k, v); },
    removeItem: async (k) => { mockStorage.delete(k); },
  },
}));
let mockCounts;
jest.mock('../database', () => ({ db: async () => ({ getFirstAsync: async () => mockCounts }) }));
jest.mock('../errorLog', () => ({ logError: jest.fn() }));
const mockSync = jest.fn();
jest.mock('../sync', () => ({ syncAll: (...a) => mockSync(...a) }));
jest.mock('../sync/runner', () => ({ whenSyncIdle: jest.fn(async () => true) }));
const mockState = {};
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockState } }));

const { runSignInRestore, restoreLine } = require('../deviceRestore');

const EMPTY = { workouts: 0, weighIns: 0, plans: 0 };
const FULL = { workouts: 23, weighIns: 1, plans: 2 };
beforeEach(() => {
  mockStorage.clear();
  mockCounts = EMPTY;
  mockSync.mockReset();
  Object.assign(mockState, {
    user: { id: 'u1' }, markCloudSyncing: jest.fn(), markCloudSyncComplete: jest.fn(), markCloudSyncError: jest.fn(), setDeviceRestore: jest.fn(),
  });
});
const said = () => mockState.setDeviceRestore.mock.calls.map(([v]) => v);

test('an empty phone: running, then done once the data is here', async () => {
  mockSync.mockImplementation(async () => { mockCounts = FULL; return { status: 'synced', errored_count: 0 }; });
  await runSignInRestore({ userId: 'u1' });
  expect(said()).toEqual(['running', 'done']);
  expect(mockState.markCloudSyncComplete).toHaveBeenCalledTimes(1);
});

test('a phone that already has their data, and a brand new account, say nothing at the end', async () => {
  mockCounts = FULL;
  mockSync.mockResolvedValue({ status: 'synced', errored_count: 0 });
  await runSignInRestore({ userId: 'u1' });
  expect(said()).toEqual([]);
  mockCounts = EMPTY;
  await runSignInRestore({ userId: 'u1' });
  expect(said()).toEqual(['running', 'idle']);
});

test('errors, a refused run and a throw are all failures, and the next launch still counts as restoring', async () => {
  for (const outcome of [async () => ({ status: 'error', errored_count: 2 }), async () => ({ status: 'skipped', reason: 'no_live_session' }), async () => { throw new Error('net'); }]) {
    mockState.setDeviceRestore.mockClear();
    mockCounts = EMPTY;
    mockSync.mockImplementation(outcome);
    await runSignInRestore({ userId: 'u1' });
    expect(said()).toEqual(['running', 'failed']);
  }
  expect(mockState.markCloudSyncComplete).not.toHaveBeenCalled();
  mockCounts = { workouts: 3, weighIns: 0, plans: 0 }; // part of it arrived
  mockSync.mockResolvedValue({ status: 'synced', errored_count: 0 });
  mockState.setDeviceRestore.mockClear();
  await runSignInRestore({ userId: 'u1' });
  expect(said()).toEqual(['running', 'done']);
});

test('a run refused because another holds the lock is tried again, and a sign-out meanwhile writes nothing', async () => {
  mockSync.mockResolvedValueOnce({ status: 'skipped', reason: 'already_running' });
  mockSync.mockImplementation(async () => { mockState.user = null; return { status: 'synced', errored_count: 0 }; });
  await runSignInRestore({ userId: 'u1' });
  expect(mockSync).toHaveBeenCalledTimes(2);
  expect(said()).toEqual(['running']);
});

test('the lines count what is really here', () => {
  expect(restoreLine('running', EMPTY)).toBe('Bringing your data back to this phone.');
  expect(restoreLine('running', FULL)).toBe('Bringing your data back. 23 workouts and 1 weigh-in so far.');
  expect(restoreLine('done', FULL)).toBe('Your data is back: 23 workouts and 1 weigh-in.');
  expect(restoreLine('failed', EMPTY)).toBe('Your data has not arrived yet.');
  expect(restoreLine('idle', FULL)).toBeNull();
  expect(restoreLine('running', FULL, { offline: true, slow: true })).toBe('The rest of your data arrives when you are back online.');
  expect(restoreLine('running', FULL, { slow: true })).toMatch(/^Still bringing your data back\. 23 workouts/);
  expect(restoreLine('failed', FULL, { offline: true })).toMatch(/^Some of your data has not arrived yet/);
});
