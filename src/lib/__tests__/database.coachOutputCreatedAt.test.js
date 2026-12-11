/**
 * database.coachOutputCreatedAt.test.js (LOC-978, render pass 2, C2): the day a weekly review was made.
 *
 * The approved Coach status line dates "Latest weekly review" by when the review ran (`W.LAST_REVIEW_TEXT`,
 * the day after the reviewed week closed). The app has always stored that day: `coach_outputs.created_at` is
 * written at the first save and a re-save leaves it alone. It was lost at the readers, which returned only the
 * parsed `output_json`, so the Coach home dated the status line from the week it covers instead. Pinned here
 * against a real in-memory SQLite (node:sqlite) through the real saveCoachOutput and both readers: a stored
 * decision with a known created_at hands that time back as `createdAt`, a re-save keeps it, and the time never
 * leaks into the stored JSON when a read output is saved again. Written to fail before the fix: neither reader
 * returned `createdAt`.
 */
const mockState = { raw: null };

jest.mock('expo-sqlite', () => {
  const adapter = {
    execAsync: async (sql) => mockState.raw.exec(sql),
    getAllAsync: async (sql, params = []) => mockState.raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => {
      if (/PRAGMA\s+cipher_version/i.test(sql)) return { cipher_version: 'test-sqlcipher-4' };
      if (/PRAGMA\s+user_version/i.test(sql)) return { user_version: 100000 };
      return mockState.raw.prepare(sql).get(...params) ?? null;
    },
    runAsync: async (sql, params = []) => mockState.raw.prepare(sql).run(...params),
    withTransactionAsync: async (fn) => { await fn(); },
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return {
    openDatabaseAsync: jest.fn(async () => adapter),
    openDatabaseSync: jest.fn(() => adapter),
    deleteDatabaseAsync: jest.fn(async () => {}),
  };
});

const { DatabaseSync } = require('node:sqlite');
const { saveCoachOutput, getLatestCoachOutput, getCoachOutputHistory } = require('../database');

const USER = 'user-a';
const WEEK = new Date(2026, 10, 9).getTime();
const MADE = new Date(2026, 10, 16, 9, 15).getTime();

beforeEach(() => {
  mockState.raw = new DatabaseSync(':memory:');
  mockState.raw.exec(`
    CREATE TABLE coach_outputs (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, week_start INTEGER NOT NULL,
      goal_phase TEXT, volume_signal INTEGER, load_signal TEXT, recovery_flag TEXT,
      calorie_change INTEGER, steps_target INTEGER, why_this TEXT, output_json TEXT,
      applied INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER, deleted_at INTEGER
    );
  `);
  // A review made on 16 Nov for the week 9 to 15 Nov, as an earlier session stored it.
  mockState.raw.prepare(
    'INSERT INTO coach_outputs (id, user_id, week_start, output_json, applied, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)',
  ).run(`co_${WEEK}_${USER}`, USER, WEEK, JSON.stringify({ weekStart: WEEK, whyThisWeek: 'Steady.' }), MADE, MADE);
});

describe('a stored review hands back the time it was made', () => {
  test('getLatestCoachOutput carries the row created_at as createdAt', async () => {
    const out = await getLatestCoachOutput(USER);
    expect(out.createdAt).toBe(MADE);
    expect(out.whyThisWeek).toBe('Steady.');
  });

  test('getCoachOutputHistory carries it on every row', async () => {
    const history = await getCoachOutputHistory(USER);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ weekStart: WEEK, createdAt: MADE });
  });

  test('the Coach home dates the status from it: "16 Nov", the day after the week closed, not the week\'s Sunday', async () => {
    const { buildCoachHomeCopy } = require('../coachHomeCopy');
    const [decision] = await getCoachOutputHistory(USER);
    const copy = buildCoachHomeCopy(decision, { suppressed: false, now: new Date(2026, 11, 5, 12).getTime() });
    expect(copy.sub).toBe('Latest weekly review · 16 Nov');
  });
});

describe('a re-save keeps the day the review was made, and the time is never copied into the stored JSON', () => {
  test('saving the same week again leaves created_at alone', async () => {
    await saveCoachOutput(USER, { weekStart: WEEK, whyThisWeek: 'Updated.' });
    const out = await getLatestCoachOutput(USER);
    expect(out.createdAt).toBe(MADE);
    expect(out.whyThisWeek).toBe('Updated.');
  });

  test('an output read back and saved again does not write createdAt into output_json', async () => {
    const read = await getLatestCoachOutput(USER);
    await saveCoachOutput(USER, { weekStart: WEEK, ...read, declinedAdjustments: { calories: {} } });
    const stored = JSON.parse(mockState.raw.prepare('SELECT output_json FROM coach_outputs').get().output_json);
    expect(stored).not.toHaveProperty('createdAt');
    expect(stored.declinedAdjustments).toBeDefined();
  });

  test('a first save gets a created_at of its own and reads back with it', async () => {
    const before = Date.now();
    await saveCoachOutput(USER, { weekStart: WEEK + 7 * 86400000, whyThisWeek: 'New.' });
    const history = await getCoachOutputHistory(USER);
    const fresh = history.find((h) => h.weekStart === WEEK + 7 * 86400000);
    expect(fresh.createdAt).toBeGreaterThanOrEqual(before);
  });
});
