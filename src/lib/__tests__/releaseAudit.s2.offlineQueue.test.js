/**
 * RELEASE AUDIT 4.3.0, area S2, question 4 (offline, retry, order, idempotence, permanent failure) and the
 * "surfaced to the user" half of question 8.
 *
 * REAL modules: database.js on a real in-memory SQLite, syncQueue.js (the retry queue), sync.js (syncWorkout and the
 * upserts), syncStatusLabel.js. Stood in for: the Supabase client (a fake server that keys rows by (user_id, id) exactly as
 * the real upsert `onConflict: 'user_id,id'` does, and can be switched offline / refusing), and the error log.
 *
 *  PASS  a workout finished offline is queued, a network-shaped failure never spends the retry budget, and after
 *        reconnecting it drains and the server holds one workout and its sets.
 *  PASS  two queue rows for the same workout (a double enqueue) leave ONE server row each: ids are minted locally and
 *        upserted on (user_id, id), so a retry or a duplicate cannot duplicate.
 *  PASS  ops drain oldest first.
 *  PASS  a definitive refusal (4xx / RLS) is retried 6 times with backoff, then PARKED (kept with last_error), not dropped
 *        and not retried for ever; it is counted as `failed` and the Settings line says so; "Try again" revives it.
 *  OBSERVATION  the parked state is shown only in Settings > Your data (SettingsDataScreen.js); nothing on Today/Train says it.
 */
const mockSrv = { mode: 'ok', workouts: new Map(), sets: new Map(), order: [], upserts: 0 };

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
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

jest.mock('../supabase', () => {
  const fake = {
    from: (table) => ({
      upsert: async (payload) => {
        if (mockSrv.mode === 'offline') return { error: { message: 'Network request failed' } };
        if (mockSrv.mode === 'refuse') return { error: { code: '42501', message: 'new row violates row-level security policy for table "workouts"' } };
        mockSrv.upserts += 1;
        const rows = Array.isArray(payload) ? payload : [payload];
        for (const r of rows) {
          const key = `${r.user_id}|${r.id}`;
          if (table === 'workouts') { mockSrv.workouts.set(key, r); mockSrv.order.push(r.id); }
          if (table === 'workout_sets') mockSrv.sets.set(key, r);
        }
        return { error: null };
      },
    }),
  };
  return {
    getSupabaseClient: () => fake,
    hasLiveSession: async () => true,
    __fake: fake,
  };
});

const dbm = require('../database');
const queue = require('../syncQueue');
const sync = require('../sync');
const { formatLastSynced } = require('../syncStatusLabel');
const { __raw: raw } = require('../dbCrypto');
const { __fake: fake } = require('../supabase');

const LOCAL = 'u-q';
const CLOUD = 'cloud-u-q';

async function finishedWorkout(nSets = 2) {
  const w = await dbm.createWorkout(LOCAL);
  for (let i = 1; i <= nSets; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await dbm.createWorkoutSet({ userId: LOCAL, workoutId: w.id, exerciseId: 'ex-1', setNumber: i, actualReps: 5, weight: 60 });
  }
  await dbm.updateWorkout(w.id, { endedAt: Date.now(), durationMinutes: 30, isCompleted: true, setCount: nSets, totalVolume: 600 });
  return w.id;
}
const opRows = () => raw.prepare('SELECT * FROM pending_sync_ops ORDER BY created_at, rowid').all();
const makeDue = () => raw.prepare('UPDATE pending_sync_ops SET next_attempt_at = 0').run();

beforeAll(async () => { await dbm.db(); });
beforeEach(() => {
  mockSrv.mode = 'ok';
  mockSrv.workouts.clear(); mockSrv.sets.clear(); mockSrv.order.length = 0; mockSrv.upserts = 0;
  raw.prepare('DELETE FROM pending_sync_ops').run();
});

