/**
 * sync.recordsResetsPush.test.js - LOC-970 (LOC-960 piece 2): the record-reset
 * markers ride the body profile push behind RECORDS_RESETS_PUSH, which is OFF
 * until supabase/migrate_205 is applied (written, not applied).
 *
 * What this suite pins and why:
 *  - the flag is OFF in the repo, and with it off the profile upsert never
 *    names `records_resets`: PostgREST refuses a whole upsert for one unknown
 *    column, which would stop sex, the goal lock and the SCOFF score syncing.
 *    Exactly ONE request goes up per push (the earlier design sent a certain-to-
 *    be-refused upsert first and retried, every sync, until the founder applied
 *    the migration; the repo's convention for an unapplied column is a push
 *    flag: PLAN_FACTS_PUSH, ENTRY_TYPED_PUSH, RECIPE_COOKED_WEIGHT_PUSH);
 *  - with the flag on the push includes `records_resets` (the object, or null
 *    when the user has no markers, so clearing the last marker reaches the
 *    cloud);
 *  - a genuine failure is still a failure;
 *  - the pull reads the row with select('*'), so a schema without the column
 *    cannot make the pull fail or drop other profile fields (source guard; the
 *    applier's handling of a missing key is pinned in
 *    database.recordsResets.test.js).
 */

const mockFlags = { recordsResetsPush: false };
jest.mock('../sync/featureFlags', () => ({
  get CIRCUIT_SYNC_COLUMNS_ENABLED() { return true; },
  get PLAN_FACTS_PUSH() { return true; },
  get ENTRY_TYPED_PUSH() { return true; },
  get RECORDS_RESETS_PUSH() { return mockFlags.recordsResetsPush; },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
  getAllKeys: jest.fn(async () => []),
  multiGet: jest.fn(async () => []),
}));
jest.mock('../supabase', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../database');

const fs = require('fs');
const path = require('path');
const { getSupabaseClient } = require('../supabase');
const database = require('../database');
const sync = require('../sync');

const PROFILE = {
  id: 'bp-1', userId: 'u1', sex: 'female', dateOfBirth: '1990-01-01', heightCm: 170,
  experienceLevel: 'intermediate', trainingAgeYears: 4, primaryGoal: 'muscle',
  gdprConsented: 1, scoffScore: 1, goalLockAdvanced: 0, goalLockSetAt: null,
  createdAt: 1000, updatedAt: 2000, recordsResets: null,
};
const MARKS = { all: 1734000000000, byExercise: { squat: 1734500000000 } };

// A client whose user_body_profile upsert answers from a script, recording the payloads.
function makeClient(script) {
  const payloads = [];
  const client = {
    from: jest.fn((table) => ({
      upsert: jest.fn(async (payload) => {
        if (table === 'user_body_profile') {
          payloads.push(payload);
          return script(payload, payloads.length);
        }
        return { error: null };
      }),
    })),
  };
  return { client, payloads };
}
beforeEach(() => {
  jest.clearAllMocks();
  mockFlags.recordsResetsPush = false;
  database.getUserBodyProfile.mockResolvedValue({ ...PROFILE, recordsResets: JSON.stringify(MARKS) });
});

describe('RECORDS_RESETS_PUSH: on since migrate_205 was applied (19 Dec 2026)', () => {
  test('the repo flag is true', () => {
    expect(fs.readFileSync(path.join(__dirname, '..', 'sync', 'featureFlags.js'), 'utf8')).toMatch(/export const RECORDS_RESETS_PUSH = true;/);
  });

  test('flag off: one request, the markers are not in the payload, every other field is, and the push succeeds', async () => {
    const { client, payloads } = makeClient(() => ({ error: null }));
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);

    expect(payloads).toHaveLength(1);
    expect(Object.prototype.hasOwnProperty.call(payloads[0], 'records_resets')).toBe(false);
    expect(payloads[0]).toMatchObject({ user_id: 'u1', sex: 'female', height_cm: 170, scoff_score: 1, gdpr_consented: true, goal_lock_advanced: false });
  });

  test('flag off, many pushes: never a refused request (one payload each, none naming the column)', async () => {
    const { client, payloads } = makeClient(() => ({ error: null }));
    getSupabaseClient.mockReturnValue(client);
    for (let i = 0; i < 3; i++) await sync.pushUserBodyProfileNow('u1', 'u1');
    expect(payloads).toHaveLength(3);
    expect(payloads.every((p) => !Object.prototype.hasOwnProperty.call(p, 'records_resets'))).toBe(true);
  });
});

