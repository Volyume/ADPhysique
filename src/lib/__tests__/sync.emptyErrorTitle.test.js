/**
 * Sentry VOLYUME-2D / VOLYUME-2F (2026-12-09): a routine_exercises upsert came
 * back with an error whose message was empty (an HTTP failure with no body, so
 * no code either). One issue read "db.upsert.failed" with an empty cause and the
 * other "[object Object]", with nothing to say what had failed. Both now name
 * the scope and the HTTP status, and carry code and httpStatus as context.
 */

jest.mock('../supabase', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
  getAllKeys: jest.fn().mockResolvedValue([]),
  multiGet: jest.fn().mockResolvedValue([]),
}));
jest.mock('../database');

const { getSupabaseClient } = require('../supabase');
const db = require('../database');
const { logWarn } = require('../errorLog');
const { bulkUploadLocalData } = require('../sync');
const { instrumentSupabase } = require('../observability');

function client(result) {
  const from = (table) => {
    const answer = table === 'routine_exercises' ? result : { data: [], error: null, status: 200 };
    const chain = new Proxy({}, {
      get(_t, prop) {
        if (prop === 'then') return (resolve, reject) => Promise.resolve(answer).then(resolve, reject);
        if (prop === 'maybeSingle' || prop === 'single') return async () => answer;
        return () => chain;
      },
    });
    return chain;
  };
  return { from, rpc: async () => ({ data: null, error: null }) };
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(db)) {
    if (typeof db[k]?.mockResolvedValue === 'function') db[k].mockResolvedValue([]);
  }
  db.getAllRoutinesForUser.mockResolvedValue([{ id: 'r1', userId: 'local', name: 'Push', isActive: true }]);
  db.getAllRoutineExercisesForUser.mockResolvedValue([
    { id: 're1', routineId: 'r1', exerciseId: 'e1', orderInRoutine: 0 },
  ]);
});

const pushWarnings = () => logWarn.mock.calls.filter((c) => c[0] === 'sync._pushRoutineExercises');

test.each([
  [{ message: '' }, 503, 'sync._pushRoutineExercises failed: HTTP 503'],
  [{ message: '', code: '57014' }, 500, 'sync._pushRoutineExercises failed: 57014'],
  [{ message: '' }, undefined, 'sync._pushRoutineExercises failed: no message'],
])('the push names an error with an empty message (%j, %s)', async (error, status, title) => {
  getSupabaseClient.mockReturnValue(client({ error, status, data: null }));
  await bulkUploadLocalData('local', 'cloud');
  expect(pushWarnings()).toEqual([[
    'sync._pushRoutineExercises',
    title,
    { code: error.code ?? null, details: null, hint: null, httpStatus: status ?? null },
  ]]);
});

test('an error with a message keeps that message', async () => {
  getSupabaseClient.mockReturnValue(client({ error: { message: 'duplicate key', code: '23505' }, status: 409 }));
  await bulkUploadLocalData('local', 'cloud');
  expect(pushWarnings()[0][1]).toBe('duplicate key');
});

test.each([
  [{ message: '' }, 503, 'db.upsert.failed supabase.routine_exercises HTTP 503'],
  [{ message: '' }, undefined, 'db.upsert.failed supabase.routine_exercises no message'],
  [{ message: '', code: '57014' }, 500, 'db.upsert.failed supabase.routine_exercises 57014'],
  [{ message: 'duplicate key', code: '23505' }, 409, 'db.upsert.failed supabase.routine_exercises 23505'],
])('the instrumented client titles %j (%s) and carries the status', async (error, status, title) => {
  const wrapped = instrumentSupabase({
    from: () => ({ upsert: () => ({ then: (resolve) => Promise.resolve({ error, status }).then(resolve) }) }),
    auth: {},
    rpc: async () => ({}),
  });
  await wrapped.from('routine_exercises').upsert([]);
  const [scope, message, context] = logWarn.mock.calls[0];
  expect(scope).toBe('supabase.routine_exercises');
  expect(message).toBe(title);
  expect(context).toMatchObject({
    httpStatus: status ?? null,
    errorCode: error.code ?? null,
    errorMessage: error.message || 'no message',
  });
});