describe('offline then reconnect', () => {
  test('PASS: a workout finished offline is queued; network failures do not spend the retry budget; reconnect drains it with no duplicate rows', async () => {
    const wid = await finishedWorkout(3);
    mockSrv.mode = 'offline';
    await sync.syncWorkout(CLOUD, wid); // what Finish fires (ActiveWorkoutScreen.js:5424-5431); fails, enqueues
    expect(opRows()).toHaveLength(1);
    expect(opRows()[0].op_type).toBe('workout');

    for (let i = 0; i < 10; i += 1) {
      makeDue();
      // eslint-disable-next-line no-await-in-loop
      await queue.drainSyncQueue(fake, CLOUD === opRows()[0].user_id ? CLOUD : CLOUD);
    }
    const stuck = opRows()[0];
    expect(stuck.retries).toBe(0); // ten offline drains, budget untouched (syncQueue.js:_scheduleRetry networkShaped)
    expect(mockSrv.workouts.size).toBe(0);

    mockSrv.mode = 'ok';
    makeDue();
    const res = await queue.drainSyncQueue(fake, CLOUD);
    expect(res.drained).toBe(1);
    expect(opRows()).toHaveLength(0);
    expect(mockSrv.workouts.size).toBe(1);
    expect(mockSrv.sets.size).toBe(3);
  });

  test('PASS: a duplicate queue row (double enqueue) and a repeat push leave exactly one server row per id', async () => {
    const wid = await finishedWorkout(2);
    mockSrv.mode = 'offline';
    await sync.syncWorkout(CLOUD, wid);
    await sync.syncWorkout(CLOUD, wid); // second failure enqueues a second row
    expect(opRows()).toHaveLength(2);
    mockSrv.mode = 'ok';
    makeDue();
    await queue.drainSyncQueue(fake, CLOUD);
    await sync.syncWorkout(CLOUD, wid); // and a direct push for good measure
    expect(mockSrv.workouts.size).toBe(1);
    expect(mockSrv.sets.size).toBe(2);
    expect(mockSrv.upserts).toBeGreaterThanOrEqual(3); // pushed more than once, still one row each
  });

  test('PASS: queued ops drain oldest first', async () => {
    const a = await finishedWorkout(1);
    const b = await finishedWorkout(1);
    const c = await finishedWorkout(1);
    mockSrv.mode = 'offline';
    await sync.syncWorkout(CLOUD, a);
    await new Promise((r) => setTimeout(r, 3));
    await sync.syncWorkout(CLOUD, b);
    await new Promise((r) => setTimeout(r, 3));
    await sync.syncWorkout(CLOUD, c);
    mockSrv.mode = 'ok';
    makeDue();
    await queue.drainSyncQueue(fake, CLOUD);
    expect(mockSrv.order).toEqual([a, b, c]);
  });
});

describe('permanent failure (definitive refusal)', () => {
  test('PASS: retried 6 times with backoff then PARKED (kept, not dropped, not hammered); counted as failed; Settings says so; Try again revives it', async () => {
    const wid = await finishedWorkout(1);
    mockSrv.mode = 'refuse';
    await sync.syncWorkout(CLOUD, wid);
    expect(opRows()).toHaveLength(1);

    for (let i = 0; i < 8; i += 1) { // more attempts than the budget
      // eslint-disable-next-line no-await-in-loop
      await raw.prepare('UPDATE pending_sync_ops SET next_attempt_at = 0 WHERE retries < 6').run();
      // eslint-disable-next-line no-await-in-loop
      await queue.drainSyncQueue(fake, CLOUD);
    }
    const parked = opRows();
    expect(parked).toHaveLength(1); // kept
    expect(parked[0].retries).toBe(6); // stopped at the budget, not retried for ever
    expect(parked[0].last_error).toMatch(/row-level security/);
    expect(parked[0].next_attempt_at).toBeGreaterThan(Date.now() + 300 * 24 * 3600 * 1000); // ~365 days out

    const stats = await queue.getQueueStats(CLOUD);
    expect(stats).toMatchObject({ pending: 0, failed: 1, ok: true });
    expect(formatLastSynced({ last_run_at: Date.now() - 60000, queue_depth: 0, failed: stats.failed })).toMatch(/1 change could not be saved online/);

    // the server now accepts (e.g. policy fixed): the user taps Try again in Settings
    mockSrv.mode = 'ok';
    const r = await queue.retryFailedOps(CLOUD);
    expect(r).toMatchObject({ ok: true, reset: 1 });
    const res = await queue.drainSyncQueue(fake, CLOUD);
    expect(res.drained).toBe(1);
    expect(mockSrv.workouts.size).toBe(1);
  });

  test('OBSERVATION: the parked count is read by exactly one screen (Settings > Your data); no Today/Train surface reads it', () => {
    const fs = require('fs');
    const path = require('path');
    // Read with fs, not a shelled-out grep: the grep call failed on Windows (its pattern is re-quoted on the way to
    // the program), so the suite could only pass on Linux. Same files, same pattern, same expectation.
    const root = path.resolve(__dirname, '../../');
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const full = path.join(dir, e.name);
      return e.isDirectory() ? walk(full) : [full];
    });
    const out = walk(root)
      .filter((f) => !/__tests__/.test(f))
      .filter((f) => /getQueueStats\(/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f).split(path.sep).join('/')).sort();
    expect(out).toEqual(['lib/sync/runner.js', 'lib/syncQueue.js', 'lib/syncStatusLabel.js', 'screens/SettingsDataScreen.js']); // the runner only counts pending; the label file only names it in a comment
    expect(fs.existsSync(path.resolve(__dirname, '../syncStatusLabel.js'))).toBe(true);
  });
});

describe('Sync now never says safe when it could not check (checklist 127)', () => {
  test('a skipped or errored round is answered before the all-safe message', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../screens/SettingsDataScreen.js'), 'utf8');
    const body = src.slice(src.indexOf('async function handleSyncNow'), src.indexOf('Everything is backed up and safe.'));
    expect(body).toMatch(/const round = await syncAll\(/);
    expect(body).toMatch(/round\?\.status === 'skipped'/);
    expect(body).toMatch(/round\?\.errored_count > 0/);
    expect(body).toMatch(/round\?\.reason === 'already_running'/);
    expect(body).toMatch(/if \(offline\) \{[\s\S]{0,160}return;[\s\S]{0,80}setSyncingNow\(true\)/);
  });
});