test('scoff_score_at goes with the score, null when it is not known', async () => {
  const { client, payloads } = makeClient(() => ({ error: null }));
  getSupabaseClient.mockReturnValue(client);
  const push = (over) => {
    database.getUserBodyProfile.mockResolvedValue({ ...PROFILE, ...over });
    return sync.pushUserBodyProfileNow('u1', 'u1');
  };
  await push({ scoffScoreAt: 5000 });
  await push({ scoffScoreAt: null });
  await push({ scoffScore: null });
  expect(payloads.map((p) => ('scoff_score_at' in p ? p.scoff_score_at : 'left out')))
    .toEqual([new Date(5000).toISOString(), null, 'left out']);
});

describe('flag on: the profile push carries records_resets', () => {
  beforeEach(() => { mockFlags.recordsResetsPush = true; });

  test('sends the markers as an object beside the existing profile fields', async () => {
    const { client, payloads } = makeClient(() => ({ error: null }));
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);

    expect(payloads).toHaveLength(1);
    expect(payloads[0].records_resets).toEqual(MARKS);
    expect(payloads[0]).toMatchObject({ user_id: 'u1', sex: 'female', height_cm: 170, scoff_score: 1, gdpr_consented: true });
  });

  test('sends null when there are no markers (so a cleared state reaches the cloud)', async () => {
    database.getUserBodyProfile.mockResolvedValue({ ...PROFILE, recordsResets: null });
    const { client, payloads } = makeClient(() => ({ error: null }));
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);

    expect(Object.prototype.hasOwnProperty.call(payloads[0], 'records_resets')).toBe(true);
    expect(payloads[0].records_resets).toBeNull();
  });

  test('a real failure is a failure, and is not retried without the column', async () => {
    const { client, payloads } = makeClient(() => ({ error: { code: '42501', message: 'permission denied' } }));
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(false);
    expect(payloads).toHaveLength(1);
  });
});

describe('the pull is column-agnostic (source guard)', () => {
  test('_pullUserBodyProfile selects * and hands the whole row to the applier', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'sync.js'), 'utf8');
    const start = src.indexOf('async function _pullUserBodyProfile');
    const body = src.slice(start, start + 900);
    expect(body).toMatch(/\.from\('user_body_profile'\)\s*\.select\('\*'\)/);
    expect(body).toMatch(/insertOrUpdateUserBodyProfileFromCloud\(supabaseUserId, data\)/);
  });
});

describe('the cloud migration file (source guard)', () => {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'supabase', 'migrate_205_profile_records_resets.sql'), 'utf8',
  );

  test('is one additive, idempotent column and nothing destructive', () => {
    expect(sql).toMatch(/ALTER TABLE user_body_profile\s+ADD COLUMN IF NOT EXISTS records_resets jsonb;/);
    const statements = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
    expect(statements).not.toMatch(/\b(DROP|DELETE|TRUNCATE|UPDATE)\b|ALTER COLUMN/i);
  });

  test('carries the standard header: purpose, applied status, safe to re-run, rollback', () => {
    for (const word of ['Purpose', 'Applied locally', 'Applied remotely', 'Safe to re-run', 'Rollback']) {
      expect(sql).toContain(word);
    }
    expect(sql).toMatch(/Applied remotely:\s+YES, 2026-12-19/);
    expect(sql).toContain('"run against production"');
  });
});
