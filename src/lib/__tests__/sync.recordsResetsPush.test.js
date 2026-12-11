/**
 * sync.recordsResetsPush.test.js - LOC-970 (LOC-960 piece 2): the record-reset
 * markers ride the body profile push, tolerant of the cloud column being
 * absent (supabase/migrate_205 is written, not applied).
 *
 * What this suite pins and why:
 *  - the profile push includes `records_resets` (the object, or null when the
 *    user has no markers, so clearing the last marker reaches the cloud);
 *  - when the cloud refuses the full payload because the column does not
 *    exist, the push is retried WITHOUT the column and every other profile
 *    field still goes up (the push reports success, nothing is dropped);
 *  - once the absence is proven the rest of the session stops sending the
 *    column (no rejected request per sync), while an unrelated refusal is NOT
 *    remembered as "column missing";
 *  - a genuine failure (the core payload refused too) is still a failure;
 *  - the pull reads the row with select('*'), so a schema without the column
 *    cannot make the pull fail or drop other profile fields (source guard; the
 *    applier's handling of a missing key is pinned in
 *    database.recordsResets.test.js).
 */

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
const columnMissing = (payload) => (Object.prototype.hasOwnProperty.call(payload, 'records_resets')
  ? { error: { code: 'PGRST204', message: "Could not find the 'records_resets' column of 'user_body_profile' in the schema cache" } }
  : { error: null });

beforeEach(() => {
  jest.clearAllMocks();
  sync.__resetRecordsResetsColumnMemoForTest();
  database.getUserBodyProfile.mockResolvedValue({ ...PROFILE, recordsResets: JSON.stringify(MARKS) });
});

describe('the profile push carries records_resets', () => {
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
});

describe('an absent cloud column does not break the push', () => {
  test('is retried without the column; every other field still goes up and the push succeeds', async () => {
    const { client, payloads } = makeClient(columnMissing);
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);

    expect(payloads).toHaveLength(2);
    expect(Object.prototype.hasOwnProperty.call(payloads[0], 'records_resets')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(payloads[1], 'records_resets')).toBe(false);
    const { records_resets: _dropped, ...withoutColumn } = payloads[0]; // eslint-disable-line no-unused-vars
    expect(payloads[1]).toEqual(withoutColumn);
    expect(payloads[1]).toMatchObject({ sex: 'female', scoff_score: 1, goal_lock_advanced: false });
  });

  test('the absence is remembered for the session: the next push sends one request, without the column', async () => {
    const { client, payloads } = makeClient(columnMissing);
    getSupabaseClient.mockReturnValue(client);
    await sync.pushUserBodyProfileNow('u1', 'u1');
    payloads.length = 0;

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);

    expect(payloads).toHaveLength(1);
    expect(Object.prototype.hasOwnProperty.call(payloads[0], 'records_resets')).toBe(false);
  });

  test('an unrelated refusal that the fallback survives is not remembered as a missing column', async () => {
    let first = true;
    const { client, payloads } = makeClient(() => {
      if (first) { first = false; return { error: { code: '57014', message: 'canceling statement due to statement timeout' } }; }
      return { error: null };
    });
    getSupabaseClient.mockReturnValue(client);
    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(true);
    payloads.length = 0;

    await sync.pushUserBodyProfileNow('u1', 'u1');

    expect(payloads).toHaveLength(1);
    expect(payloads[0].records_resets).toEqual(MARKS);
  });

  test('a real failure (the core payload refused too) is still a failure', async () => {
    const { client } = makeClient(() => ({ error: { code: '42501', message: 'permission denied' } }));
    getSupabaseClient.mockReturnValue(client);

    await expect(sync.pushUserBodyProfileNow('u1', 'u1')).resolves.toBe(false);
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
    expect(sql).toMatch(/Applied remotely:\s+NO/);
    expect(sql).toContain('run against production 205');
  });
});
