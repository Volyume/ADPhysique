/**
 * RELEASE AUDIT 4.3.0, area S2, question 4: what a permanent (4xx) refusal does on the REGISTRY push path
 * (check-ins, weigh-ins and the other migrated tables), which has no per-row queue.
 *
 * REAL handler: pushWeeklyCheckins (src/lib/sync/tables/weeklyCheckins.js). Stood in for: the local read and the Supabase client.
 *
 *  OBSERVATION  these tables are pushed state-based (every local row, upserted on (user_id, id), 200 per request), so a
 *               check-in or weigh-in logged offline is never "lost" and a re-push cannot duplicate.
 *  FAULT (P2, inference on impact)  one row the server refuses (a CHECK or RLS 4xx) fails its WHOLE 200-row request: the other
 *               rows in that request never land, on every cycle, for ever. The refusal is counted in errored_count (the runner
 *               shows an error status and the sign-out guard offers "Sign out anyway") but is NOT in the parked-ops count
 *               that Settings > Your data reads, so the user is told nothing and nothing retries differently.
 */
jest.mock('../telemetry', () => ({ logSyncError: jest.fn() }));
const mockRows = [];
jest.mock('../../database', () => ({
  getAllWeeklyCheckinsForUser: jest.fn(async () => mockRows),
}));

const { pushWeeklyCheckins } = require('../tables/weeklyCheckins');

const row = (id, over = {}) => ({ id, weekStart: 1000 + Number(id.slice(1)), energyScore: 3, sorenessScore: 2, stressScore: 2, updatedAt: 5, ...over });

function fakeClient({ refuseWhen }) {
  const landed = [];
  const calls = [];
  return {
    landed,
    calls,
    from: () => ({
      upsert: async (batch) => {
        calls.push(batch.length);
        if (batch.some(refuseWhen)) return { error: { code: '23514', message: 'new row violates check constraint' } };
        landed.push(...batch.map((r) => r.id));
        return { error: null };
      },
    }),
  };
}

beforeEach(() => { mockRows.length = 0; });

test('PASS: all rows valid, all land, and a second push lands the same ids again (idempotent upsert, no duplicates)', async () => {
  mockRows.push(row('c1'), row('c2'), row('c3'));
  const sb = fakeClient({ refuseWhen: () => false });
  const a = await pushWeeklyCheckins(sb, { userId: 'cloud', localUserId: 'local' });
  const b = await pushWeeklyCheckins(sb, { userId: 'cloud', localUserId: 'local' });
  expect(a).toEqual({ count: 3, errors: 0 });
  expect(b).toEqual({ count: 3, errors: 0 });
  expect(new Set(sb.landed).size).toBe(3);
});

test('PASS (repaired): one refused row no longer blocks the valid rows; they land and only the refused row is counted', async () => {
  mockRows.push(row('c1'), row('c2', { energyScore: 99 }), row('c3'));
  const sb = fakeClient({ refuseWhen: (r) => r.energy_score === 99 });
  const cycle1 = await pushWeeklyCheckins(sb, { userId: 'cloud', localUserId: 'local' });
  expect(cycle1).toEqual({ count: 2, errors: 1 });
  expect(sb.landed.sort()).toEqual(['c1', 'c3']);
  expect(sb.calls).toEqual([3, 2, 1, 1, 1]); // whole, halves, then single rows; only c2 is refused
});

test('PASS: network errors and 5xx do not split the batch (one request, one error, retried whole next cycle)', async () => {
  mockRows.push(row('c1'), row('c2'), row('c3'));
  for (const error of [{ message: 'Failed to fetch' }, { code: '500', message: 'boom', status: 503 }]) {
    const calls = [];
    const sb = { from: () => ({ upsert: async (b) => { calls.push(b.length); return { error, status: error.status }; } }) };
    expect(await pushWeeklyCheckins(sb, { userId: 'cloud', localUserId: 'local' })).toEqual({ count: 0, errors: 1 });
    expect(calls).toEqual([3]);
  }
});

test('PASS: the same split applies to the body composition push', async () => {
  const mockLog = [1, 2, 3].map((n) => ({ id: `b${n}`, loggedAt: Date.now(), weightKg: n === 2 ? -1 : 80, updatedAt: 5 }));
  jest.resetModules();
  jest.doMock('../telemetry', () => ({ logSyncError: jest.fn() }));
  jest.doMock('../../database', () => ({ getBodyMetricLog: jest.fn(async () => mockLog) }));
  const { pushBodyComposition } = require('../tables/bodyComposition');
  const landed = [];
  const sb = { from: () => ({ upsert: async (b) => {
    if (b.some((r) => r.body_weight === -1)) return { error: { code: '23514', message: 'check' } };
    landed.push(...b.map((r) => r.id));
    return { error: null };
  } }) };
  expect(await pushBodyComposition(sb, { userId: 'cloud', localUserId: 'local' })).toEqual({ count: 2, errors: 1 });
  expect(landed.sort()).toEqual(['b1', 'b3']);
});

test('OBSERVATION: the handler reports errors as a count only; nothing here writes pending_sync_ops, so Settings "could not be saved" stays at 0', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(path.resolve(__dirname, '../tables/weeklyCheckins.js'), 'utf8');
  expect(src).not.toMatch(/enqueueSyncOp|pending_sync_ops/);
});

test('a refused sign-in (401 / PGRST301) never splits: one request, one error, the batch retried whole', async () => {
  const { pushBatchesSplittingRefusals } = require('../_splitPush');
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}` }));
  for (const result of [
    { status: 401, error: { message: 'JWT expired' } },
    { error: { code: 'PGRST301', message: 'JWT expired' } },
  ]) {
    let calls = 0;
    const out = await pushBatchesSplittingRefusals(rows, 200, async () => { calls += 1; return result; }, () => {});
    expect(calls).toBe(1);
    expect(out).toEqual({ pushed: 0, errors: 1, refusedRows: [] });
  }
});
