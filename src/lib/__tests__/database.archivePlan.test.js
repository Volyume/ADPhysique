/**
 * database.archivePlan.test.js
 *
 * LOC-1117 (owner ruling Q11): the ACTIVE plan can be archived from the plan
 * screen. Archiving it must also end its training block, the way switching
 * plans does (activatePlanWithBlock): otherwise Train shows no plan while
 * getActiveBlock still returns the block and the RIR ladder, reminders and
 * check-in plan carry on for an archived plan. The expo-sqlite mock is a shape
 * stub, so this pins the SQL/params contract (repo convention).
 */

jest.mock('expo-sqlite');

const { db, archivePlan } = require('../database');

let conn;

beforeEach(async () => {
  conn = await db();
  conn.runAsync.mockReset();
  conn.runAsync.mockResolvedValue({ changes: 1, lastInsertRowId: 0 });
  conn.getFirstAsync.mockReset();
});

const sqls = () => conn.runAsync.mock.calls.map(([sql]) => sql);

describe('archivePlan', () => {
  test('an active plan: archives it AND ends the user\'s active block today', async () => {
    conn.getFirstAsync.mockResolvedValue({ userId: 'u1', isActive: 1 });
    await archivePlan('p1');

    const all = sqls();
    expect(all.some((q) => /UPDATE programmes SET is_active = 0, is_archived = 1/.test(q))).toBe(true);
    const truncate = conn.runAsync.mock.calls.find(([q]) => /UPDATE mesocycles SET end_date = date\('now'\)/.test(q));
    expect(truncate).toBeTruthy();
    expect(truncate[0]).toMatch(/is_active = 1 AND end_date > date\('now'\)/);
    expect(truncate[1]).toContain('u1');
    const close = conn.runAsync.mock.calls.find(([q]) => /UPDATE mesocycles SET is_active = 0/.test(q));
    expect(close).toBeTruthy();
    expect(close[1]).toContain('u1');
    // dates are truncated before the block is deactivated
    expect(all.findIndex((q) => /end_date = date/.test(q)))
      .toBeLessThan(all.findIndex((q) => /UPDATE mesocycles SET is_active = 0/.test(q)));
  });

  test('a plan that is not active leaves every block alone', async () => {
    conn.getFirstAsync.mockResolvedValue({ userId: 'u1', isActive: 0 });
    await archivePlan('p2');
    expect(sqls().some((q) => /UPDATE programmes SET is_active = 0, is_archived = 1/.test(q))).toBe(true);
    expect(sqls().some((q) => /mesocycles/.test(q))).toBe(false);
  });
});
