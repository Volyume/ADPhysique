/**
 * Pins: the "Last saved online ..." claim (getStatus().last_run_at) only moves
 * when a cycle finished with no push or pull error. Before the fix the runner
 * stamped last_run_at at the end of EVERY cycle, so a failed save still read
 * "Last saved online just now". A failed cycle keeps the previous real success
 * time (or 0, the "Not saved online yet" wording, if there has never been
 * one). Sync behaviour itself is untouched.
 */
jest.mock('../../syncQueue', () => ({
  getQueueStats: jest.fn(async () => ({ pending: 0, failed: 0 })),
}));
jest.mock('../telemetry', () => ({
  trackSyncRun: jest.fn(async () => {}),
  trackSyncConflictResolved: jest.fn(async () => {}),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
let mockUserId = 'u1';
let mockPullErrors = 0;
jest.mock('../../sync', () => ({
  bulkUploadLocalData: jest.fn(async () => ({})),
  pullFromCloud: jest.fn(async () => 0),
  pullErrorTotals: jest.fn(() => ({ count: mockPullErrors, network: 0, lastError: 'boom' })),
}));
jest.mock('../../supabase', () => ({
  hasLiveSession: jest.fn(async () => true),
  getSupabaseClient: jest.fn(() => null),
}));
jest.mock('../../observability', () => ({
  track: { warn: jest.fn(), breadcrumb: jest.fn() },
}));
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => ({ healthConsent: true, user: { id: mockUserId }, markDataPulled: jest.fn() }) },
}));
jest.mock('../transport', () => ({
  MIGRATED_TABLES: ['t1'],
  pushTable: jest.fn(async () => ({ count: 0, errors: 0 })),
  pullTable: jest.fn(async () => ({ count: 0, errors: 0 })),
  beginFoodRun: jest.fn(),
}));
jest.mock('../../database', () => ({
  isDatabaseDeferred: jest.fn(() => false),
  initDatabase: jest.fn(async () => ({})),
}));

const { syncAll, getStatus, _resetRunnerForTests } = require('../runner');
const { pushTable } = require('../transport');

const run = () => syncAll({ userId: 'u1', localUserId: 'u1', triggeredBy: 'foreground' });

beforeEach(async () => {
  mockUserId = 'u1';
  await require('@react-native-async-storage/async-storage').clear();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date('2026-12-19T10:00:00Z'));
  _resetRunnerForTests();
  pushTable.mockReset();
  pushTable.mockResolvedValue({ count: 0, errors: 0 });
});
afterEach(() => jest.useRealTimers());

test('a failed first cycle leaves last_run_at at 0 (Not saved online yet)', async () => {
  pushTable.mockResolvedValue({ count: 0, errors: 2 });
  await run();
  expect((await getStatus()).last_run_at).toBe(0);
});

test('the last clean save survives a restart, and only for the person signed in', async () => {
  await run();
  const good = Date.now();
  _resetRunnerForTests(); // a fresh launch
  jest.setSystemTime(new Date('2026-12-19T10:05:00Z'));
  expect((await getStatus()).last_run_at).toBe(good);
  mockUserId = 'u2';
  expect((await getStatus()).last_run_at).toBe(0);
});

test('a clean cycle stamps last_run_at', async () => {
  await run();
  expect((await getStatus()).last_run_at).toBe(Date.now());
});

test('a later failed cycle keeps the earlier real success time', async () => {
  await run();
  const good = (await getStatus()).last_run_at;
  jest.setSystemTime(new Date('2026-12-19T10:30:00Z'));
  pushTable.mockResolvedValue({ count: 0, errors: 1 });
  await run();
  expect((await getStatus()).last_run_at).toBe(good);
});

test('a thrown push also leaves the timestamp alone', async () => {
  pushTable.mockRejectedValue(new Error('network'));
  await run();
  expect((await getStatus()).last_run_at).toBe(0);
});

// pullFromCloud swallows each table's failure and returns a count, so a pull
// that brought nothing back used to read as a clean round.
test('a pull whose tables failed is a failed round, except on the way out of the account', async () => {
  const { pullFromCloud } = require('../../sync');
  pullFromCloud.mockImplementation(async () => { mockPullErrors += 2; return 0; });
  const round = await syncAll({ userId: 'u1', localUserId: 'u1', triggeredBy: 'manual' });
  expect(round).toMatchObject({ status: 'error', errored_count: 2 });
  expect((await getStatus()).last_run_at).toBe(0);
  const leaving = await syncAll({ userId: 'u1', localUserId: 'u1', triggeredBy: 'sign_out' });
  expect(leaving.errored_count).toBe(0);
  pullFromCloud.mockImplementation(async () => 0);
});
